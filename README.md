# FinSight AI — Multi-Tenant Financial Intelligence Platform

[![Live Demo](https://img.shields.io/badge/Live_Demo-finsight--f.vercel.app-18181B?style=flat-square)](https://finsight-f.vercel.app)
[![API Docs](https://img.shields.io/badge/API_Docs-Render_FastAPI-059669?style=flat-square)](https://finsight-bw9k.onrender.com/docs)

- **Live App:** [https://finsight-f.vercel.app](https://finsight-f.vercel.app) *(click **Explore sample workspace** for instant access)*
- **API & Swagger Docs:** [https://finsight-bw9k.onrender.com/docs](https://finsight-bw9k.onrender.com/docs)
- **Production Stack:** Vercel (React + Vite) · Render (FastAPI + Docker) · Managed PostgreSQL · FAISS · Gemini 2.5 Flash

FinSight AI is a full-stack personal & small-business financial intelligence application built with **FastAPI**, **SQLAlchemy** (PostgreSQL with automatic local SQLite fallback), **scikit-learn (`IsolationForest`)**, **FAISS + LangChain Hybrid RAG**, and **React 18** (Vite + Tailwind CSS + Recharts).

---

## Key Capabilities

- **Multi-Tenant Authentication & 1-Click Demo Workspace**
  - Salted PBKDF2-HMAC-SHA256 password hashing and HS256 JWT sessions (`POST /api/auth/register`, `/login`, `/demo`, `/me`).
  - Strict per-user isolation across transactions, budgets, anomalies, and FAISS vector indexes.
  - Instant **"Try Live Demo"** button preloaded with 950+ realistic transactions, monthly budgets, recurring bills, and injected anomalies.
- **Full Transaction Ledger & CRUD (`Transactions`)**
  - Server-side search, category/type/date-range filters, column sorting, pagination, add/edit/delete modals, and formula-safe CSV export.
- **Cash Flow Analytics & Recurring Discovery (`Analytics`)**
  - Timeframe selector (`3M` / `6M` / `12M` / `All`), inflow vs outflow + net cash flow chart, category breakdown, top merchants, savings rate, and automatic recurring subscription/bill detection.
- **Monthly Category Budgets (`Budgets`)**
  - Set, edit, and track monthly spending limits per category with real-time utilization bars (`On Track` / `Near Limit` / `Over Budget`).
- **ML Anomaly Review Queue (`Anomalies`)**
  - Per-user `IsolationForest` (`contamination=0.02`) generating **dynamic statistical explanations** (velocity spikes, category median multiples, z-score deviations, daily outflow bursts).
  - Human-in-the-loop review workflow (`Pending` / `Confirmed` / `Dismissed`) preserved across retrains.
- **Hybrid SQL + FAISS AI Copilot (`Ask AI`)**
  - Computes exact user-scoped aggregations in Python before passing context + semantic vector matches to the LLM (`ChatOpenAI` / Gemini OpenAI-compatible endpoint) or the deterministic local hybrid engine when no API key is set.
- **Validated CSV Import (`Import CSV`)**
  - Drag-and-drop upload with live client-side row preview, schema checks, intra-CSV and DB deduplication, inline anomaly retraining, and background FAISS indexing.
- **Production-Ready Containerization**
  - Backend installs `psycopg2-binary` for PostgreSQL and exposes a `/api/health` Docker healthcheck.
  - Frontend uses a multi-stage **Node → Nginx** build with gzip, security headers, SPA routing, and `/api/` reverse proxy.

---

## Running Locally

### Option 1: Docker Compose (PostgreSQL + FastAPI + Nginx SPA)
```bash
cp .env.example .env
# Optional: set JWT_SECRET_KEY, POSTGRES_PASSWORD, and OPENAI_API_KEY in .env
docker compose up --build
```
- Frontend: `http://localhost:3000`
- Backend API Docs: `http://localhost:8000/docs`

### Option 2: Local Development (SQLite Fallback)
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

---

## Verification & CI

```bash
# Backend test suite (16 tests covering auth, isolation, CRUD, budgets, ML, RAG, CSV, health)
backend/.venv/bin/pytest backend/tests -v

# Frontend lint & production build
npm --prefix frontend run lint
npm --prefix frontend run build
```

---

## Environment Variables
See [.env.example](./.env.example):
- `DATABASE_URL` — PostgreSQL URL (falls back to `finsight.db` at repo root if unreachable)
- `JWT_SECRET_KEY` — Signing key for HS256 JWT tokens (set a strong random value in production!)
- `CORS_ORIGINS` — Comma-separated allowed origins (wildcard `*` automatically disables `allow_credentials`)
- `OPENAI_API_KEY`, `OPENAI_API_BASE`, `MODEL_NAME`, `EMBEDDING_MODEL` — Optional LLM & embeddings configuration
- `VITE_API_URL` — Leave blank when serving behind Nginx `/api` proxy or Vite dev proxy
