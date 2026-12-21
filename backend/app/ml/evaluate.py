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
