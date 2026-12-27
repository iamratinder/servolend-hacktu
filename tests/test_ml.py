import os
import unittest
from unittest.mock import patch

import httpx

from api.ml import app


LOAN = {
    "age": 30, "income": 60000, "employment_len": 4, "loan_amnt": 12000,
    "loan_int_rate": 9, "loan_percent_income": 0.2, "cred_hist_len": 6,
    "ownership": "RENT", "loan_intent": "PERSONAL",
}


@patch.dict(os.environ, {"ML_SERVICE_TOKEN": "unit-test", "VERCEL": "1"})
class MLTests(unittest.IsolatedAsyncioTestCase):
    async def call(self, path, body, auth=True):
        headers = {"authorization": "Bearer unit-test", "x-vercel-oidc-token": "mock"} if auth else {}
        transport = httpx.ASGITransport(app=app)
        async with httpx.AsyncClient(transport=transport, base_url="https://test") as client:
            return await client.post("/api/ml/" + path, json=body, headers=headers)

    async def test_private_endpoints(self):
        for path in ("predict", "analyse"):
            self.assertEqual((await self.call(path, LOAN, auth=False)).status_code, 401)
        self.assertEqual((await self.call("predict", {})).status_code, 422)

    async def test_matches_render_synthetic_baselines(self):
        second = dict(LOAN, age=42, income=84000, employment_len=7, loan_amnt=25000,
                      loan_int_rate=13, loan_percent_income=0.30, cred_hist_len=12,
                      ownership="OWN", loan_intent="EDUCATION")
        for loan, expected in [(LOAN, 0.9711001515388489), (second, 0.9954625964164734)]:
            response = await self.call("predict", loan)
            self.assertEqual(response.status_code, 200)
            result = response.json()
            self.assertAlmostEqual(result["prob_eligible"], expected, places=6)
            self.assertAlmostEqual(result["prob_not_eligible"], 1 - expected, places=6)

    @patch("api.ml.httpx.post")
    async def test_analysis_format_and_minimal_payload(self, gateway):
        gateway.return_value.json.return_value = {"choices": [{"message": {
            "content": '{"points":[{"title":"Budget","description":"Check expenses."}]}'
        }}]}
        result = await self.call("analyse", dict(LOAN, name="Applicant X", creditScore="740"))
        self.assertEqual(result.json(), {"message": "1. Budget: Check expenses."})
        self.assertNotIn("Applicant X", str(gateway.call_args.kwargs["json"]))
        self.assertEqual(gateway.call_args.kwargs["headers"]["Authorization"], "Bearer mock")
        gateway.return_value.json.return_value = {"choices": []}
        self.assertEqual((await self.call("analyse", LOAN)).status_code, 502)

    @patch("api.ml.httpx.post")
    async def test_gateway_denial_does_not_disable_prediction(self, gateway):
        gateway.return_value = httpx.Response(403, request=httpx.Request("POST", "https://test"))
        result = await self.call("analyse", dict(LOAN, creditScore=""))
        self.assertEqual(result.status_code, 503)
        self.assertEqual((await self.call("predict", LOAN)).status_code, 200)
