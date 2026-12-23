import logging
import json
import re
import time
from datetime import datetime, timedelta, timezone
from pathlib import Path

from fastapi import APIRouter, Depends, HTTPException, Request, status

from app.core.config import Settings, get_settings
from app.core.crypto import BiometricCipher
from app.core.security import require_api_key
from app.schemas.api import (
    EnrollmentRequest,
)
from app.services.enrollment import enroll_user
logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api")


def get_runtime(request: Request):
    if request.app.state.store is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Database is unavailable.",
        )
    if request.app.state.pipeline is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Face models are unavailable; download model weights.",
        )
    return request.app.state.store, request.app.state.pipeline


def get_cipher(settings: Settings = Depends(get_settings)) -> BiometricCipher:
    try:
        return BiometricCipher(settings)
    except RuntimeError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)
        ) from exc


@router.get("/health")
async def health(request: Request) -> dict[str, object]:
    settings = get_settings()
    biometric_operations = bool(
        settings.api_access_key and settings.api_access_key.get_secret_value()
    )
    if biometric_operations:
        try:
            BiometricCipher(settings)
        except RuntimeError:
            biometric_operations = False
    return {
        "status": (
            "ready"
            if request.app.state.store
            and request.app.state.pipeline
            and biometric_operations
            else "degraded"
        ),
        "database": request.app.state.store is not None,
        "models": request.app.state.pipeline is not None,
        "biometric_operations": biometric_operations,
    }


@router.post(
    "/enrollment",
    response_model=PublicUser,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(require_api_key)],
)
async def create_enrollment(
    payload: EnrollmentRequest,
    runtime=Depends(get_runtime),
    settings: Settings = Depends(get_settings),
    cipher: BiometricCipher = Depends(get_cipher),
) -> dict[str, object]:
    store, pipeline = runtime
    return await enroll_user(payload, settings, store, pipeline, cipher)


@router.get(
    "/users", response_model=list[PublicUser], dependencies=[Depends(require_api_key)]
)
async def get_users(
    request: Request, search: str | None = None, limit: int = 100
) -> list[dict[str, object]]:
    store, _ = get_runtime(request)
    query = {}
    if search:
        escaped = re.escape(search)
        query = {
            "$or": [
                {"name": {"$regex": escaped, "$options": "i"}},
                {"user_id": {"$regex": escaped, "$options": "i"}},
            ]
        }
    docs = (
        await store.db.users.find(
            query,
            {"_id": 0, "user_id": 1, "name": 1, "registered_at": 1, "sample_count": 1},
        )
        .sort("registered_at", -1)
        .limit(max(1, min(limit, 200)))
        .to_list()
    )
    return [dict(doc, enrollment_status="active") for doc in docs]


@router.get(
    "/users/{user_id}",
    response_model=PublicUser,
    dependencies=[Depends(require_api_key)],
)
async def get_user(user_id: str, request: Request) -> dict[str, object]:
    store, _ = get_runtime(request)
    doc = await store.db.users.find_one(
        {"user_id": user_id},
        {"_id": 0, "user_id": 1, "name": 1, "registered_at": 1, "sample_count": 1},
    )
    if doc is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Enrolled user not found."
        )
    return dict(doc, enrollment_status="active")


@router.delete(
    "/users/{user_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    dependencies=[Depends(require_api_key)],
)
async def delete_user(user_id: str, request: Request) -> None:
    store, _ = get_runtime(request)
    result = await store.db.users.delete_one({"user_id": user_id})
    if result.deleted_count == 0:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Enrolled user not found."
        )
    await store.db.events.update_many(
        {"user_id": user_id},
        {
            "$unset": {"user_id": "", "name": "", "similarity": ""},
            "$set": {"status": "deleted"},
        },
    )

