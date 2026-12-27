"""Private inference service used only by the Next.js server."""

import os
import pickle
import secrets
from pathlib import Path
from typing import Literal

from fastapi import Depends, FastAPI, HTTPException, Request
from pydantic import BaseModel, ConfigDict, Field

MODEL_DIR = Path(__file__).resolve().parent / "artifacts"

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
    income: float = Field(gt=0)
    employment_len: float = Field(ge=0)
    loan_amnt: float = Field(gt=0)
    loan_int_rate: float = Field(ge=0, le=100)
    loan_percent_income: float = Field(ge=0)
    cred_hist_len: float = Field(ge=0)
    ownership: Literal["MORTGAGE", "OTHER", "OWN", "RENT"]
    loan_intent: Literal[
        "EDUCATION", "MEDICAL", "PERSONAL", "VENTURE", "HOMEIMPROVEMENT",
        "DEBTCONSOLIDATION", "HOME_IMPROVEMENT", "DEBT_CONSOLIDATION",
    ]


@app.get("/health")
def health():
    # Both artifacts are loaded before the app can serve this authenticated probe.
    return {"status": "ready", "features": model.n_features_in_}


@app.post("/api/ml/predict")
def predict(data: Loan):
    # Preserve the existing deployed feature order, including its reference
    # categories. Changing the encoding requires a separately validated model.
    numeric = [data.age, data.income, data.employment_len, data.loan_amnt,
               data.loan_int_rate, data.loan_percent_income, data.cred_hist_len]
    features = list((numeric - scaler.mean_) / scaler.scale_)
    features.extend(int(data.ownership == label) for label in ("OTHER", "OWN", "RENT"))
    # Web and stored applications use underscores; Flutter sends compact labels.
    intent = data.loan_intent.replace("_", "")
    features.extend(int(intent == label) for label in (
        "EDUCATION", "MEDICAL", "PERSONAL", "VENTURE", "HOMEIMPROVEMENT", "DEBTCONSOLIDATION",
    ))
    eligible, ineligible = model.predict_proba([features])[0]
    return {"prob_eligible": float(eligible), "prob_not_eligible": float(ineligible)}


@app.post("/api/ml/analyse")
def analyse(data: Loan):
    """Use the actual application values without guessing why the model scored it."""
    score = predict(data)["prob_eligible"]
    annual_interest = data.loan_amnt * data.loan_int_rate / 100
    points = [
        ("Estimated eligibility", f"The model score is {score:.1%}. This is not a lender decision or a guaranteed probability of approval."),
        ("Loan relative to income", f"₹{data.loan_amnt:,.0f} is {data.loan_amnt / data.income:.1%} of your annual income of ₹{data.income:,.0f}. This compares the full loan amount, not monthly repayments."),
        ("Interest", f"At {data.loan_int_rate:g}% per year, interest would be ₹{annual_interest:,.2f} on an unchanged balance for one year. Actual costs depend on the repayment schedule and fees."),
        ("Monthly budget", f"Your stated income averages ₹{data.income / 12:,.2f} per month. Compare a lender’s proposed instalment with what remains after existing repayments and essential expenses."),
    ]
    return {
        "source": "calculator",
        "message": "\n\n".join(
            f"{i}. {title}: {description}"
            for i, (title, description) in enumerate(points, start=1)
        ),
    }
