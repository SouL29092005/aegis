# Aegis — Consent-Based Face Recognition

Aegis is a full-stack face matching application for explicit-consent enrollment and local demonstrations. It combines a React + TypeScript console, a FastAPI service, OpenCV Zoo pretrained YuNet/SFace models, and MongoDB. Camera video is not recorded; enrollment images are processed transiently into encrypted embeddings.

> **Responsible use:** This project is not for covert identification, surveillance, or identifying people without their informed consent. Face similarity is fallible and is not proof of identity. Use human review for consequential decisions.

## Features

- Dashboard with live database counts, recent event history, daily volume, and measured request latency.
- Live camera preview with explicit start/stop, manual frame scans, optional rate-limited auto scans, bounding boxes, similarity, and unknown-face handling.
- Explicit consent workflow with three-to-eight camera samples; the consent flag, policy version, and timestamp are stored alongside each profile. Duplicate profile IDs and likely duplicate biometric matches are rejected.
- People directory and deletion flow. Deleting a profile removes its embeddings and consent record and scrubs identity associations from retained event metadata.
- Analytics and persistent threshold configuration. Precision/recall/F1/confusion counts remain **not measured** until a labeled evaluation is run.
- Model and privacy explainer with model readiness and limitations.
- API key protected biometric and user operations; encrypted-at-rest embeddings using Fernet.

## Architecture

```text
Browser (React / Vite / TypeScript)
  ├─ explicit camera permission and transient JPEG capture
  ├─ responsive dashboard, enrollment, recognition, users and analytics
  └─ X-API-Key ──────────────────────────────────────────┐
                                                          ▼
FastAPI (/api) ── request validation / CORS / logging ──┬─ MongoDB (PyMongo async)
                                                        │    ├─ user metadata + encrypted embeddings
                                                        │    ├─ consent records
                                                        │    └─ recognition event metadata
                                                        └─ YuNet → face boxes → SFace embeddings
                                                             → cosine matching → threshold → known/unknown
```

### Machine-learning components

