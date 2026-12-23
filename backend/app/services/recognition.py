from datetime import datetime, timezone
from uuid import uuid4

import numpy as np
from anyio import to_thread

from app.core.crypto import BiometricCipher
from app.database.mongo import MongoStore
from app.ml.matching import accepted_match
from app.ml.pipeline import FacePipeline


async def list_candidates(store: MongoStore, cipher: BiometricCipher) -> list[tuple[str, str, list[np.ndarray]]]:
    candidates = []
    async for user in store.db.users.find({}, {"user_id": 1, "name": 1, "embeddings": 1}):
        candidates.append(
            (
                user["user_id"],
                user["name"],
                [cipher.decrypt(bytes(item)) for item in user["embeddings"]],
            )
        )
    return candidates


async def recognize_image(
    image: np.ndarray,
    pipeline: FacePipeline,
    store: MongoStore,
    cipher: BiometricCipher,
    threshold: float,
) -> tuple[str, list[dict[str, object]]]:
    extracted = await to_thread.run_sync(pipeline.extract, image)
    candidates = await list_candidates(store, cipher)
    face_results: list[dict[str, object]] = []
    for embedding, box in extracted:
        match = accepted_match(embedding, candidates, threshold)
        if match is not None:
            face_results.append(
                {"box": box, "status": "known", "user_id": match[0], "name": match[1], "similarity": round(match[2], 4)}
            )
        else:
            face_results.append({"box": box, "status": "unknown", "user_id": None, "name": None, "similarity": None})

    event_id = str(uuid4())
    now = datetime.now(timezone.utc)
    for face in face_results:
        await store.db.events.insert_one(
            {
                "event_id": event_id,
                "created_at": now,
                "status": face["status"],
                "user_id": face["user_id"],
                "name": face["name"],
                "similarity": face["similarity"],
                "face_count": len(face_results),
            }
        )
    return event_id, face_results
