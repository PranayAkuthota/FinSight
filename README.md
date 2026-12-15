# FinSight AI — Financial Insights & Anomaly Detection Platform

FinSight AI is a full-stack financial transaction analysis dashboard built with FastAPI, SQLAlchemy (PostgreSQL with automatic local SQLite fallback), scikit-learn (`IsolationForest`), FAISS + LangChain RAG (with a deterministic local query fallback when no LLM API key is configured), and React (Vite + Tailwind CSS + Recharts).

---

## Architecture

- **Structured Store (PostgreSQL / SQLite fallback):** Stores financial transactions and anomaly flags via SQLAlchemy (`backend/database/connection.py`). If PostgreSQL at `DATABASE_URL` is unreachable on startup, it falls back cleanly to a project-root `finsight.db` SQLite database (`sqlite:///<repo>/finsight.db`).
- **Anomaly Engine (`backend/services/anomaly_service.py`):** Trains a scikit-learn `IsolationForest` (`contamination=0.02`, minimum 15 transactions) on amount, daily spend, daily transaction frequency, and encoded merchant/category features.
- **Semantic Vector Store (`backend/services/rag_service.py`):** Builds a local FAISS index (`backend/faiss_index_store/`) using `sentence-transformers` (`all-MiniLM-L6-v2`) when installed, `OpenAIEmbeddings` when configured with `EMBEDDING_MODEL=openai`, or a dummy vector fallback if `sentence-transformers` is absent.
- **Query / Chat Engine (`POST /api/chat`):** Queries LangChain + OpenAI-compatible chat models when `OPENAI_API_KEY` is configured; otherwise falls back to `execute_mock_llm` (rule-based SQL/Python aggregations for common questions and retrieved context snippets).

---

## Setup & Running Locally

### Option 1: Docker Compose (PostgreSQL + Backend + Frontend)
```bash
cp .env.example .env
# Optional: set OPENAI_API_KEY in .env for live LLM answers
docker compose up --build
```
- Frontend: `http://localhost:3000`
- Backend API Docs: `http://localhost:8000/docs`

### Option 2: Local Dev Without Docker (SQLite Fallback)
```bash
# Backend
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --reload --port 8000

# Frontend (new terminal)
cd frontend
npm ci
npm run dev
```

On first startup when the `transactions` table is empty, `backend/main.py` seeds 1,000 synthetic transactions (`backend/utils/data_generator.py`), trains the `IsolationForest` model, and builds the local FAISS index.

### Environment Variables
See [.env.example](./.env.example):
- `DATABASE_URL` — PostgreSQL connection string (falls back to `finsight.db` at the repo root if unreachable)
- `OPENAI_API_KEY`, `OPENAI_API_BASE`, `MODEL_NAME`, `EMBEDDING_MODEL` — Optional LLM/embeddings configuration
- `CORS_ORIGINS` — Comma-separated allowed origins (defaults to `http://localhost:3000,http://127.0.0.1:3000,http://localhost:5173,http://127.0.0.1:5173`; wildcard `*` disables `allow_credentials`)

---

## Running Tests & Frontend Checks

### Backend Tests (`pytest`)
```bash
cd backend
pip install -r requirements-test.txt
pytest -v
```
`backend/tests/` uses an isolated temporary SQLite database and mocks/isolates FAISS/LLM network calls so tests run deterministically without PostgreSQL, external API keys, or downloading HuggingFace weights.

### Frontend Lint & Build
```bash
cd frontend
npm ci
npm run lint
npm run build
```

---

## API Endpoints

- `GET /api/health` — Checks database connectivity (`SELECT 1`, compatible with both PostgreSQL and SQLite), FAISS index status, and LLM configuration.
- `GET /api/transactions` — Paginated transactions (`page >= 1`, `1 <= page_size <= 100`) with optional `category` and `merchant` filters.
- `POST /api/upload` — Validates `.csv` uploads (max 5 MB, required columns, finite numbers, valid dates), deduplicates both intra-CSV and existing DB `transaction_id`s, persists new rows, and retrains anomaly detection + FAISS indexing.
- `POST /api/chat` — Answers questions via RAG (`ChatOpenAI` if configured, or `execute_mock_llm` fallback).
- `GET /api/anomalies` — Returns transactions flagged by `IsolationForest` ordered by `anomaly_score` descending.
- `GET /api/analytics` — Returns KPIs, monthly cash-flow trends, category distribution, and top 5 merchants.

---

## Known Limitations
- **Local Fallback Modes:** Without `OPENAI_API_KEY`, `/api/chat` uses `execute_mock_llm` (keyword/SQL aggregations) rather than generative reasoning; without `sentence-transformers` installed (e.g., lightweight CI environment), embeddings fall back to fixed dummy vectors.
- **Unauthenticated Endpoints:** FinSight currently does not enforce user authentication; add auth middleware before exposing it publicly.
- **Small Datasets:** `IsolationForest` requires at least 15 transactions in the database before flagging anomalies.
