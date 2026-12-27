"""Private Vercel function shared by the prediction and analysis routes."""

import os
import pickle
import secrets
from pathlib import Path
from typing import Literal

import httpx
from fastapi import Depends, FastAPI, HTTPException, Request
from pydantic import BaseModel, ConfigDict, Field, field_validator

MODEL_DIR = Path(__file__).resolve().parents[1] / "model"
GATEWAY = "https://ai-gateway.vercel.sh/v1/chat/completions"

# Only load the two trusted, version-controlled artifacts, once per warm instance.
with (MODEL_DIR / "model.pkl").open("rb") as stream:
    model = pickle.load(stream)
with (MODEL_DIR / "scaler.pkl").open("rb") as stream:
    scaler = pickle.load(stream)
model.set_params(n_jobs=1)


def require_service(request: Request):
    secret = os.getenv("ML_SERVICE_TOKEN")
    if not secret:
        raise HTTPException(503, "Service not configured")
    auth = request.headers.get("authorization", "")
    if not secrets.compare_digest(auth.encode(), f"Bearer {secret}".encode()):
        raise HTTPException(401, "Unauthorized")


app = FastAPI(
    dependencies=[Depends(require_service)],
    docs_url=None, redoc_url=None, openapi_url=None,
)


class Loan(BaseModel):
    model_config = ConfigDict(allow_inf_nan=False)
    age: float
    income: float
    employment_len: float
    loan_amnt: float
    loan_int_rate: float
    loan_percent_income: float
    cred_hist_len: float
    ownership: Literal["MORTGAGE", "OTHER", "OWN", "RENT"]
    loan_intent: Literal[
        "EDUCATION", "MEDICAL", "PERSONAL", "VENTURE", "HOMEIMPROVEMENT",
        "DEBTCONSOLIDATION", "HOME_IMPROVEMENT", "DEBT_CONSOLIDATION",
    ]


class AnalysisInput(Loan):
    creditScore: int | None = None

    @field_validator("creditScore", mode="before")
    @classmethod
    def allow_empty_score(cls, value):
        return None if value == "" else value


class Point(BaseModel):
    title: str = Field(min_length=1, max_length=100)
    description: str = Field(min_length=1, max_length=600)


class Report(BaseModel):
    points: list[Point] = Field(min_length=1, max_length=6)


@app.post("/api/ml/predict")
def predict(data: Loan):
    # Preserve the existing deployed feature order, including its reference
    # categories. Changing the encoding requires a separately validated model.
    numeric = [data.age, data.income, data.employment_len, data.loan_amnt,
               data.loan_int_rate, data.loan_percent_income, data.cred_hist_len]
    features = list((numeric - scaler.mean_) / scaler.scale_)
    features.extend(int(data.ownership == label) for label in ("OTHER", "OWN", "RENT"))
    features.extend(int(data.loan_intent == label) for label in (
        "EDUCATION", "MEDICAL", "PERSONAL", "VENTURE", "HOMEIMPROVEMENT", "DEBTCONSOLIDATION",
    ))
    eligible, ineligible = model.predict_proba([features])[0]
    return {"prob_eligible": float(eligible), "prob_not_eligible": float(ineligible)}


@app.post("/api/ml/analyse")
def analyse(data: AnalysisInput, request: Request):
    # Vercel injects a short-lived workload identity on each invocation.
    token = request.headers.get("x-vercel-oidc-token") if os.getenv("VERCEL") else (
        os.getenv("AI_GATEWAY_API_KEY") or os.getenv("VERCEL_OIDC_TOKEN")
    )
    if not token:
        raise HTTPException(503, "AI Gateway not configured")
    score = predict(data)["prob_eligible"]
    # Do not send personal identifiers, cookies or arbitrary form text to the model.
    prompt = (
        "Give up to six brief, practical observations about this loan application in India. "
        "Use INR. loan_percent_income is a fraction. The score is an unvalidated model "
        "estimate, not an approval or rejection. Do not claim a decision or infer causes "
        "from the score. Reply as JSON: "
        '{"points":[{"title":"Short heading","description":"One concise recommendation"}]}. '
        f"Score: {score:.3f}. Application: {data.model_dump_json(exclude_none=True)}"
    )
    try:
        response = httpx.post(
            GATEWAY,
            headers={"Authorization": f"Bearer {token}"},
            json={
                "model": os.getenv("ANALYSIS_MODEL", "google/gemini-3.1-flash-lite"),
                "messages": [{"role": "user", "content": prompt}],
                "response_format": {"type": "json_object"},
                "max_tokens": 1500,
            },
            timeout=45,
        )
        response.raise_for_status()
        content = response.json()["choices"][0]["message"]["content"]
        report = Report.model_validate_json(content)
    except httpx.HTTPStatusError as error:
        print("AI Gateway HTTP status:", error.response.status_code)
        if error.response.status_code in (401, 402, 403, 429):
            raise HTTPException(503, "Analysis service unavailable") from None
        raise HTTPException(502, "Analysis provider unavailable") from None
    except (httpx.HTTPError, ValueError, KeyError, IndexError, TypeError):
        raise HTTPException(502, "Invalid analysis response") from None

    # Match the existing web client's numbered, blank-line-separated format.
    return {"message": "\n\n".join(
        f"{i}. {point.title}: {point.description}" for i, point in enumerate(report.points, 1)
    )}
