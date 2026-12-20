# ML service

FastAPI service that provides **job matching** and **employment-status prediction** to the NestJS API.
It has no database access and is called only by the API. Every `/api/v1` route requires an `X-API-Key`
header.

| Method | Path | Purpose |
|---|---|---|
| GET | `/health` | Liveness, engine version, whether a prediction model is loaded |
| POST | `/api/v1/matching/calculate` | Score one profile against up to 500 vacancies |
| POST | `/api/v1/predictions/predict` | Employment-status estimate (returns 503 if no model is trained) |

Interactive docs: `http://localhost:8001/docs`.

## Running locally

```bash
cd apps/ml
python -m venv .venv && . .venv/bin/activate
pip install -r requirements-dev.txt
cp .env.example .env          # set ML_API_KEY to the backend's ML_SERVICE_API_KEY
uvicorn app.main:app --port 8001 --reload
python -m pytest              # matching, API and training-pipeline tests
```

## Matching engine (`app/matching`)

A transparent, rule-based score combined with TF-IDF text similarity. It is version `tfidf-rules-1.0.0`.

| Component | Weight | How it is computed |
|---|---|---|
| Skills | 0.40 | Required skills count fully and preferred skills count half. Matching handles synonyms, containment ("Microsoft Excel" ≈ "Excel") and token overlap (Jaccard ≥ 0.6). |
| Text | 0.20 | TF-IDF (word 1–2-grams, sublinear TF) cosine similarity between the profile text and the vacancy text, rescaled so that 0.5 cosine counts as a full match |
| Experience | 0.15 | Years compared with the vacancy minimum, with partial credit below it |
| Education | 0.10 | Only applies if the vacancy sets a minimum level. Levels are ordered (none → … → vocational → diploma → … → doctorate). A *preferred* level below the requirement still earns partial credit. A *mandatory* level below the requirement scores 0 on this component only and never excludes anyone. |
| Location | 0.10 | Remote job or same LGA = full; preferred location 0.9; both in Greater Banjul 0.7; willing to relocate 0.6; otherwise 0.2 |
| Category | 0.05 | Vacancy category is among the seeker's preferences |

A component that does not apply is left out and the remaining weights are renormalised. For example,
a vacancy with no education requirement does not penalise anyone. A university degree is never assumed.

The output for each vacancy is the score (0–100), the matched and missing skills, the component
breakdown, a plain-language explanation and the calculation timestamp.

> **The score measures similarity between a profile and a vacancy. It is not a probability of being
> hired. It is shown to employers as decision support and is never used to reject or hide applicants.**

## Employment-status prediction

### Data
The 2018 Gambia Labour Force Survey (GBoS), `LFS_Final.dta`: about 57,799 person records and about 300
variables. **The dataset is not in this repository and was not available when this code was
written.** See [`datasets/README.md`](datasets/README.md).

### Features (no leakage)
The model uses only attributes that a job seeker's profile and the survey both record, and that are
fixed *before* the outcome is observed:

* age (working age, 15 and over)
* sex
* local government area (8 LGAs)
* highest education level, grouped as no formal / primary / secondary / post-secondary non-tertiary / tertiary

It deliberately leaves out anything that describes current activity: hours worked, occupation,
industry, income, job search, the platform's "currently working" flag, and so on. Those variables
are part of the label.

### Variable mapping
Variable names and codes **must** come from the dataset and its codebook. They are not guessed:

```bash
python -m training.explore_lfs datasets/LFS_Final.dta --search age sex lga educ status
cp training/lfs_mapping.example.json training/lfs_mapping.json   # replace every TODO
```

Training refuses to start while any `TODO` placeholder remains.

### Training and evaluation

```bash
python -m training.train_employment_model --dataset datasets/LFS_Final.dta --mapping training/lfs_mapping.json
```

1. Clean the data and keep working-age respondents with a valid target and valid features.
2. Make a stratified 80/20 train/test split. The test split is not touched until the final evaluation.
3. Run a grid search for **Logistic Regression**, **Decision Tree** and **Random Forest** with 5-fold
   stratified cross-validation on the training split only, optimising macro-F1. Class weights are
   balanced, because unemployment is the minority class.
4. Report accuracy, macro and per-class precision, recall and F1, and the confusion matrix for every
   model on the test split, next to a majority-class baseline.
5. Select the model with the best **cross-validated** macro-F1. Selection never uses the test set.
6. Save the model to `app/models/artifacts/` (`employment_model.joblib`, `model_metadata.json`,
   `MODEL_CARD.md`). The service loads it at start-up.

No evaluation numbers are published here because no model has been trained yet. After training,
the real figures are in `MODEL_CARD.md` and `model_metadata.json`, which the script writes.

### Limitations (shown to users)
* The data is from **2018**. Labour-market conditions have changed since then, including COVID-19.
* With only four demographic inputs, the model describes **people with similar characteristics** in
  2018. It does not describe the individual user, and it does not take their skills or effort into
  account.
* If `weight_variable` is mapped, survey person weights are used in fitting and evaluation;
  otherwise results describe the sample, not population-weighted rates. The model card states which.
* Survey-based employment categories (ILO definitions) include informal and own-account work, which
  differs from what users may understand as "having a job".
* Predictions are informational only. They are never used to rank, filter or reject anyone on the platform.
