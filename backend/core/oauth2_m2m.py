"""
OAuth 2.0 Client Credentials Grant (M2M) Module for FastAPI WMS Integration.

Supports Machine-to-Machine authentication for SAP S/4HANA, SAP PI/PO, and SAP Integration Suite.
"""

from __future__ import annotations

import os
from datetime import datetime, timedelta, timezone
from typing import Annotated, Any

from fastapi import Depends, HTTPException, Form, status, Request
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jose import JWTError, jwt
from pydantic import BaseModel, Field

from core.config import get_settings

# HTTP Bearer security scheme for swagger docs & request parsing
oauth2_bearer = HTTPBearer(auto_error=False)

# Configuration Constants
OAUTH_ISSUER = os.environ.get("OAUTH_ISSUER", "wms-auth-server")
OAUTH_AUDIENCE = os.environ.get("OAUTH_AUDIENCE", "wms-api-service")
DEFAULT_M2M_TOKEN_EXPIRE_MINUTES = 60

# In-Memory Registered Client Store (Replace with DB model in production)
CLIENT_STORE: dict[str, dict[str, Any]] = {
    "sap_client_s4h": {
        "client_secret": os.environ.get("SAP_CLIENT_SECRET", "sap_secret_998877"),
        "client_name": "SAP S/4HANA Enterprise Integration",
        "scopes": [
            "warehouse.goods_receipt.create",
            "warehouse.inventory.read",
            "warehouse.stock.read",
            "warehouse.stock.sync",
            "warehouse.orders.create",
            "warehouse.orders.read",
            "warehouse.transfers.create",
            "warehouse.transfers.read",
        ],
    },
    "sap_cpi_middleware": {
        "client_secret": os.environ.get("SAP_CPI_CLIENT_SECRET", "sap_cpi_secret_12345"),
        "client_name": "SAP Integration Suite (Cloud Integration)",
        "scopes": [
            "warehouse.goods_receipt.create",
            "warehouse.inventory.read",
            "warehouse.stock.read",
            "warehouse.stock.sync",
            "warehouse.orders.create",
            "warehouse.orders.read",
            "warehouse.transfers.create",
            "warehouse.transfers.read",
        ],
    },
}


# ==========================================
# Pydantic Request / Response Models
# ==========================================

class OAuthTokenRequest(BaseModel):
    grant_type: str = Field(default="client_credentials", example="client_credentials")
    client_id: str = Field(..., example="sap_client_s4h")
    client_secret: str = Field(..., example="sap_secret_998877")
    scope: str | None = Field(default=None, example="warehouse.goods_receipt.create")


class OAuthTokenResponse(BaseModel):
    access_token: str
    token_type: str = "Bearer"
    expires_in: int
    scope: str


class OAuthTokenPayload(BaseModel):
    sub: str
    iss: str
    aud: str
    scope: list[str]
    iat: int
    exp: int


# ==========================================
# Token Generation & Verification
# ==========================================

def authenticate_client(client_id: str, client_secret: str) -> dict[str, Any] | None:
    """Validates client_id and client_secret against client registry."""
    client = CLIENT_STORE.get(client_id)
    if not client or client["client_secret"] != client_secret:
        return None
    return client


def create_m2m_token(
    client_id: str,
    requested_scopes: list[str],
    expires_delta: timedelta | None = None,
) -> tuple[str, int]:
    """Generates a JWT access token containing RFC-compliant claims."""
    settings = get_settings()
    now = datetime.now(timezone.utc)
    expire_minutes = expires_delta or timedelta(minutes=DEFAULT_M2M_TOKEN_EXPIRE_MINUTES)
    expire_time = now + expire_minutes
    expires_in_seconds = int(expire_minutes.total_seconds())

    claims = {
        "sub": client_id,
        "iss": OAUTH_ISSUER,
        "aud": OAUTH_AUDIENCE,
        "scope": " ".join(requested_scopes),
        "iat": int(now.timestamp()),
        "exp": int(expire_time.timestamp()),
    }

    token = jwt.encode(claims, settings.jwt_secret_key, algorithm=settings.jwt_algorithm)
    return token, expires_in_seconds


def decode_and_validate_m2m_token(token: str) -> OAuthTokenPayload:
    """Decodes JWT token and validates signature, expiration, issuer, and audience."""
    settings = get_settings()
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials or token expired",
        headers={"WWW-Authenticate": "Bearer error=\"invalid_token\""},
    )
    try:
        payload = jwt.decode(
            token,
            settings.jwt_secret_key,
            algorithms=[settings.jwt_algorithm],
            audience=OAUTH_AUDIENCE,
            issuer=OAUTH_ISSUER,
        )
        client_id: str = payload.get("sub")
        scope_str: str = payload.get("scope", "")
        exp: int = payload.get("exp", 0)
        iat: int = payload.get("iat", 0)

        if not client_id:
            raise credentials_exception

        return OAuthTokenPayload(
            sub=client_id,
            iss=payload.get("iss", OAUTH_ISSUER),
            aud=payload.get("aud", OAUTH_AUDIENCE),
            scope=scope_str.split() if scope_str else [],
            iat=iat,
            exp=exp,
        )
    except JWTError as exc:
        raise credentials_exception from exc


# ==========================================
# FastAPI Dependency for Scope Enforcement
# ==========================================

def require_oauth_scope(required_scope: str):
    """
    FastAPI dependency factory enforcing that incoming request carries a valid
    OAuth 2.0 Bearer token containing the required scope.
    """
    def scope_validator(
        credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(oauth2_bearer)],
    ) -> OAuthTokenPayload:
        if credentials is None or not credentials.credentials:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Missing Bearer access token in Authorization header",
                headers={"WWW-Authenticate": "Bearer"},
            )

        token_payload = decode_and_validate_m2m_token(credentials.credentials)

        if required_scope not in token_payload.scope:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Forbidden: Token lacks required scope '{required_scope}'",
                headers={"WWW-Authenticate": f"Bearer error=\"insufficient_scope\", scope=\"{required_scope}\""},
            )

        return token_payload

    return scope_validator


def require_oauth_any_scope(*required_scopes: str):
    """
    FastAPI dependency factory enforcing that incoming request carries a valid
    OAuth 2.0 Bearer token containing at least one of the required scopes.
    """
    def scope_validator(
        credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(oauth2_bearer)],
    ) -> OAuthTokenPayload:
        if credentials is None or not credentials.credentials:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Missing Bearer access token in Authorization header",
                headers={"WWW-Authenticate": "Bearer"},
            )

        token_payload = decode_and_validate_m2m_token(credentials.credentials)

        if not any(s in token_payload.scope for s in required_scopes):
            expected = " or ".join(f"'{s}'" for s in required_scopes)
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Forbidden: Token lacks required scope ({expected})",
                headers={"WWW-Authenticate": f"Bearer error=\"insufficient_scope\", scope=\"{' '.join(required_scopes)}\""},
            )

        return token_payload

    return scope_validator
