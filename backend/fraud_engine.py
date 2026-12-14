import ipaddress
import os
import re
from typing import Any, Dict, List, Optional, Tuple
from urllib.parse import urlparse

import requests

# Configurable category caps and risk thresholds
SCORING_CONFIG = {
    "category_caps": {
        "payment": 45,
        "claims": 25,
        "urgency": 12,
        "email": 18,
        "url": 25,
        "community": 15,
        "external": 15,
    },
    "thresholds": {
        "medium": 25,
        "high": 60,
    },
}

FREE_EMAIL_PROVIDERS = {
    "gmail.com",
    "yahoo.com",
    "yahoo.co.in",
    "outlook.com",
    "hotmail.com",
    "live.com",
    "rediffmail.com",
    "icloud.com",
    "aol.com",
    "mail.com",
    "proton.me",
    "protonmail.com",
}

DISPOSABLE_EMAIL_DOMAINS = {
    "mailinator.com",
    "tempmail.com",
    "10minutemail.com",
    "guerrillamail.com",
    "yopmail.com",
    "sharklasers.com",
    "trashmail.com",
    "getnada.com",
    "temp-mail.org",
    "dispostable.com",
}

URL_SHORTENERS = {
    "bit.ly",
    "tinyurl.com",
    "t.co",
    "goo.gl",
    "ow.ly",
    "is.gd",
    "buff.ly",
    "cutt.ly",
    "rb.gy",
    "shorturl.at",
    "rebrand.ly",
}

UNOFFICIAL_FORM_OR_CHAT_HOSTS = {
    "forms.gle",
    "docs.google.com",
    "wa.me",
    "chat.whatsapp.com",
    "t.me",
    "telegram.me",
}

SUSPICIOUS_TLDS = {
    "xyz",
    "top",
    "click",
    "tk",
    "ml",
    "ga",
    "cf",
    "gq",
    "buzz",
    "icu",
    "work",
    "online",
    "site",
    "vip",
    "loan",
    "win",
}

IMPERSONATED_BRANDS = {
    "tcs": "tcs.com",
    "infosys": "infosys.com",
    "wipro": "wipro.com",
    "hcl": "hcltech.com",
    "accenture": "accenture.com",
    "cognizant": "cognizant.com",
    "capgemini": "capgemini.com",
    "amazon": "amazon.jobs",
    "flipkart": "flipkartcareers.com",
    "google": "careers.google.com",
    "microsoft": "careers.microsoft.com",
    "deloitte": "deloitte.com",
    "razorpay": "razorpay.com",
    "swiggy": "careers.swiggy.com",
    "zomato": "zomato.com",
    "hdfc": "hdfcbank.com",
    "icici": "icicibank.com",
    "sbi": "sbi.co.in",
}

OFFICIAL_DOMAINS = set(IMPERSONATED_BRANDS.values()) | {
    "amazon.com",
    "amazon.in",
    "google.com",
    "microsoft.com",
    "flipkart.com",
    "swiggy.in",
    "tcs.com",
}

LEGIT_ATS_DOMAINS = {
    "greenhouse.io",
    "boards.greenhouse.io",
    "lever.co",
    "jobs.lever.co",
    "myworkdayjobs.com",
    "workday.com",
    "smartrecruiters.com",
    "icims.com",
    "ashbyhq.com",
    "linkedin.com",
    "naukri.com",
    "indeed.com",
    "internshala.com",
}

URL_EXTRACT_RE = re.compile(r"https?://[^\s<>\"'\)\]]+", re.IGNORECASE)
EMAIL_EXTRACT_RE = re.compile(r"[a-zA-Z0-9_.+-]+@[a-zA-Z0-9-]+\.[a-zA-Z0-9-.]+")
UPI_EXTRACT_RE = re.compile(
    r"\b[a-zA-Z0-9._-]{2,}@(?:okaxis|okicici|okhdfcbank|oksbi|ybl|ibl|axl|paytm|upi|apl)\b",
    re.IGNORECASE,
)

