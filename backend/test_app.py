import unittest
from unittest.mock import patch

import requests
from fastapi import HTTPException

import auth
import fraud_engine
import main
import report_service


class FraudEngineTests(unittest.TestCase):
    def test_legitimate_job_is_low_risk(self):
        res = fraud_engine.analyze_job_posting(
            job_title="Backend Engineer",
            company_name="Razorpay",
            description="2+ years experience in Python, FastAPI, and MySQL. Includes coding test and technical interviews.",
            recruiter_email="careers@razorpay.com",
            job_url="https://razorpay.com/jobs/",
        )
        self.assertEqual(res["risk_level"], "LOW")
        self.assertLess(res["risk_score"], 25)
        self.assertIn("Heuristic Risk Assessment", res["disclaimer"])

    def test_weak_signals_alone_do_not_prove_fraud(self):
        res = fraud_engine.analyze_job_posting(
            job_title="Operations Intern",
            company_name="Local Studio",
            description="Apply via our link. Two interview rounds will be scheduled.",
            recruiter_email="studio.hr@gmail.com",
            job_url="http://bit.ly/studio-apply",
        )
        self.assertEqual(res["risk_level"], "LOW")
        self.assertLess(res["risk_score"], 25)

    def test_medium_risk_combination(self):
        res = fraud_engine.analyze_job_posting(
            job_title="Remote Operations Associate",
            company_name="BrightPath Digital",
            description="Urgent hiring! Apply immediately as limited vacancies remain. Send your Aadhaar card for onboarding.",
            recruiter_email="brightpath.hr@outlook.com",
            job_url="http://bit.ly/brightpath-apply",
        )
        self.assertEqual(res["risk_level"], "MEDIUM")
        self.assertGreaterEqual(res["risk_score"], 25)
        self.assertLess(res["risk_score"], 60)

    def test_high_risk_payment_and_impersonation(self):
        res = fraud_engine.analyze_job_posting(
            job_title="Junior Software Engineer",
            company_name="TCS Careers Portal",
            description=(
                "Selected without interview! Direct joining. Urgent hiring today only. "
                "Pay refundable registration fee and security deposit of Rs 2500 via UPI hrverify@okaxis."
            ),
            recruiter_email="hr.tcsportal@gmail.com",
            job_url="https://tcs-careers-portal.xyz/offer",
        )
        self.assertEqual(res["risk_level"], "HIGH")
        self.assertGreaterEqual(res["risk_score"], 60)
        self.assertLessEqual(res["risk_score"], 100)
        self.assertLessEqual(res["category_scores"]["payment"], fraud_engine.SCORING_CONFIG["category_caps"]["payment"])

    def test_payment_plus_brand_impersonation_scores_high_without_saturating(self):
        res = fraud_engine.analyze_job_posting(
            job_title="Associate Engineer",
            company_name="Infosys",
            description="Direct joining! Pay Rs 1,999 registration fee to confirm your onboarding slot.",
            recruiter_email="infosys.hrdesk@gmail.com",
            job_url="",
        )
        self.assertEqual(res["risk_level"], "HIGH")
        self.assertGreaterEqual(res["risk_score"], 60)
        self.assertLess(res["risk_score"], 95)

    def test_virustotal_graceful_fallback_on_429_and_timeout(self):
        with patch.dict("os.environ", {"VT_API_KEY": "dummy-key"}):
            with patch("fraud_engine.requests.get") as mock_get:
                mock_get.return_value.status_code = 429
                vt_rate = fraud_engine.lookup_virustotal_domain("example.com")
                self.assertEqual(vt_rate["status"], "rate_limited")

                mock_get.side_effect = requests.Timeout("timed out")
                vt_timeout = fraud_engine.lookup_virustotal_domain("example.com")
                self.assertEqual(vt_timeout["status"], "unreachable")


class AuthAndReportHelperTests(unittest.TestCase):
    def test_password_hashing_and_jwt_rbac(self):
        pw_hash = auth.hash_password("SecurePass#2026")
        self.assertNotEqual(pw_hash, "SecurePass#2026")
        self.assertTrue(auth.verify_password("SecurePass#2026", pw_hash))
        self.assertFalse(auth.verify_password("WrongPass", pw_hash))

        token = auth.create_access_token(7, "analyst", "analyst@test.local", "user")
        decoded = auth.decode_access_token(token)
        self.assertEqual(decoded["role"], "user")

        with self.assertRaises(HTTPException) as ctx:
            auth.require_admin({"id": 7, "role": "user"})
        self.assertEqual(ctx.exception.status_code, 403)

        login_req = main.LoginRequest(email="admin@fakejobalert.local", password="StrongPassword!1")
        self.assertEqual(login_req.email, "admin@fakejobalert.local")

    def test_report_service_sanitization_helpers(self):
        self.assertEqual(report_service.normalize_company_name("Acme Tech Pvt. Ltd."), "acme tech")
        self.assertEqual(report_service.mask_email("recruiter@example.com"), "re*****@example.com")
        self.assertEqual(report_service.extract_domain_safe("https://www.sub.example.com/jobs"), "sub.example.com")

    def test_fastapi_routes_registered(self):
        paths = {route.path for route in main.app.routes}
        expected = {
            "/api/health",
            "/api/auth/register",
            "/api/auth/login",
            "/api/auth/me",
            "/api/scan",
            "/api/scans",
            "/api/scans/{scan_id}",
            "/api/reports",
            "/api/reports/{report_id}",
            "/api/reports/{report_id}/vote",
            "/api/community/stats",
            "/api/companies",
            "/api/companies/{company_id}",
            "/api/admin/reports",
            "/api/admin/reports/{report_id}",
            "/api/admin/audit-logs",
        }
        self.assertTrue(expected.issubset(paths))


if __name__ == "__main__":
    unittest.main(verbosity=2)
