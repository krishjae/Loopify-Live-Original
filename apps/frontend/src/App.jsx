import { Routes, Route } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import Layout from "./components/Layout";
import Home from "./pages/Home";
import Production from "./pages/Production";
import Learning from "./pages/Learning";
import LiveStage from "./pages/LiveStage";
import LyricsScroller from "./pages/LyricsScroller";

export default function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route element={<Layout />}>
          <Route path="/" element={<Home />} />
          <Route path="/production" element={<Production />} />
          <Route path="/learning" element={<Learning />} />
          <Route path="/live-stage" element={<LiveStage />} />
          <Route path="/lyrics-scroller" element={<LyricsScroller />} />
        </Route>
      </Routes>
    </AuthProvider>
  );
}
