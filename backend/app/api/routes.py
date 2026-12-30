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
from app.ml.image import decode_image
from app.schemas.api import (
    AnalyticsResponse,
    EnrollmentRequest,
    PublicUser,
    RecognitionEvent,
    RecognitionResponse,
    ThresholdUpdate,
)
from app.services.enrollment import enroll_user
from app.services.recognition import recognize_image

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


@router.post(
    "/recognition",
    response_model=RecognitionResponse,
    dependencies=[Depends(require_api_key)],
)
async def recognize(
    request: Request,
    payload: dict[str, str],
    settings: Settings = Depends(get_settings),
    cipher=Depends(get_cipher),
):
    store, pipeline = get_runtime(request)
    encoded = payload.get("image")
    if not encoded:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="An image field is required.",
        )
    image = decode_image(encoded, settings)
    threshold_doc = await store.db.settings.find_one({"_id": "recognition_threshold"})
    threshold = (
        float(threshold_doc["value"])
        if threshold_doc
        else settings.recognition_threshold
    )
    started = time.perf_counter()
    event_id, faces = await recognize_image(image, pipeline, store, cipher, threshold)
    elapsed_ms = round((time.perf_counter() - started) * 1000, 2)
    await store.db.events.update_many(
        {"event_id": event_id}, {"$set": {"processing_ms": elapsed_ms}}
    )
    return {"faces": faces, "processing_ms": elapsed_ms, "event_id": event_id}


@router.get(
    "/recognition/history",
    response_model=list[RecognitionEvent],
    dependencies=[Depends(require_api_key)],
)
async def recognition_history(
    request: Request, limit: int = 50
) -> list[dict[str, object]]:
    store, _ = get_runtime(request)
    docs = (
        await store.db.events.find(
            {},
            {
                "_id": 0,
                "event_id": 1,
                "created_at": 1,
                "status": 1,
                "user_id": 1,
                "name": 1,
                "similarity": 1,
                "face_count": 1,
            },
        )
        .sort("created_at", -1)
        .limit(max(1, min(limit, 200)))
        .to_list()
    )
    return docs


@router.get(
    "/analytics",
    response_model=AnalyticsResponse,
    dependencies=[Depends(require_api_key)],
)
async def analytics(
    request: Request, settings: Settings = Depends(get_settings)
) -> dict[str, object]:
    store, _ = get_runtime(request)
    threshold_doc = await store.db.settings.find_one({"_id": "recognition_threshold"})
    threshold = (
        float(threshold_doc["value"])
        if threshold_doc
        else settings.recognition_threshold
    )
    total_users = await store.db.users.count_documents({})
    total_events = await store.db.events.count_documents({})
    known_events = await store.db.events.count_documents({"status": "known"})
    unknown_events = await store.db.events.count_documents({"status": "unknown"})
    recent = (
        await store.db.events.find(
            {},
            {
                "_id": 0,
                "event_id": 1,
                "created_at": 1,
                "status": 1,
                "user_id": 1,
                "name": 1,
                "similarity": 1,
                "face_count": 1,
            },
        )
        .sort("created_at", -1)
        .limit(8)
        .to_list()
    )
    since = datetime.now(timezone.utc) - timedelta(days=6)
    daily_cursor = await store.db.events.aggregate(
        [
            {"$match": {"created_at": {"$gte": since}}},
            {
                "$group": {
                    "_id": {
                        "$dateToString": {"format": "%Y-%m-%d", "date": "$created_at"}
                    },
                    "events": {"$sum": 1},
                }
            },
            {"$sort": {"_id": 1}},
        ]
    )
    activity = [
        {"date": row["_id"], "events": row["events"]} async for row in daily_cursor
    ]
    latency_cursor = await store.db.events.aggregate(
        [
            {"$match": {"processing_ms": {"$exists": True}}},
            {"$group": {"_id": None, "average": {"$avg": "$processing_ms"}}},
        ]
    )

    latency = await latency_cursor.to_list(1)
    evaluation: dict[str, object] = {
        "precision": None,
        "recall": None,
        "f1_score": None,
        "confusion_matrix": None,
        "measured_at": None,
        "source": "No labeled test evaluation has been recorded. Live event counts are not accuracy metrics.",
    }
    results_file = (
        Path(__file__).resolve().parents[2] / "data" / "evaluation-results.json"
    )
    if results_file.is_file():
        try:
            report = json.loads(results_file.read_text(encoding="utf-8"))
            evaluation = {
                "precision": report["precision"],
                "recall": report["recall"],
                "f1_score": report["f1_score"],
                "confusion_matrix": report["confusion_matrix"],
                "measured_at": report["measured_at"],
                "source": f"Labeled evaluation · {report['samples']} samples · {report['source']}",
            }
        except (OSError, ValueError, KeyError, TypeError) as exc:
            logger.exception(
                "Could not read the generated evaluation report at %s", results_file
            )
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail="Evaluation report is invalid.",
            ) from exc
    return {
        "total_users": total_users,
        "total_events": total_events,
        "known_events": known_events,
        "unknown_events": unknown_events,
        "recent_activity": recent,
        "activity_by_day": activity,
        "average_latency_ms": round(latency[0]["average"], 2) if latency else None,
        "threshold": threshold,
        "evaluation": evaluation,
    }


@router.put("/analytics/threshold", dependencies=[Depends(require_api_key)])
async def set_threshold(
    payload: ThresholdUpdate,
    request: Request,
) -> dict[str, float]:
    store, _ = get_runtime(request)
    await store.db.settings.update_one(
        {"_id": "recognition_threshold"},
        {"$set": {"value": payload.threshold}},
        upsert=True,
    )
    logger.info("Recognition threshold updated to %.3f", payload.threshold)
    return {"threshold": payload.threshold}


@router.get("/model/info", dependencies=[Depends(require_api_key)])
async def model_info(
    request: Request, settings: Settings = Depends(get_settings)
) -> dict[str, object]:
    detector_ready = (
        request.app.state.model_path / "face_detection_yunet_2023mar.onnx"
    ).is_file()
    embedder_ready = (
        request.app.state.model_path / "face_recognition_sface_2021dec.onnx"
    ).is_file()
    return {
        "architecture": "OpenCV Zoo YuNet face detector + SFace face recognizer",
        "detector": {"name": "YuNet", "pretrained": True, "ready": detector_ready},
        "embedding_model": {
            "name": "SFace",
            "pretrained": True,
            "ready": embedder_ready,
            "embedding_dimensions": 128,
        },
        "database_ready": request.app.state.store is not None,
        "matching": "Cosine similarity over normalized embeddings; per-enrollment samples are compared and the best score is used.",
        "default_threshold": settings.recognition_threshold,
        "weights_directory": str(request.app.state.model_path),
        "dataset": "No dataset is bundled. Users are enrolled only from samples captured with explicit consent.",
        "evaluation_method": "The CLI compares held-out labeled images against separate consented reference images; report identity-level precision, recall, F1, and confusion counts.",
        "limitations": [
            "Lighting, pose, occlusion, camera quality, and demographic variation can affect performance.",
            "A similarity score is not a calibrated probability or proof of identity.",
            "Threshold tuning requires a representative, consented, labeled validation dataset.",
        ],
    }
