import React, { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  AlertCircle,
  Check,
  Copy,
  Flag,
  Globe,
  Info,
  RotateCcw,
  Search,
  ShieldCheck,
} from "lucide-react";
import { api } from "../services/api";
import { RiskGauge } from "../components/RiskGauge";
import { IndicatorCard } from "../components/IndicatorCard";
import { ScanProgress } from "../components/ScanProgress";

const DEMO_SAMPLE_INPUTS = [
  {
    label: "Demo Sample: High-Risk Advance Fee",
    data: {
      job_title: "Junior Software Engineer (Direct Joining)",
      company_name: "TCS Careers Portal",
      recruiter_email: "hr.tcsportal@gmail.com",
      job_url: "https://tcs-careers-portal.xyz/offer",
      description:
        "Congratulations! You are selected without interview for direct joining. Urgent hiring today only (last 3 seats left). Pay refundable registration fee of ₹2,500 via UPI hrverify99@okaxis to receive your instant offer letter.",
    },
  },
  {
    label: "Demo Sample: Medium-Risk Weak Signals",
    data: {
      job_title: "Remote Operations Associate",
      company_name: "BrightPath Digital",
      recruiter_email: "brightpath.hr@outlook.com",
      job_url: "http://bit.ly/brightpath-apply",
      description:
        "Looking for remote operations associates. Apply immediately via our short link as vacancies are limited. Candidates will complete two interview rounds.",
    },
  },
  {
    label: "Demo Sample: Low-Risk Standard Posting",
    data: {
      job_title: "Backend Python Engineer",
      company_name: "Razorpay",
      recruiter_email: "careers@razorpay.com",
      job_url: "https://razorpay.com/jobs/",
      description:
        "We are hiring a Backend Engineer with 2+ years of experience in Python, FastAPI, and MySQL. Our hiring process includes an online coding test, system design round, and panel interview.",
    },
  },
];

const CATEGORY_BARS = [
  { key: "payment", label: "Payment Red Flags", max: 45 },
  { key: "url", label: "URL & Domain", max: 25 },
  { key: "claims", label: "Suspicious Claims", max: 25 },
  { key: "email", label: "Email Indicators", max: 18 },
  { key: "urgency", label: "Urgency Manipulation", max: 12 },
  { key: "community", label: "Community Intel", max: 15 },
];

