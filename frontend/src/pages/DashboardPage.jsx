import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Activity, Building2, FileWarning, ShieldAlert } from "lucide-react";
import { api } from "../services/api";
import { StatusBadge } from "../components/StatusBadge";

export function DashboardPage() {
  const [stats, setStats] = useState(null);
  const [recentScans, setRecentScans] = useState([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([api.getCommunityStats(), api.getScans({ page: 1, page_size: 6 })])
      .then(([s, sc]) => {
        setStats(s);
        setRecentScans(sc.items || []);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-12 text-center text-sm text-slate-400">
        Loading real-time MySQL telemetry...
      </div>
    );
  }

  if (error || !stats) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-12">
        <div className="glass-card p-6 text-sm text-rose-300">
          Unable to load MySQL analytics: {error}
        </div>
      </div>
    );
  }

  const riskChartData = [
    { name: "HIGH", value: stats.high_risk_scans, color: "#f43f5e" },
    { name: "MEDIUM", value: stats.medium_risk_scans, color: "#f59e0b" },
    { name: "LOW", value: stats.low_risk_scans, color: "#10b981" },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-white">Threat Analytics Dashboard</h1>
        <p className="text-sm text-slate-400 mt-1">
          Live metrics queried directly from MySQL tables (job_scans, scam_reports, company_intelligence).
        </p>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="glass-card p-5 flex items-center gap-4">
          <div className="h-11 w-11 rounded-xl bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center">
            <Activity className="h-5 w-5 text-cyan-400" />
          </div>
          <div>
            <div className="text-2xl font-extrabold font-mono text-white">{stats.total_scans}</div>
            <div className="text-xs text-slate-400">Total Scans</div>
          </div>
        </div>

        <div className="glass-card p-5 flex items-center gap-4">
          <div className="h-11 w-11 rounded-xl bg-rose-500/15 border border-rose-500/30 flex items-center justify-center">
            <ShieldAlert className="h-5 w-5 text-rose-400" />
          </div>
          <div>
            <div className="text-2xl font-extrabold font-mono text-rose-400">{stats.high_risk_scans}</div>
            <div className="text-xs text-slate-400">High-Risk Scans</div>
          </div>
        </div>

        <div className="glass-card p-5 flex items-center gap-4">
          <div className="h-11 w-11 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center">
            <FileWarning className="h-5 w-5 text-amber-400" />
          </div>
          <div>
            <div className="text-2xl font-extrabold font-mono text-white">{stats.total_reports}</div>
            <div className="text-xs text-slate-400">Total Scam Reports</div>
          </div>
        </div>

        <div className="glass-card p-5 flex items-center gap-4">
          <div className="h-11 w-11 rounded-xl bg-blue-500/15 border border-blue-500/30 flex items-center justify-center">
            <Building2 className="h-5 w-5 text-blue-400" />
          </div>
          <div>
            <div className="text-2xl font-extrabold font-mono text-white">{stats.companies_reported}</div>
            <div className="text-xs text-slate-400">Companies Reported</div>
          </div>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="glass-card p-6">
          <h2 className="text-base font-bold text-white mb-4">Scan Risk Distribution</h2>
          {stats.total_scans === 0 ? (
            <div className="h-64 flex items-center justify-center text-xs text-slate-400">
              Run a job scan to populate risk distribution charts.
            </div>
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={riskChartData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={55}
                    outerRadius={88}
                    paddingAngle={4}
                  >
                    {riskChartData.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#081022",
                      borderColor: "#1e293b",
                      borderRadius: "12px",
                      fontSize: "12px",
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="glass-card p-6">
          <h2 className="text-base font-bold text-white mb-4">Monthly Scam Reports</h2>
          {stats.monthly_reports?.length === 0 ? (
            <div className="h-64 flex items-center justify-center text-xs text-slate-400">
              Submit community reports to view monthly trends.
            </div>
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stats.monthly_reports}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis dataKey="month" stroke="#94a3b8" fontSize={12} />
                  <YAxis allowDecimals={false} stroke="#94a3b8" fontSize={12} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#081022",
                      borderColor: "#1e293b",
                      borderRadius: "12px",
                      fontSize: "12px",
                    }}
                  />
                  <Bar dataKey="count" fill="#22d3ee" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Recent Scans & Most Reported Companies */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="glass-card p-6 space-y-4">
          <h2 className="text-base font-bold text-white">Recent Scans</h2>
          {recentScans.length === 0 ? (
            <p className="text-xs text-slate-400">No scans logged yet.</p>
          ) : (
            <div className="space-y-2.5">
              {recentScans.map((sc) => (
                <Link
                  key={sc.id}
                  to={`/scans/${sc.id}`}
                  className="flex items-center justify-between gap-3 rounded-xl border border-slate-800 bg-navy-950/70 px-4 py-3 hover:border-cyan-400/40 transition"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-white truncate">{sc.job_title}</div>
                    <div className="text-xs text-slate-400 truncate">{sc.company || "Unspecified"}</div>
                  </div>
                  <div className="flex items-center gap-2.5 shrink-0">
                    <span className="font-mono text-xs text-slate-300">{sc.risk_score}/100</span>
                    <StatusBadge status={sc.risk_level} />
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>

        <div className="glass-card p-6 space-y-4">
          <h2 className="text-base font-bold text-white">Most Reported Companies</h2>
          {stats.top_companies?.length === 0 ? (
            <p className="text-xs text-slate-400">No companies reported yet.</p>
          ) : (
            <div className="space-y-2.5">
              {stats.top_companies.map((comp) => (
                <Link
                  key={comp.id}
                  to={`/companies/${comp.id}`}
                  className="flex items-center justify-between gap-3 rounded-xl border border-slate-800 bg-navy-950/70 px-4 py-3 hover:border-cyan-400/40 transition"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-white truncate">{comp.company_name}</div>
                    <div className="text-xs text-slate-400 font-mono truncate">
                      {comp.report_count} report(s) · {comp.confirmed_reports} verified
                    </div>
                  </div>
                  <StatusBadge status={comp.risk_status} />
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
