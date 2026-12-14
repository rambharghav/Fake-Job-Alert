from datetime import datetime
from typing import Any, Dict, List, Literal, Optional
from pydantic import BaseModel, Field, field_validator


class RegisterRequest(BaseModel):
    username: str = Field(..., min_length=3, max_length=60, pattern=r"^[a-zA-Z0-9_.-]+$")
    email: str = Field(..., min_length=5, max_length=190, pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
    password: str = Field(..., min_length=8, max_length=128)


class LoginRequest(BaseModel):
    email: str = Field(..., min_length=5, max_length=190, pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
    password: str = Field(..., min_length=1, max_length=128)


class UserOut(BaseModel):
    id: int
    username: str
    email: str
    role: Literal["user", "admin"]
    created_at: Optional[datetime] = None


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


class ScanRequest(BaseModel):
    job_title: str = Field(..., min_length=2, max_length=200)
    company_name: str = Field("", max_length=200)
    description: str = Field(..., min_length=15, max_length=10000)
    recruiter_email: str = Field("", max_length=200)
    job_url: str = Field("", max_length=500)

    @field_validator("job_title", "company_name", "description", "recruiter_email", "job_url", mode="before")
    @classmethod
    def clean_str(cls, v: Any) -> str:
        if v is None:
            return ""
        return str(v).strip()


class ScanIndicator(BaseModel):
    category: Literal["payment", "claims", "urgency", "email", "url", "community", "external"]
    name: str
    description: str
    severity: Literal["low", "medium", "high"]
    points: int
    evidence: str
    why_it_matters: str


class ScanResponse(BaseModel):
    scan_id: Optional[int] = None
    job_title: str
    company_name: str
    risk_score: int
    risk_level: Literal["LOW", "MEDIUM", "HIGH"]
    indicators: List[ScanIndicator]
    category_scores: Dict[str, int]
    extracted_indicators: Dict[str, Any]
    recommendations: List[str]
    external_lookup: Dict[str, Any]
    disclaimer: str
    created_at: Optional[datetime] = None


class ReportCreateRequest(BaseModel):
    job_title: str = Field("", max_length=200)
    company_name: str = Field(..., min_length=2, max_length=200)
    recruiter_email: str = Field("", max_length=200)
    job_url: str = Field("", max_length=500)
    scam_category: Literal[
        "Upfront Payment / Fee",
        "Fake Offer Letter",
        "Phishing / Credential Theft",
        "Brand Impersonation",
        "Task / Data Entry Scam",
        "Other",
    ]
    report_description: str = Field(..., min_length=20, max_length=5000)
    evidence_description: str = Field("", max_length=2000)

    @field_validator(
        "job_title",
        "company_name",
        "recruiter_email",
        "job_url",
        "report_description",
        "evidence_description",
        mode="before",
    )
    @classmethod
    def strip_text(cls, v: Any) -> str:
        return str(v or "").strip()


class VoteRequest(BaseModel):
    vote_type: Literal["confirm", "dispute"] = "confirm"


class AdminModerationRequest(BaseModel):
    status: Literal["unverified", "under_review", "verified_concern", "rejected"]
    admin_notes: str = Field("", max_length=500)
