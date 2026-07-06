from __future__ import annotations

import importlib

from fastapi.testclient import TestClient


def _load_app_main(monkeypatch):
    monkeypatch.setenv("SYNC_MODULES_ON_STARTUP", "false")
    import app.main as app_main

    return importlib.reload(app_main)


def test_workspace_html_request_redirects_to_frontend_when_dist_serving_disabled(monkeypatch) -> None:
    monkeypatch.setenv("SERVE_FRONTEND_DIST", "false")
    monkeypatch.setenv("FRONTEND_APP_URL", "https://app.example.com")

    app_main = _load_app_main(monkeypatch)
    client = TestClient(app_main.app)

    response = client.get("/workspace?page=putaway", headers={"accept": "text/html"}, follow_redirects=False)

    assert response.status_code == 307
    assert response.headers["location"] == "https://app.example.com/workspace?page=putaway"


def test_workspace_api_request_still_returns_not_found_without_frontend_dist(monkeypatch) -> None:
    monkeypatch.setenv("SERVE_FRONTEND_DIST", "false")

    app_main = _load_app_main(monkeypatch)
    client = TestClient(app_main.app)

    response = client.get("/workspace", headers={"accept": "application/json"}, follow_redirects=False)

    assert response.status_code == 404
    assert response.json() == {"detail": "Not Found"}
