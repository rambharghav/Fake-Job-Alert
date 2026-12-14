import React, { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { AlertCircle, CheckCircle2, Flag, Shield } from "lucide-react";
import { api } from "../services/api";

const CATEGORIES = [
  "Upfront Payment / Fee",
  "Fake Offer Letter",
  "Phishing / Credential Theft",
  "Brand Impersonation",
  "Task / Data Entry Scam",
  "Other",
];

export function ReportPage() {
  const location = useLocation();
  const prefill = location.state?.prefill || {};

  const [form, setForm] = useState({
    job_title: prefill.job_title || "",
    company_name: prefill.company_name || "",
    recruiter_email: prefill.recruiter_email || "",
    job_url: prefill.job_url || "",
    scam_category: "Upfront Payment / Fee",
    report_description: prefill.report_description || "",
    evidence_description: "",
  });

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [createdReport, setCreatedReport] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (form.company_name.trim().length < 2) {
      setError("Company name is required.");
      return;
    }
    if (form.report_description.trim().length < 20) {
      setError("Please provide at least 20 characters describing what happened.");
      return;
    }

    setSubmitting(true);
    try {
      const data = await api.submitReport(form);
      setCreatedReport(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 py-10 space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-white">Report a Suspected Job Scam</h1>
        <p className="text-sm text-slate-400 mt-1">
          Submit factual details to help warn other job seekers while keeping moderation responsible.
        </p>
      </div>

      {/* Privacy & Responsible Reporting Notice */}
      <div className="glass-card p-4 border-cyan-500/25 flex items-start gap-3">
        <Shield className="h-5 w-5 text-cyan-400 shrink-0 mt-0.5" />
        <div className="text-xs text-slate-300 space-y-1 leading-relaxed">
          <p className="font-semibold text-white">Responsible Reporting & Privacy Policy</p>
          <p>
            New submissions start as <span className="text-slate-100 font-medium">Unverified</span> until reviewed by moderators. Do not paste your personal Aadhaar, PAN, bank account numbers, or private phone numbers. Recruiter email local-parts are automatically masked in public feeds.
          </p>
        </div>
      </div>

      {createdReport ? (
        <div className="glass-card p-8 text-center space-y-4 border-emerald-500/35">
          <CheckCircle2 className="h-12 w-12 text-emerald-400 mx-auto" />
          <h2 className="text-xl font-bold text-white">Report Submitted (#{createdReport.id})</h2>
          <p className="text-sm text-slate-300 max-w-lg mx-auto">
            Your report against <span className="font-semibold text-white">{createdReport.company_name}</span> has been recorded in MySQL with status{" "}
            <span className="font-mono text-cyan-300">{createdReport.status}</span> and queued for moderator review.
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <Link to="/community" className="btn-primary text-xs">
              View Community Intelligence
            </Link>
            <button
              onClick={() => {
                setCreatedReport(null);
                setForm({
                  job_title: "",
                  company_name: "",
                  recruiter_email: "",
                  job_url: "",
                  scam_category: "Upfront Payment / Fee",
                  report_description: "",
                  evidence_description: "",
                });
              }}
              className="btn-secondary text-xs"
            >
              Submit Another Report
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="glass-card p-6 sm:p-8 space-y-5">
          {error && (
            <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 flex items-start gap-2 text-xs text-rose-300">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">
                Company / Organization Name <span className="text-rose-400">*</span>
              </label>
              <input
                type="text"
                required
                className="cyber-input"
                placeholder="Company or impersonated name"
                value={form.company_name}
                onChange={(e) => setForm({ ...form, company_name: e.target.value })}
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Job Title</label>
              <input
                type="text"
                className="cyber-input"
                placeholder="e.g. Data Entry / Software Trainee"
                value={form.job_title}
                onChange={(e) => setForm({ ...form, job_title: e.target.value })}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Recruiter Email</label>
              <input
                type="text"
                className="cyber-input"
                placeholder="recruiter@example.com"
                value={form.recruiter_email}
                onChange={(e) => setForm({ ...form, recruiter_email: e.target.value })}
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Job Posting URL</label>
              <input
                type="text"
                className="cyber-input"
                placeholder="https://..."
                value={form.job_url}
                onChange={(e) => setForm({ ...form, job_url: e.target.value })}
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">
              Scam Category <span className="text-rose-400">*</span>
            </label>
            <select
              className="cyber-input"
              value={form.scam_category}
              onChange={(e) => setForm({ ...form, scam_category: e.target.value })}
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">
              What Happened? <span className="text-rose-400">*</span>
            </label>
            <textarea
              required
              rows={5}
              className="cyber-input resize-y"
              placeholder="Describe the suspicious request (e.g. fee amount demanded, interview bypass, phishing link)..."
              value={form.report_description}
              onChange={(e) => setForm({ ...form, report_description: e.target.value })}
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">
              Evidence Summary (without personal PII)
            </label>
            <textarea
              rows={3}
              className="cyber-input resize-y"
              placeholder="e.g. Requested ₹2,500 refundable security deposit before onboarding; spoofed .xyz domain."
              value={form.evidence_description}
              onChange={(e) => setForm({ ...form, evidence_description: e.target.value })}
            />
          </div>

          <button type="submit" disabled={submitting} className="btn-primary w-full py-3">
            <Flag className="h-4 w-4" />
            {submitting ? "Submitting Report..." : "Submit Community Report"}
          </button>
        </form>
      )}
    </div>
  );
}
