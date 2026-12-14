import React, { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Building2, Info } from "lucide-react";
import { api } from "../services/api";
import { StatusBadge } from "../components/StatusBadge";

export function CompanyDetailPage() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .getCompanyDetail(id)
      .then(setData)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-12 text-center text-sm text-slate-400">
        Loading company intelligence...
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-12 space-y-4">
        <Link to="/community" className="btn-secondary text-xs">
          <ArrowLeft className="h-4 w-4" /> Back to Community Intelligence
        </Link>
        <div className="glass-card p-6 text-sm text-rose-300">{error || "Company not found."}</div>
      </div>
    );
  }

  const { company, reports } = data;

  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-10 space-y-6">
      <Link to="/community" className="inline-flex items-center gap-1.5 text-xs text-cyan-400 hover:underline">
        <ArrowLeft className="h-3.5 w-3.5" /> Back to Community Intelligence
      </Link>

      <div className="glass-card p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="h-11 w-11 rounded-xl bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center">
              <Building2 className="h-5 w-5 text-cyan-400" />
            </div>
            <div>
              <h1 className="text-2xl font-extrabold text-white">{company.company_name}</h1>
              <p className="text-xs font-mono text-slate-400">{company.domain || "No domain recorded"}</p>
            </div>
          </div>
          <StatusBadge status={company.risk_status} />
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 pt-2">
          <div className="rounded-xl bg-navy-950/80 border border-slate-800 p-3">
            <div className="text-lg font-bold font-mono text-white">{company.report_count}</div>
            <div className="text-xs text-slate-400">Submitted Reports</div>
          </div>
          <div className="rounded-xl bg-navy-950/80 border border-slate-800 p-3">
            <div className="text-lg font-bold font-mono text-rose-400">{company.confirmed_reports}</div>
            <div className="text-xs text-slate-400">Moderator-Verified Concerns</div>
          </div>
          <div className="rounded-xl bg-navy-950/80 border border-slate-800 p-3 col-span-2 sm:col-span-1">
            <div className="text-sm font-bold text-slate-200">
              {new Date(company.updated_at).toLocaleDateString()}
            </div>
            <div className="text-xs text-slate-400">Last Updated</div>
          </div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-navy-950/70 p-3.5 flex items-start gap-2.5 text-xs text-slate-400">
          <Info className="h-4 w-4 text-cyan-400 shrink-0 mt-0.5" />
          <span>
            Unverified allegations do not prove misconduct—scammers frequently impersonate legitimate brands. Always verify official domains independently.
          </span>
        </div>
      </div>

      <div className="space-y-3">
        <h2 className="text-lg font-bold text-white">Report History ({reports.length})</h2>
        {reports.map((rep) => (
          <div key={rep.id} className="glass-card p-5 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-cyan-300">{rep.scam_category}</span>
              <StatusBadge status={rep.status} />
            </div>
            {rep.job_title && <h3 className="text-sm font-bold text-white">{rep.job_title}</h3>}
            <p className="text-xs text-slate-300 leading-relaxed">{rep.report_description}</p>
            <div className="text-[11px] text-slate-500 pt-1">
              Reported on {new Date(rep.created_at).toLocaleDateString()}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
