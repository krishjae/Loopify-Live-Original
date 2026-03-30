import { useState, useEffect, useRef } from "react";
import { motion } from "framer-motion";

/* ══════════════════════════════════════════════
   BACKGROUND EFFECTS DATA
   ══════════════════════════════════════════════ */

/* Floating music note particles */
const musicNotes = ["♪", "♫", "♬", "♩", "🎵", "🎶"];
const particles = Array.from({ length: 18 }, (_, i) => ({
  id: i,
  note: musicNotes[i % musicNotes.length],
  x: Math.random() * 100,
  y: Math.random() * 100,
  size: 10 + Math.random() * 16,
  duration: 8 + Math.random() * 12,
  delay: Math.random() * 5,
  drift: -30 + Math.random() * 60,
  opacity: 0.06 + Math.random() * 0.12,
}));

/* Equalizer bars */
const eqBars = Array.from({ length: 32 }, (_, i) => ({
  id: i,
  delay: i * 0.08,
  maxHeight: 20 + Math.random() * 60,
}));

/* ── localStorage auth ── */
const USERS_KEY = "loopify_users";
const SESSION_KEY = "loopify_session";

const DEMO_USER = {
  id: "demo-001",
  name: "Demo User",
  email: "demo@loopify.com",
  password: "demo123",
};

function getUsers() {
  try {
    const raw = localStorage.getItem(USERS_KEY);
    const users = raw ? JSON.parse(raw) : [];
    // Seed demo user if not present
    if (!users.find((u) => u.email === DEMO_USER.email)) {
      users.push({ ...DEMO_USER });
      localStorage.setItem(USERS_KEY, JSON.stringify(users));
    }
    return users;
  } catch {
    localStorage.setItem(USERS_KEY, JSON.stringify([{ ...DEMO_USER }]));
    return [{ ...DEMO_USER }];
  }
}

function saveUsers(users) {
  localStorage.setItem(USERS_KEY, JSON.stringify(users));
}

/* ══════════════════════════════════════════════
   CANVAS PARTICLE RING
   ══════════════════════════════════════════════ */
