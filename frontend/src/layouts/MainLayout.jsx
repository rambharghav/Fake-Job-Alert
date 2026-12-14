import React, { useState } from "react";
import { Link, NavLink } from "react-router-dom";
import { LogOut, Menu, Shield, ShieldCheck, User, X } from "lucide-react";
import { useAuth } from "../hooks/useAuth";
import { AuthModal } from "../components/AuthModal";

const NAV_ITEMS = [
  { to: "/", label: "Home" },
  { to: "/scan", label: "Scan Job" },
  { to: "/report", label: "Report Scam" },
  { to: "/community", label: "Community Intelligence" },
  { to: "/dashboard", label: "Dashboard" },
  { to: "/about", label: "About" },
];

export function MainLayout({ children }) {
  const { user, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);

  return (
    <div className="min-h-screen flex flex-col">
      <header className="sticky top-0 z-40 border-b border-slate-800/80 bg-navy-950/85 backdrop-blur-md">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex h-16 items-center justify-between gap-4">
            <Link to="/" className="flex items-center gap-2.5 shrink-0">
              <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-cyan-400 to-blue-600 flex items-center justify-center shadow-md shadow-cyan-500/20">
                <Shield className="h-5 w-5 text-navy-950 stroke-[2.4]" />
              </div>
              <div className="leading-tight">
                <span className="text-base font-extrabold tracking-tight text-white">FakeJob</span>
                <span className="text-base font-extrabold tracking-tight text-cyan-400"> Alert</span>
              </div>
            </Link>

            <nav className="hidden lg:flex items-center gap-1">
              {NAV_ITEMS.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === "/"}
                  className={({ isActive }) =>
                    `px-3 py-2 rounded-lg text-sm font-medium transition ${
                      isActive
                        ? "bg-cyan-500/15 text-cyan-300"
                        : "text-slate-300 hover:text-white hover:bg-slate-800/60"
                    }`
                  }
                >
                  {item.label}
                </NavLink>
              ))}
              {user?.role === "admin" && (
                <NavLink
                  to="/admin"
                  className={({ isActive }) =>
                    `px-3 py-2 rounded-lg text-sm font-medium transition ${
                      isActive
                        ? "bg-rose-500/15 text-rose-300"
                        : "text-rose-300/90 hover:bg-rose-500/10"
                    }`
                  }
                >
                  Admin
                </NavLink>
              )}
            </nav>

            <div className="hidden lg:flex items-center gap-3">
              {user ? (
                <div className="flex items-center gap-2.5">
                  <div className="flex items-center gap-2 rounded-xl border border-slate-700/80 bg-navy-900 px-3 py-1.5 text-xs">
                    {user.role === "admin" ? (
                      <ShieldCheck className="h-4 w-4 text-cyan-400" />
                    ) : (
                      <User className="h-4 w-4 text-slate-400" />
                    )}
                    <span className="font-medium text-slate-200">{user.username}</span>
                    {user.role === "admin" && (
                      <span className="rounded bg-cyan-500/20 px-1.5 py-0.5 text-[10px] font-bold text-cyan-300 uppercase">
                        Admin
                      </span>
                    )}
                  </div>
                  <button
                    onClick={logout}
                    className="rounded-xl border border-slate-800 p-2 text-slate-400 hover:text-white hover:border-slate-700"
                    title="Sign out"
                  >
                    <LogOut className="h-4 w-4" />
                  </button>
                </div>
              ) : (
                <button onClick={() => setAuthOpen(true)} className="btn-secondary py-2 px-4 text-xs">
                  Sign In
                </button>
              )}
            </div>

            <button
              onClick={() => setMobileOpen((prev) => !prev)}
              className="lg:hidden rounded-xl border border-slate-800 p-2 text-slate-300 hover:text-white"
              aria-label="Toggle navigation menu"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {mobileOpen && (
          <div className="lg:hidden border-t border-slate-800 bg-navy-950 px-4 py-4 space-y-1.5">
            {NAV_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === "/"}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `block px-3 py-2.5 rounded-xl text-sm font-medium ${
                    isActive ? "bg-cyan-500/15 text-cyan-300" : "text-slate-300 hover:bg-slate-900"
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
            {user?.role === "admin" && (
              <NavLink
                to="/admin"
                onClick={() => setMobileOpen(false)}
                className="block px-3 py-2.5 rounded-xl text-sm font-medium text-rose-300 hover:bg-rose-500/10"
              >
                Admin Moderation
              </NavLink>
            )}
            <div className="pt-3 border-t border-slate-800 flex items-center justify-between">
              {user ? (
                <>
                  <span className="text-xs text-slate-300">Signed in as {user.username}</span>
                  <button
                    onClick={() => {
                      logout();
                      setMobileOpen(false);
                    }}
                    className="btn-secondary py-1.5 px-3 text-xs"
                  >
                    Sign Out
                  </button>
                </>
              ) : (
                <button
                  onClick={() => {
                    setAuthOpen(true);
                    setMobileOpen(false);
                  }}
                  className="btn-primary w-full py-2 text-xs"
                >
                  Sign In / Register
                </button>
              )}
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">{children}</main>

      <footer className="border-t border-slate-800/80 bg-navy-950/90 mt-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-white">FakeJob Alert — Recruitment Fraud Intelligence</p>
            <p className="text-xs text-slate-400 mt-1 max-w-2xl">
              Disclaimer: Heuristic risk scores and community reports provide informational guidance only and do not constitute definitive legal proof of fraud.
            </p>
          </div>
          <div className="flex flex-wrap gap-4 text-xs text-slate-400">
            <Link to="/scan" className="hover:text-cyan-300">Scan Job</Link>
            <Link to="/report" className="hover:text-cyan-300">Report Scam</Link>
            <Link to="/community" className="hover:text-cyan-300">Community Intel</Link>
            <Link to="/admin" className="hover:text-cyan-300">Moderator Portal</Link>
          </div>
        </div>
      </footer>

      <AuthModal isOpen={authOpen} onClose={() => setAuthOpen(false)} />
    </div>
  );
}
