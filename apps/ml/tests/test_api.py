from fastapi.testclient import TestClient

from app.main import app

HEADERS = {"X-API-Key": "test-key"}


def test_health_reports_model_state():
    with TestClient(app) as c:
        body = c.get("/health").json()
        assert body["status"] == "ok"
        assert "prediction_model_loaded" in body


def test_matching_requires_api_key():
    with TestClient(app) as c:
        r = c.post("/api/v1/matching/calculate", json={"profile": {"id": "p"}, "vacancies": [{"id": "v", "title": "Driver"}]})
        assert r.status_code == 401


def test_matching_endpoint():
    payload = {
        "profile": {"id": "p", "skills": ["Driving"], "region": "KANIFING", "years_of_experience": 2},
        "vacancies": [{"id": "v", "title": "Delivery Driver", "description": "Deliver goods in Kanifing", "required_skills": ["Driving"], "region": "KANIFING"}],
    }
    with TestClient(app) as c:
        r = c.post("/api/v1/matching/calculate", json=payload, headers=HEADERS)
        assert r.status_code == 200, r.text
        body = r.json()
        assert body["engine_version"]
        assert body["results"][0]["matched_skills"] == ["Driving"]


def test_matching_validates_enums():
    with TestClient(app) as c:
        r = c.post("/api/v1/matching/calculate", json={"profile": {"id": "p", "region": "LAGOS"}, "vacancies": [{"id": "v", "title": "x"}]}, headers=HEADERS)
        assert r.status_code == 422


def test_prediction_without_model_returns_503(tmp_path, monkeypatch):
    from app.prediction.model_store import ModelStore

    with TestClient(app) as c:
        empty = ModelStore(tmp_path)
        empty.load()
        app.state.model_store = empty
        r = c.post("/api/v1/predictions/predict", json={"age": 30, "sex": "FEMALE", "region": "BANJUL", "education_level": "PRIMARY"}, headers=HEADERS)
        assert r.status_code == 503
        assert "not been trained" in r.json()["detail"]


def test_prediction_validates_age():
    with TestClient(app) as c:
        r = c.post("/api/v1/predictions/predict", json={"age": 10, "sex": "FEMALE", "region": "BANJUL", "education_level": "PRIMARY"}, headers=HEADERS)
        assert r.status_code == 422
