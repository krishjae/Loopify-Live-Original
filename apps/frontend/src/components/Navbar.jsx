import { useState, useRef, useEffect } from "react";
import { NavLink } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import Login from "../pages/Login";

export default function Navbar() {
  const { user, logout } = useAuth();
  const [loginMode, setLoginMode] = useState(null); // null | "signin" | "signup"
  const [mobileOpen, setMobileOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const profileRef = useRef(null);

  // Close profile dropdown on outside click
  useEffect(() => {
    const handler = (e) => {
      if (profileRef.current && !profileRef.current.contains(e.target)) {
        setProfileOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const handleLoginSuccess = () => {
    setLoginMode(null);
  };

  const handleLogout = () => {
    setProfileOpen(false);
    logout();
  };

  return (
    <>
      <header className="w-full px-6 lg:px-10 py-4 flex items-center justify-between backdrop-blur-2xl bg-bg/60 sticky top-0 z-50 border-b border-white/[0.04]">
        {/* Logo */}
        <NavLink to="/" className="flex items-center gap-3 group">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-violet-500 via-fuchsia-500 to-amber-400 flex items-center justify-center text-white font-bold text-base shadow-lg shadow-violet-500/25 group-hover:shadow-violet-500/40 transition-shadow">
            L
          </div>
          <span className="font-display text-lg tracking-wide text-white/90 group-hover:text-white transition-colors">
            Loopify<span className="text-fuchsia-400 font-semibold">Live</span>
          </span>
        </NavLink>

        {/* Desktop Nav */}
        <nav className="hidden lg:flex items-center gap-1 text-[13px] font-medium tracking-wide">
          <NavItem to="/production" label="Production" icon="✦" />
          <NavItem to="/learning" label="Learning" icon="♪" />
          <NavItem to="/live-stage" label="Live Stage" icon="◉" />
          <NavItem to="/lyrics-scroller" label="Lyrics" icon="📜" />
        </nav>

        {/* Right Actions */}
        <div className="flex items-center gap-2">
          {user ? (
            /* ── Logged-in: Profile ── */
            <div ref={profileRef} className="relative">
              <button
                onClick={() => setProfileOpen(!profileOpen)}
                className="flex items-center gap-2.5 px-3 py-1.5 rounded-xl bg-white/[0.04] border border-white/[0.06] hover:bg-white/[0.08] transition-all"
              >
                <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-violet-500 to-fuchsia-500 flex items-center justify-center text-white text-xs font-bold">
                  {user.name?.charAt(0)?.toUpperCase() || "U"}
                </div>
                <span className="hidden sm:block text-sm text-white/70 font-medium max-w-[120px] truncate">
                  {user.name}
                </span>
                <svg
                  className={`w-3.5 h-3.5 text-white/30 transition-transform duration-200 ${profileOpen ? "rotate-180" : ""}`}
                  fill="none" stroke="currentColor" viewBox="0 0 24 24"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                </svg>
              </button>

              {/* Dropdown */}
              {profileOpen && (
                <div
                  className="absolute right-0 top-full mt-2 w-56 glass-elevated rounded-2xl p-2 border border-white/[0.08] shadow-2xl"
                  style={{ animation: "fadeIn 0.15s ease-out" }}
                >
                  <div className="px-3 py-2.5 border-b border-white/[0.06] mb-1">
                    <p className="text-sm font-semibold text-white truncate">{user.name}</p>
                    <p className="text-xs text-white/30 truncate">{user.email}</p>
                  </div>
                  <button
                    onClick={handleLogout}
                    className="w-full text-left px-3 py-2 rounded-xl text-sm text-rose-400/70 hover:text-rose-400 hover:bg-rose-500/10 transition-all flex items-center gap-2.5"
                  >
                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                    </svg>
                    Sign Out
                  </button>
                </div>
              )}
            </div>
          ) : (
            /* ── Not logged-in: Log In + Get Started ── */
            <>
              <button
                onClick={() => setLoginMode("signin")}
                className="hidden sm:block px-4 py-2 text-[13px] font-medium text-white/50 hover:text-white transition-colors rounded-lg hover:bg-white/[0.04]"
              >
                Log In
              </button>
              <button
                onClick={() => setLoginMode("signup")}
                className="px-5 py-2 rounded-full glow-btn font-semibold text-[13px] shadow-lg shadow-violet-500/20 hover:shadow-violet-500/35 transition-all"
              >
                <span>Get Started</span>
              </button>
            </>
          )}

          {/* Mobile Menu Toggle */}
          <button
            onClick={() => setMobileOpen(!mobileOpen)}
            className="lg:hidden ml-2 w-9 h-9 rounded-lg bg-white/[0.05] hover:bg-white/[0.08] transition-colors flex items-center justify-center"
          >
            <svg className="w-5 h-5 text-white/70" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              {mobileOpen ? (
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M6 18L18 6M6 6l12 12" />
              ) : (
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 6h16M4 12h16M4 18h16" />
              )}
            </svg>
          </button>
        </div>
      </header>

      {/* Mobile Menu */}
      {mobileOpen && (
        <div className="lg:hidden fixed inset-x-0 top-[57px] z-40 glass-elevated p-4 space-y-1 animate-slide-up border-b border-white/[0.06]">
          <MobileNavItem to="/production" label="Production" icon="✦" onClick={() => setMobileOpen(false)} />
          <MobileNavItem to="/learning" label="Learning" icon="♪" onClick={() => setMobileOpen(false)} />
          <MobileNavItem to="/live-stage" label="Live Stage" icon="◉" onClick={() => setMobileOpen(false)} />
          <MobileNavItem to="/lyrics-scroller" label="Lyrics" icon="📜" onClick={() => setMobileOpen(false)} />

          {/* Mobile auth */}
          {user ? (
            <div className="pt-2 mt-2 border-t border-white/[0.06]">
              <div className="px-4 py-2 flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-violet-500 to-fuchsia-500 flex items-center justify-center text-white text-xs font-bold">
                  {user.name?.charAt(0)?.toUpperCase() || "U"}
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-medium text-white truncate">{user.name}</p>
                  <p className="text-[11px] text-white/30 truncate">{user.email}</p>
                </div>
              </div>
              <button
                onClick={() => { handleLogout(); setMobileOpen(false); }}
                className="w-full mt-1 px-4 py-2.5 rounded-xl text-sm text-rose-400/70 hover:text-rose-400 hover:bg-rose-500/10 transition-all flex items-center gap-2"
              >
                Sign Out
              </button>
            </div>
          ) : (
            <div className="pt-2 mt-2 border-t border-white/[0.06] space-y-2">
              <button
                onClick={() => { setMobileOpen(false); setLoginMode("signin"); }}
                className="w-full py-2.5 rounded-xl bg-white/[0.04] border border-white/[0.08] text-white/70 font-medium text-sm hover:bg-white/[0.08] transition-all"
              >
                Log In
              </button>
              <button
                onClick={() => { setMobileOpen(false); setLoginMode("signup"); }}
                className="w-full py-2.5 rounded-xl glow-btn font-semibold text-sm"
              >
                <span>Get Started</span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* ── Login Overlay ── */}
      {loginMode && (
        <Login
          initialMode={loginMode}
          onSuccess={handleLoginSuccess}
          onClose={() => setLoginMode(null)}
        />
      )}
    </>
  );
}

function NavItem({ to, label, icon }) {
  return (
    <NavLink
      to={to}
      className={({ isActive }) =>
        `px-4 py-2 rounded-lg transition-all duration-200 flex items-center gap-2 ${isActive
          ? "bg-white/[0.08] text-white shadow-inner"
          : "text-white/50 hover:text-white/80 hover:bg-white/[0.04]"
        }`
      }
    >
      <span className="text-[10px] opacity-60">{icon}</span>
      {label}
    </NavLink>
  );
}

function MobileNavItem({ to, label, icon, onClick }) {
  return (
    <NavLink
      to={to}
      onClick={onClick}
      className={({ isActive }) =>
        `block px-4 py-3 rounded-xl transition-all duration-200 flex items-center gap-3 ${isActive
          ? "bg-white/[0.08] text-white"
          : "text-white/60 hover:text-white hover:bg-white/[0.04]"
        }`
      }
    >
      <span className="text-sm opacity-60">{icon}</span>
      <span className="font-medium">{label}</span>
    </NavLink>
  );
}
