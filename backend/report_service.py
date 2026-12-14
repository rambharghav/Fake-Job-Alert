import json
import re
from typing import Any, Dict, List, Optional, Tuple
from urllib.parse import urlparse


def normalize_company_name(name: str) -> str:
    cleaned = re.sub(r"[^a-z0-9\s]", " ", (name or "").lower())
    tokens = [
        t for t in cleaned.split()
        if t not in {"pvt", "ltd", "limited", "private", "inc", "corp", "llc", "llp"}
    ]
    return " ".join(tokens).strip() or (name or "").strip().lower()


def extract_domain_safe(job_url: str = "", recruiter_email: str = "") -> str:
    if job_url:
        raw = job_url.strip()
        if "://" not in raw:
            raw = "https://" + raw
        try:
            host = (urlparse(raw).hostname or "").lower()
            if host.startswith("www."):
                host = host[4:]
            if host:
                return host
        except Exception:
            pass
    if recruiter_email and "@" in recruiter_email:
        return recruiter_email.strip().lower().split("@")[-1]
    return ""


def mask_email(email: str) -> str:
    """Mask personal email local-part before returning in public feeds."""
    if not email or "@" not in email:
        return ""
    local, domain = email.split("@", 1)
    if len(local) <= 2:
        masked_local = local[0] + "*"
    else:
        masked_local = local[:2] + "*" * min(5, len(local) - 2)
    return f"{masked_local}@{domain}"


def find_company_intelligence(conn, company_name: str, domain: str = "") -> Optional[Dict[str, Any]]:
    norm = normalize_company_name(company_name)
    if not norm and not domain:
        return None
    cursor = conn.cursor(dictionary=True)
    try:
        cursor.execute(
            """
            SELECT id, company_name, normalized_company_name, domain, report_count, confirmed_reports, risk_status, updated_at
            FROM company_intelligence
            WHERE normalized_company_name = %s OR (%s <> '' AND domain = %s)
            ORDER BY confirmed_reports DESC, report_count DESC
            LIMIT 1
            """,
            (norm, domain, domain),
        )
        return cursor.fetchone()
    finally:
        cursor.close()


def sync_company_intelligence(conn, company_name: str, domain: str = "") -> None:
    norm = normalize_company_name(company_name)
    if not norm:
        return
    cursor = conn.cursor(dictionary=True)
    try:
        cursor.execute(
            """
            SELECT
                COUNT(*) AS total_count,
                SUM(CASE WHEN status = 'verified_concern' THEN 1 ELSE 0 END) AS verified_count,
                SUM(CASE WHEN status = 'under_review' THEN 1 ELSE 0 END) AS review_count,
                SUM(CASE WHEN status = 'rejected' THEN 1 ELSE 0 END) AS rejected_count
            FROM scam_reports
            WHERE normalized_company_name = %s
            """,
            (norm,),
        )
        counts = cursor.fetchone() or {}
        total = int(counts.get("total_count") or 0)
        verified = int(counts.get("verified_count") or 0)
        under_review = int(counts.get("review_count") or 0)
        rejected = int(counts.get("rejected_count") or 0)

        if verified > 0:
            risk_status = "verified_concern"
        elif under_review > 0:
            risk_status = "under_review"
        elif total > 0 and rejected == total:
            risk_status = "rejected"
        else:
            risk_status = "unverified"

        cursor.execute(
            """
            INSERT INTO company_intelligence
                (company_name, normalized_company_name, domain, report_count, confirmed_reports, risk_status)
            VALUES (%s, %s, %s, %s, %s, %s)
            ON DUPLICATE KEY UPDATE
                company_name = VALUES(company_name),
                domain = IF(VALUES(domain) <> '', VALUES(domain), domain),
                report_count = VALUES(report_count),
                confirmed_reports = VALUES(confirmed_reports),
                risk_status = VALUES(risk_status)
            """,
            (company_name.strip(), norm, domain, total, verified, risk_status),
        )
        conn.commit()
    finally:
        cursor.close()


