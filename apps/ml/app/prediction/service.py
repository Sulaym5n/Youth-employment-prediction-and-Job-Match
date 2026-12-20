from __future__ import annotations

from app.api.schemas import PredictionRequest, PredictionResponse
from app.preprocessing.features import serving_frame
from app.prediction.model_store import LoadedModel

DISCLAIMER = (
    "This estimate comes from a model trained on the 2018 Gambia Labour Force Survey using only age, sex, "
    "region and education. It reflects patterns among similar people in 2018, not an individual forecast, "
    "and the labour market has changed since then."
)


class ModelNotAvailable(RuntimeError):
    pass


def predict(model: LoadedModel | None, req: PredictionRequest) -> PredictionResponse:
    if model is None:
        raise ModelNotAvailable("The employment prediction model has not been trained yet.")
    group = model.education_group(req.education_level)
    X = serving_frame(req.age, req.sex, req.region, group)
    pipeline = model.pipeline
    proba = pipeline.predict_proba(X)[0]  # type: ignore[attr-defined]
    classes = [str(c) for c in pipeline.classes_]  # type: ignore[attr-defined]
    probabilities = {c: round(float(p), 4) for c, p in zip(classes, proba)}
    predicted = max(probabilities, key=probabilities.get)  # type: ignore[arg-type]
    return PredictionResponse(
        predicted_status=predicted,  # type: ignore[arg-type]
        probabilities=probabilities,
        model_name=model.name,
        model_version=model.version,
        features_used={"age": req.age, "sex": req.sex, "region": req.region, "education_group": group},
        disclaimer=DISCLAIMER,
    )