# Each rule group has a unique group_id to prevent double-counting overlapping patterns
PAYMENT_RULES = [
    {
        "group_id": "registration_application_fee",
        "pattern": re.compile(
            r"\b(?:registration|application|enrollment|joining|onboarding)\s*(?:fee|fees|charge|charges|amount)\b",
            re.IGNORECASE,
        ),
        "name": "Registration / Application Fee Request",
        "severity": "high",
        "points": 32,
        "description": "Posting references a registration, onboarding, or application fee.",
        "why_it_matters": "Legitimate employers do not charge candidates fees to apply, register, or onboard.",
    },
    {
        "group_id": "processing_verification_fee",
        "pattern": re.compile(
            r"\b(?:processing|verification|document|background\s*check|id\s*card|interview)\s*(?:fee|fees|charge|charges)\b",
            re.IGNORECASE,
        ),
        "name": "Processing / Verification / Interview Fee",
        "severity": "high",
        "points": 30,
        "description": "Posting asks for document processing, verification, or interview slot fees.",
        "why_it_matters": "Charging for interviews or document checks is a primary hallmark of recruitment fraud.",
    },
    {
        "group_id": "security_training_deposit",
        "pattern": re.compile(
            r"\b(?:security\s+deposit|refundable\s+(?:deposit|fee|amount)|training\s+(?:fee|charges?)|laptop\s+(?:deposit|fee)|kit\s+fee|token\s+(?:amount|fee))\b",
            re.IGNORECASE,
        ),
        "name": "Security Deposit / Training / Kit Fee",
        "severity": "high",
        "points": 30,
        "description": "Requests a security deposit, training fee, or equipment deposit prior to employment.",
        "why_it_matters": "Promising that an upfront deposit is 'refundable' is a common social-engineering hook.",
    },
    {
        "group_id": "pre_employment_transfer",
        "pattern": re.compile(
            r"\b(?:pay\s+(?:before|for)\s+(?:joining|interview|slot|training|id|kit)|(?:pay|deposit|transfer)\s+(?:of\s+)?(?:₹|rs\.?|inr|\$)\s*[\d,]+|transfer\s+(?:via|through|using)\s+(?:upi|gpay|phonepe|paytm|crypto|usdt)|send\s+money|gift\s*card)\b",
            re.IGNORECASE,
        ),
        "name": "Direct Pre-Employment Payment Transfer",
        "severity": "high",
        "points": 28,
        "description": "Requests transferring money before hiring via UPI, wallets, gift cards, or crypto.",
        "why_it_matters": "Peer-to-peer payment rails and gift cards are irreversible and frequently abused by scammers.",
    },
]

