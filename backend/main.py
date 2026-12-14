import json
import logging
import os
import time
from collections import defaultdict, deque
from contextlib import asynccontextmanager
from typing import Optional

from fastapi import Depends, FastAPI, HTTPException, Query, Request, status
from fastapi.middleware.cors import CORSMiddleware
from mysql.connector import Error as MySQLError

from auth import create_access_token, get_current_user, get_optional_user, hash_password, require_admin, verify_password
from database import check_mysql_health, get_db, initialize_database
from fraud_engine import analyze_job_posting
from models import (
    AdminModerationRequest,
    LoginRequest,
    RegisterRequest,
    ReportCreateRequest,
    ScanRequest,
    ScanResponse,
    TokenResponse,
    UserOut,
    VoteRequest,
)
from report_service import (
    check_duplicate_report,
    create_scam_report,
    extract_domain_safe,
    find_company_intelligence,
    get_community_stats,
    get_report_by_id,
    list_public_reports,
    mask_email,
    sync_company_intelligence,
)

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("fakejob_alert")

RATE_LIMIT_SCAN = int(os.getenv("RATE_LIMIT_SCAN_PER_MIN", "30"))
RATE_LIMIT_REPORT = int(os.getenv("RATE_LIMIT_REPORT_PER_MIN", "15"))
_rate_buckets: dict[str, deque] = defaultdict(deque)


def _enforce_rate_limit(request: Request, bucket_name: str, max_per_min: int) -> None:
    client_ip = request.client.host if request.client else "unknown"
    key = f"{bucket_name}:{client_ip}"
    now = time.time()
    q = _rate_buckets[key]
    while q and now - q[0] > 60:
        q.popleft()
    if len(q) >= max_per_min:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many requests. Please wait a minute before trying again.",
        )
    q.append(now)


@asynccontextmanager
async def lifespan(app: FastAPI):
    try:
        initialize_database()
        logger.info("MySQL database 'fakejob_alert' initialized successfully.")
    except MySQLError as exc:
        logger.error("MySQL initialization failed: %s", exc.msg)
    yield


app = FastAPI(
    title="FakeJob Alert API",
    description="AI-Assisted Recruitment Fraud Detection & Community Reporting Platform",
    version="1.0.0",
    lifespan=lifespan,
)

cors_origins = [
    origin.strip()
    for origin in os.getenv("CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173").split(",")
    if origin.strip()
]
app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)


# -------------------- HEALTH --------------------
@app.get("/")
def root():
    return {
        "name": "FakeJob Alert API",
        "docs": "/docs",
        "health": "/api/health",
    }


@app.get("/api/health")
def health():
    db_ok, db_state = check_mysql_health()
    return {
        "status": "ok" if db_ok else "degraded",
        "service": "FakeJob Alert API",
        "database": db_state,
    }


# -------------------- AUTH --------------------
@app.post("/api/auth/register", response_model=TokenResponse, status_code=201)
def register(payload: RegisterRequest, conn=Depends(get_db)):
    cursor = conn.cursor(dictionary=True)
    try:
        cursor.execute(
            "SELECT id FROM users WHERE email = %s OR username = %s LIMIT 1",
            (payload.email.lower(), payload.username),
        )
        if cursor.fetchone():
            raise HTTPException(status_code=409, detail="Username or email is already registered.")

        pw_hash = hash_password(payload.password)
        cursor.execute(
            "INSERT INTO users (username, email, password_hash, role) VALUES (%s, %s, %s, 'user')",
            (payload.username, payload.email.lower(), pw_hash),
        )
        user_id = cursor.lastrowid
        conn.commit()

        cursor.execute(
            "SELECT id, username, email, role, created_at FROM users WHERE id = %s",
            (user_id,),
        )
        user = cursor.fetchone()
    finally:
        cursor.close()

    token = create_access_token(user["id"], user["username"], user["email"], user["role"])
    return TokenResponse(access_token=token, user=UserOut(**user))


