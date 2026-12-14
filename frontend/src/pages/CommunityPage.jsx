import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Building2, ChevronLeft, ChevronRight, Search, ThumbsDown, ThumbsUp } from "lucide-react";
import { api } from "../services/api";
import { useAuth } from "../hooks/useAuth";
import { StatusBadge } from "../components/StatusBadge";
import { AuthModal } from "../components/AuthModal";

const CATEGORIES = [
  "all",
  "Upfront Payment / Fee",
  "Fake Offer Letter",
  "Phishing / Credential Theft",
  "Brand Impersonation",
  "Task / Data Entry Scam",
  "Other",
];

const STATUSES = ["all", "unverified", "under_review", "verified_concern", "rejected"];

export function CommunityPage() {
  const { user } = useAuth();
  const [tab, setTab] = useState("reports");
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");
  const [status, setStatus] = useState("all");
  const [page, setPage] = useState(1);

  const [reports, setReports] = useState([]);
  const [totalReports, setTotalReports] = useState(0);
  const [companies, setCompanies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [authModalOpen, setAuthModalOpen] = useState(false);

  const pageSize = 8;

  const loadData = async () => {
    setLoading(true);
    setError("");
    try {
      if (tab === "reports") {
        const res = await api.getReports({ q: search, category, status, page, page_size: pageSize });
        setReports(res.items || []);
        setTotalReports(res.total || 0);
      } else {
        const res = await api.getCompanies({ q: search, status, page, page_size: 12 });
        setCompanies(res.items || []);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [tab, category, status, page]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setPage(1);
    loadData();
  };

  const handleVote = async (reportId, voteType) => {
    if (!user) {
      setAuthModalOpen(true);
      return;
    }
    try {
      const updated = await api.voteReport(reportId, voteType);
      setReports((prev) => prev.map((r) => (r.id === reportId ? updated : r)));
    } catch (err) {
      setError(err.message);
    }
  };

  const totalPages = Math.max(1, Math.ceil(totalReports / pageSize));

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10 space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white">Community Intelligence</h1>
          <p className="text-sm text-slate-400 mt-1">
            Search reported recruitment scams and inspect moderation status by company or domain.
          </p>
        </div>

        <div className="inline-flex rounded-xl border border-slate-800 bg-navy-900 p-1">
          <button
            onClick={() => {
              setTab("reports");
              setPage(1);
            }}
            className={`rounded-lg px-4 py-1.5 text-xs font-semibold transition ${
              tab === "reports" ? "bg-cyan-500 text-navy-950" : "text-slate-300 hover:text-white"
            }`}
          >
            Scam Reports
          </button>
          <button
            onClick={() => {
              setTab("companies");
              setPage(1);
            }}
            className={`rounded-lg px-4 py-1.5 text-xs font-semibold transition ${
              tab === "companies" ? "bg-cyan-500 text-navy-950" : "text-slate-300 hover:text-white"
            }`}
          >
            Company Intelligence
          </button>
        </div>
      </div>

      {/* Filters */}
      <form onSubmit={handleSearchSubmit} className="glass-card p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3">
        <div className="lg:col-span-5 relative">
          <Search className="h-4 w-4 text-slate-500 absolute left-3.5 top-3" />
          <input
            type="text"
            className="cyber-input pl-10"
            placeholder="Search company, domain, job title, or keyword..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        {tab === "reports" && (
          <div className="lg:col-span-3">
            <select
              className="cyber-input"
              value={category}
              onChange={(e) => {
                setCategory(e.target.value);
                setPage(1);
              }}
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c === "all" ? "All Categories" : c}
                </option>
              ))}
            </select>
          </div>
        )}

        <div className={tab === "reports" ? "lg:col-span-2" : "lg:col-span-5"}>
          <select
            className="cyber-input"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
          >
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {s === "all" ? "All Statuses" : s.replace("_", " ").toUpperCase()}
              </option>
            ))}
          </select>
        </div>

        <button type="submit" className="btn-primary lg:col-span-2">
          Filter
        </button>
      </form>

      {error && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-xs text-rose-300">
          {error}
        </div>
      )}

      {loading ? (
        <div className="glass-card p-10 text-center text-sm text-slate-400">
          Querying MySQL intelligence records...
        </div>
      ) : tab === "reports" ? (
        reports.length === 0 ? (
          <div className="glass-card p-10 text-center text-sm text-slate-400">
            No matching scam reports found.
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {reports.map((rep) => (
                <div key={rep.id} className="glass-card p-5 flex flex-col justify-between space-y-4">
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                      <span className="text-xs font-semibold text-cyan-300">{rep.scam_category}</span>
                      <StatusBadge status={rep.status} />
                    </div>
                    <h3 className="text-base font-bold text-white">{rep.company_name}</h3>
                    {rep.job_title && <p className="text-xs text-slate-400">{rep.job_title}</p>}
                    <p className="mt-2.5 text-xs text-slate-300 leading-relaxed">{rep.report_description}</p>

                    {rep.evidence_description && (
                      <div className="mt-3 rounded-lg bg-navy-950/90 border border-slate-800 px-3 py-2 text-[11px] text-slate-400">
                        <span className="font-semibold text-slate-300">Evidence:</span> {rep.evidence_description}
                      </div>
                    )}
                  </div>

                  <div className="pt-3 border-t border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="text-[11px] text-slate-400 space-x-3">
                      {rep.domain && <span className="font-mono text-slate-300">{rep.domain}</span>}
                      <span>{new Date(rep.created_at).toLocaleDateString()}</span>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => handleVote(rep.id, "confirm")}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-navy-950 px-2.5 py-1 text-[11px] text-slate-300 hover:border-cyan-400/50 hover:text-cyan-300"
                        title="Confirm similar experience"
                      >
                        <ThumbsUp className="h-3.5 w-3.5" /> {rep.confirm_votes}
                      </button>
                      <button
                        onClick={() => handleVote(rep.id, "dispute")}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-navy-950 px-2.5 py-1 text-[11px] text-slate-300 hover:border-amber-400/50 hover:text-amber-300"
                        title="Dispute report"
                      >
                        <ThumbsDown className="h-3.5 w-3.5" /> {rep.dispute_votes}
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Pagination */}
            <div className="flex items-center justify-between pt-2">
              <span className="text-xs text-slate-400">
                Page {page} of {totalPages} ({totalReports} total reports)
              </span>
              <div className="flex gap-2">
                <button
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                  className="btn-secondary py-1.5 px-3 text-xs"
                >
                  <ChevronLeft className="h-4 w-4" /> Prev
                </button>
                <button
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => p + 1)}
                  className="btn-secondary py-1.5 px-3 text-xs"
                >
                  Next <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        )
      ) : companies.length === 0 ? (
        <div className="glass-card p-10 text-center text-sm text-slate-400">
          No company intelligence records yet.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {companies.map((c) => (
            <Link
              key={c.id}
              to={`/companies/${c.id}`}
              className="glass-card p-5 hover:border-cyan-400/50 transition space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Building2 className="h-4 w-4 text-cyan-400 shrink-0" />
                  <h3 className="text-sm font-bold text-white">{c.company_name}</h3>
                </div>
                <StatusBadge status={c.risk_status} />
              </div>
              <div className="text-xs font-mono text-slate-400">{c.domain || "Domain not specified"}</div>
              <div className="flex justify-between text-xs text-slate-300 pt-2 border-t border-slate-800">
                <span>Total Reports: {c.report_count}</span>
                <span className="text-cyan-300">Verified: {c.confirmed_reports}</span>
              </div>
            </Link>
          ))}
        </div>
      )}

      <AuthModal isOpen={authModalOpen} onClose={() => setAuthModalOpen(false)} />
    </div>
  );
}