CLAIM_RULES = [
    {
        "group_id": "guaranteed_no_interview",
        "pattern": re.compile(
            r"\b(?:100%\s*(?:job\s*)?guarantee|guaranteed\s+(?:job|placement|selection)|no\s+interview(?:\s+required)?|selected\s+without\s+interview|direct\s+joining|instant\s+offer\s+letter)\b",
            re.IGNORECASE,
        ),
        "name": "Guaranteed Placement / No Interview Claim",
        "severity": "high",
        "points": 18,
        "description": "Claims guaranteed job placement or selection without an interview.",
        "why_it_matters": "Real employers evaluate candidates through structured interviews before issuing offers.",
    },
    {
        "group_id": "unrealistic_wfh_earnings",
        "pattern": re.compile(
            r"\b(?:(?:earn|salary|income|payout)\s*(?:of\s*)?(?:₹|rs\.?|inr|\$)?\s*[\d,]+\s*(?:daily|per\s*day|/day|weekly|per\s*week|/week)|work\s*(?:1|2|3)\s*hours?\s*(?:daily|a\s*day)|guaranteed\s+(?:daily|weekly)\s+(?:income|earning|payout)|like\s+youtube\s+videos|prepaid\s+task|copy[\s-]?paste\s+(?:job|work)|form\s+filling\s+job)\b",
            re.IGNORECASE,
        ),
        "name": "Unrealistic Work-From-Home Earning Guarantee",
        "severity": "high",
        "points": 16,
        "description": "Promises unusually high daily/weekly income for minimal effort or simple online tasks.",
        "why_it_matters": "High-pay, low-effort promises are widely used in task scams and advance-fee fraud.",
    },
    {
        "group_id": "off_platform_chat_only",
        "pattern": re.compile(
            r"\b(?:whatsapp\s+only|contact\s+(?:only\s+)?on\s+(?:whatsapp|telegram)|message\s+(?:hr\s+)?on\s+(?:whatsapp|telegram)|dm\s+on\s+telegram|join\s+telegram\s+channel)\b",
            re.IGNORECASE,
        ),
        "name": "Off-Platform Chat-Only Recruitment",
        "severity": "medium",
        "points": 10,
        "description": "Directs candidates exclusively to WhatsApp or Telegram instead of corporate email/ATS.",
        "why_it_matters": "Moving candidates to encrypted chat apps makes impersonation harder to verify.",
    },
    {
        "group_id": "premature_kyc",
        "pattern": re.compile(
            r"\b(?:send\s+(?:your\s+)?(?:aadhaar|aadhar|pan\s*card|bank\s+passbook|otp|cvv|atm\s+pin)|share\s+bank\s+details\s+for\s+registration)\b",
            re.IGNORECASE,
        ),
        "name": "Premature Identity / Banking Document Request",
        "severity": "medium",
        "points": 14,
        "description": "Requests government IDs or sensitive banking information prior to verified hiring.",
        "why_it_matters": "Identity theft and bank account mule schemes often disguise themselves as onboarding checks.",
    },
]

URGENCY_RULES = [
    {
        "group_id": "urgency_scarcity",
        "pattern": re.compile(
            r"\b(?:urgent\s+hiring|apply\s+immediately|limited\s+vacancies|last\s+\d+\s+(?:seats?|slots?)\s+left|offer\s+expires\s+(?:today|in\s+\d+\s+hours?))\b",
            re.IGNORECASE,
        ),
        "name": "Urgency / Scarcity Pressure",
        "severity": "low",
        "points": 7,
        "description": "Uses artificial deadlines or scarce seat warnings to rush candidate decisions.",
        "why_it_matters": "Scammers create urgency so applicants skip verifying the employer independently.",
    },
    {
        "group_id": "immediate_payment_pressure",
        "pattern": re.compile(
            r"\b(?:immediate\s+payment\s+required|pay\s+(?:today|within\s+\d+\s+hours?)\s+to\s+(?:confirm|avoid\s+cancellation))\b",
            re.IGNORECASE,
        ),
        "name": "Immediate Payment Deadline",
        "severity": "high",
        "points": 10,
        "description": "Demands immediate payment under threat of losing the offer.",
        "why_it_matters": "Time-pressured payment demands strongly indicate coercion tactics.",
    },
]

STRUCTURED_HIRING_SIGNALS = [
    re.compile(r"\b(?:responsibilities|qualifications|requirements|experience\s+(?:in|with))\b", re.IGNORECASE),
    re.compile(r"\b(?:coding\s+(?:test|round|assessment)|technical\s+(?:round|interview)|panel\s+interview|system\s+design)\b", re.IGNORECASE),
]


def _extract_host(url_str: str) -> str:
    raw = (url_str or "").strip()
    if not raw:
        return ""
    if "://" not in raw:
        raw = "https://" + raw
    try:
        parsed = urlparse(raw)
        host = (parsed.hostname or "").lower()
        return host[4:] if host.startswith("www.") else host
    except Exception:
        return ""


def _base_domain(host: str) -> str:
    parts = [p for p in host.split(".") if p]
    if len(parts) >= 3 and parts[-1] in {"in", "uk", "au"} and parts[-2] in {"co", "gov", "ac", "org"}:
        return ".".join(parts[-3:])
    if len(parts) >= 2:
        return ".".join(parts[-2:])
    return host


def _is_ip(host: str) -> bool:
    try:
        ipaddress.ip_address(host)
        return True
    except ValueError:
        return False