@app.post("/api/auth/login", response_model=TokenResponse)
def login(payload: LoginRequest, conn=Depends(get_db)):
    cursor = conn.cursor(dictionary=True)
    try:
        cursor.execute(
            "SELECT id, username, email, password_hash, role, created_at FROM users WHERE email = %s LIMIT 1",
            (payload.email.lower(),),
        )
        user = cursor.fetchone()
    finally:
        cursor.close()

    if not user or not verify_password(payload.password, user["password_hash"]):
        raise HTTPException(status_code=401, detail="Invalid email or password.")

    token = create_access_token(user["id"], user["username"], user["email"], user["role"])
    safe_user = {k: user[k] for k in ("id", "username", "email", "role", "created_at")}
    return TokenResponse(access_token=token, user=UserOut(**safe_user))


@app.get("/api/auth/me", response_model=UserOut)
def get_me(user: dict = Depends(get_current_user)):
    return UserOut(**user)


# -------------------- JOB SCANNING --------------------
@app.post("/api/scan", response_model=ScanResponse)
def scan_job(request: Request, payload: ScanRequest, conn=Depends(get_db)):
    _enforce_rate_limit(request, "scan", RATE_LIMIT_SCAN)

    domain = extract_domain_safe(payload.job_url, payload.recruiter_email)
    intel = find_company_intelligence(conn, payload.company_name, domain)

    result = analyze_job_posting(
        job_title=payload.job_title,
        company_name=payload.company_name,
        description=payload.description,
        recruiter_email=payload.recruiter_email,
        job_url=payload.job_url,
        community_intel=intel,
    )

    cursor = conn.cursor(dictionary=True)
    try:
        cursor.execute(
            """
            INSERT INTO job_scans
                (job_title, company, description, recruiter_email, job_url, risk_score, risk_level, scan_result_json)
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s)
            """,
            (
                payload.job_title,
                payload.company_name,
                payload.description,
                payload.recruiter_email,
                payload.job_url,
                result["risk_score"],
                result["risk_level"],
                json.dumps(result),
            ),
        )
        scan_id = cursor.lastrowid
        conn.commit()
        cursor.execute("SELECT created_at FROM job_scans WHERE id = %s", (scan_id,))
        row = cursor.fetchone()
    finally:
        cursor.close()

    return ScanResponse(
        scan_id=scan_id,
        job_title=payload.job_title,
        company_name=payload.company_name or "Unspecified",
        created_at=row["created_at"] if row else None,
        **result,
    )


@app.get("/api/scans")
def list_scans(
    page: int = Query(1, ge=1),
    page_size: int = Query(10, ge=1, le=50),
    risk_level: Optional[str] = Query(None),
    conn=Depends(get_db),
):
    where_sql = "1=1"
    params = []
    if risk_level in {"LOW", "MEDIUM", "HIGH"}:
        where_sql = "risk_level = %s"
        params.append(risk_level)

    offset = (page - 1) * page_size
    cursor = conn.cursor(dictionary=True)
    try:
        cursor.execute(f"SELECT COUNT(*) AS total FROM job_scans WHERE {where_sql}", tuple(params))
        total = int((cursor.fetchone() or {}).get("total") or 0)

        cursor.execute(
            f"""
            SELECT id, job_title, company, risk_score, risk_level, created_at
            FROM job_scans
            WHERE {where_sql}
            ORDER BY created_at DESC
            LIMIT %s OFFSET %s
            """,
            tuple(params + [page_size, offset]),
        )
        items = cursor.fetchall()
        return {"items": items, "total": total, "page": page, "page_size": page_size}
    finally:
        cursor.close()


@app.get("/api/scans/{scan_id}")
def get_scan(scan_id: int, conn=Depends(get_db)):
    cursor = conn.cursor(dictionary=True)
    try:
        cursor.execute(
            """
            SELECT id, job_title, company, description, recruiter_email, job_url,
                   risk_score, risk_level, scan_result_json, created_at
            FROM job_scans
            WHERE id = %s
            LIMIT 1
            """,
            (scan_id,),
        )
        row = cursor.fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Scan record not found.")
        parsed_result = json.loads(row["scan_result_json"]) if isinstance(row["scan_result_json"], str) else row["scan_result_json"]
        return {
            "scan_id": row["id"],
            "job_title": row["job_title"],
            "company_name": row["company"] or "Unspecified",
            "description": row["description"],
            "recruiter_email": mask_email(row["recruiter_email"]),
            "job_url": row["job_url"],
            "created_at": row["created_at"],
            **parsed_result,
        }
    finally:
        cursor.close()


