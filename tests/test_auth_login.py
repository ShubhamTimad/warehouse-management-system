from __future__ import annotations

from fastapi import FastAPI
from fastapi.testclient import TestClient

from modules.platform.auth.routes import get_auth_service, router


class _StubAuthService:
    pass


def test_login_empty_identifier_returns_422() -> None:
    app = FastAPI()
    app.include_router(router)
    app.dependency_overrides[get_auth_service] = lambda: _StubAuthService()

    client = TestClient(app)
    response = client.post(
        "/login",
        json={
            "email": "",
            "password": "ChangeMe@123",
        },
    )

    assert response.status_code == 422
    body = response.json()
    assert body["detail"][0]["msg"] == "Value error, Either email, phone, or username is required"
