import logging
import json
import re
import time
from datetime import datetime, timedelta, timezone
from pathlib import Path

from fastapi import APIRouter, Depends, HTTPException, Request, status

from app.core.config import Settings, get_settings
from app.core.crypto import BiometricCipher
logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api")
def get_runtime(request: Request):
    if request.app.state.store is None:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail="Database is unavailable.")
    if request.app.state.pipeline is None:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail="Face models are unavailable; download model weights.")
    return request.app.state.store, request.app.state.pipeline


def get_cipher(settings: Settings = Depends(get_settings)) -> BiometricCipher:
    try:
        return BiometricCipher(settings)
    except RuntimeError as exc:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)) from exc


@router.get("/health")
async def health(request: Request) -> dict[str, object]:
    settings = get_settings()
    biometric_operations = bool(settings.api_access_key and settings.api_access_key.get_secret_value())
    if biometric_operations:
        try:
            BiometricCipher(settings)
        except RuntimeError:
            biometric_operations = False
    return {
        "status": "ready" if request.app.state.store and request.app.state.pipeline and biometric_operations else "degraded",
        "database": request.app.state.store is not None,
        "models": request.app.state.pipeline is not None,
        "biometric_operations": biometric_operations,
    }

