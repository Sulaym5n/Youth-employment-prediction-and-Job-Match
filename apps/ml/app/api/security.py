import hmac

from fastapi import Header, HTTPException, status

from app.config import get_settings


def require_api_key(x_api_key: str | None = Header(default=None)) -> None:
    """Shared-secret check: only the NestJS backend may call this service."""
    expected = get_settings().ml_api_key
    if not expected:
        # Explicitly unsecured only when no key is configured (local experiments).
        return
    if not x_api_key or not hmac.compare_digest(x_api_key, expected):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid API key")
