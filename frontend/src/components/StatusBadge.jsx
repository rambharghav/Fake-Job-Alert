import React from "react";

export function StatusBadge({ status }) {
  const styles = {
    unverified: "bg-slate-800/90 text-slate-300 border-slate-700",
    under_review: "bg-amber-500/15 text-amber-300 border-amber-500/40",
    verified_concern: "bg-rose-500/15 text-rose-300 border-rose-500/40",
    rejected: "bg-emerald-500/15 text-emerald-300 border-emerald-500/40",
    LOW: "bg-emerald-500/15 text-emerald-300 border-emerald-500/40",
    MEDIUM: "bg-amber-500/15 text-amber-300 border-amber-500/40",
    HIGH: "bg-rose-500/15 text-rose-300 border-rose-500/40",
  };

  const labels = {
    unverified: "Unverified",
    under_review: "Under Review",
    verified_concern: "Verified Concern",
    rejected: "Rejected",
    LOW: "LOW RISK",
    MEDIUM: "MEDIUM RISK",
    HIGH: "HIGH RISK",
  };

  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold tracking-wide ${
        styles[status] || styles.unverified
      }`}
    >
      {labels[status] || status}
    </span>
  );
}
