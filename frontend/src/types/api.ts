export interface User {
  user_id: string;
  name: string;
  registered_at: string;
  sample_count: number;
  enrollment_status: string;
}

export interface FaceMatch {
  box: number[];
  status: "known" | "unknown";
  user_id: string | null;
  name: string | null;
  similarity: number | null;
}

export interface RecognitionResult {
  faces: FaceMatch[];
  processing_ms: number;
  event_id: string;
}

export interface RecognitionEvent {
  event_id: string;
  created_at: string;
  status: "known" | "unknown" | "deleted";
  user_id?: string | null;
  name?: string | null;
  similarity?: number | null;
  face_count: number;
}

export interface Analytics {
  total_users: number;
  total_events: number;
  known_events: number;
  unknown_events: number;
  recent_activity: RecognitionEvent[];
  activity_by_day: { date: string; events: number }[];
  average_latency_ms: number | null;
  threshold: number;
  evaluation: {
    precision: number | null;
    recall: number | null;
    f1_score: number | null;
    confusion_matrix: Record<string, number> | null;
    measured_at: string | null;
    source: string;
  };
}

export interface ModelInfo {
  architecture: string;
  database_ready: boolean;
  detector: { name: string; pretrained: boolean; ready: boolean };
  embedding_model: { name: string; pretrained: boolean; ready: boolean; embedding_dimensions: number };
  matching: string;
  default_threshold: number;
  weights_directory: string;
  dataset: string;
  limitations: string[];
}