def check_duplicate_report(conn, company_name: str, scam_category: str, description: str) -> bool:
    norm = normalize_company_name(company_name)
    snippet = description.strip()[:120]
    cursor = conn.cursor()
    try:
        cursor.execute(
            """
            SELECT id FROM scam_reports
            WHERE normalized_company_name = %s
              AND scam_category = %s
              AND LEFT(report_description, 120) = %s
              AND created_at >= (NOW() - INTERVAL 24 HOUR)
            LIMIT 1
            """,
            (norm, scam_category, snippet),
        )
        return cursor.fetchone() is not None
    finally:
        cursor.close()


def create_scam_report(conn, data: Dict[str, Any], reporter_user_id: Optional[int]) -> Dict[str, Any]:
    norm = normalize_company_name(data["company_name"])
    domain = extract_domain_safe(data.get("job_url", ""), data.get("recruiter_email", ""))

    cursor = conn.cursor(dictionary=True)
    try:
        cursor.execute(
            """
            INSERT INTO scam_reports
                (job_title, company_name, normalized_company_name, recruiter_email, job_url, domain,
                 report_description, scam_category, evidence_description, status, reporter_user_id)
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, 'unverified', %s)
            """,
            (
                data.get("job_title", ""),
                data["company_name"],
                norm,
                data.get("recruiter_email", "").lower(),
                data.get("job_url", ""),
                domain,
                data["report_description"],
                data["scam_category"],
                data.get("evidence_description", ""),
                reporter_user_id,
            ),
        )
        report_id = cursor.lastrowid
        conn.commit()
    finally:
        cursor.close()

    sync_company_intelligence(conn, data["company_name"], domain)
    return get_report_by_id(conn, report_id, mask_pii=True)


def list_public_reports(
    conn,
    search: str = "",
    category: str = "",
    status_filter: str = "",
    page: int = 1,
    page_size: int = 10,
) -> Tuple[List[Dict[str, Any]], int]:
    where_clauses = ["1=1"]
    params: List[Any] = []

    if search.strip():
        term = f"%{search.strip()}%"
        where_clauses.append(
            "(r.company_name LIKE %s OR r.job_title LIKE %s OR r.domain LIKE %s OR r.report_description LIKE %s)"
        )
        params.extend([term, term, term, term])

    if category and category != "all":
        where_clauses.append("r.scam_category = %s")
        params.append(category)

    if status_filter and status_filter != "all":
        where_clauses.append("r.status = %s")
        params.append(status_filter)

    where_sql = " AND ".join(where_clauses)
    offset = (page - 1) * page_size

    cursor = conn.cursor(dictionary=True)
    try:
        cursor.execute(f"SELECT COUNT(*) AS total FROM scam_reports r WHERE {where_sql}", tuple(params))
        total = int((cursor.fetchone() or {}).get("total") or 0)

        cursor.execute(
            f"""
            SELECT r.id, r.job_title, r.company_name, r.recruiter_email, r.job_url, r.domain,
                   r.report_description, r.scam_category, r.evidence_description, r.status,
                   r.created_at, r.updated_at,
                   COALESCE(SUM(CASE WHEN v.vote_type = 'confirm' THEN 1 ELSE 0 END), 0) AS confirm_votes,
                   COALESCE(SUM(CASE WHEN v.vote_type = 'dispute' THEN 1 ELSE 0 END), 0) AS dispute_votes
            FROM scam_reports r
            LEFT JOIN report_votes v ON v.report_id = r.id
            WHERE {where_sql}
            GROUP BY r.id
            ORDER BY r.created_at DESC
            LIMIT %s OFFSET %s
            """,
            tuple(params + [page_size, offset]),
        )
        rows = cursor.fetchall()
        for row in rows:
            row["recruiter_email"] = mask_email(row.get("recruiter_email", ""))
            row["confirm_votes"] = int(row["confirm_votes"])
            row["dispute_votes"] = int(row["dispute_votes"])
        return rows, total
    finally:
        cursor.close()


