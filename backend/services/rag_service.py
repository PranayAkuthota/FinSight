import os
import shutil
from pathlib import Path
import numpy as np
from typing import List, Dict, Any, Tuple
from sqlalchemy.orm import Session
from models.transaction import Transaction
from schemas.transaction import ChatSource

# LangChain Imports
from langchain_core.prompts import PromptTemplate
from langchain_core.output_parsers import StrOutputParser
from langchain_core.documents import Document
from langchain_openai import ChatOpenAI
from langchain_community.vectorstores import FAISS

# Embedding fallback imports
# We can use HuggingFaceEmbeddings from langchain_community
try:
    from langchain_community.embeddings import HuggingFaceEmbeddings
    HAVE_HF = True
except ImportError:
    HAVE_HF = False

FAISS_INDEX_PATH = str(Path(__file__).resolve().parents[1] / "faiss_index_store")

# Helper function to get embeddings model
def get_embeddings_model():
    embedding_type = os.getenv("EMBEDDING_MODEL", "local").lower()
    
    if embedding_type == "openai" and os.getenv("OPENAI_API_KEY"):
        from langchain_openai import OpenAIEmbeddings
        return OpenAIEmbeddings(
            openai_api_key=os.getenv("OPENAI_API_KEY"),
            openai_api_base=os.getenv("OPENAI_API_BASE", "https://api.openai.com/v1")
        )
    
    # Fallback to local HuggingFace Embeddings
    if HAVE_HF:
        return HuggingFaceEmbeddings(model_name="all-MiniLM-L6-v2")
    else:
        # Extreme fallback if sentence-transformers isn't loaded (e.g. mockup)
        class MockEmbeddings:
            def embed_documents(self, texts):
                # Returns dummy 384-dimensional vectors
                return [[0.1] * 384 for _ in texts]
            def embed_query(self, text):
                return [0.1] * 384
        return MockEmbeddings()

# We use the standard langchain_core.documents Document class imported above

def format_transaction_as_doc(tx: Transaction) -> Document:
    """Formats a database transaction record into a clear descriptive sentence for semantic indexing."""
    date_str = tx.date.strftime("%Y-%m-%d")
    is_anomaly_text = " (Flagged as anomaly)" if tx.is_anomaly else ""
    
    if tx.amount > 0:
        content = (
            f"On {date_str}, received income of ${tx.amount:.2f} from {tx.merchant} "
            f"under category {tx.category}. Description: {tx.description or 'No description'}. "
            f"Remaining balance after this transaction: ${tx.balance:.2f}. ID: {tx.transaction_id}."
        )
    else:
        content = (
            f"On {date_str}, spent ${abs(tx.amount):.2f} at {tx.merchant} "
            f"for {tx.category}. Description: {tx.description or 'No description'}. "
            f"Remaining balance after this transaction: ${tx.balance:.2f}. ID: {tx.transaction_id}{is_anomaly_text}."
        )
        
    metadata = {
        "transaction_id": tx.transaction_id,
        "date": date_str,
        "merchant": tx.merchant,
        "category": tx.category,
        "amount": float(tx.amount),
        "description": tx.description or ""
    }
    return Document(page_content=content, metadata=metadata)

def index_transactions(db: Session) -> bool:
    """Generates embeddings for all transactions in PostgreSQL and indexes them in FAISS."""
    print("Starting semantic indexing of transactions...")
    tx_list = db.query(Transaction).all()
    if not tx_list:
        print("No transactions found in database to index.")
        return False
        
    docs = [format_transaction_as_doc(tx) for tx in tx_list]
    embeddings = get_embeddings_model()
    
    # Rebuild index
    try:
        db_vector = FAISS.from_documents(docs, embeddings)
        
        # Ensure local dir is clean
        if os.path.exists(FAISS_INDEX_PATH):
            shutil.rmtree(FAISS_INDEX_PATH)
            
        db_vector.save_local(FAISS_INDEX_PATH)
        print(f"Successfully indexed {len(docs)} transactions in FAISS.")
        return True
    except Exception as e:
        print(f"Error building FAISS index: {str(e)}")
        return False

