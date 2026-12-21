from pathlib import Path

import cv2
import numpy as np


class FaceDetector:
    def __init__(self, model_path: Path) -> None:
        if not model_path.is_file():
            raise FileNotFoundError(f"Face detector model not found: {model_path}")
        self._detector = cv2.FaceDetectorYN.create(str(model_path), "", (320, 320), 0.85, 0.3, 5000)

    def detect(self, image: np.ndarray) -> list[tuple[np.ndarray, list[int]]]:
        height, width = image.shape[:2]
        self._detector.setInputSize((width, height))
        _, faces = self._detector.detect(image)
        if faces is None:
            return []
        results: list[tuple[np.ndarray, list[int]]] = []
        for face in faces:
            x, y, box_width, box_height = face[:4].astype(int).tolist()
            x1, y1 = max(0, x), max(0, y)
            x2, y2 = min(width, x + box_width), min(height, y + box_height)
            if x2 > x1 and y2 > y1:
                results.append((face, [x1, y1, x2 - x1, y2 - y1]))
        return results
