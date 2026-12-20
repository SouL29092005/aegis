import json

import numpy as np
from cryptography.fernet import Fernet, InvalidToken

from app.core.config import Settings


class BiometricCipher:
    def __init__(self, settings: Settings) -> None:
        secret = settings.biometric_encryption_key
        if secret is None or not secret.get_secret_value():
            raise RuntimeError("BIOMETRIC_ENCRYPTION_KEY is required for biometric operations.")
        try:
            self._fernet = Fernet(secret.get_secret_value().encode("ascii"))
        except (ValueError, UnicodeEncodeError) as exc:
            raise RuntimeError("BIOMETRIC_ENCRYPTION_KEY must be a valid Fernet key.") from exc

    def encrypt(self, embedding: np.ndarray) -> bytes:
        payload = json.dumps(embedding.astype(float).tolist(), separators=(",", ":")).encode("utf-8")
        return self._fernet.encrypt(payload)

    def decrypt(self, ciphertext: bytes) -> np.ndarray:
        try:
            payload = self._fernet.decrypt(ciphertext)
            return np.asarray(json.loads(payload), dtype=np.float32)
        except (InvalidToken, ValueError, TypeError, json.JSONDecodeError) as exc:
            raise RuntimeError("Stored biometric data failed integrity validation.") from exc