def get_faiss_index():
    if not os.path.exists(FAISS_INDEX_PATH):
        return None
    try:
        embeddings = get_embeddings_model()
        return FAISS.load_local(FAISS_INDEX_PATH, embeddings, allow_dangerous_deserialization=True)
    except Exception as e:
        print(f"Error loading FAISS index: {str(e)}")
        return None

def query_rag(question: str, db: Session) -> Dict[str, Any]:
    """
    RAG Pipeline:
    1. Embed query
    2. Search FAISS for top relevant transactions
    3. Assemble LLM prompt
    4. Execute LLM (or fallback Mock LLM)
    5. Return answers with sources and confidence score
    """
    db_vector = get_faiss_index()
    
    # If FAISS index is empty or doesn't exist, try indexing first
    if not db_vector:
        success = index_transactions(db)
        if success:
            db_vector = get_faiss_index()
            
    sources: List[ChatSource] = []
    context_docs = []
    
    if db_vector:
        # Search for top 12 relevant transaction documents
        # Search returns tuple (document, score)
        results = db_vector.similarity_search_with_score(question, k=12)
        
        # Calculate search distance-based confidence score
        # FAISS Euclidean distance: lower score = more similar. 
        # Typically distance ranges from 0.0 to 1.5. Let's make an intuitive confidence score.
        scores = [score for _, score in results]
        avg_distance = np.mean(scores) if scores else 1.0
        # Normalize distance into a 0-1 confidence level
        confidence = float(max(0.4, min(0.98, 1.0 - (avg_distance / 2.5))))
        
        for doc, score in results:
            context_docs.append(doc.page_content)
            # Add to sources
            sources.append(ChatSource(
                transaction_id=doc.metadata["transaction_id"],
                date=doc.metadata["date"],
                merchant=doc.metadata["merchant"],
                amount=doc.metadata["amount"],
                description=doc.metadata["description"]
            ))
    else:
        confidence = 0.5
        
    context_text = "\n".join(context_docs) if context_docs else "No transaction context available."
    
    # LLM Choice
    openai_key = os.getenv("OPENAI_API_KEY")
    
    if openai_key and openai_key.strip():
        # Live LLM mode
        api_base = os.getenv("OPENAI_API_BASE", "https://api.openai.com/v1")
        model = os.getenv("MODEL_NAME", "gpt-4o-mini")
        
        try:
            llm = ChatOpenAI(
                model=model,
                openai_api_key=openai_key,
                openai_api_base=api_base,
                temperature=0
            )
            
            prompt_template = """You are a financial assistant.
Answer ONLY using the provided transaction context.
If the information is unavailable in the context, clearly state that.
Explain calculations, totals, or matches whenever possible.

Provided Transaction Context:
{context}

Question: {question}

Answer:"""
            prompt = PromptTemplate.from_template(prompt_template)
            chain = prompt | llm | StrOutputParser()
            
            answer = chain.invoke({"context": context_text, "question": question})
            
            return {
                "answer": answer,
                "sources": sources,
                "confidence_score": confidence
            }
        except Exception as e:
            # Fallback to Mock LLM if API fails
            print(f"LLM API execution failed: {str(e)}. Falling back to local helper engine.")
            
    # Mock LLM mode (provides fully functional local analysis based on database queries!)
    answer = execute_mock_llm(question, db, context_docs)
    return {
        "answer": answer,
        "sources": sources,
        "confidence_score": 0.95  # Mock RAG uses direct SQL/python aggregations, highly accurate
    }

