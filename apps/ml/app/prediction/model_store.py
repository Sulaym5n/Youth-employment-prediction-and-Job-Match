"""Loads the trained employment-status model and its metadata."""
from __future__ import annotations

import json
import logging
from dataclasses import dataclass
from pathlib import Path

import joblib

log = logging.getLogger(__name__)

MODEL_FILE = "employment_status_model.joblib"
METADATA_FILE = "employment_status_model.json"


@dataclass
class LoadedModel:
    pipeline: object
    metadata: dict

    @property
    def name(self) -> str:
        return self.metadata.get("model_name", "unknown")

    @property
    def version(self) -> str:
        return self.metadata.get("model_version", "unknown")

    def education_group(self, platform_level: str) -> str:
        return self.metadata["platform_education_groups"][platform_level]


class ModelStore:
    def __init__(self, artifact_dir: Path):
        self.artifact_dir = artifact_dir
        self.model: LoadedModel | None = None
        self.load_error: str | None = None

    def load(self) -> None:
        model_path = self.artifact_dir / MODEL_FILE
        meta_path = self.artifact_dir / METADATA_FILE
        if not model_path.exists() or not meta_path.exists():
            self.model = None
            self.load_error = "No trained model found. Run training/train_employment_model.py with the LFS dataset."
            log.warning(self.load_error)
            return
        try:
            self.model = LoadedModel(pipeline=joblib.load(model_path), metadata=json.loads(meta_path.read_text()))
            self.load_error = None
            log.info("Loaded prediction model %s %s", self.model.name, self.model.version)
        except Exception as exc:  # corrupted artifact or incompatible library version
            self.model = None
            self.load_error = f"Failed to load model: {exc}"
            log.exception("Failed to load prediction model")
