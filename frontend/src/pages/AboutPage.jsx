import React from "react";
import { AlertTriangle, CheckCircle2, Lock, Shield } from "lucide-react";

export function AboutPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 py-10 space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-white">About FakeJob Alert</h1>
        <p className="text-sm text-slate-400 mt-1">
          Transparent methodology, heuristic limitations, and responsible reporting safeguards.
        </p>
      </div>

      <div className="glass-card p-6 space-y-4">
        <div className="flex items-center gap-2.5">
          <Shield className="h-5 w-5 text-cyan-400" />
          <h2 className="text-lg font-bold text-white">Explainable Heuristic Methodology</h2>
        </div>
        <p className="text-sm text-slate-300 leading-relaxed">
          FakeJob Alert evaluates recruitment listings across independent signal categories—upfront payment demands, suspicious hiring claims, urgency manipulation, email domain anomalies, URL structures, verified community concerns, and optional VirusTotal domain reputation. Each category has an explicit score cap and pattern deduplication so overlapping keywords never artificially inflate a score.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3">
            <div className="font-bold text-emerald-300">LOW (0–24)</div>
            <p className="text-slate-300 mt-1">Few or weak caution signals detected.</p>
          </div>
          <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3">
            <div className="font-bold text-amber-300">MEDIUM (25–59)</div>
            <p className="text-slate-300 mt-1">Verify company & recruiter independently.</p>
          </div>
          <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3">
            <div className="font-bold text-rose-300">HIGH (60–100)</div>
            <p className="text-slate-300 mt-1">Multiple severe fraud indicators present.</p>
          </div>
        </div>
      </div>

      <div className="glass-card p-6 space-y-3">
        <div className="flex items-center gap-2.5">
          <AlertTriangle className="h-5 w-5 text-amber-400" />
          <h2 className="text-lg font-bold text-white">Limitations & Responsible Use</h2>
        </div>
        <ul className="space-y-2 text-sm text-slate-300 leading-relaxed list-disc pl-5">
          <li>Heuristic risk scores are NOT a calibrated probability or definitive legal proof of fraud.</li>
          <li>Weak signals such as Gmail/Outlook usage, HTTP links, or URL shorteners are never treated as fraud proof on their own.</li>
          <li>Optional VirusTotal domain lookups only check domain names when VT_API_KEY is configured and never transmit personal data or full URLs.</li>
          <li>Single community submissions remain labeled &ldquo;Unverified&rdquo; unless reviewed and confirmed by moderators based on evidence.</li>
        </ul>
      </div>

      <div className="glass-card p-6 space-y-3">
        <div className="flex items-center gap-2.5">
          <Lock className="h-5 w-5 text-cyan-400" />
          <h2 className="text-lg font-bold text-white">Security Engineering Controls</h2>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-slate-300">
          <div className="flex items-start gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
            <span>Parameterized SQL queries exclusively via MySQL Connector/Python</span>
          </div>
          <div className="flex items-start gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
            <span>Bcrypt password hashing and JWT role-based admin authorization</span>
          </div>
          <div className="flex items-start gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
            <span>Sliding-window rate limiting on scan & report endpoints</span>
          </div>
          <div className="flex items-start gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
            <span>Duplicate report prevention & unique per-user vote constraints</span>
          </div>
        </div>
      </div>
    </div>
  );
}
