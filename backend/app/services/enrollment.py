from datetime import datetime, timezone

import numpy as np
from anyio import to_thread
from fastapi import HTTPException, status

from app.core.config import Settings
from app.core.crypto import BiometricCipher
from app.database.mongo import MongoStore
from app.ml.image import decode_image
from app.ml.matching import best_match
from app.ml.pipeline import FacePipeline
from app.schemas.api import EnrollmentRequest


async def enroll_user(
    request: EnrollmentRequest,
    settings: Settings,
    store: MongoStore,
    pipeline: FacePipeline,
    cipher: BiometricCipher,
) -> dict[str, object]:
    if not request.consent:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Explicit biometric enrollment consent is required.")
    if await store.db.users.find_one({"user_id": request.user_id}, {"_id": 1}):
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="This user ID is already enrolled.")

    embeddings: list[np.ndarray] = []
    for encoded in request.samples:
        image = decode_image(encoded, settings)
        faces = await to_thread.run_sync(pipeline.extract, image)
        if len(faces) != 1:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Each enrollment sample must contain exactly one detectable face.",
            )
        embeddings.append(faces[0][0])

    existing = await store.db.users.count_documents({})
    if existing:
        from app.services.recognition import list_candidates

        candidates = await list_candidates(store, cipher)
        for embedding in embeddings:
            match = best_match(embedding, candidates)
            if match is not None and match[2] >= settings.duplicate_enrollment_threshold:
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail="A sample appears to match an existing enrollment. Verify consent and identity before retrying.",
                )

    registered_at = datetime.now(timezone.utc)
    await store.db.users.insert_one(
        {
            "user_id": request.user_id,
            "name": request.name,
            "registered_at": registered_at,
            "consent": {"granted": True, "version": settings.consent_version, "recorded_at": registered_at},
            "embeddings": [cipher.encrypt(embedding) for embedding in embeddings],
            "sample_count": len(embeddings),
        }
    )
    return {
        "user_id": request.user_id,
        "name": request.name,
        "registered_at": registered_at,
        "sample_count": len(embeddings),
        "enrollment_status": "active",
    }
