from fastapi import APIRouter, Depends, HTTPException, Request, status

from app.api.schemas import MatchRequest, MatchResponse, PredictionRequest, PredictionResponse
from app.api.security import require_api_key
from app.matching.engine import ENGINE_VERSION, calculate_matches
from app.prediction.service import ModelNotAvailable, predict

router = APIRouter(prefix="/api/v1", dependencies=[Depends(require_api_key)])


@router.post("/matching/calculate", response_model=MatchResponse, tags=["matching"])
def calculate(req: MatchRequest) -> MatchResponse:
    """Scores one profile against up to 500 vacancies.

    The score (0-100) measures profile-to-vacancy similarity. It is not a
    probability of being hired and must not be used to reject applicants.
    """
    return MatchResponse(engine_version=ENGINE_VERSION, results=calculate_matches(req.profile, req.vacancies))


@router.post("/predictions/predict", response_model=PredictionResponse, tags=["prediction"])
def predict_status(req: PredictionRequest, request: Request) -> PredictionResponse:
    store = request.app.state.model_store
    try:
        return predict(store.model, req)
    except ModelNotAvailable as exc:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)) from exc
