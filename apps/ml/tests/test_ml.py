import os
import unittest
from unittest.mock import patch

import httpx

from main import app


LOAN = {
    "age": 30, "income": 60000, "employment_len": 4, "loan_amnt": 12000,
    "loan_int_rate": 9, "loan_percent_income": 0.2, "cred_hist_len": 6,
    "ownership": "RENT", "loan_intent": "PERSONAL",
}


@patch.dict(os.environ, {"ML_SERVICE_TOKEN": "unit-test"})
class MLTests(unittest.IsolatedAsyncioTestCase):
    async def call(self, path, body, auth=True):
        headers = {"authorization": "Bearer unit-test"} if auth else {}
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

    async def test_web_and_flutter_encode_the_same_intents(self):
        for intent in ("HOME_IMPROVEMENT", "DEBT_CONSOLIDATION"):
            web = await self.call("predict", dict(LOAN, loan_intent=intent))
            mobile = await self.call("predict", dict(LOAN, loan_intent=intent.replace("_", "")))
            self.assertEqual(web.status_code, 200)
            self.assertEqual(web.json(), mobile.json())

    async def test_analysis_uses_local_data_and_matches_reader_format(self):
        result = await self.call("analyse", dict(LOAN, name="Applicant X", creditScore="740"))
        self.assertEqual(result.status_code, 200)
        self.assertEqual(result.json()["source"], "calculator")
        message = result.json()["message"]
        self.assertNotIn("Applicant X", message)
        points = message.split("\n\n")
        self.assertIn("97.1%", points[0])
        self.assertIn("20.0%", points[1])
        self.assertIn("₹1,080.00", points[2])
        self.assertIn("₹5,000.00", points[3])

    async def test_invalid_income_is_not_divided_by(self):
        response = await self.call("analyse", dict(LOAN, income=0))
        self.assertEqual(response.status_code, 422)
