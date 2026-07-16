# FinSight AI – LLM-Powered Financial Insights & Anomaly Detection Platform

FinSight AI is a full-stack, interview-ready financial analysis dashboard. It allows users to upload financial CSV statements, perform Retrieval-Augmented Generation (RAG) and semantic searches using FAISS + LangChain, and detect anomalous transactions using an unsupervised Isolation Forest model.

## 🏗️ Architecture

```
                      +-------------------+
                      |   React Frontend  |
                      |   (Vite + CSS)    |
                      +---------+---------+
                                | REST API
                                v
                      +---------+---------+
                      |  FastAPI Backend  |
                      +----+---------+----+
                           |         |
         +-----------------+         +-----------------+
         | SQL Queries               | Vector Embeddings
         v                           v
+--------+---------+       +---------+---------+       +-------------------+
|    PostgreSQL    |       |    FAISS CPU      |       |  Isolation Forest |
| (Structured DB)  |       |  (Semantic Index) |       | (Anomaly Detection)|
+------------------+       +---------+---------+       +-------------------+
                                     |
                                     | RAG Prompt Context
                                     v
                           +---------+---------+
                           |  LLM (OpenAI/     |
                           |  Gemini API)      |
                           +-------------------+
```

1. **Structured Store (PostgreSQL)**: Holds database records of financial transactions.
2. **Semantic Vector Store (FAISS)**: Index generated using local `all-MiniLM-L6-v2` embeddings for sub-second text matching.
3. **LLM Engine (LangChain + OpenAI-compatible)**: Answers questions based strictly on the retrieved context from FAISS.
4. **Anomaly Engine (Isolation Forest)**: Trains unsupervised on transaction amount, daily transaction frequency, and metadata features to compute anomaly scores.

---

## 🚀 Getting Started

### Prerequisites
- Docker & Docker Compose
- *Optional*: OpenAI or Gemini API Key (a mock LLM client will take over if no key is supplied)

### Running with Docker Compose

1. Clone or navigate to the project directory:
   ```bash
   cd FinSight
   ```
2. Create or copy the `.env` file (configured to mock the LLM by default if `OPENAI_API_KEY` is left blank):
   ```bash
   cp .env.example .env
   ```
3. Run the complete pipeline:
   ```bash
   docker compose up --build
   ```
4. Access the web interface at **[http://localhost:3000](http://localhost:3000)**.
5. The backend API documentation is available at **[http://localhost:8000/docs](http://localhost:8000/docs)**.

*Note: On the first boot, the system will automatically seed the database with **1,000 realistic transactions** representing rent, groceries, restaurants, subscriptions, salary, travel, and pre-seeded anomalies. This allows you to demo the application immediately.*

---

## 📂 Folder Structure

```
FinSight/
├── backend/
│   ├── api/
│   │   └── endpoints.py         # FastAPI endpoints (upload, chat, analytics)
│   ├── database/
│   │   └── connection.py        # SQLAlchemy engine and session initialization
│   ├── models/
│   │   └── transaction.py       # SQL database model
│   ├── schemas/
│   │   └── transaction.py       # Pydantic schemas for verification
│   ├── services/
│   │   ├── anomaly_service.py   # Isolation Forest model training and inference
│   │   └── rag_service.py       # FAISS indexer and LangChain RAG pipeline
│   ├── utils/
│   │   └── data_generator.py    # Seeding module for generating 1,000 transactions
│   ├── main.py                  # App initialization, CORS, seeding logic
│   ├── requirements.txt         # Backend Python dependencies
│   └── Dockerfile               # Backend Docker instructions
├── frontend/
│   ├── src/
│   │   ├── components/          # Reusable dashboard pages & charts
│   │   │   ├── Sidebar.jsx
│   │   │   ├── OverviewDashboard.jsx
│   │   │   ├── UploadCSV.jsx
│   │   │   ├── AskAI.jsx
│   │   │   ├── Analytics.jsx
│   │   │   └── AnomaliesList.jsx
│   │   ├── App.jsx              # App layout, navigation, and API orchestration
│   │   ├── index.css            # Tailwind directives and customized styling
│   │   └── main.jsx             # React mounting entry point
│   ├── vite.config.js           # Proxy configuration
│   ├── tailwind.config.js
│   ├── postcss.config.js
│   ├── index.html
│   └── Dockerfile               # Frontend Docker instructions
├── docker-compose.yml
└── README.md
```

---

## 🛠️ API Endpoints

- **`GET /api/health`**: Verifies Postgres connection, FAISS status, and LLM configuration.
- **`GET /api/transactions`**: Returns paginated transactions list.
- **`POST /api/upload`**: Uploads CSV file, extracts data, commits to SQL database, updates FAISS embeddings, and retrains Isolation Forest.
- **`POST /api/chat`**: Queries RAG service with user prompt. Returns the response, sources, and a confidence score.
- **`GET /api/anomalies`**: Fetches transactions flagged as anomalous by the Isolation Forest.
- **`GET /api/analytics`**: Computes aggregated spending details, merchant trends, and monthly cash flow.
