import React from "react";
import { StatusBadge } from "./StatusBadge";

export function RiskGauge({ score = 0, riskLevel = "LOW" }) {
  const radius = 56;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, Number(score) || 0));
  const strokeDashoffset = circumference - (clamped / 100) * circumference;

  const strokeColor =
    riskLevel === "HIGH" ? "#f43f5e" : riskLevel === "MEDIUM" ? "#f59e0b" : "#10b981";

  return (
    <div className="flex flex-col items-center justify-center p-4">
      <div className="relative h-36 w-36 flex items-center justify-center">
        <svg className="h-36 w-36 -rotate-90" viewBox="0 0 140 140">
          <circle
            cx="70"
            cy="70"
            r={radius}
            fill="none"
            stroke="rgba(148, 163, 184, 0.15)"
            strokeWidth="12"
          />
          <circle
            cx="70"
            cy="70"
            r={radius}
            fill="none"
            stroke={strokeColor}
            strokeWidth="12"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={strokeDashoffset}
            className="transition-all duration-700 ease-out"
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-3xl font-extrabold text-white font-mono">{clamped}</span>
          <span className="text-[11px] uppercase tracking-wider text-slate-400">/ 100</span>
        </div>
      </div>
      <div className="mt-2">
        <StatusBadge status={riskLevel} />
      </div>
    </div>
  );
}