def _levenshtein(a: str, b: str) -> int:
    if len(a) < len(b):
        return _levenshtein(b, a)
    if not b:
        return len(a)
    prev = list(range(len(b) + 1))
    for i, ca in enumerate(a):
        curr = [i + 1]
        for j, cb in enumerate(b):
            curr.append(min(prev[j + 1] + 1, curr[j] + 1, prev[j] + (0 if ca == cb else 1)))
        prev = curr
    return prev[-1]


def _company_mentions_known_brand(company_name: str) -> Optional[Tuple[str, str]]:
    clean = (company_name or "").lower()
    for brand, official in IMPERSONATED_BRANDS.items():
        if re.search(rf"\b{re.escape(brand)}\b", clean):
            return brand, official
    return None


def _analyze_email(email: str, company_name: str) -> List[Dict[str, Any]]:
    indicators: List[Dict[str, Any]] = []
    clean = (email or "").strip()
    if not clean:
        return indicators

    if not re.fullmatch(r"[a-zA-Z0-9_.+-]+@[a-zA-Z0-9-]+\.[a-zA-Z0-9-.]+", clean):
        indicators.append({
            "category": "email",
            "name": "Invalid Recruiter Email Format",
            "description": "The provided recruiter email address is syntactically invalid.",
            "severity": "medium",
            "points": 10,
            "evidence": clean,
            "why_it_matters": "Malformed contact addresses make sender verification impossible.",
        })
        return indicators

    domain = clean.split("@")[-1].lower()
    base = _base_domain(domain)

    if domain in DISPOSABLE_EMAIL_DOMAINS or base in DISPOSABLE_EMAIL_DOMAINS:
        indicators.append({
            "category": "email",
            "name": "Disposable Email Domain",
            "description": f"Recruiter email uses temporary/disposable domain '{domain}'.",
            "severity": "high",
            "points": 18,
            "evidence": clean,
            "why_it_matters": "Legitimate HR teams do not recruit from self-destructing disposable inboxes.",
        })
    elif domain in FREE_EMAIL_PROVIDERS or base in FREE_EMAIL_PROVIDERS:
        brand_match = _company_mentions_known_brand(company_name)
        if brand_match:
            brand, official = brand_match
            indicators.append({
                "category": "email",
                "name": f"Free Webmail Claiming to Represent {brand.upper()}",
                "description": f"Recruiter claims to hire for '{company_name}' using free webmail ({domain}) instead of '{official}'.",
                "severity": "high",
                "points": 16,
                "evidence": clean,
                "why_it_matters": "Major enterprises never send official hiring offers from free Gmail/Yahoo/Outlook accounts.",
            })
        else:
            indicators.append({
                "category": "email",
                "name": "Free Webmail Provider Used",
                "description": f"Recruiter email uses a free webmail provider ({domain}) rather than a corporate domain. This alone is a weak warning signal, not proof of fraud.",
                "severity": "low",
                "points": 8,
                "evidence": clean,
                "why_it_matters": "Small startups sometimes use Gmail/Outlook, but established companies normally email from their official domain.",
            })
    else:
        tld = domain.split(".")[-1]
        if tld in SUSPICIOUS_TLDS:
            indicators.append({
                "category": "email",
                "name": f"Suspicious Email Domain TLD (.{tld})",
                "description": f"Recruiter domain '{domain}' uses a TLD commonly abused in disposable campaigns.",
                "severity": "medium",
                "points": 12,
                "evidence": clean,
                "why_it_matters": "Low-cost, high-abuse TLDs are frequently used to spoof corporate identities.",
            })

    # Check brand impersonation in email domain
    sld = base.split(".")[0]
    for brand, official in IMPERSONATED_BRANDS.items():
        if domain not in OFFICIAL_DOMAINS and base not in OFFICIAL_DOMAINS:
            if (brand in sld and base != _base_domain(official)) or (len(brand) >= 5 and 0 < _levenshtein(sld, brand) <= 1):
                indicators.append({
                    "category": "email",
                    "name": f"Potential {brand.upper()} Email Domain Lookalike",
                    "description": f"Email domain '{domain}' resembles '{brand}' but does not match official domain '{official}'.",
                    "severity": "high",
                    "points": 18,
                    "evidence": clean,
                    "why_it_matters": "Attackers register lookalike domains to impersonate well-known employers.",
                })
                break

    return indicators


