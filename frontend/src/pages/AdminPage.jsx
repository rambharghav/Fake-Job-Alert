import React, { useEffect, useState } from "react";
import { CheckCircle2, Clock, Lock, ShieldCheck, XCircle } from "lucide-react";
import { api } from "../services/api";
import { useAuth } from "../hooks/useAuth";
import { StatusBadge } from "../components/StatusBadge";

export function AdminPage() {
  const { user, login } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authError, setAuthError] = useState("");

  const [reports, setReports] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [statusFilter, setStatusFilter] = useState("all");
  const [notesById, setNotesById] = useState({});
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const fetchAdminData = async () => {
    setLoading(true);
    setError("");
    try {
      const [repRes, logRes] = await Promise.all([
        api.getAdminReports(statusFilter),
        api.getAuditLogs(),
      ]);
      setReports(repRes.items || []);
      setAuditLogs(logRes.items || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user?.role === "admin") {
      fetchAdminData();
    }
  }, [user, statusFilter]);

  const handleAdminLogin = async (e) => {
    e.preventDefault();
    setAuthError("");
    try {
      const loggedIn = await login(email, password);
      if (loggedIn.role !== "admin") {
        setAuthError("This account does not have administrator privileges.");
      }
    } catch (err) {
      setAuthError(err.message);
    }
  };

  const handleModerate = async (reportId, newStatus) => {
    setError("");
    try {
      const updated = await api.moderateReport(reportId, newStatus, notesById[reportId] || "");
      setReports((prev) => prev.map((r) => (r.id === reportId ? updated : r)));
      const logs = await api.getAuditLogs();
      setAuditLogs(logs.items || []);
    } catch (err) {
      setError(err.message);
    }
  };

  if (!user || user.role !== "admin") {
    return (
      <div className="mx-auto max-w-md px-4 py-16">
        <div className="glass-card p-6 sm:p-8 space-y-4">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center">
              <Lock className="h-5 w-5 text-cyan-400" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-white">Moderator Sign In</h1>
              <p className="text-xs text-slate-400">JWT role-based administrator authentication required.</p>
            </div>
          </div>

          {authError && (
            <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
              {authError}
            </div>
          )}

          <form onSubmit={handleAdminLogin} className="space-y-3.5">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Admin Email</label>
              <input
                type="email"
                required
                className="cyber-input"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Password</label>
              <input
                type="password"
                required
                className="cyber-input"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
            <button type="submit" className="btn-primary w-full">
              Authenticate as Moderator
            </button>
          </form>

          <p className="text-[11px] text-slate-500 leading-relaxed">
            Run <code className="text-cyan-300">python backend/create_admin.py</code> to provision an admin user in MySQL.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white">Admin Moderation Console</h1>
          <p className="text-sm text-slate-400 mt-1">
            Review community evidence, update verification status, and audit every moderation decision.
          </p>
        </div>

        <select
          className="cyber-input w-full sm:w-56"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          <option value="all">All Statuses</option>
          <option value="unverified">Unverified</option>
          <option value="under_review">Under Review</option>
          <option value="verified_concern">Verified Concern</option>
          <option value="rejected">Rejected</option>
        </select>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-xs text-rose-300">
          {error}
        </div>
      )}

      {/* Basic Moderation Statistics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="glass-card p-4">
          <div className="text-2xl font-extrabold font-mono text-white">{reports.length}</div>
          <div className="text-xs text-slate-400">Loaded Queue Reports</div>
        </div>
        <div className="glass-card p-4">
          <div className="text-2xl font-extrabold font-mono text-slate-300">
            {reports.filter((r) => r.status === "unverified").length}
          </div>
          <div className="text-xs text-slate-400">Unverified</div>
        </div>
        <div className="glass-card p-4">
          <div className="text-2xl font-extrabold font-mono text-amber-300">
            {reports.filter((r) => r.status === "under_review").length}
          </div>
          <div className="text-xs text-slate-400">Under Review</div>
        </div>
        <div className="glass-card p-4">
          <div className="text-2xl font-extrabold font-mono text-rose-400">
            {reports.filter((r) => r.status === "verified_concern").length}
          </div>
          <div className="text-xs text-slate-400">Verified Concerns</div>
        </div>
      </div>

      {/* Moderation Queue */}
      <div className="space-y-4">
        <h2 className="text-lg font-bold text-white">Moderation Queue ({reports.length})</h2>
        {loading ? (
          <div className="glass-card p-8 text-center text-sm text-slate-400">Loading queue...</div>
        ) : reports.length === 0 ? (
          <div className="glass-card p-8 text-center text-sm text-slate-400">No reports in this queue.</div>
        ) : (
          reports.map((rep) => (
            <div key={rep.id} className="glass-card p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-mono text-xs text-slate-500 mr-2">#{rep.id}</span>
                  <span className="text-base font-bold text-white">{rep.company_name}</span>
                  {rep.job_title && <span className="text-xs text-slate-400 ml-2">({rep.job_title})</span>}
                </div>
                <StatusBadge status={rep.status} />
              </div>

              <div className="text-xs text-slate-300 leading-relaxed">{rep.report_description}</div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px] text-slate-400 font-mono bg-navy-950/70 rounded-xl p-3 border border-slate-800">
                <div>Category: {rep.scam_category}</div>
                <div>Email: {rep.recruiter_email || "N/A"}</div>
                <div>Domain: {rep.domain || "N/A"}</div>
              </div>

              <div className="flex flex-col sm:flex-row gap-3 pt-1">
                <input
                  type="text"
                  className="cyber-input text-xs flex-1"
                  placeholder="Optional moderator notes for audit trail..."
                  value={notesById[rep.id] ?? rep.admin_notes ?? ""}
                  onChange={(e) => setNotesById({ ...notesById, [rep.id]: e.target.value })}
                />
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() => handleModerate(rep.id, "under_review")}
                    className="btn-secondary py-2 px-3 text-xs border-amber-500/40 text-amber-300"
                  >
                    <Clock className="h-3.5 w-3.5" /> Under Review
                  </button>
                  <button
                    onClick={() => handleModerate(rep.id, "verified_concern")}
                    className="btn-secondary py-2 px-3 text-xs border-rose-500/40 text-rose-300"
                  >
                    <ShieldCheck className="h-3.5 w-3.5" /> Verify Concern
                  </button>
                  <button
                    onClick={() => handleModerate(rep.id, "rejected")}
                    className="btn-secondary py-2 px-3 text-xs border-emerald-500/40 text-emerald-300"
                  >
                    <XCircle className="h-3.5 w-3.5" /> Reject
                  </button>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Audit Trail */}
      <div className="glass-card p-6 space-y-4">
        <h2 className="text-base font-bold text-white">Moderator Audit Trail</h2>
        {auditLogs.length === 0 ? (
          <p className="text-xs text-slate-400">No moderation actions logged yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-800 text-slate-400">
                <tr>
                  <th className="py-2 pr-4">Moderator</th>
                  <th className="py-2 pr-4">Report</th>
                  <th className="py-2 pr-4">Transition</th>
                  <th className="py-2 pr-4">Notes</th>
                  <th className="py-2">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70 text-slate-300">
                {auditLogs.map((log) => (
                  <tr key={log.id}>
                    <td className="py-2.5 pr-4 font-medium">{log.admin_username}</td>
                    <td className="py-2.5 pr-4">
                      #{log.report_id} ({log.company_name})
                    </td>
                    <td className="py-2.5 pr-4 font-mono">
                      {log.previous_status} → {log.new_status}
                    </td>
                    <td className="py-2.5 pr-4 text-slate-400">{log.notes || "—"}</td>
                    <td className="py-2.5 text-slate-400">
                      {new Date(log.created_at).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