# -------------------- COMMUNITY REPORTS --------------------
@app.post("/api/reports", status_code=201)
def submit_report(
    request: Request,
    payload: ReportCreateRequest,
    user: Optional[dict] = Depends(get_optional_user),
    conn=Depends(get_db),
):
    _enforce_rate_limit(request, "report", RATE_LIMIT_REPORT)

    if check_duplicate_report(conn, payload.company_name, payload.scam_category, payload.report_description):
        raise HTTPException(
            status_code=409,
            detail="A very similar report for this company and category was recently submitted.",
        )

    report = create_scam_report(conn, payload.model_dump(), user["id"] if user else None)
    return report


@app.get("/api/reports")
def get_reports(
    q: str = Query("", max_length=120),
    category: str = Query("all"),
    status_filter: str = Query("all", alias="status"),
    page: int = Query(1, ge=1),
    page_size: int = Query(10, ge=1, le=50),
    conn=Depends(get_db),
):
    items, total = list_public_reports(conn, search=q, category=category, status_filter=status_filter, page=page, page_size=page_size)
    return {"items": items, "total": total, "page": page, "page_size": page_size}


@app.get("/api/reports/{report_id}")
def get_report(report_id: int, conn=Depends(get_db)):
    row = get_report_by_id(conn, report_id, mask_pii=True)
    if not row:
        raise HTTPException(status_code=404, detail="Report not found.")
    return row


@app.post("/api/reports/{report_id}/vote")
def vote_on_report(
    report_id: int,
    payload: VoteRequest,
    user: dict = Depends(get_current_user),
    conn=Depends(get_db),
):
    report = get_report_by_id(conn, report_id, mask_pii=True)
    if not report:
        raise HTTPException(status_code=404, detail="Report not found.")

    cursor = conn.cursor()
    try:
        cursor.execute(
            "INSERT INTO report_votes (report_id, user_id, vote_type) VALUES (%s, %s, %s)",
            (report_id, user["id"], payload.vote_type),
        )
        conn.commit()
    except MySQLError as exc:
        if exc.errno == 1062:
            raise HTTPException(status_code=409, detail="You have already voted on this report.")
        raise
    finally:
        cursor.close()

    return get_report_by_id(conn, report_id, mask_pii=True)


# -------------------- COMMUNITY STATS & COMPANIES --------------------
@app.get("/api/community/stats")
def community_stats(conn=Depends(get_db)):
    return get_community_stats(conn)


@app.get("/api/companies")
def list_companies(
    q: str = Query("", max_length=120),
    status_filter: str = Query("all", alias="status"),
    page: int = Query(1, ge=1),
    page_size: int = Query(12, ge=1, le=50),
    conn=Depends(get_db),
):
    where_clauses = ["1=1"]
    params = []
    if q.strip():
        term = f"%{q.strip()}%"
        where_clauses.append("(company_name LIKE %s OR domain LIKE %s)")
        params.extend([term, term])
    if status_filter and status_filter != "all":
        where_clauses.append("risk_status = %s")
        params.append(status_filter)

    where_sql = " AND ".join(where_clauses)
    offset = (page - 1) * page_size
    cursor = conn.cursor(dictionary=True)
    try:
        cursor.execute(f"SELECT COUNT(*) AS total FROM company_intelligence WHERE {where_sql}", tuple(params))
        total = int((cursor.fetchone() or {}).get("total") or 0)
        cursor.execute(
            f"""
            SELECT id, company_name, normalized_company_name, domain, report_count, confirmed_reports, risk_status, updated_at
            FROM company_intelligence
            WHERE {where_sql}
            ORDER BY confirmed_reports DESC, report_count DESC, updated_at DESC
            LIMIT %s OFFSET %s
            """,
            tuple(params + [page_size, offset]),
        )
        items = cursor.fetchall()
        return {"items": items, "total": total, "page": page, "page_size": page_size}
    finally:
        cursor.close()


