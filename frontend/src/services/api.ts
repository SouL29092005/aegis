import type {
  Analytics,
  ModelInfo,
  RecognitionEvent,
  RecognitionResult,
  User,
} from "../types/api";

const API_BASE =
  import.meta.env.VITE_API_BASE_URL ?? "http://localhost:8000/api";

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const apiKey = sessionStorage.getItem("aegis-api-key");
  const headers = new Headers(init.headers);
  if (apiKey) headers.set("X-API-Key", apiKey);
  if (init.body && !(init.body instanceof FormData))
    headers.set("Content-Type", "application/json");
  const response = await fetch(`${API_BASE}${path}`, { ...init, headers });
  if (!response.ok) {
    let message = `Request failed (${response.status})`;
    try {
      const body = (await response.json()) as { detail?: string };
      message = body.detail ?? message;
    } catch {
      // Keep the HTTP status message when the server does not return JSON.
    }
    throw new Error(message);
  }
  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}

export const api = {
  health: () =>
    request<{
      status: string;
      database: boolean;
      models: boolean;
      biometric_operations: boolean;
    }>("/health"),
  users: (search = "") =>
    request<User[]>(
      `/users${search ? `?search=${encodeURIComponent(search)}` : ""}`,
    ),
  user: (id: string) => request<User>(`/users/${encodeURIComponent(id)}`),
  enroll: (input: {
    user_id: string;
    name: string;
    consent: boolean;
    samples: string[];
  }) =>
    request<User>("/enrollment", {
      method: "POST",
      body: JSON.stringify(input),
    }),
  deleteUser: (id: string) =>
    request<void>(`/users/${encodeURIComponent(id)}`, { method: "DELETE" }),
  recognize: (image: string) =>
    request<RecognitionResult>("/recognition", {
      method: "POST",
      body: JSON.stringify({ image }),
    }),
  history: () => request<RecognitionEvent[]>("/recognition/history"),
  analytics: () => request<Analytics>("/analytics"),
  updateThreshold: (threshold: number) =>
    request<{ threshold: number }>("/analytics/threshold", {
      method: "PUT",
      body: JSON.stringify({ threshold }),
    }),
  modelInfo: () => request<ModelInfo>("/model/info"),
};

export function setApiKey(value: string) {
  sessionStorage.setItem("aegis-api-key", value);
}
