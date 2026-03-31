import { useState, useEffect } from "react";
import { Routes, Route } from "react-router-dom";
import Layout from "./components/Layout";
import Home from "./pages/Home";
import Production from "./pages/Production";
import Learning from "./pages/Learning";
import LiveStage from "./pages/LiveStage";
import LyricsScroller from "./pages/LyricsScroller";

const SESSION_KEY = "loopify_session";

export default function App() {
  const [user, setUser] = useState(null);

  // Restore session on mount
  useEffect(() => {
    try {
      const raw = localStorage.getItem(SESSION_KEY);
      if (raw) setUser(JSON.parse(raw));
    } catch { }
  }, []);

  const handleLogin = (session) => {
    setUser(session);
  };

  const handleLogout = () => {
    localStorage.removeItem(SESSION_KEY);
    setUser(null);
  };

  return (
    <Routes>
      <Route element={<Layout user={user} onLogin={handleLogin} onLogout={handleLogout} />}>
        <Route path="/" element={<Home />} />
        <Route path="/production" element={<Production />} />
        <Route path="/learning" element={<Learning />} />
        <Route path="/live-stage" element={<LiveStage />} />
        <Route path="/lyrics-scroller" element={<LyricsScroller />} />
      </Route>
    </Routes>
  );
}
