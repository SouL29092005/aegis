from pathlib import Path

import cv2
import numpy as np


class FaceEmbedder:
    def __init__(self, model_path: Path) -> None:
        if not model_path.is_file():
            raise FileNotFoundError(f"Face embedding model not found: {model_path}")
        self._recognizer = cv2.FaceRecognizerSF.create(str(model_path), "")

    def extract(self, image: np.ndarray, face: np.ndarray) -> np.ndarray:
        feature = self._recognizer.feature(image, face)
        embedding = np.asarray(feature, dtype=np.float32).reshape(-1)
        norm = float(np.linalg.norm(embedding))
        if not np.isfinite(embedding).all() or norm == 0:
            raise ValueError("The face embedding is invalid.")
        return embedding / norm
