import React from "react";
import { AlertTriangle, ShieldAlert, Info } from "lucide-react";

const CATEGORY_LABELS = {
  payment: "Payment Red Flag",
  claims: "Suspicious Claim",
  urgency: "Urgency Manipulation",
  email: "Email Indicator",
  url: "URL & Domain",
  community: "Community Intelligence",
  external: "External Reputation",
};

export function IndicatorCard({ indicator }) {
  const sev = indicator.severity || "low";
  const borderClass =
    sev === "high"
      ? "border-rose-500/35 bg-rose-950/15"
      : sev === "medium"
      ? "border-amber-500/35 bg-amber-950/15"
      : "border-cyan-500/25 bg-navy-950/60";

  const Icon = sev === "high" ? ShieldAlert : sev === "medium" ? AlertTriangle : Info;
  const iconColor =
    sev === "high" ? "text-rose-400" : sev === "medium" ? "text-amber-400" : "text-cyan-400";

  return (
    <div className={`rounded-xl border p-4 transition ${borderClass}`}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex items-start gap-2.5">
          <Icon className={`h-5 w-5 shrink-0 mt-0.5 ${iconColor}`} />
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                {CATEGORY_LABELS[indicator.category] || indicator.category}
              </span>
              <span className="text-xs font-mono rounded bg-slate-800 px-2 py-0.5 text-cyan-300">
                +{indicator.points} pts
              </span>
            </div>
            <h4 className="mt-1 text-sm font-semibold text-white">{indicator.name}</h4>
          </div>
        </div>
        <span
          className={`text-[11px] font-bold uppercase px-2 py-0.5 rounded-md ${
            sev === "high"
              ? "bg-rose-500/20 text-rose-300"
              : sev === "medium"
              ? "bg-amber-500/20 text-amber-300"
              : "bg-cyan-500/15 text-cyan-300"
          }`}
        >
          {sev}
        </span>
      </div>

      <p className="mt-2 text-xs text-slate-300 leading-relaxed">{indicator.description}</p>

      {indicator.evidence && (
        <div className="mt-2.5 rounded-lg bg-navy-950/90 border border-slate-800 px-3 py-1.5 font-mono text-xs text-amber-200 break-all">
          Evidence: &ldquo;{indicator.evidence}&rdquo;
        </div>
      )}

      {indicator.why_it_matters && (
        <p className="mt-2 text-xs text-slate-400">
          <span className="font-semibold text-slate-300">Why it matters:</span> {indicator.why_it_matters}
        </p>
      )}
    </div>
  );
}
