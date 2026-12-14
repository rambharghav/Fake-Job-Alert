import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Database,
  FileSearch,
  Lock,
  Shield,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import { api } from "../services/api";
import { StatusBadge } from "../components/StatusBadge";

const FEATURES = [
  {
    icon: FileSearch,
    title: "Explainable Heuristic Engine",
    desc: "Detects upfront payment demands, guaranteed-placement claims, urgency manipulation, and domain spoofing with transparent point breakdowns.",
  },
  {
    icon: ShieldAlert,
    title: "Email & URL Structural Analysis",
    desc: "Evaluates punycode, raw IP links, embedded credentials, disposable emails, and lookalike domains without over-penalizing weak signals.",
  },
  {
    icon: Database,
    title: "Verified Community Intelligence",
    desc: "Backed by MySQL 8 with evidence-based moderation, duplicate prevention, and clear distinctions between unverified and verified concerns.",
  },
  {
    icon: Lock,
    title: "Privacy & Security First",
    desc: "Parameterized SQL queries, bcrypt password hashing, JWT role-based moderation, rate limiting, and masked personal emails in public feeds.",
  },
];

const STEPS = [
  { num: "01", title: "Submit Job Details", desc: "Paste job title, company, recruiter email, application URL, and offer text." },
  { num: "02", title: "Analyze Indicators", desc: "Rule engine extracts payment, claims, urgency, email, and URL signals." },
  { num: "03", title: "Normalize Risk Score", desc: "Category caps prevent double-counting and compute a 0–100 LOW/MEDIUM/HIGH tier." },
  { num: "04", title: "Act & Report", desc: "Review highlighted evidence, follow safety steps, or report scams responsibly." },
];