- **Face detector:** YuNet, using pretrained [OpenCV Zoo](https://github.com/opencv/opencv_zoo/tree/main/models/face_detection_yunet) ONNX weights and OpenCV `FaceDetectorYN`.
- **Embedding model:** SFace, using pretrained [OpenCV Zoo](https://github.com/opencv/opencv_zoo/tree/main/models/face_recognition_sface) ONNX weights and OpenCV `FaceRecognizerSF`; outputs a normalized 128-dimensional feature vector.
- **Implemented in this project:** image validation/decoding, face pipeline orchestration, embedding encryption, cosine similarity, best-template match, thresholding, event metadata, and the evaluation CLI.
- **Not implemented/claimed:** model training from scratch or a bundled evaluation dataset. The included weights are pretrained. No accuracy number is claimed by default.
- Matching checks the best cosine similarity across a person's enrolled samples. The default cutoff is `0.40`; validate and tune it for the intended camera and population using a consented, labeled dataset. Similarity is not a calibrated probability.

## Requirements

- Python 3.11–3.14 (Python 3.14 is supported by current dependency releases; use Python 3.12 if your platform does not have compatible OpenCV wheels).
- Node.js 20+ and npm.
- MongoDB 7+ locally or a MongoDB-compatible URI.
- Model weights downloaded from OpenCV Zoo (instructions below).

## Quick start (Windows PowerShell)

Run commands in separate terminals as indicated. Project paths are relative to the project root.

### 1. MongoDB

With Docker installed:

```powershell
docker compose up -d mongodb
```

Or install MongoDB Community Server and ensure it listens on `localhost:27017`. `docker-compose.yml` persists the local database in the `aegis-mongo-data` volume. Do not expose a development MongoDB instance to the public internet.

### 2. Backend

```powershell
cd backend
Copy-Item .env.example .env
py -3.12 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
pip install -r requirements.txt
```

Generate secrets and add both values to `backend/.env`:

```powershell
python -c "import secrets; print('API_ACCESS_KEY=' + secrets.token_urlsafe(32))"
python -c "from cryptography.fernet import Fernet; print('BIOMETRIC_ENCRYPTION_KEY=' + Fernet.generate_key().decode())"
```

Keep the encryption key safe and stable: changing it makes existing encrypted embeddings unreadable. Back up the key separately from the database. Do not commit `.env`.

Download model weights and start the API:

```powershell
python -m app.ml.download_models
python -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

Interactive API documentation: <http://localhost:8000/docs>. Health status: <http://localhost:8000/api/health>.

If dependency installation fails on Python 3.14, install Python 3.12 and use `py -3.12` to create the virtual environment. The project does not vendor model weights.

### 3. Frontend

In another terminal from the project root:

```powershell
cd frontend
npm install
npm run dev
```

Open <http://localhost:5173>. Use the key icon in the header to enter the backend `API_ACCESS_KEY`; it is stored in this browser session only. Camera permission is requested only when **Enable camera** is selected. Browser camera access requires `localhost` or HTTPS.

For a remote API, add `VITE_API_BASE_URL=https://your-api-host/api` to `frontend/.env.local` and restart Vite. CORS must explicitly list the frontend origin in backend `FRONTEND_ORIGINS`.

## Environment variables

Copy [`.env.example`](./.env.example) to `backend/.env` (or use `backend/.env.example`).

| Variable | Required | Purpose |
|---|---:|---|
| `APP_ENV` | No | Environment label; defaults to `development`. |
| `API_ACCESS_KEY` | Yes for protected endpoints | Shared API access key; generate a random value. |
| `BIOMETRIC_ENCRYPTION_KEY` | Yes for enrollment and matching | Fernet key used to encrypt embeddings in MongoDB. |
| `MONGODB_URI` | Yes for data operations | MongoDB connection URI; default is local MongoDB. |
| `MONGODB_DATABASE` | No | Database name; defaults to `face_recognition`. |
| `FRONTEND_ORIGINS` | No | Comma-separated explicit origins; wildcard CORS is rejected. |
| `MODEL_DIR` | No | Model-weight directory; defaults to `./models` relative to the backend. |
| `MAX_IMAGE_BYTES` | No | Max encoded/decoded image payload size (5 MiB default). |
| `MAX_IMAGE_DIMENSION` | No | Maximum decoded image width or height (4096 default). |
| `RECOGNITION_THRESHOLD` | No | Initial cosine similarity cutoff in [0, 1], default `0.40`. |
| `CONSENT_VERSION` | No | Consent wording/policy version recorded on enrollment. |
| `LOG_LEVEL` | No | Python log level; defaults to `INFO`. |

`API_ACCESS_KEY` is a local/demo protection mechanism. A shared key delivered to browser clients is visible to those clients. For a real deployment, put the API behind user authentication/authorization (OIDC or an equivalent gateway), HTTPS, rate limits, secure secret management, MongoDB authentication and network restrictions. Restrict who can enroll, recognize, adjust thresholds, or delete profiles. A key alone is not production identity management.

## API overview

All endpoints are under `/api`. `/api/health` is public. Other data and biometric endpoints require the `X-API-Key` header.

| Method | Route | Description |
|---|---|---|
| `GET` | `/api/health` | Database, model, and biometric-operation readiness (no secret values). |
| `POST` | `/api/enrollment` | Enroll 3–8 base64 JPEG/data-URL samples with `user_id`, `name`, and `consent: true`. |
| `GET` | `/api/users?search=...` | Search public user metadata; never returns embeddings. |
| `GET` | `/api/users/{user_id}` | Get a public enrolled profile. |
| `DELETE` | `/api/users/{user_id}` | Delete encrypted templates and consent; scrub event identity. |
| `POST` | `/api/recognition` | Send `{"image":"<base64 JPEG or data URL>"}`; returns boxes and known/unknown matches. |
| `GET` | `/api/recognition/history` | Recognition event metadata; no images or embeddings. |
| `GET` | `/api/analytics` | Live counts, activity, latency, threshold, and actually recorded evaluation metrics. |
| `PUT` | `/api/analytics/threshold` | Update threshold with `{"threshold":0.4}`. |
| `GET` | `/api/model/info` | Model and limitation information. |

FastAPI validates request bodies and publishes an OpenAPI schema at `/docs`. Image payloads have size and dimension limits. Recognition results contain a similarity score only for known matches; unknown faces are labeled explicitly. No source frames are written to disk or stored in MongoDB.

## Evaluation

Run evaluation against a consented, labeled test dataset separate from enrollment captures. Create:

- `reference-manifest.csv`: columns `image_path,user_id`; one or more known reference images per ID.
- `test-manifest.csv`: columns `image_path,expected_user_id`; leave `expected_user_id` blank for an unknown-person sample.

Paths are relative to the relevant CSV file. Keep this data private and obtain consent. Run from `backend`:

```powershell
python -m app.ml.evaluate path\to\test-manifest.csv --references path\to\reference-manifest.csv
```

The CLI calculates identity-level precision, recall, F1, and known/unknown confusion counts using the selected model and threshold. An incorrect accepted identity contributes a false positive and a false negative. By default, it writes `backend/data/evaluation-results.json`, which the Analytics page reads as measured evaluation output. Do not use the test set for threshold tuning and then report it as an unbiased evaluation; use a separate validation set for threshold selection. Event history and recognition counts are not evaluation labels. The API/UI show evaluation metrics as unmeasured unless an evaluation report is available.

Evaluation data must contain only images used with informed consent. No sample dataset is bundled.

## Tests

Backend, from `backend` with the virtual environment active:

```powershell
pytest
```

Frontend, from `frontend`:

```powershell
npm test
npm run build
```

The tests cover cosine matching, invalid image input, embedding encryption round-trips, and a reusable frontend metric component. Model inference and full MongoDB/API integration require downloaded weights and a running MongoDB instance; no fake inference responses are returned.

## Privacy and limitations

- Enrollment requires an explicit consent checkbox and API consent field; consent version and timestamp are stored.
- The backend stores no webcam stills or video. It stores biometric vectors encrypted with Fernet and event metadata without captured imagery.
- User deletion removes the user's stored templates and consent record; recognition history is retained with that user's identity fields removed.
- MongoDB and encryption keys must be access-controlled, backed up appropriately, and protected independently.
- Camera frames and embeddings are sensitive. Use TLS outside localhost, authentication, strict network controls, retention limits, and a documented deletion/consent process before deployment.
- YuNet/SFace can fail under pose, occlusion, lighting, camera, and demographic variation. Similarity thresholds trade false accepts against false rejects; measure on a representative, consented dataset.
- This project is an application foundation, not a certified biometric access-control system. It does not provide legal compliance advice, anti-spoof/liveness detection, fairness certification, or custom model training.