def _analyze_url(job_url: str, company_name: str = "") -> Tuple[List[Dict[str, Any]], str]:
    indicators: List[Dict[str, Any]] = []
    raw = (job_url or "").strip()
    if not raw:
        return indicators, ""

    normalized = raw if "://" in raw else f"https://{raw}"
    try:
        parsed = urlparse(normalized)
    except Exception:
        indicators.append({
            "category": "url",
            "name": "Malformed Job URL",
            "description": "The submitted job URL could not be parsed safely.",
            "severity": "medium",
            "points": 12,
            "evidence": raw,
            "why_it_matters": "Obfuscated or malformed URLs can hide phishing redirects.",
        })
        return indicators, ""

    if parsed.scheme not in {"http", "https"}:
        indicators.append({
            "category": "url",
            "name": "Non-HTTP(S) URL Scheme",
            "description": f"URL uses unexpected scheme '{parsed.scheme}'.",
            "severity": "high",
            "points": 20,
            "evidence": raw,
            "why_it_matters": "Unexpected URI schemes may trigger unsafe actions or obfuscate destinations.",
        })
        return indicators, ""

    host = (parsed.hostname or "").lower()
    if host.startswith("www."):
        host = host[4:]
    base = _base_domain(host)

    if parsed.username or parsed.password or "@" in (parsed.netloc or ""):
        indicators.append({
            "category": "url",
            "name": "Embedded Credentials in URL",
            "description": "URL contains '@' or embedded userinfo before the actual destination host.",
            "severity": "high",
            "points": 20,
            "evidence": raw,
            "why_it_matters": "Phishing links use '@' to trick users into reading a fake brand before the real host.",
        })

    if raw.lower().startswith("http://"):
        indicators.append({
            "category": "url",
            "name": "Unencrypted HTTP Link",
            "description": "Job link uses HTTP instead of HTTPS. Weak signal on its own, not proof of fraud.",
            "severity": "low",
            "points": 5,
            "evidence": raw,
            "why_it_matters": "Legitimate modern career portals almost always enforce HTTPS encryption.",
        })

    if _is_ip(host):
        indicators.append({
            "category": "url",
            "name": "IP-Address-Based Job URL",
            "description": f"URL points directly to IP address '{host}' instead of a registered domain.",
            "severity": "high",
            "points": 20,
            "evidence": raw,
            "why_it_matters": "Legitimate organizations do not host applicant portals on raw IP addresses.",
        })

    if "xn--" in host:
        indicators.append({
            "category": "url",
            "name": "Punycode / Homograph Domain",
            "description": f"Domain '{host}' contains punycode ('xn--') characters.",
            "severity": "high",
            "points": 18,
            "evidence": host,
            "why_it_matters": "Punycode can render lookalike Unicode characters to imitate trusted brands.",
        })

    if host in URL_SHORTENERS or base in URL_SHORTENERS:
        indicators.append({
            "category": "url",
            "name": "URL Shortener Used",
            "description": f"Shortened URL '{host}' obscures the final landing domain. Moderate caution signal only.",
            "severity": "low",
            "points": 8,
            "evidence": raw,
            "why_it_matters": "Shorteners hide the real destination until clicked; verify where they redirect safely.",
        })
    elif host in UNOFFICIAL_FORM_OR_CHAT_HOSTS or base in UNOFFICIAL_FORM_OR_CHAT_HOSTS:
        indicators.append({
            "category": "url",
            "name": "Unofficial Form or Chat Application Link",
            "description": f"Application hosted on '{host}' instead of an official career site or ATS.",
            "severity": "medium",
            "points": 10,
            "evidence": raw,
            "why_it_matters": "Public form builders and chat invites are frequently used to harvest applicant data without verification.",
        })

    if host.count(".") >= 3 or host.count("-") >= 2:
        indicators.append({
            "category": "url",
            "name": "Unusual Subdomain or Hyphenated Domain Structure",
            "description": f"Domain '{host}' uses deep subdomains or multiple hyphens.",
            "severity": "medium",
            "points": 10,
            "evidence": host,
            "why_it_matters": "Phishing kits frequently prepend legitimate brand names as subdomains or hyphenated prefixes.",
        })

    tld = host.split(".")[-1] if "." in host else ""
    if tld in SUSPICIOUS_TLDS:
        indicators.append({
            "category": "url",
            "name": f"High-Abuse TLD (.{tld})",
            "description": f"Job link domain '{host}' uses '.{tld}'.",
            "severity": "medium",
            "points": 12,
            "evidence": host,
            "why_it_matters": "Disposable recruitment scam domains frequently use low-cost promotional TLDs.",
        })

    sld = base.split(".")[0]
    for brand, official in IMPERSONATED_BRANDS.items():
        if host not in OFFICIAL_DOMAINS and base not in OFFICIAL_DOMAINS and base not in LEGIT_ATS_DOMAINS:
            if (brand in host and base != _base_domain(official)) or (len(brand) >= 5 and 0 < _levenshtein(sld, brand) <= 1):
                indicators.append({
                    "category": "url",
                    "name": f"Potential {brand.upper()} Brand Lookalike URL",
                    "description": f"Domain '{host}' appears to imitate '{brand}' (official: {official}).",
                    "severity": "high",
                    "points": 20,
                    "evidence": host,
                    "why_it_matters": "Impersonating well-known employers is a core recruitment phishing technique.",
                })
                break

    return indicators, host


