import React from "react";
import { CheckCircle2, Loader2 } from "lucide-react";

const STEPS = [
  "Validating input & extracting indicators",
  "Scanning payment demands & urgency cues",
  "Analyzing recruiter email & URL domain structure",
  "Checking community intelligence & normalizing risk score",
];

export function ScanProgress({ activeStep }) {
  return (
    <div className="glass-card p-5 border-cyan-500/30">
      <div className="flex items-center gap-3 mb-4">
        <Loader2 className="h-5 w-5 text-cyan-400 animate-spin" />
        <span className="text-sm font-semibold text-cyan-300">
          Running Heuristic Cybersecurity Analysis...
        </span>
      </div>
      <div className="space-y-2.5">
        {STEPS.map((label, idx) => {
          const done = idx < activeStep;
          const current = idx === activeStep;
          return (
            <div key={label} className="flex items-center gap-3 text-xs">
              {done ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
              ) : current ? (
                <Loader2 className="h-4 w-4 text-cyan-400 animate-spin shrink-0" />
              ) : (
                <span className="h-4 w-4 rounded-full border border-slate-700 shrink-0" />
              )}
              <span className={done ? "text-slate-200" : current ? "text-cyan-300 font-medium" : "text-slate-500"}>
                {label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