export function ScanPage() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    job_title: "",
    company_name: "",
    recruiter_email: "",
    job_url: "",
    description: "",
  });
  const [scanning, setScanning] = useState(false);
  const [progressStep, setProgressStep] = useState(0);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!id) return;
    setScanning(true);
    setError("");
    api
      .getScanById(id)
      .then((data) => {
        setResult(data);
        setForm({
          job_title: data.job_title || "",
          company_name: data.company_name === "Unspecified" ? "" : data.company_name || "",
          recruiter_email: data.recruiter_email || "",
          job_url: data.job_url || "",
          description: data.description || "",
        });
      })
      .catch((err) => setError(err.message))
      .finally(() => setScanning(false));
  }, [id]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (form.job_title.trim().length < 2) {
      setError("Please enter a valid job title (at least 2 characters).");
      return;
    }
    if (form.description.trim().length < 15) {
      setError("Please paste a longer job description (at least 15 characters).");
      return;
    }

    setScanning(true);
    setProgressStep(0);
    setResult(null);

    const timer = setInterval(() => {
      setProgressStep((s) => (s < 3 ? s + 1 : s));
    }, 220);

    try {
      const res = await api.scanJob(form);
      clearInterval(timer);
      setProgressStep(4);
      setResult(res);
    } catch (err) {
      clearInterval(timer);
      setError(err.message);
    } finally {
      setScanning(false);
    }
  };

  const handleCopyShare = () => {
    if (!result?.scan_id) return;
    const shareUrl = `${window.location.origin}/scans/${result.scan_id}`;
    navigator.clipboard.writeText(shareUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleReset = () => {
    setForm({ job_title: "", company_name: "", recruiter_email: "", job_url: "", description: "" });
    setResult(null);
    setError("");
    if (id) navigate("/scan");
  };

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white">Job Posting Fraud Scanner</h1>
          <p className="text-sm text-slate-400 mt-1">
            Analyze job descriptions, recruiter emails, and URLs with explainable heuristic scoring.
          </p>
        </div>
        {result && (
          <button onClick={handleReset} className="btn-secondary text-xs py-2">
            <RotateCcw className="h-3.5 w-3.5" /> Scan Another Posting
          </button>
        )}
      </div>

      {/* Demo Sample Inputs */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-semibold text-slate-400 mr-1">Test Inputs:</span>
        {DEMO_SAMPLE_INPUTS.map((sample) => (
          <button
            key={sample.label}
            type="button"
            onClick={() => {
              setForm(sample.data);
              setError("");
            }}
            className="rounded-xl border border-slate-700/80 bg-navy-900/90 px-3 py-1.5 text-xs text-slate-300 hover:border-cyan-400/60 hover:text-cyan-300 transition"
          >
            {sample.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Input Form */}
        <form onSubmit={handleSubmit} className="lg:col-span-5 glass-card p-6 space-y-4">
          <h2 className="text-base font-bold text-white">Submitted Job Details</h2>

          {error && (
            <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 flex items-start gap-2 text-xs text-rose-300">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">
              Job Title <span className="text-rose-400">*</span>
            </label>
            <input
              type="text"
              required
              className="cyber-input"
              placeholder="e.g. Junior Software Developer"
              value={form.job_title}
              onChange={(e) => setForm({ ...form, job_title: e.target.value })}
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">Company Name</label>
            <input
              type="text"
              className="cyber-input"
              placeholder="e.g. Acme Tech Pvt Ltd"
              value={form.company_name}
              onChange={(e) => setForm({ ...form, company_name: e.target.value })}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Recruiter Email</label>
              <input
                type="text"
                className="cyber-input"
                placeholder="hr@company.com"
                value={form.recruiter_email}
                onChange={(e) => setForm({ ...form, recruiter_email: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Job Posting URL</label>
              <input
                type="text"
                className="cyber-input"
                placeholder="https://company.com/careers"
                value={form.job_url}
                onChange={(e) => setForm({ ...form, job_url: e.target.value })}
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">
              Job Description / Offer Message <span className="text-rose-400">*</span>
            </label>
            <textarea
              required
              rows={7}
              className="cyber-input resize-y"
              placeholder="Paste the full job advertisement, email, WhatsApp/Telegram message, or offer text..."
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </div>

          <button type="submit" disabled={scanning} className="btn-primary w-full py-3">
            <Search className="h-4 w-4" />
            {scanning ? "Analyzing Indicators..." : "Run Cybersecurity Scan"}
          </button>
        </form>

        {/* Results Panel */}
        <div className="lg:col-span-7 space-y-5">
          {scanning && <ScanProgress activeStep={progressStep} />}

          {!scanning && !result && (
            <div className="glass-card p-10 text-center space-y-3">
              <ShieldCheck className="h-10 w-10 text-cyan-400/70 mx-auto" />
              <h3 className="text-base font-bold text-white">Ready to Analyze</h3>
              <p className="text-xs text-slate-400 max-w-md mx-auto leading-relaxed">
                Submit a job posting on the left or load one of the sample inputs above. All scans are stored in MySQL and include an explainable risk breakdown.
              </p>
            </div>
          )}

          {!scanning && result && (
            <div className="space-y-5">
              {/* Top Score Card */}
              <div className="glass-card p-6">
                <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
                  <div className="md:col-span-4 border-b md:border-b-0 md:border-r border-slate-800 pb-4 md:pb-0">
                    <RiskGauge score={result.risk_score} riskLevel={result.risk_level} />
                  </div>

                  <div className="md:col-span-8 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="text-lg font-bold text-white">{result.job_title}</h3>
                        <p className="text-xs text-slate-400">{result.company_name}</p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {result.scan_id && (
                          <button
                            type="button"
                            onClick={handleCopyShare}
                            className="btn-secondary py-1.5 px-3 text-xs"
                          >
                            {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                            {copied ? "Copied Link" : "Share Scan"}
                          </button>
                        )}
                        <Link
                          to="/report"
                          state={{
                            prefill: {
                              job_title: form.job_title,
                              company_name: form.company_name,
                              recruiter_email: form.recruiter_email,
                              job_url: form.job_url,
                              report_description: form.description,
                            },
                          }}
                          className="btn-secondary py-1.5 px-3 text-xs border-rose-500/40 text-rose-300 hover:text-rose-200"
                        >
                          <Flag className="h-3.5 w-3.5" /> Report Scam
                        </Link>
                      </div>
                    </div>

                    {/* Category Breakdown */}
                    <div className="space-y-2 pt-1">
                      {CATEGORY_BARS.map((cat) => {
                        const val = result.category_scores?.[cat.key] || 0;
                        const pct = Math.min(100, Math.round((val / cat.max) * 100));
                        return (
                          <div key={cat.key}>
                            <div className="flex justify-between text-[11px] mb-1">
                              <span className="text-slate-300">{cat.label}</span>
                              <span className="font-mono text-slate-400">
                                {val} / {cat.max}
                              </span>
                            </div>
                            <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                              <div
                                className={`h-full rounded-full transition-all duration-500 ${
                                  pct >= 65 ? "bg-rose-500" : pct >= 35 ? "bg-amber-400" : "bg-cyan-400"
                                }`}
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Heuristic Disclaimer */}
                <div className="mt-5 rounded-xl border border-slate-800 bg-navy-950/80 px-4 py-3 flex items-start gap-2.5 text-xs text-slate-400">
                  <Info className="h-4 w-4 text-cyan-400 shrink-0 mt-0.5" />
                  <span>{result.disclaimer}</span>
                </div>
              </div>

              {/* Indicators */}
              <div className="glass-card p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-bold text-white">
                    Detected Indicators ({result.indicators?.length || 0})
                  </h3>
                </div>
                {result.indicators?.length === 0 ? (
                  <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-xs text-emerald-300">
                    No heuristic scam indicators were matched in the submitted text, email, or URL. Always verify offers independently before sharing personal documents.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {result.indicators.map((ind, idx) => (
                      <IndicatorCard key={`${ind.name}-${idx}`} indicator={ind} />
                    ))}
                  </div>
                )}
              </div>

              {/* Extracted Technical Indicators */}
              <div className="glass-card p-5 space-y-3">
                <h3 className="text-sm font-bold text-white">Extracted Technical Indicators</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                  <div className="rounded-xl border border-slate-800 bg-navy-950/80 p-3">
                    <div className="text-[11px] uppercase tracking-wider text-slate-400">Primary Domain</div>
                    <div className="mt-1 font-mono text-cyan-300 break-all">
                      {result.extracted_indicators?.primary_domain || "None"}
                    </div>
                  </div>
                  <div className="rounded-xl border border-slate-800 bg-navy-950/80 p-3">
                    <div className="text-[11px] uppercase tracking-wider text-slate-400">
                      Emails ({result.extracted_indicators?.emails?.length || 0})
                    </div>
                    <div className="mt-1 font-mono text-slate-200 break-all">
                      {result.extracted_indicators?.emails?.join(", ") || "None"}
                    </div>
                  </div>
                  <div className="rounded-xl border border-slate-800 bg-navy-950/80 p-3">
                    <div className="text-[11px] uppercase tracking-wider text-slate-400">
                      URLs ({result.extracted_indicators?.urls?.length || 0})
                    </div>
                    <div className="mt-1 font-mono text-slate-200 break-all">
                      {result.extracted_indicators?.urls?.join(", ") || "None"}
                    </div>
                  </div>
                  <div className="rounded-xl border border-slate-800 bg-navy-950/80 p-3">
                    <div className="text-[11px] uppercase tracking-wider text-slate-400">
                      UPI Handles ({result.extracted_indicators?.upi_ids?.length || 0})
                    </div>
                    <div className="mt-1 font-mono text-amber-300 break-all">
                      {result.extracted_indicators?.upi_ids?.join(", ") || "None"}
                    </div>
                  </div>
                </div>
              </div>

              {/* Recommendations & External Lookup */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="glass-card p-5 space-y-3">
                  <h3 className="text-sm font-bold text-white">Safety Recommendations</h3>
                  <ul className="space-y-2">
                    {(result.recommendations || []).map((rec, i) => (
                      <li key={i} className="flex items-start gap-2 text-xs text-slate-300 leading-relaxed">
                        <span className="mt-1 h-1.5 w-1.5 rounded-full bg-cyan-400 shrink-0" />
                        <span>{rec}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="glass-card p-5 space-y-2.5">
                  <div className="flex items-center gap-2">
                    <Globe className="h-4 w-4 text-cyan-400" />
                    <h3 className="text-sm font-bold text-white">External Reputation Lookup</h3>
                  </div>
                  <p className="text-xs text-slate-300">{result.external_lookup?.message}</p>
                  {result.external_lookup?.domain && (
                    <div className="text-[11px] font-mono text-cyan-300">
                      Domain checked: {result.external_lookup.domain}
                    </div>
                  )}
                  <p className="text-[11px] text-slate-500">{result.external_lookup?.limitation}</p>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