def lookup_virustotal_domain(domain: str) -> Dict[str, Any]:
    """Optional VirusTotal v3 domain reputation lookup. Never submits URLs or personal data."""
    api_key = os.getenv("VT_API_KEY", "").strip()
    if not api_key:
        return {
            "enabled": False,
            "status": "disabled",
            "domain": domain,
            "message": "VirusTotal API key not configured; local cybersecurity engine used.",
            "limitation": "External reputation lookup is optional and disabled without VT_API_KEY.",
        }
    if not domain or _is_ip(domain):
        return {
            "enabled": True,
            "status": "skipped",
            "domain": domain,
            "message": "No valid public domain extracted for external reputation lookup.",
            "limitation": "Only public domain names are queried; raw IPs and personal data are never sent.",
        }

    try:
        resp = requests.get(
            f"https://www.virustotal.com/api/v3/domains/{domain}",
            headers={"x-apikey": api_key, "Accept": "application/json"},
            timeout=4,
        )
        if resp.status_code == 200:
            stats = resp.json().get("data", {}).get("attributes", {}).get("last_analysis_stats", {})
            malicious = int(stats.get("malicious", 0))
            suspicious = int(stats.get("suspicious", 0))
            return {
                "enabled": True,
                "status": "ok",
                "domain": domain,
                "malicious_votes": malicious,
                "suspicious_votes": suspicious,
                "message": f"VirusTotal domain reputation retrieved ({malicious} malicious, {suspicious} suspicious).",
                "limitation": "Newly registered scam domains may not yet appear in VirusTotal feeds.",
            }
        if resp.status_code == 404:
            return {
                "enabled": True,
                "status": "not_found",
                "domain": domain,
                "message": "Domain not indexed in VirusTotal.",
                "limitation": "Absence from VirusTotal does not guarantee safety for newly created domains.",
            }
        if resp.status_code in (401, 403):
            return {
                "enabled": True,
                "status": "auth_error",
                "domain": domain,
                "message": "VirusTotal API key rejected or unauthorized; fell back to local engine.",
                "limitation": "External lookup unavailable due to API authorization error.",
            }
        if resp.status_code == 429:
            return {
                "enabled": True,
                "status": "rate_limited",
                "domain": domain,
                "message": "VirusTotal public rate limit reached; fell back to local engine.",
                "limitation": "Free VirusTotal tier allows limited requests per minute.",
            }
        return {
            "enabled": True,
            "status": f"http_{resp.status_code}",
            "domain": domain,
            "message": "External reputation lookup returned unexpected status; fell back to local engine.",
            "limitation": "External API errors do not block local analysis.",
        }
    except requests.RequestException:
        return {
            "enabled": True,
            "status": "unreachable",
            "domain": domain,
            "message": "External reputation service unreachable; local cybersecurity engine completed scan.",
            "limitation": "Network timeout or offline environment.",
        }


