import logging
from contextlib import asynccontextmanager
from pathlib import Path

import cv2
from fastapi import FastAPI, Request
from fastapi.encoders import jsonable_encoder
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pymongo.errors import PyMongoError

from app.api.routes import router
from app.core.config import get_settings
from app.database.mongo import MongoStore
from app.ml.pipeline import FacePipeline

settings = get_settings()
logging.basicConfig(level=settings.log_level.upper(), format="%(asctime)s %(levelname)s %(name)s %(message)s")
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    model_path = Path(settings.model_dir)
    if not model_path.is_absolute():
        model_path = Path(__file__).resolve().parents[1] / model_path
    app.state.model_path = model_path
    app.state.store = None
    app.state.pipeline = None
    store = MongoStore(settings.mongodb_uri, settings.mongodb_database)
    try:
        await store.connect()
        app.state.store = store
    except PyMongoError:
        logger.exception("MongoDB is unavailable; biometric endpoints will return 503.")
        await store.close()
    try:
        app.state.pipeline = FacePipeline(model_path)
    except (FileNotFoundError, cv2.error) as exc:
        logger.warning("Face models are unavailable at %s: %s", model_path, exc)
    yield
    if app.state.store is not None:
        await app.state.store.close()


app = FastAPI(
    title="Consent-Based Face Recognition API",
    description="Face enrollment and recognition API. Biometric endpoints require an API key and encrypted-at-rest embeddings.",
    version="1.0.0",
    lifespan=lifespan,
)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=False,
    allow_methods=["GET", "POST", "PUT", "DELETE"],
    allow_headers=["Content-Type", "X-API-Key"],
)
app.include_router(router)


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(request: Request, exc: RequestValidationError) -> JSONResponse:
    errors = [
        {key: error[key] for key in ("type", "loc", "msg") if key in error}
        for error in exc.errors()
    ]
    logger.info("Request validation failed for %s", request.url.path)
    return JSONResponse(status_code=422, content={"detail": "Request validation failed.", "errors": jsonable_encoder(errors)})


@app.exception_handler(Exception)
async def unhandled_exception_handler(request: Request, exc: Exception) -> JSONResponse:
    logger.exception("Unhandled request error for %s", request.url.path)
    return JSONResponse(status_code=500, content={"detail": "An unexpected server error occurred."})
