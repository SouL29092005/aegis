import numpy as np


def cosine_similarity(left: np.ndarray, right: np.ndarray) -> float:
    left = np.asarray(left, dtype=np.float32).reshape(-1)
    right = np.asarray(right, dtype=np.float32).reshape(-1)
    if left.shape != right.shape or left.size == 0:
        raise ValueError("Embeddings must be non-empty vectors of equal length.")
    denominator = float(np.linalg.norm(left) * np.linalg.norm(right))
    if denominator == 0 or not np.isfinite(denominator):
        raise ValueError("Embeddings must have a finite, non-zero norm.")
    return float(np.clip(np.dot(left, right) / denominator, -1.0, 1.0))


def best_match(
    query: np.ndarray,
    candidates: list[tuple[str, str, list[np.ndarray]]],
) -> tuple[str, str, float] | None:
    winner: tuple[str, str, float] | None = None
    for user_id, name, embeddings in candidates:
        score = max((cosine_similarity(query, item) for item in embeddings), default=-1.0)
        if winner is None or score > winner[2]:
            winner = (user_id, name, score)
    return winner


def accepted_match(
    query: np.ndarray,
    candidates: list[tuple[str, str, list[np.ndarray]]],
    threshold: float,
) -> tuple[str, str, float] | None:
    match = best_match(query, candidates)
    if match is None or match[2] < threshold:
        return None
    return match
