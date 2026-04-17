import { useState, useRef, useEffect, useCallback } from "react";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../components/Toast";
import SavedItemsDrawer from "../components/SavedItemsDrawer";
import {
  saveLyrics, getSavedLyrics, getSavedLyricsById,
  updateSavedLyrics, deleteSavedLyrics
} from "../utils/api";

/* ── PDF.js setup ── */
import * as pdfjsLib from "pdfjs-dist";
pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  "pdfjs-dist/build/pdf.worker.mjs",
  import.meta.url
).toString();

/* ═════════════════════════════════════════════
   LYRICS SCROLLER — Loopify Live
   ═════════════════════════════════════════════ */

export default function LyricsScroller() {
  const { user, token } = useAuth();
  const [ToastContainer, showToast] = useToast();

  /* ── State ── */
  const [songTitle, setSongTitle] = useState("");
  const [lyricsText, setLyricsText] = useState("");
  const [fileName, setFileName] = useState("");
  const [isScrolling, setIsScrolling] = useState(false);
  const [scrollSpeed, setScrollSpeed] = useState(1); // 0.25 – 5
  const [fontSize, setFontSize] = useState(20); // 12 – 48
  const [showDisplay, setShowDisplay] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  /* ── Saved items state ── */
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [savedItems, setSavedItems] = useState([]);
  const [savedLoading, setSavedLoading] = useState(false);
  const [currentSaveId, setCurrentSaveId] = useState(null); // ID of currently loaded save

  const scrollContainerRef = useRef(null);
  const animFrameRef = useRef(null);
  const lastTimeRef = useRef(null);
  const fileInputRef = useRef(null);
  const fullscreenRef = useRef(null);
  const speedRef = useRef(scrollSpeed);

  // Keep the ref in sync so the animation loop always reads the latest speed
  useEffect(() => { speedRef.current = scrollSpeed; }, [scrollSpeed]);

  /* ── Accepted formats ── */
  const ACCEPTED =
    ".txt,.pdf,.doc,.docx,.rtf,.md,.csv,.html,.htm,.xml,.json,.srt,.lrc";

  /* ── Extract text from PDF ── */
  const extractPdfText = async (file) => {
    const buffer = await file.arrayBuffer();
    const pdf = await pdfjsLib.getDocument({ data: buffer }).promise;
    let text = "";
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      const content = await page.getTextContent();
      text += content.items.map((s) => s.str).join(" ") + "\n\n";
    }
    return text.trim();
  };

  /* ── Read text file ── */
  const readTextFile = (file) =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsText(file);
    });

  /* ── Handle file upload ── */
  const handleFile = async (file) => {
    if (!file) return;
    setFileName(file.name);

    try {
      let text;
      if (file.type === "application/pdf" || file.name.endsWith(".pdf")) {
        text = await extractPdfText(file);
      } else {
        text = await readTextFile(file);
      }
      setLyricsText(text);
      setCurrentSaveId(null); // new content, not from a save
    } catch (err) {
      console.error("File read error:", err);
      setLyricsText(`[Error reading file: ${err.message}]`);
    }
  };

  const onFileInputChange = (e) => handleFile(e.target.files?.[0]);

  /* ── Drag & Drop ── */
  const onDragOver = (e) => {
    e.preventDefault();
    setIsDragOver(true);
  };
  const onDragLeave = () => setIsDragOver(false);
  const onDrop = (e) => {
    e.preventDefault();
    setIsDragOver(false);
    handleFile(e.dataTransfer.files?.[0]);
  };

  /* ── Auto scroll ── */
  const scrollStep = useCallback(
    (timestamp) => {
      if (!lastTimeRef.current) lastTimeRef.current = timestamp;
      const delta = (timestamp - lastTimeRef.current) / 1000;
      lastTimeRef.current = timestamp;

      const el = scrollContainerRef.current;
      if (el) {
        // Exponential curve: slow crawl at low end, genuinely fast at high end
        const spd = speedRef.current;
        const pps = 20 * spd * spd;
        el.scrollTop += pps * delta;
        // Stop if reached bottom
        if (el.scrollTop + el.clientHeight >= el.scrollHeight - 2) {
          setIsScrolling(false);
          return;
        }
      }
      animFrameRef.current = requestAnimationFrame(scrollStep);
    },
    [] // stable — never recreated
  );

  useEffect(() => {
    if (isScrolling) {
      lastTimeRef.current = null;
      animFrameRef.current = requestAnimationFrame(scrollStep);
    } else {
      cancelAnimationFrame(animFrameRef.current);
    }
    return () => cancelAnimationFrame(animFrameRef.current);
  }, [isScrolling, scrollStep]);

  /* ── Fullscreen ── */
  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      fullscreenRef.current?.requestFullscreen();
      setIsFullscreen(true);
    } else {
      document.exitFullscreen();
      setIsFullscreen(false);
    }
  };

  useEffect(() => {
    const handler = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", handler);
    return () => document.removeEventListener("fullscreenchange", handler);
  }, []);

  /* ── Show the lyrics display ── */
  const canDisplay = lyricsText.trim().length > 0;

  const openDisplay = () => {
    if (canDisplay) setShowDisplay(true);
  };

  const backToEditor = () => {
    setShowDisplay(false);
    setIsScrolling(false);
    if (scrollContainerRef.current) scrollContainerRef.current.scrollTop = 0;
  };

  const startNewSong = () => {
    setShowDisplay(false);
    setIsScrolling(false);
    setSongTitle("");
    setLyricsText("");
    setFileName("");
    setCurrentSaveId(null);
    if (scrollContainerRef.current) scrollContainerRef.current.scrollTop = 0;
    showToast("Ready for new lyrics!", "info");
  };

  /* ═══════════════════════════════════════════
     SAVE / LOAD / DELETE
     ═══════════════════════════════════════════ */

  const handleSave = async () => {
    if (!user || !token) {
      showToast("Please log in to save lyrics", "error");
      return;
    }
    if (!lyricsText.trim()) {
      showToast("Nothing to save — add some lyrics first", "error");
      return;
    }
    try {
      const data = {
        title: songTitle || "Untitled",
        lyrics: lyricsText,
        scrollSpeed,
        fontSize,
      };
      if (currentSaveId) {
        await updateSavedLyrics(currentSaveId, data, token);
        showToast("Lyrics updated!", "success");
      } else {
        const result = await saveLyrics(data, token);
        setCurrentSaveId(result._id);
        showToast("Lyrics saved!", "success");
      }
    } catch (err) {
      showToast(err.message || "Failed to save", "error");
    }
  };

  const handleOpenDrawer = async () => {
    setDrawerOpen(true);
    if (!token) return;
    setSavedLoading(true);
    try {
      const items = await getSavedLyrics(token);
      setSavedItems(items);
    } catch {
      setSavedItems([]);
    }
    setSavedLoading(false);
  };

  const handleLoadItem = async (item) => {
    try {
      const full = await getSavedLyricsById(item._id, token);
      setSongTitle(full.title || "");
      setLyricsText(full.lyrics || "");
      setScrollSpeed(full.scrollSpeed ?? 1);
      setFontSize(full.fontSize ?? 20);
      setCurrentSaveId(full._id);
      setFileName("");
      setDrawerOpen(false);
      setShowDisplay(false);
      showToast("Lyrics loaded!", "info");
    } catch (err) {
      showToast("Failed to load", "error");
    }
  };

  const handleDeleteItem = async (id) => {
    try {
      await deleteSavedLyrics(id, token);
      setSavedItems((prev) => prev.filter((i) => i._id !== id));
      if (currentSaveId === id) setCurrentSaveId(null);
      showToast("Deleted!", "success");
    } catch (err) {
      showToast("Failed to delete", "error");
    }
  };

  /* ═══════════════════════════════════════════
     RENDER
     ═══════════════════════════════════════════ */

  /* ── INPUT VIEW ── */
  if (!showDisplay) {
    return (
      <main className="max-w-3xl mx-auto px-4 sm:px-6 py-12">
        <ToastContainer />

        {/* Header */}
        <div className="text-center mb-10">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-cyan-500/10 border border-cyan-500/20 text-cyan-400 text-xs font-semibold tracking-widest uppercase mb-4">
            <span className="text-base">📜</span> Lyrics Scroller
          </div>
          <h1 className="text-3xl sm:text-4xl font-bold bg-gradient-to-r from-violet-400 via-fuchsia-400 to-cyan-400 bg-clip-text text-transparent leading-snug">
            Lyrics Scroller
          </h1>
          <p className="mt-3 text-white/50 text-sm max-w-md mx-auto">
            Paste or upload your lyrics, set the vibe, and scroll hands‑free
            while you play.
          </p>
        </div>

        {/* Card */}
        <div className="glass-elevated rounded-2xl p-6 sm:p-8 space-y-6">
          {/* Top action bar */}
          <div className="flex items-center justify-between">
            <div className="text-xs text-white/30 font-medium">
              {currentSaveId && (
                <span className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-emerald-500/10 border border-emerald-500/20 text-emerald-400">
                  <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                  Saved
                </span>
              )}
            </div>
            <div className="flex items-center gap-2">
              {user && (
                <button
                  onClick={handleOpenDrawer}
                  className="px-3 py-1.5 rounded-lg bg-white/[0.04] border border-white/[0.08] text-white/50 hover:text-white hover:bg-white/[0.08] transition-all text-xs font-medium flex items-center gap-1.5"
                >
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 8h14M5 8a2 2 0 110-4h14a2 2 0 110 4M5 8v10a2 2 0 002 2h10a2 2 0 002-2V8m-9 4h4" />
                  </svg>
                  My Saved
                </button>
              )}
            </div>
          </div>

          {/* Song Title */}
          <div>
            <label
              htmlFor="song-title"
              className="block text-xs font-semibold uppercase tracking-widest text-white/40 mb-2"
            >
              Song Title
            </label>
            <input
              id="song-title"
              type="text"
              placeholder="e.g. Bohemian Rhapsody"
              value={songTitle}
              onChange={(e) => setSongTitle(e.target.value)}
              className="w-full rounded-xl bg-white/[0.04] border border-white/[0.08] px-4 py-3 text-white placeholder:text-white/25 focus:outline-none focus:border-violet-500/50 focus:ring-1 focus:ring-violet-500/30 transition-all text-sm"
            />
          </div>

          {/* Text Area */}
          <div>
            <label
              htmlFor="lyrics-text"
              className="block text-xs font-semibold uppercase tracking-widest text-white/40 mb-2"
            >
              Lyrics / Text
            </label>
            <textarea
              id="lyrics-text"
              placeholder="Paste your lyrics here…"
              value={lyricsText}
              onChange={(e) => {
                setLyricsText(e.target.value);
                setFileName("");
              }}
              rows={10}
              className="w-full rounded-xl bg-white/[0.04] border border-white/[0.08] px-4 py-3 text-white placeholder:text-white/25 focus:outline-none focus:border-violet-500/50 focus:ring-1 focus:ring-violet-500/30 transition-all text-sm resize-y min-h-[120px] leading-relaxed"
            />
          </div>

          {/* File Upload Zone */}
          <div
            onClick={() => fileInputRef.current?.click()}
            onDragOver={onDragOver}
            onDragLeave={onDragLeave}
            onDrop={onDrop}
            className={`relative cursor-pointer rounded-xl border-2 border-dashed transition-all duration-300 flex flex-col items-center justify-center py-8 px-4 text-center ${isDragOver
                ? "border-cyan-500 bg-cyan-500/10 scale-[1.01]"
                : "border-white/10 hover:border-violet-500/40 hover:bg-white/[0.02]"
              }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept={ACCEPTED}
              onChange={onFileInputChange}
              className="hidden"
            />

            <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-violet-500/20 to-fuchsia-500/20 flex items-center justify-center mb-3">
              <svg
                className="w-6 h-6 text-violet-400"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={1.5}
                  d="M12 16V4m0 0L8 8m4-4l4 4M4 16v2a2 2 0 002 2h12a2 2 0 002-2v-2"
                />
              </svg>
            </div>

            <p className="text-sm text-white/60 font-medium">
              Drag & drop or{" "}
              <span className="text-violet-400 underline underline-offset-2">
                browse
              </span>
            </p>
            <p className="text-xs text-white/30 mt-1">
              Supports TXT, PDF, DOC, MD, SRT, LRC & more
            </p>

            {fileName && (
              <div className="mt-3 inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/20">
                <span className="text-emerald-400 text-xs">✓</span>
                <span className="text-emerald-300 text-xs font-medium truncate max-w-[200px]">
                  {fileName}
                </span>
              </div>
            )}
          </div>

          {/* Action Buttons */}
          <div className="flex items-center gap-3">
            <button
              onClick={openDisplay}
              disabled={!canDisplay}
              className={`flex-1 py-3.5 rounded-xl font-semibold text-sm tracking-wide transition-all duration-300 ${canDisplay
                  ? "glow-btn cursor-pointer"
                  : "bg-white/[0.06] text-white/25 cursor-not-allowed"
                }`}
            >
              <span className="flex items-center justify-center gap-2">
                <svg
                  className="w-4 h-4"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z"
                  />
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                  />
                </svg>
                Launch Lyrics Display
              </span>
            </button>

            {user && canDisplay && (
              <button
                onClick={handleSave}
                className="px-5 py-3.5 rounded-xl bg-white/[0.04] border border-white/[0.08] text-white/60 hover:text-white hover:bg-white/[0.08] hover:border-violet-500/20 transition-all text-sm font-semibold flex items-center gap-2"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-3m-1 4l-3 3m0 0l-3-3m3 3V4" />
                </svg>
                {currentSaveId ? "Update" : "Save"}
              </button>
            )}
          </div>

          {/* Add New Song — shown when current lyrics are saved or content exists */}
          {canDisplay && (
            <button
              onClick={startNewSong}
              className="w-full py-3 rounded-xl border-2 border-dashed border-white/[0.08] hover:border-cyan-500/30 bg-transparent hover:bg-cyan-500/[0.04] text-white/40 hover:text-cyan-400 transition-all duration-300 text-sm font-medium flex items-center justify-center gap-2 group"
            >
              <svg
                className="w-4 h-4 transition-transform duration-300 group-hover:rotate-90"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 4v16m8-8H4"
                />
              </svg>
              Add Another Song
            </button>
          )}
        </div>

        {/* Saved Items Drawer */}
        <SavedItemsDrawer
          isOpen={drawerOpen}
          onClose={() => setDrawerOpen(false)}
          title="My Saved Lyrics"
          items={savedItems}
          loading={savedLoading}
          onSelect={handleLoadItem}
          onDelete={handleDeleteItem}
          emptyIcon="📜"
          emptyMessage="No saved lyrics yet. Save some lyrics and they'll appear here."
          renderItem={(item) => (
            <>
              <div className="text-sm font-medium text-white truncate">{item.title || "Untitled"}</div>
              <div className="flex items-center gap-3 mt-1 text-[11px] text-white/30">
                <span>Speed: {item.scrollSpeed}×</span>
                <span>Size: {item.fontSize}px</span>
                <span>
                  {new Date(item.updatedAt).toLocaleDateString("en-US", {
                    month: "short",
                    day: "numeric",
                  })}
                </span>
              </div>
            </>
          )}
        />
      </main>
    );
  }

  /* ── DISPLAY VIEW ── */
  return (
    <div
      ref={fullscreenRef}
      className="flex flex-col"
      style={{
        height: isFullscreen ? "100vh" : "calc(100vh - 60px)",
        background: isFullscreen ? "var(--bg)" : undefined,
      }}
    >
      <ToastContainer />

      {/* ── Top Bar ── */}
      <div className="flex-shrink-0 glass-elevated border-b border-white/[0.06] px-4 sm:px-6 py-3 flex items-center justify-between gap-4">
        {/* Left: Back + Title */}
        <div className="flex items-center gap-3 min-w-0">
          <button
            onClick={backToEditor}
            className="flex-shrink-0 w-8 h-8 rounded-lg bg-white/[0.06] hover:bg-white/[0.10] transition-colors flex items-center justify-center"
            title="Back to editor"
          >
            <svg
              className="w-4 h-4 text-white/60"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M15 19l-7-7 7-7"
              />
            </svg>
          </button>
          <div className="min-w-0">
            <h2 className="text-sm font-bold text-white truncate">
              {songTitle || "Untitled"}
            </h2>
            <p className="text-[11px] text-white/30">Lyrics Scroller</p>
          </div>
        </div>

        {/* Center: Main controls */}
        <div className="flex items-center gap-2">
          {/* Scroll toggle */}
          <button
            onClick={() => setIsScrolling(!isScrolling)}
            className={`px-4 py-2 rounded-xl text-xs font-bold tracking-wide transition-all duration-300 flex items-center gap-2 ${isScrolling
                ? "bg-rose-500/20 border border-rose-500/30 text-rose-400 hover:bg-rose-500/30"
                : "glow-btn"
              }`}
          >
            {isScrolling ? (
              <>
                <svg className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 24 24">
                  <rect x="6" y="4" width="4" height="16" rx="1" />
                  <rect x="14" y="4" width="4" height="16" rx="1" />
                </svg>
                <span>Pause</span>
              </>
            ) : (
              <>
                <svg className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M8 5v14l11-7z" />
                </svg>
                <span>Scroll</span>
              </>
            )}
          </button>

          {/* Reset to top */}
          <button
            onClick={() => {
              setIsScrolling(false);
              if (scrollContainerRef.current)
                scrollContainerRef.current.scrollTop = 0;
            }}
            className="w-8 h-8 rounded-lg bg-white/[0.06] hover:bg-white/[0.10] transition-colors flex items-center justify-center"
            title="Scroll to top"
          >
            <svg className="w-4 h-4 text-white/50" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 15l7-7 7 7" />
            </svg>
          </button>

          {/* Save button in display mode */}
          {user && (
            <button
              onClick={handleSave}
              className="w-8 h-8 rounded-lg bg-white/[0.06] hover:bg-white/[0.10] transition-colors flex items-center justify-center"
              title="Save lyrics"
            >
              <svg className="w-4 h-4 text-white/50" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-3m-1 4l-3 3m0 0l-3-3m3 3V4" />
              </svg>
            </button>
          )}

          {/* Add new song in display mode */}
          <button
            onClick={startNewSong}
            className="h-8 px-3 rounded-lg bg-cyan-500/10 border border-cyan-500/20 hover:bg-cyan-500/20 transition-all flex items-center justify-center gap-1.5"
            title="Add another song"
          >
            <svg className="w-3.5 h-3.5 text-cyan-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
            <span className="text-xs font-semibold text-cyan-400 hidden sm:inline">New Song</span>
          </button>

          {/* Fullscreen */}
          <button
            onClick={toggleFullscreen}
            className="w-8 h-8 rounded-lg bg-white/[0.06] hover:bg-white/[0.10] transition-colors flex items-center justify-center"
            title="Toggle fullscreen"
          >
            <svg className="w-4 h-4 text-white/50" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              {isFullscreen ? (
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 9V4H4m11 5V4h5M9 15v5H4m11-5v5h5" />
              ) : (
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 8V4h5m6 0h5v4M4 16v4h5m6 0h5v-4" />
              )}
            </svg>
          </button>
        </div>

        {/* Right: Settings */}
        <div className="hidden sm:flex items-center gap-4">
          {/* Speed control */}
          <div className="flex items-center gap-2">
            <span className="text-[10px] uppercase tracking-widest text-white/30 font-semibold">Speed</span>
            <input
              type="range"
              min="0.25"
              max="5"
              step="0.25"
              value={scrollSpeed}
              onChange={(e) => setScrollSpeed(parseFloat(e.target.value))}
              className="lyrics-slider w-20"
            />
            <span className="text-xs text-cyan-400 font-mono w-8 text-right">{scrollSpeed}×</span>
          </div>

          {/* Font size control */}
          <div className="flex items-center gap-2">
            <span className="text-[10px] uppercase tracking-widest text-white/30 font-semibold">Size</span>
            <button
              onClick={() => setFontSize((s) => Math.max(12, s - 2))}
              className="w-6 h-6 rounded-md bg-white/[0.06] hover:bg-white/[0.12] transition-colors flex items-center justify-center text-white/50 text-xs font-bold"
            >
              −
            </button>
            <span className="text-xs text-fuchsia-400 font-mono w-6 text-center">{fontSize}</span>
            <button
              onClick={() => setFontSize((s) => Math.min(48, s + 2))}
              className="w-6 h-6 rounded-md bg-white/[0.06] hover:bg-white/[0.12] transition-colors flex items-center justify-center text-white/50 text-xs font-bold"
            >
              +
            </button>
          </div>
        </div>
      </div>

      {/* ── Mobile Controls drawer ── */}
      <div className="sm:hidden flex-shrink-0 glass border-b border-white/[0.04] px-4 py-2 flex items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <span className="text-[10px] uppercase tracking-widest text-white/30 font-semibold">Speed</span>
          <input
            type="range"
            min="0.25"
            max="5"
            step="0.25"
            value={scrollSpeed}
            onChange={(e) => setScrollSpeed(parseFloat(e.target.value))}
            className="lyrics-slider w-16"
          />
          <span className="text-xs text-cyan-400 font-mono">{scrollSpeed}×</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[10px] uppercase tracking-widest text-white/30 font-semibold">Size</span>
          <button
            onClick={() => setFontSize((s) => Math.max(12, s - 2))}
            className="w-6 h-6 rounded-md bg-white/[0.06] hover:bg-white/[0.12] transition-colors flex items-center justify-center text-white/50 text-xs font-bold"
          >
            −
          </button>
          <span className="text-xs text-fuchsia-400 font-mono w-5 text-center">{fontSize}</span>
          <button
            onClick={() => setFontSize((s) => Math.min(48, s + 2))}
            className="w-6 h-6 rounded-md bg-white/[0.06] hover:bg-white/[0.12] transition-colors flex items-center justify-center text-white/50 text-xs font-bold"
          >
            +
          </button>
        </div>
      </div>

      {/* ── Lyrics Display ── */}
      <div
        ref={scrollContainerRef}
        className="flex-1 overflow-y-auto scroll-smooth px-4 sm:px-8 lg:px-16"
        style={{ scrollBehavior: isScrolling ? "auto" : undefined }}
      >
        <div className="max-w-3xl mx-auto py-10">
          {/* Song title in display */}
          {songTitle && (
            <div className="text-center mb-8">
              <h1 className="text-2xl sm:text-3xl font-bold bg-gradient-to-r from-violet-400 via-fuchsia-400 to-cyan-400 bg-clip-text text-transparent">
                {songTitle}
              </h1>
              <div className="mt-2 w-16 h-0.5 mx-auto rounded-full bg-gradient-to-r from-violet-500 to-fuchsia-500 opacity-50" />
            </div>
          )}

          {/* Lyrics text */}
          <pre
            className="whitespace-pre-wrap break-words leading-[1.8] text-white/85 font-sans"
            style={{ fontSize: `${fontSize}px` }}
          >
            {lyricsText}
          </pre>

          {/* Bottom spacer so scroll can go past the last line */}
          <div className="h-[50vh]" />
        </div>
      </div>

      {/* ── Scroll progress ── */}
      <ScrollProgressBar containerRef={scrollContainerRef} />
    </div>
  );
}

/* ── Scroll Progress Bar Component ── */
function ScrollProgressBar({ containerRef }) {
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const onScroll = () => {
      const { scrollTop, scrollHeight, clientHeight } = el;
      const max = scrollHeight - clientHeight;
      setProgress(max > 0 ? (scrollTop / max) * 100 : 0);
    };

    el.addEventListener("scroll", onScroll, { passive: true });
    return () => el.removeEventListener("scroll", onScroll);
  }, [containerRef]);

  return (
    <div className="flex-shrink-0 h-1 bg-white/[0.04]">
      <div
        className="h-full bg-gradient-to-r from-violet-500 via-fuchsia-500 to-cyan-500 transition-[width] duration-150"
        style={{ width: `${progress}%` }}
      />
    </div>
  );
}