def analyze_job_posting(
    job_title: str,
    company_name: str,
    description: str,
    recruiter_email: str = "",
    job_url: str = "",
    community_intel: Optional[Dict[str, Any]] = None,
) -> Dict[str, Any]:
    text = f"{job_title}\n{company_name}\n{description}"
    indicators: List[Dict[str, Any]] = []
    seen_groups = set()

    def _run_rule_group(rules: List[Dict[str, Any]], category: str):
        for rule in rules:
            gid = f"{category}:{rule['group_id']}"
            if gid in seen_groups:
                continue
            match = rule["pattern"].search(text)
            if match:
                seen_groups.add(gid)
                indicators.append({
                    "category": category,
                    "name": rule["name"],
                    "description": rule["description"],
                    "severity": rule["severity"],
                    "points": rule["points"],
                    "evidence": match.group(0),
                    "why_it_matters": rule["why_it_matters"],
                })

    _run_rule_group(PAYMENT_RULES, "payment")
    _run_rule_group(CLAIM_RULES, "claims")
    _run_rule_group(URGENCY_RULES, "urgency")

    # UPI detection inside text (counted once under payment)
    upis = list(dict.fromkeys(UPI_EXTRACT_RE.findall(text)))
    if upis:
        indicators.append({
            "category": "payment",
            "name": "UPI Handle Embedded in Job Description",
            "description": "Detected direct UPI payment handle inside recruitment text.",
            "severity": "high",
            "points": 25,
            "evidence": ", ".join(upis[:3]),
            "why_it_matters": "Legitimate employers never ask candidates to pay via personal or merchant UPI handles.",
        })

    # Extract all URLs & emails from inputs + description (deduplicated)
    found_urls = list(dict.fromkeys(URL_EXTRACT_RE.findall(description)))
    all_urls = ([job_url] if job_url else []) + [u for u in found_urls if u != job_url]

    found_emails = [
        e for e in dict.fromkeys(EMAIL_EXTRACT_RE.findall(description))
        if e.lower() not in {u.lower() for u in upis}
    ]
    all_emails = ([recruiter_email] if recruiter_email else []) + [e for e in found_emails if e != recruiter_email]

    seen_ind_names = set()
    for em in all_emails[:3]:
        for ind in _analyze_email(em, company_name):
            if ind["name"] not in seen_ind_names:
                seen_ind_names.add(ind["name"])
                indicators.append(ind)

    primary_host = ""
    for idx, u in enumerate(all_urls[:3]):
        url_inds, host = _analyze_url(u, company_name)
        if idx == 0:
            primary_host = host
        for ind in url_inds:
            if ind["name"] not in seen_ind_names:
                seen_ind_names.add(ind["name"])
                indicators.append(ind)

    # Community intelligence signal (only when verified concern exists, never from single unverified report)
    if community_intel and community_intel.get("risk_status") == "verified_concern":
        indicators.append({
            "category": "community",
            "name": "Verified Community Concern on Company/Domain",
            "description": f"Community database records {community_intel.get('confirmed_reports', 0)} moderator-verified report(s) for a matching entity.",
            "severity": "medium",
            "points": 15,
            "evidence": f"{community_intel.get('company_name')} ({community_intel.get('confirmed_reports')} verified)",
            "why_it_matters": "Multiple reviewed reports indicate recurring impersonation or scam complaints linked to this name/domain.",
        })

    # Optional VirusTotal domain lookup (domain only, never full URL)
    primary_email = all_emails[0] if all_emails else ""
    lookup_domain = primary_host or (_extract_host(primary_email.split("@")[-1]) if "@" in primary_email else "")
    external_lookup = lookup_virustotal_domain(lookup_domain)
    if external_lookup.get("status") == "ok" and (
        external_lookup.get("malicious_votes", 0) > 0 or external_lookup.get("suspicious_votes", 0) >= 2
    ):
        mal = external_lookup.get("malicious_votes", 0)
        susp = external_lookup.get("suspicious_votes", 0)
        indicators.append({
            "category": "external",
            "name": "VirusTotal Domain Reputation Flag",
            "description": f"External domain intelligence flagged '{lookup_domain}' ({mal} malicious, {susp} suspicious).",
            "severity": "high" if mal > 0 else "medium",
            "points": 15 if mal > 0 else 8,
            "evidence": lookup_domain,
            "why_it_matters": "Third-party security vendors detected malicious activity associated with this domain.",
        })

    # Apply category caps to avoid runaway double-counting
    caps = SCORING_CONFIG["category_caps"]
    category_raw: Dict[str, int] = {k: 0 for k in caps}
    for ind in indicators:
        cat = ind["category"]
        category_raw[cat] = category_raw.get(cat, 0) + int(ind["points"])

    category_scores = {
        cat: min(caps[cat], raw_val) for cat, raw_val in category_raw.items()
    }

    raw_total = sum(category_scores.values())

    # Mitigate minor false positives only when there are NO high-severity indicators and clear structured hiring cues exist
    has_high_severity = any(ind["severity"] == "high" for ind in indicators)
    legit_signal_hits = sum(1 for pat in STRUCTURED_HIRING_SIGNALS if pat.search(text))
    if not has_high_severity and legit_signal_hits >= 2 and raw_total > 0:
        raw_total = max(0, raw_total - 5)

    # Normalize to 0-100 smoothly (max theoretical capped sum across all 7 categories is 155)
    # Keep 1:1 point transparency up to 80, and smoothly compress scores above 80 into 80..100 so 90-100 is reserved for multi-vector severe scams
    if raw_total <= 80:
        risk_score = raw_total
    else:
        risk_score = min(100, 80 + round((raw_total - 80) * 20 / 75))

    if risk_score >= SCORING_CONFIG["thresholds"]["high"]:
        risk_level = "HIGH"
    elif risk_score >= SCORING_CONFIG["thresholds"]["medium"]:
        risk_level = "MEDIUM"
    else:
        risk_level = "LOW"

    recommendations = _build_recommendations(category_scores, risk_level)

    return {
        "risk_score": risk_score,
        "risk_level": risk_level,
        "indicators": indicators,
        "category_scores": category_scores,
        "extracted_indicators": {
            "urls": all_urls,
            "emails": all_emails,
            "upi_ids": upis,
            "primary_domain": lookup_domain,
        },
        "recommendations": recommendations,
        "external_lookup": external_lookup,
        "disclaimer": (
            "Heuristic Risk Assessment: This score reflects detected recruitment scam patterns and technical indicators. "
            "It is not a calibrated probability or definitive legal proof of fraud."
        ),
    }


def _build_recommendations(category_scores: Dict[str, int], risk_level: str) -> List[str]:
    recs: List[str] = []
    if category_scores.get("payment", 0) > 0:
        recs.append("Do not pay upfront registration, verification, training, or equipment deposit fees.")
    if category_scores.get("email", 0) > 0 or category_scores.get("url", 0) > 0:
        recs.append("Verify the company and job opening directly through its official website careers page.")
    if category_scores.get("claims", 0) > 0:
        recs.append("Be cautious of 'no interview' offers, guaranteed placements, or premature Aadhaar/PAN/bank requests.")
    if category_scores.get("urgency", 0) > 0:
        recs.append("Take time to cross-check the recruiter—artificial deadlines are used to prevent verification.")
    if risk_level == "HIGH":
        recs.append("Consider reporting this listing to our Community Intelligence database and cybercrime.gov.in if money was solicited.")
    elif risk_level == "MEDIUM":
        recs.append("Request an official corporate email confirmation and verify the recruiter on LinkedIn before sharing personal details.")
    else:
        recs.append("No strong scam indicators were triggered, but always verify offer letters independently before sharing sensitive documents.")
    return recs
