from pathlib import Path
from threading import Lock

import numpy as np

from app.ml.detection import FaceDetector
from app.ml.embedding import FaceEmbedder


class FacePipeline:
    def __init__(self, model_dir: Path) -> None:
        self.detector = FaceDetector(model_dir / "face_detection_yunet_2023mar.onnx")
        self.embedder = FaceEmbedder(model_dir / "face_recognition_sface_2021dec.onnx")
        self._lock = Lock()

    def extract(self, image: np.ndarray) -> list[tuple[np.ndarray, list[int]]]:
        with self._lock:
            faces = self.detector.detect(image)
            return [(self.embedder.extract(image, face), box) for face, box in faces]