function ParticleCanvas() {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    let animId;
    let w, h;

    const resize = () => {
      w = canvas.width = window.innerWidth;
      h = canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener("resize", resize);

    // Orbiting dots
    const dots = Array.from({ length: 60 }, (_, i) => ({
      angle: (i / 60) * Math.PI * 2,
      radius: 180 + Math.random() * 120,
      speed: 0.001 + Math.random() * 0.003,
      size: 1 + Math.random() * 2,
      opacity: 0.15 + Math.random() * 0.25,
      color: i % 3 === 0 ? "139,92,246" : i % 3 === 1 ? "217,70,239" : "6,182,212",
    }));

    const draw = () => {
      ctx.clearRect(0, 0, w, h);
      const cx = w / 2;
      const cy = h / 2;

      dots.forEach((d) => {
        d.angle += d.speed;
        const x = cx + Math.cos(d.angle) * d.radius;
        const y = cy + Math.sin(d.angle) * d.radius * 0.5; // Elliptical
        ctx.beginPath();
        ctx.arc(x, y, d.size, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${d.color},${d.opacity})`;
        ctx.fill();
      });

      animId = requestAnimationFrame(draw);
    };
    draw();

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener("resize", resize);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="absolute inset-0 pointer-events-none"
      style={{ opacity: 0.6 }}
    />
  );
}

/* ══════════════════════════════════════════════
   LOGIN COMPONENT
   ══════════════════════════════════════════════ */
export default function Login({ onLogin, onClose, initialMode = "signin" }) {
  const [isSignUp, setIsSignUp] = useState(initialMode === "signup");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  const handleSubmit = (e) => {
    e.preventDefault();
    setError("");

    if (!email.trim() || !password.trim()) {
      setError("Please fill in all fields");
      return;
    }
    if (isSignUp && !name.trim()) {
      setError("Please enter your name");
      return;
    }
    if (isSignUp && password.length < 6) {
      setError("Password must be at least 6 characters");
      return;
    }

    setLoading(true);

    setTimeout(() => {
      const users = getUsers();

      if (isSignUp) {
        if (users.find((u) => u.email.toLowerCase() === email.toLowerCase())) {
          setLoading(false);
          setError("An account with this email already exists");
          return;
        }
        const newUser = { id: `user-${Date.now()}`, name, email, password };
        users.push(newUser);
        saveUsers(users);
        const session = { id: newUser.id, name: newUser.name, email: newUser.email };
        localStorage.setItem(SESSION_KEY, JSON.stringify(session));
        setLoading(false);
        setSuccess(true);
        setTimeout(() => onLogin?.(session), 600);
      } else {
        const match = users.find(
          (u) => u.email.toLowerCase() === email.toLowerCase() && u.password === password
        );
        if (!match) {
          setLoading(false);
          setError("Invalid email or password");
          return;
        }
        const session = { id: match.id, name: match.name, email: match.email };
        localStorage.setItem(SESSION_KEY, JSON.stringify(session));
        setLoading(false);
        setSuccess(true);
        setTimeout(() => onLogin?.(session), 600);
      }
    }, 400);
  };

  const fillDemo = () => {
    setEmail(DEMO_USER.email);
    setPassword(DEMO_USER.password);
    setError("");
  };

  return (
    <section
      className="fixed inset-0 flex items-center justify-center overflow-hidden cursor-pointer"
      style={{ background: "rgba(6, 6, 15, 0.92)", zIndex: 9999, backdropFilter: "blur(8px)" }}
      onClick={(e) => e.target === e.currentTarget && onClose?.()}
    >
      {/* ═══ LAYER 1: Static radial glows ═══ */}
      <div className="absolute inset-0 pointer-events-none">
        <div
          className="absolute top-[10%] left-1/2 -translate-x-1/2 w-[1200px] h-[700px] rounded-full"
          style={{ background: "radial-gradient(ellipse, rgba(139, 92, 246, 0.16), transparent 60%)" }}
        />
        <div
          className="absolute top-[60%] right-[10%] w-[800px] h-[500px] rounded-full"
          style={{ background: "radial-gradient(ellipse, rgba(217, 70, 239, 0.10), transparent 55%)" }}
        />
        <div
          className="absolute bottom-[5%] left-[10%] w-[600px] h-[400px] rounded-full"
          style={{ background: "radial-gradient(ellipse, rgba(6, 182, 212, 0.07), transparent 50%)" }}
        />
        {/* Extra warm glow behind the card */}
        <div
          className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] rounded-full"
          style={{ background: "radial-gradient(circle, rgba(139, 92, 246, 0.08), transparent 60%)" }}
        />
      </div>

      {/* ═══ LAYER 2: Canvas particle ring ═══ */}
      <ParticleCanvas />

      {/* ═══ LAYER 3: Floating music notes ═══ */}
      {particles.map((p) => (
        <motion.span
          key={p.id}
          className="absolute pointer-events-none select-none"
          style={{
            left: `${p.x}%`,
            top: `${p.y}%`,
            fontSize: p.size,
            opacity: 0,
          }}
          animate={{
            y: [0, -120 - Math.random() * 80],
            x: [0, p.drift],
            opacity: [0, p.opacity, p.opacity, 0],
            rotate: [0, 15 + Math.random() * 30],
          }}
          transition={{
            duration: p.duration,
            repeat: Infinity,
            delay: p.delay,
            ease: "easeInOut",
          }}
        >
          {p.note}
        </motion.span>
      ))}

      {/* ═══ LAYER 4: Equalizer bars (bottom) ═══ */}
      <div className="absolute bottom-0 left-0 right-0 flex items-end justify-center gap-[3px] px-4 h-20 pointer-events-none overflow-hidden">
        {eqBars.map((bar) => (
          <motion.div
            key={bar.id}
            className="rounded-t-sm"
            style={{
              width: 3,
              background: "linear-gradient(to top, rgba(139,92,246,0.25), rgba(217,70,239,0.15), transparent)",
            }}
            animate={{
              height: [4, bar.maxHeight, 8, bar.maxHeight * 0.6, 4],
            }}
            transition={{
              duration: 1.8 + Math.random() * 0.8,
              repeat: Infinity,
              delay: bar.delay,
              ease: "easeInOut",
            }}
          />
        ))}
      </div>

      {/* ═══ LAYER 5: Rotating ring ═══ */}
      <motion.div
        className="absolute pointer-events-none"
        style={{
          width: 600,
          height: 600,
          border: "1px solid rgba(139, 92, 246, 0.06)",
          borderRadius: "50%",
          top: "50%",
          left: "50%",
          marginTop: -300,
          marginLeft: -300,
        }}
        animate={{ rotate: 360 }}
        transition={{ duration: 60, repeat: Infinity, ease: "linear" }}
      />
      <motion.div
        className="absolute pointer-events-none"
        style={{
          width: 450,
          height: 450,
          border: "1px dashed rgba(217, 70, 239, 0.05)",
          borderRadius: "50%",
          top: "50%",
          left: "50%",
          marginTop: -225,
          marginLeft: -225,
        }}
        animate={{ rotate: -360 }}
        transition={{ duration: 45, repeat: Infinity, ease: "linear" }}
      />

      {/* ═══ LAYER 6: Grain overlay ═══ */}
      <div className="grain-overlay absolute inset-0 pointer-events-none" />

      {/* ═══════════════════════════════════════
           LOGIN CARD
         ═══════════════════════════════════════ */}
      <motion.div
        initial={{ opacity: 0, y: 30, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
        className="relative z-10 w-full max-w-md mx-4 max-h-[92vh] overflow-y-auto glass-elevated rounded-3xl p-8 cursor-default"
      >
        {/* Close Button */}
        {onClose && (
          <button
            onClick={onClose}
            className="absolute top-5 right-5 w-8 h-8 rounded-full bg-white/[0.06] hover:bg-white/[0.10] flex items-center justify-center text-white/50 hover:text-white transition-all z-30"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        )}
        {/* Success Overlay */}
        {success && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="absolute inset-0 rounded-3xl bg-emerald-500/10 backdrop-blur-sm flex flex-col items-center justify-center z-20"
          >
            <div className="w-16 h-16 rounded-full bg-emerald-500/20 border-2 border-emerald-400 flex items-center justify-center mb-4">
              <svg className="w-8 h-8 text-emerald-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
              </svg>
            </div>
            <p className="text-emerald-400 font-semibold text-lg">
              {isSignUp ? "Account created!" : "Welcome back!"}
            </p>
          </motion.div>
        )}

        {/* Header */}
        <div className="text-center mb-8">
          <motion.div
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ delay: 0.15, duration: 0.4 }}
            className="w-14 h-14 rounded-2xl bg-gradient-to-br from-violet-500 via-fuchsia-500 to-amber-400 flex items-center justify-center text-white font-bold text-2xl mx-auto mb-5 shadow-lg shadow-violet-500/30"
          >
            L
          </motion.div>
          <div className="inline-flex items-center px-3.5 py-1.5 rounded-full bg-white/[0.04] border border-white/[0.06] text-white/50 text-xs font-medium mb-4">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 mr-2.5 animate-pulse" />
            {isSignUp ? "Create Your Account" : "Welcome Back"}
          </div>
          <h1 className="text-3xl font-bold mb-2">
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-violet-400 via-fuchsia-400 to-amber-300">
              {isSignUp ? "Join Loopify" : "Sign In"}
            </span>
          </h1>
          <p className="text-white/40 text-sm">
            {isSignUp
              ? "Start your AI-powered musical journey"
              : "Continue your music creation journey"}
          </p>
        </div>

        {/* Error */}
        {error && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            className="mb-4 px-4 py-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 text-sm flex items-center gap-2"
          >
            <svg className="w-4 h-4 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            {error}
          </motion.div>
        )}

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-3">
          {isSignUp && (
            <input
              type="text"
              required
              placeholder="Full name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-4 py-3 rounded-xl bg-white/[0.04] border border-white/[0.08] text-white placeholder-white/25 outline-none focus:border-violet-500/50 focus:bg-white/[0.06] transition-all text-sm"
            />
          )}
          <input
            type="email"
            required
            placeholder="Email address"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full px-4 py-3 rounded-xl bg-white/[0.04] border border-white/[0.08] text-white placeholder-white/25 outline-none focus:border-violet-500/50 focus:bg-white/[0.06] transition-all text-sm"
          />
          <input
            type="password"
            required
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full px-4 py-3 rounded-xl bg-white/[0.04] border border-white/[0.08] text-white placeholder-white/25 outline-none focus:border-violet-500/50 focus:bg-white/[0.06] transition-all text-sm"
          />

          {!isSignUp && (
            <div className="flex items-center justify-between text-xs pt-1">
              <label className="flex items-center gap-2 text-white/40 cursor-pointer hover:text-white/60 transition-colors">
                <input type="checkbox" className="rounded accent-violet-500" />
                Remember me
              </label>
              <button type="button" className="text-violet-400 hover:text-violet-300 transition-colors">
                Forgot password?
              </button>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3.5 rounded-xl glow-btn font-semibold text-sm mt-1 flex items-center justify-center gap-2 disabled:opacity-60"
          >
            {loading ? (
              <>
                <svg className="w-4 h-4 animate-spin" viewBox="0 0 24 24" fill="none">
                  <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" strokeDasharray="31.4 31.4" strokeLinecap="round" />
                </svg>
                <span>{isSignUp ? "Creating account…" : "Signing in…"}</span>
              </>
            ) : (
              <span>{isSignUp ? "Create Account" : "Sign In"}</span>
            )}
          </button>
        </form>

        {/* Divider */}
        <div className="flex items-center gap-4 my-6">
          <div className="flex-1 h-px bg-white/[0.08]" />
          <span className="text-white/30 text-xs font-medium uppercase tracking-wider">or</span>
          <div className="flex-1 h-px bg-white/[0.08]" />
        </div>

        {/* Social buttons */}
        <div className="grid grid-cols-2 gap-3">
          <button className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white/[0.04] border border-white/[0.08] text-white/60 hover:bg-white/[0.08] hover:text-white transition-all text-sm font-medium">
            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">
              <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 01-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" />
              <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
              <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
              <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
            </svg>
            Google
          </button>
          <button className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white/[0.04] border border-white/[0.08] text-white/60 hover:bg-white/[0.08] hover:text-white transition-all text-sm font-medium">
            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">
              <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0024 12c0-6.63-5.37-12-12-12z" />
            </svg>
            GitHub
          </button>
        </div>

        {/* Toggle */}
        <p className="text-center text-white/40 text-sm mt-6">
          {isSignUp ? "Already have an account?" : "Don't have an account?"}{" "}
          <button
            onClick={() => { setIsSignUp(!isSignUp); setError(""); }}
            className="text-violet-400 hover:text-violet-300 font-medium transition-colors"
          >
            {isSignUp ? "Sign in" : "Sign up"}
          </button>
        </p>

        {/* ── Demo credentials ── */}
        {!isSignUp && (
          <div className="mt-4 px-4 py-3 rounded-xl bg-violet-500/[0.06] border border-violet-500/10">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[10px] text-white/30 font-semibold uppercase tracking-widest mb-1">
                  Demo Login
                </p>
                <p className="text-xs text-white/40">
                  <span className="text-white/50">demo@loopify.com</span>
                  {" · "}
                  <span className="text-white/50">demo123</span>
                </p>
              </div>
              <button
                type="button"
                onClick={fillDemo}
                className="px-3 py-1.5 rounded-lg bg-violet-500/15 hover:bg-violet-500/25 text-violet-400 text-xs font-semibold transition-all"
              >
                Use Demo
              </button>
            </div>
          </div>
        )}
      </motion.div>
    </section>
  );
}
