from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class EnrollmentRequest(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    user_id: str = Field(min_length=2, max_length=64, pattern=r"^[A-Za-z0-9_-]+$")
    name: str = Field(min_length=2, max_length=100)
    consent: bool
    samples: list[str] = Field(min_length=3, max_length=8)


class PublicUser(BaseModel):
    user_id: str
    name: str
    registered_at: datetime
    sample_count: int
    enrollment_status: str = "active"


class FaceMatch(BaseModel):
    box: list[int]
    status: str
    user_id: str | None = None
    name: str | None = None
    similarity: float | None = None


class RecognitionResponse(BaseModel):
    faces: list[FaceMatch]
    processing_ms: float
    event_id: str


class RecognitionEvent(BaseModel):
    event_id: str
    created_at: datetime
    status: str
    user_id: str | None = None
    name: str | None = None
    similarity: float | None = None
    face_count: int


class ThresholdUpdate(BaseModel):
    threshold: float = Field(ge=0.0, le=1.0)


class EvaluationMetrics(BaseModel):
    precision: float | None = None
    recall: float | None = None
    f1_score: float | None = None
    confusion_matrix: dict[str, int] | None = None
    measured_at: datetime | None = None
    source: str


class AnalyticsResponse(BaseModel):
    total_users: int
    total_events: int
    known_events: int
    unknown_events: int
    recent_activity: list[RecognitionEvent]
    activity_by_day: list[dict[str, int | str]]
    average_latency_ms: float | None
    threshold: float
    evaluation: EvaluationMetrics
