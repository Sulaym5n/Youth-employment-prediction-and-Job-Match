"""FastAPI entry point for the ML service.

Stateless: it never touches the platform database. NestJS remains responsible
for authentication, authorisation, persistence and business rules.
"""
import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI

from app.api.routes import router
from app.api.schemas import HealthResponse
from app.config import get_settings
from app.matching.engine import ENGINE_VERSION
from app.prediction.model_store import ModelStore

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")


@asynccontextmanager
async def lifespan(app: FastAPI):
    store = ModelStore(get_settings().artifact_dir())
    store.load()
    app.state.model_store = store
    yield


app = FastAPI(
    title="Gambia Jobs ML Service",
    version="1.0.0",
    description="Employment-status prediction (2018 Gambia LFS) and profile-to-vacancy matching.",
    lifespan=lifespan,
)
app.include_router(router)


@app.get("/health", response_model=HealthResponse, tags=["health"])
def health() -> HealthResponse:
    store: ModelStore = app.state.model_store
    meta = None
    if store.model:
        m = store.model.metadata
        meta = {"name": m.get("model_name"), "version": m.get("model_version"), "trained_at": m.get("trained_at")}
    return HealthResponse(
        status="ok",
        matching_engine_version=ENGINE_VERSION,
        prediction_model_loaded=store.model is not None,
        prediction_model=meta,
    )