@app.get("/api/companies/{company_id}")
def get_company_detail(company_id: int, conn=Depends(get_db)):
    cursor = conn.cursor(dictionary=True)
    try:
        cursor.execute("SELECT * FROM company_intelligence WHERE id = %s LIMIT 1", (company_id,))
        company = cursor.fetchone()
        if not company:
            raise HTTPException(status_code=404, detail="Company record not found.")

        cursor.execute(
            """
            SELECT r.id, r.job_title, r.company_name, r.recruiter_email, r.job_url, r.domain,
                   r.report_description, r.scam_category, r.evidence_description, r.status, r.created_at
            FROM scam_reports r
            WHERE r.normalized_company_name = %s
            ORDER BY r.created_at DESC
            """,
            (company["normalized_company_name"],),
        )
        reports = cursor.fetchall()
        for r in reports:
            r["recruiter_email"] = mask_email(r.get("recruiter_email", ""))

        return {"company": company, "reports": reports}
    finally:
        cursor.close()


# -------------------- ADMIN MODERATION --------------------
@app.get("/api/admin/reports")
def admin_list_reports(
    status_filter: str = Query("all", alias="status"),
    admin_user: dict = Depends(require_admin),
    conn=Depends(get_db),
):
    where_sql = "1=1"
    params = []
    if status_filter and status_filter != "all":
        where_sql = "r.status = %s"
        params.append(status_filter)

    cursor = conn.cursor(dictionary=True)
    try:
        cursor.execute(
            f"""
            SELECT r.*,
                   COALESCE(SUM(CASE WHEN v.vote_type = 'confirm' THEN 1 ELSE 0 END), 0) AS confirm_votes,
                   COALESCE(SUM(CASE WHEN v.vote_type = 'dispute' THEN 1 ELSE 0 END), 0) AS dispute_votes
            FROM scam_reports r
            LEFT JOIN report_votes v ON v.report_id = r.id
            WHERE {where_sql}
            GROUP BY r.id
            ORDER BY FIELD(r.status, 'unverified', 'under_review', 'verified_concern', 'rejected'), r.created_at DESC
            """,
            tuple(params),
        )
        rows = cursor.fetchall()
        for row in rows:
            row["confirm_votes"] = int(row["confirm_votes"])
            row["dispute_votes"] = int(row["dispute_votes"])
        return {"items": rows}
    finally:
        cursor.close()


@app.patch("/api/admin/reports/{report_id}")
def admin_moderate_report(
    report_id: int,
    payload: AdminModerationRequest,
    admin_user: dict = Depends(require_admin),
    conn=Depends(get_db),
):
    cursor = conn.cursor(dictionary=True)
    try:
        cursor.execute("SELECT * FROM scam_reports WHERE id = %s LIMIT 1", (report_id,))
        existing = cursor.fetchone()
        if not existing:
            raise HTTPException(status_code=404, detail="Report not found.")

        prev_status = existing["status"]
        cursor.execute(
            """
            UPDATE scam_reports
            SET status = %s, admin_notes = %s, reviewed_by = %s, reviewed_at = NOW()
            WHERE id = %s
            """,
            (payload.status, payload.admin_notes, admin_user["id"], report_id),
        )

        cursor.execute(
            """
            INSERT INTO admin_audit_logs (admin_user_id, report_id, action, previous_status, new_status, notes)
            VALUES (%s, %s, 'moderate_status', %s, %s, %s)
            """,
            (admin_user["id"], report_id, prev_status, payload.status, payload.admin_notes),
        )
        conn.commit()
    finally:
        cursor.close()

    sync_company_intelligence(conn, existing["company_name"], existing.get("domain", ""))
    return get_report_by_id(conn, report_id, mask_pii=False)


@app.get("/api/admin/audit-logs")
def admin_audit_logs(admin_user: dict = Depends(require_admin), conn=Depends(get_db)):
    cursor = conn.cursor(dictionary=True)
    try:
        cursor.execute(
            """
            SELECT a.id, a.report_id, a.action, a.previous_status, a.new_status, a.notes, a.created_at,
                   u.username AS admin_username, r.company_name
            FROM admin_audit_logs a
            JOIN users u ON u.id = a.admin_user_id
            JOIN scam_reports r ON r.id = a.report_id
            ORDER BY a.created_at DESC
            LIMIT 50
            """
        )
        return {"items": cursor.fetchall()}
    finally:
        cursor.close()
