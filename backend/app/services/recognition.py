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

