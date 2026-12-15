from pathlib import Path

from database.connection import DEFAULT_SQLITE_URL, PROJECT_ROOT, build_engine
from main import get_cors_config


def test_sqlite_path_is_absolute_and_cwd_independent(monkeypatch, tmp_path):
    monkeypatch.chdir(tmp_path)
    sqlite_url = f"sqlite:///{tmp_path / 'local.db'}"
    engine, active_url = build_engine(sqlite_url)
    try:
        assert active_url == sqlite_url
        assert Path(PROJECT_ROOT).is_absolute()
        assert DEFAULT_SQLITE_URL.startswith("sqlite:///")
    finally:
        engine.dispose()


def test_health_endpoint_succeeds_on_sqlite(client):
    response = client.get("/api/health")
    assert response.status_code == 200
    payload = response.json()
    assert payload["status"] == "ok"
    assert payload["database"] == "connected"
    assert payload["llm_configured"] is False
    assert payload["llm_model"] == "local-mock-fallback"


def test_health_treats_placeholder_api_key_as_unconfigured(client, monkeypatch):
    monkeypatch.setenv("OPENAI_API_KEY", "your-api-key-here")
    response = client.get("/api/health")
    assert response.status_code == 200
    assert response.json()["llm_configured"] is False


def test_cors_never_pairs_wildcard_with_credentials():
    origins, allow_creds = get_cors_config("*")
    assert origins == ["*"]
    assert allow_creds is False

    custom_origins, custom_creds = get_cors_config("http://localhost:3000, https://finsight.example.com")
    assert custom_origins == ["http://localhost:3000", "https://finsight.example.com"]
    assert custom_creds is True