def execute_mock_llm(question: str, db: Session, context_docs: List[str]) -> str:
    """Provides a very high-quality rule-based fallback answering engine for local testing without API keys."""
    q_lower = question.lower()
    
    # 1. Fetch transactions to do exact calculations
    tx_list = db.query(Transaction).all()
    if not tx_list:
        return "I couldn't find any financial transactions in the database to analyze. Please upload a CSV first."
        
    # Helper aggregations
    expenses = [tx for tx in tx_list if tx.amount < 0]
    incomes = [tx for tx in tx_list if tx.amount > 0]
    
    # Answers based on query matching:
    if "highest expense" in q_lower or "most expensive" in q_lower or "largest expense" in q_lower:
        if not expenses:
            return "There are no expenses recorded in your transaction statement."
        highest = min(expenses, key=lambda x: x.amount) # negative amount, so min is highest absolute spend
        return (
            f"Your highest expense was **${abs(highest.amount):.2f}** at **{highest.merchant}** "
            f"on **{highest.date.strftime('%B %d, %Y')}** (Category: {highest.category}). "
            f"Description: '{highest.description}'."
        )
        
    elif "highest income" in q_lower or "highest deposit" in q_lower:
        if not incomes:
            return "There are no income transactions recorded."
        highest = max(incomes, key=lambda x: x.amount)
        return (
            f"Your highest income was **${highest.amount:.2f}** from **{highest.merchant}** "
            f"on **{highest.date.strftime('%B %d, %Y')}**. Description: '{highest.description}'."
        )
        
    elif "suspicious" in q_lower or "anomaly" in q_lower or "anomalies" in q_lower or "unusual" in q_lower:
        anoms = [tx for tx in tx_list if tx.is_anomaly]
        if not anoms:
            return "No suspicious or anomalous transactions have been detected in your statement by the Isolation Forest model."
        
        reply = f"The Isolation Forest model detected **{len(anoms)} unusual transaction(s)**:\n\n"
        for i, tx in enumerate(anoms[:5], 1):
            reply += f"{i}. **{tx.merchant}** - **${abs(tx.amount):.2f}** on {tx.date.strftime('%Y-%m-%d')} ({tx.category}). Anomaly Score: {tx.anomaly_score:.2f}\n"
        if len(anoms) > 5:
            reply += f"\n*And {len(anoms) - 5} more transactions flagged. You can view all of them in the Anomalies tab.*"
        return reply
        
    elif "food" in q_lower or "restaurant" in q_lower or "restaurants" in q_lower or "eat" in q_lower:
        food_tx = [tx for tx in tx_list if tx.category.lower() in ["restaurants", "groceries"]]
        total_spent = sum(abs(tx.amount) for tx in food_tx)
        rest_spent = sum(abs(tx.amount) for tx in food_tx if tx.category.lower() == "restaurants")
        groc_spent = sum(abs(tx.amount) for tx in food_tx if tx.category.lower() == "groceries")
        return (
            f"You spent a total of **${total_spent:.2f}** on food.\n"
            f"- Restaurants: **${rest_spent:.2f}**\n"
            f"- Groceries: **${groc_spent:.2f}**\n"
            f"This includes transactions at merchants like "
            f"{', '.join(list(set(tx.merchant for tx in food_tx[:4])))}."
        )
        
    elif "merchant" in q_lower or "merchants" in q_lower:
        # Sum spending by merchant
        merchant_spend = {}
        for tx in expenses:
            merchant_spend[tx.merchant] = merchant_spend.get(tx.merchant, 0) + abs(tx.amount)
        sorted_merchants = sorted(merchant_spend.items(), key=lambda x: x[1], reverse=True)
        
        reply = "Here are your top merchants by total spending:\n\n"
        for i, (m, amt) in enumerate(sorted_merchants[:5], 1):
            reply += f"{i}. **{m}**: spent **${amt:.2f}**\n"
        return reply

    elif "rent" in q_lower:
        rent_tx = [tx for tx in tx_list if tx.category.lower() == "rent"]
        if not rent_tx:
            return "No rent payments were found in your transaction statement."
        total_rent = sum(abs(tx.amount) for tx in rent_tx)
        return f"You paid a total of **${total_rent:.2f}** in rent. The typical monthly rent payment is **${abs(rent_tx[0].amount):.2f}** at **{rent_tx[0].merchant}**."

    # General semantic description using FAISS retrieval context if available
    if context_docs:
        intro = (
            "*(Local Financial Analyzer Mode - Active)*\n\n"
            "Based on the transaction records in your statement, here is the relevant information I retrieved:\n\n"
        )
        for doc in context_docs[:5]:
            intro += f"- {doc}\n"
        intro += "\nIf you configure your `OPENAI_API_KEY` in the `.env` file, I will use LangChain + GPT/Gemini to perform advanced reasoning on this context."
        return intro

    return (
        "I could not find a direct answer to your question. "
        "Please try asking about 'highest expense', 'suspicious transactions', 'spending on food', 'top merchants', or 'rent'. "
        "Also, ensure your `OPENAI_API_KEY` is configured in `.env` to enable full conversational intelligence."
    )