def get_report_by_id(conn, report_id: int, mask_pii: bool = True) -> Optional[Dict[str, Any]]:
    cursor = conn.cursor(dictionary=True)
    try:
        cursor.execute(
            """
            SELECT r.*,
                   COALESCE(SUM(CASE WHEN v.vote_type = 'confirm' THEN 1 ELSE 0 END), 0) AS confirm_votes,
                   COALESCE(SUM(CASE WHEN v.vote_type = 'dispute' THEN 1 ELSE 0 END), 0) AS dispute_votes
            FROM scam_reports r
            LEFT JOIN report_votes v ON v.report_id = r.id
            WHERE r.id = %s
            GROUP BY r.id
            LIMIT 1
            """,
            (report_id,),
        )
        row = cursor.fetchone()
        if not row:
            return None
        if mask_pii:
            row["recruiter_email"] = mask_email(row.get("recruiter_email", ""))
        row["confirm_votes"] = int(row["confirm_votes"])
        row["dispute_votes"] = int(row["dispute_votes"])
        return row
    finally:
        cursor.close()


def get_community_stats(conn) -> Dict[str, Any]:
    cursor = conn.cursor(dictionary=True)
    try:
        cursor.execute(
            """
            SELECT
                COUNT(*) AS total_reports,
                SUM(CASE WHEN status = 'unverified' THEN 1 ELSE 0 END) AS pending_reports,
                SUM(CASE WHEN status = 'under_review' THEN 1 ELSE 0 END) AS under_review_reports,
                SUM(CASE WHEN status = 'verified_concern' THEN 1 ELSE 0 END) AS confirmed_reports
            FROM scam_reports
            """
        )
        rep = cursor.fetchone() or {}

        cursor.execute(
            """
            SELECT
                COUNT(*) AS total_scans,
                SUM(CASE WHEN risk_level = 'HIGH' THEN 1 ELSE 0 END) AS high_risk_scans,
                SUM(CASE WHEN risk_level = 'MEDIUM' THEN 1 ELSE 0 END) AS medium_risk_scans,
                SUM(CASE WHEN risk_level = 'LOW' THEN 1 ELSE 0 END) AS low_risk_scans
            FROM job_scans
            """
        )
        scans = cursor.fetchone() or {}

        cursor.execute(
            """
            SELECT
                COUNT(*) AS companies_reported,
                SUM(CASE WHEN risk_status = 'verified_concern' THEN 1 ELSE 0 END) AS companies_flagged
            FROM company_intelligence
            """
        )
        comp = cursor.fetchone() or {}

        cursor.execute(
            """
            SELECT DATE_FORMAT(created_at, '%Y-%m') AS month, COUNT(*) AS count
            FROM scam_reports
            GROUP BY DATE_FORMAT(created_at, '%Y-%m')
            ORDER BY month ASC
            LIMIT 12
            """
        )
        monthly_reports = cursor.fetchall()

        cursor.execute(
            """
            SELECT scam_category AS category, COUNT(*) AS count
            FROM scam_reports
            GROUP BY scam_category
            ORDER BY count DESC
            """
        )
        category_breakdown = cursor.fetchall()

        cursor.execute(
            """
            SELECT id, company_name, normalized_company_name, domain, report_count, confirmed_reports, risk_status, updated_at
            FROM company_intelligence
            ORDER BY confirmed_reports DESC, report_count DESC
            LIMIT 6
            """
        )
        top_companies = cursor.fetchall()

        return {
            "total_reports": int(rep.get("total_reports") or 0),
            "pending_reports": int(rep.get("pending_reports") or 0),
            "under_review_reports": int(rep.get("under_review_reports") or 0),
            "confirmed_reports": int(rep.get("confirmed_reports") or 0),
            "total_scans": int(scans.get("total_scans") or 0),
            "high_risk_scans": int(scans.get("high_risk_scans") or 0),
            "medium_risk_scans": int(scans.get("medium_risk_scans") or 0),
            "low_risk_scans": int(scans.get("low_risk_scans") or 0),
            "companies_reported": int(comp.get("companies_reported") or 0),
            "companies_flagged": int(comp.get("companies_flagged") or 0),
            "monthly_reports": monthly_reports,
            "category_breakdown": category_breakdown,
            "top_companies": top_companies,
        }
    finally:
        cursor.close()
