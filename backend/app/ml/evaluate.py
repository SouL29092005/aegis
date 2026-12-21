import argparse
import base64
import csv
import json
from datetime import datetime, timezone
from pathlib import Path

import numpy as np

from app.core.config import get_settings
from app.ml.image import decode_image
from app.ml.matching import best_match
from app.ml.pipeline import FacePipeline


def record_outcome(counts: dict[str, int], expected_id: str | None, predicted_id: str | None) -> None:
    if expected_id and predicted_id == expected_id:
        counts["true_known"] += 1
    elif expected_id and predicted_id:
        counts["false_known"] += 1
        counts["false_unknown"] += 1
    elif expected_id:
        counts["false_unknown"] += 1
    elif predicted_id:
        counts["false_known"] += 1
    else:
        counts["true_unknown"] += 1


def calculate_metrics(counts: dict[str, int]) -> tuple[float, float, float]:
    precision_denominator = counts["true_known"] + counts["false_known"]
    recall_denominator = counts["true_known"] + counts["false_unknown"]
    precision = counts["true_known"] / precision_denominator if precision_denominator else 0.0
    recall = counts["true_known"] / recall_denominator if recall_denominator else 0.0
    f1 = 2 * precision * recall / (precision + recall) if precision + recall else 0.0
    return precision, recall, f1


def evaluate_manifest(manifest: Path, references_manifest: Path, model_dir: Path, threshold: float) -> dict[str, object]:
    if not 0 <= threshold <= 1:
        raise ValueError("Threshold must be between 0 and 1.")
    settings = get_settings()
    pipeline = FacePipeline(model_dir)
    counts = {"true_known": 0, "false_known": 0, "false_unknown": 0, "true_unknown": 0}
    reference_embeddings: dict[str, list[np.ndarray]] = {}
    with references_manifest.open(newline="", encoding="utf-8") as file:
        for row in csv.DictReader(file):
            user_id = row["user_id"].strip()
            if not user_id:
                raise ValueError("Reference manifest user_id values must not be empty.")
            image_path = (references_manifest.parent / row["image_path"]).resolve()
            image = decode_image(base64.b64encode(image_path.read_bytes()).decode("ascii"), settings)
            faces = pipeline.extract(image)
            if len(faces) != 1:
                raise ValueError(f"Reference image must contain exactly one detectable face: {image_path}")
            reference_embeddings.setdefault(user_id, []).append(faces[0][0])
    candidates = [(uid, uid, vectors) for uid, vectors in reference_embeddings.items()]
    if not candidates:
        raise ValueError("Reference manifest must include at least one valid, consented reference image.")

    samples = 0
    with manifest.open(newline="", encoding="utf-8") as file:
        for row in csv.DictReader(file):
            image_path = (manifest.parent / row["image_path"]).resolve()
            image = decode_image(base64.b64encode(image_path.read_bytes()).decode("ascii"), settings)
            faces = pipeline.extract(image)
            expected_id = row["expected_user_id"].strip() or None
            samples += 1
            match = best_match(faces[0][0], candidates) if len(faces) == 1 else None
            prediction_is_known = match is not None and match[2] >= threshold
            predicted_id = match[0] if prediction_is_known and match is not None else None

            record_outcome(counts, expected_id, predicted_id)
    if samples == 0:
        raise ValueError("Test manifest contains no evaluation samples.")

    precision, recall, f1 = calculate_metrics(counts)
    return {
        "samples": samples,
        "precision": precision,
        "recall": recall,
        "f1_score": f1,
        "confusion_matrix": counts,
        "threshold": threshold,
        "source": manifest.name,
        "reference_source": references_manifest.name,
        "measured_at": datetime.now(timezone.utc).isoformat(),
    }


def main() -> None:
    parser = argparse.ArgumentParser(description="Evaluate against a labeled, consented image manifest.")
    parser.add_argument("manifest", type=Path, help="CSV columns: image_path,expected_user_id (empty means unknown)")
    parser.add_argument("--references", type=Path, required=True, help="CSV columns: image_path,user_id")
    parser.add_argument("--model-dir", type=Path, default=Path(get_settings().model_dir))
    parser.add_argument("--threshold", type=float, default=get_settings().recognition_threshold)
    parser.add_argument("--output", type=Path, default=Path("data/evaluation-results.json"))
    args = parser.parse_args()
    if not 0 <= args.threshold <= 1:
        parser.error("--threshold must be between 0 and 1.")
    result = evaluate_manifest(args.manifest, args.references, args.model_dir, args.threshold)
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(result, indent=2), encoding="utf-8")
    print(json.dumps(result, indent=2))


if __name__ == "__main__":
    main()