export function HomePage() {
  const [stats, setStats] = useState(null);
  const [recentReports, setRecentReports] = useState([]);
  const [statsError, setStatsError] = useState("");

  useEffect(() => {
    api
      .getCommunityStats()
      .then(setStats)
      .catch((err) => setStatsError(err.message));

    api
      .getReports({ page: 1, page_size: 3 })
      .then((res) => setRecentReports(res.items || []))
      .catch(() => {});
  }, []);

  return (
    <div className="space-y-20 pb-12">
      {/* HERO */}
      <section className="relative overflow-hidden pt-12 sm:pt-16 lg:pt-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-7 space-y-6">
              <div className="inline-flex items-center gap-2 rounded-full border border-cyan-500/30 bg-cyan-500/10 px-3.5 py-1.5 text-xs font-semibold text-cyan-300">
                <Sparkles className="h-3.5 w-3.5" />
                Zero-Cost Cybersecurity Protection for Job Seekers
              </div>

              <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-white leading-[1.1]">
                Your Next Job Shouldn&apos;t Be a{" "}
                <span className="bg-gradient-to-r from-cyan-400 to-blue-500 bg-clip-text text-transparent">
                  Scam.
                </span>
              </h1>

              <p className="text-base sm:text-lg text-slate-300 max-w-2xl leading-relaxed">
                Detect recruitment fraud, analyze suspicious job offers, and protect your career with explainable cybersecurity intelligence.
              </p>

              <div className="flex flex-wrap gap-3.5 pt-1">
                <Link to="/scan" className="btn-primary px-6 py-3 text-sm">
                  Analyze a Job <ArrowRight className="h-4 w-4" />
                </Link>
                <Link to="/report" className="btn-secondary px-6 py-3 text-sm">
                  Report a Scam
                </Link>
              </div>

              {/* Real Database-Derived Statistics */}
              <div className="pt-4">
                <p className="text-[11px] uppercase tracking-wider text-slate-400 mb-2.5 font-semibold">
                  Live MySQL Database Metrics
                </p>
                {statsError ? (
                  <p className="text-xs text-amber-400">
                    Connect MySQL backend to display live database metrics ({statsError}).
                  </p>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="rounded-xl border border-slate-800 bg-navy-900/70 p-3">
                      <div className="text-xl font-extrabold font-mono text-white">
                        {stats ? stats.total_scans : "—"}
                      </div>
                      <div className="text-xs text-slate-400">Jobs Scanned</div>
                    </div>
                    <div className="rounded-xl border border-slate-800 bg-navy-900/70 p-3">
                      <div className="text-xl font-extrabold font-mono text-rose-400">
                        {stats ? stats.high_risk_scans : "—"}
                      </div>
                      <div className="text-xs text-slate-400">High-Risk Alerts</div>
                    </div>
                    <div className="rounded-xl border border-slate-800 bg-navy-900/70 p-3">
                      <div className="text-xl font-extrabold font-mono text-cyan-400">
                        {stats ? stats.total_reports : "—"}
                      </div>
                      <div className="text-xs text-slate-400">Community Reports</div>
                    </div>
                    <div className="rounded-xl border border-slate-800 bg-navy-900/70 p-3">
                      <div className="text-xl font-extrabold font-mono text-emerald-400">
                        {stats ? stats.confirmed_reports : "—"}
                      </div>
                      <div className="text-xs text-slate-400">Verified Concerns</div>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Animated Scan Visualization */}
            <div className="lg:col-span-5">
              <div className="glass-card p-6 relative overflow-hidden border-cyan-500/25">
                <div className="pointer-events-none absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-cyan-400/10 to-transparent animate-scan-beam" />
                <div className="flex items-center justify-between border-b border-slate-800 pb-4 mb-4">
                  <div className="flex items-center gap-2">
                    <Shield className="h-5 w-5 text-cyan-400" />
                    <span className="text-sm font-bold text-white">Heuristic Scanner Preview</span>
                  </div>
                  <span className="rounded-full bg-cyan-500/15 px-2.5 py-0.5 text-[11px] font-mono text-cyan-300">
                    0–100 SCALE
                  </span>
                </div>

                <div className="space-y-3">
                  {[
                    { label: "Payment & Deposit Signals", val: "Cap: 45 pts", tone: "text-rose-300" },
                    { label: "URL & Lookalike Domains", val: "Cap: 30 pts", tone: "text-amber-300" },
                    { label: "Suspicious Placement Claims", val: "Cap: 28 pts", tone: "text-cyan-300" },
                    { label: "Email & Urgency Heuristics", val: "Cap: 35 pts", tone: "text-blue-300" },
                  ].map((row) => (
                    <div
                      key={row.label}
                      className="flex items-center justify-between rounded-xl bg-navy-950/80 border border-slate-800/80 px-4 py-2.5 text-xs"
                    >
                      <span className="text-slate-200 font-medium">{row.label}</span>
                      <span className={`font-mono font-semibold ${row.tone}`}>{row.val}</span>
                    </div>
                  ))}
                </div>

                <div className="mt-5 rounded-xl bg-navy-950/90 border border-slate-800 p-3.5 flex items-start gap-2.5">
                  <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
                  <p className="text-xs text-slate-400 leading-relaxed">
                    Every score includes matched evidence, category caps to prevent over-counting, and clear limitations.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* FEATURES */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto mb-10">
          <h2 className="text-2xl sm:text-3xl font-bold text-white">Built for Explainable Career Safety</h2>
          <p className="mt-2 text-sm text-slate-400">
            Transparent rule-based analysis paired with moderated community intelligence.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {FEATURES.map((f) => {
            const Icon = f.icon;
            return (
              <div key={f.title} className="glass-card p-5 hover:border-cyan-500/40 transition">
                <div className="h-10 w-10 rounded-xl bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center mb-4">
                  <Icon className="h-5 w-5 text-cyan-400" />
                </div>
                <h3 className="text-sm font-bold text-white">{f.title}</h3>
                <p className="mt-2 text-xs text-slate-400 leading-relaxed">{f.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="glass-card p-6 sm:p-8">
          <h2 className="text-xl sm:text-2xl font-bold text-white mb-6">How the Detection Pipeline Works</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {STEPS.map((s) => (
              <div key={s.num} className="rounded-xl border border-slate-800 bg-navy-950/70 p-4">
                <span className="font-mono text-xs font-bold text-cyan-400">STEP {s.num}</span>
                <h3 className="mt-1.5 text-sm font-bold text-white">{s.title}</h3>
                <p className="mt-1.5 text-xs text-slate-400 leading-relaxed">{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* RECENT COMMUNITY ALERTS */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-white">Recent Community Alerts</h2>
            <p className="text-xs text-slate-400 mt-1">
              Submitted by job seekers; unverified reports are clearly labeled until reviewed by moderators.
            </p>
          </div>
          <Link to="/community" className="btn-secondary text-xs py-2">
            Explore All Reports
          </Link>
        </div>

        {recentReports.length === 0 ? (
          <div className="glass-card p-8 text-center">
            <AlertTriangle className="h-7 w-7 text-slate-500 mx-auto mb-2" />
            <p className="text-sm text-slate-300">No community reports recorded yet in MySQL.</p>
            <p className="text-xs text-slate-500 mt-1">
              Submit the first suspicious job alert to help protect other applicants.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {recentReports.map((rep) => (
              <div key={rep.id} className="glass-card p-5 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="text-xs font-semibold text-cyan-300">{rep.scam_category}</span>
                    <StatusBadge status={rep.status} />
                  </div>
                  <h3 className="text-sm font-bold text-white">{rep.company_name}</h3>
                  {rep.job_title && <p className="text-xs text-slate-400 mt-0.5">{rep.job_title}</p>}
                  <p className="mt-2.5 text-xs text-slate-300 line-clamp-3 leading-relaxed">
                    {rep.report_description}
                  </p>
                </div>
                <div className="mt-4 pt-3 border-t border-slate-800 flex items-center justify-between text-[11px] text-slate-400">
                  <span>{rep.domain || "No domain"}</span>
                  <span>{new Date(rep.created_at).toLocaleDateString()}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* BOTTOM CTA */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="glass-card p-8 sm:p-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6 border-cyan-500/30">
          <div className="space-y-2 max-w-2xl">
            <h2 className="text-xl sm:text-2xl font-extrabold text-white">
              Received a Suspicious Job Offer? Check It Before You Respond.
            </h2>
            <p className="text-sm text-slate-300">
              Run an instant heuristic check on the message, email, and link—or submit a moderated community report to protect fellow applicants.
            </p>
          </div>
          <div className="flex flex-wrap gap-3 shrink-0">
            <Link to="/scan" className="btn-primary px-5 py-2.5 text-sm">
              Analyze a Job <ArrowRight className="h-4 w-4" />
            </Link>
            <Link to="/report" className="btn-secondary px-5 py-2.5 text-sm">
              Report a Scam
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
