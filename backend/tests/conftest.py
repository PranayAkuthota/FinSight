import sys
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

import api.auth as auth_api  # noqa: E402
import api.endpoints as endpoints_api  # noqa: E402
from core.security import create_access_token, hash_password  # noqa: E402
from database.connection import Base, get_db  # noqa: E402
from main import app  # noqa: E402
from models.user import User  # noqa: E402
import services.rag_service as rag_service  # noqa: E402


@pytest.fixture()
def db_session(tmp_path):
    db_file = tmp_path / "test_finsight.db"
    engine = create_engine(
        f"sqlite:///{db_file}",
        connect_args={"check_same_thread": False},
    )
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    Base.metadata.create_all(bind=engine)
    session = TestingSessionLocal()
    try:
        yield session
    finally:
        session.close()
        engine.dispose()


@pytest.fixture()
def client(db_session, tmp_path, monkeypatch):
    import main as main_module

    monkeypatch.setattr(rag_service, "FAISS_INDEX_PATH", str(tmp_path / "faiss_index_store"))
    monkeypatch.delenv("OPENAI_API_KEY", raising=False)
    monkeypatch.setattr(endpoints_api, "_reindex_user_in_background", lambda user_id: None)
    monkeypatch.setattr(auth_api, "_ensure_demo_ml_ready", lambda user_id: None)
    monkeypatch.setattr(main_module, "_seed_and_index_background", lambda: None)

    def override_get_db():
        try:
            yield db_session
        finally:
            pass

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app, raise_server_exceptions=False) as test_client:
        yield test_client
    app.dependency_overrides.clear()


@pytest.fixture()
def test_user(db_session):
    user = User(
        email="alice@example.com",
        full_name="Alice Tester",
        hashed_password=hash_password("StrongPass!123"),
        role="user",
        is_demo=False,
    )
    db_session.add(user)
    db_session.commit()
    db_session.refresh(user)
    return user


@pytest.fixture()
def second_user(db_session):
    user = User(
        email="bob@example.com",
        full_name="Bob Tester",
        hashed_password=hash_password("StrongPass!456"),
        role="user",
        is_demo=False,
    )
    db_session.add(user)
    db_session.commit()
    db_session.refresh(user)
    return user


@pytest.fixture()
def auth_headers(test_user):
    token = create_access_token(test_user.id, test_user.email, test_user.role)
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture()
def second_auth_headers(second_user):
    token = create_access_token(second_user.id, second_user.email, second_user.role)
    return {"Authorization": f"Bearer {token}"}
