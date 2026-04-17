import { useState, useMemo } from 'react';
import { usePitchDetection, SCALES, getScaleNotes, isNoteInScale } from '../../hooks/usePitchDetection';

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

/**
 * ScaleCorrectorPanel — Compact live pitch detection & scale validation panel.
 * Sits below the DAW mixer. Shows if live playing is in correct scale/note.
 */
export default function ScaleCorrectorPanel() {
  const [rootNote, setRootNote] = useState('C');
  const [scaleType, setScaleType] = useState('major');
  const [isExpanded, setIsExpanded] = useState(true);
  const [showRootMenu, setShowRootMenu] = useState(false);
  const [showScaleMenu, setShowScaleMenu] = useState(false);

  const {
    isListening,
    detectedNote,
    frequency,
    confidence,
    error,
    startListening,
    stopListening,
  } = usePitchDetection();

  const scaleNotes = useMemo(() => getScaleNotes(rootNote, scaleType), [rootNote, scaleType]);

  const noteStatus = useMemo(() => {
    if (!detectedNote) return null;
    const inScale = isNoteInScale(detectedNote.name, rootNote, scaleType);
    return { inScale, note: detectedNote };
  }, [detectedNote, rootNote, scaleType]);

  return (
    <div className="daw-scale-corrector border-t border-white/[0.06] bg-[rgba(6,6,16,0.97)] flex-shrink-0 select-none">
      {/* Collapsed / Header bar */}
      <div
        className="flex items-center gap-3 px-3 py-1.5 cursor-pointer hover:bg-white/[0.02] transition-colors"
        onClick={() => setIsExpanded(!isExpanded)}
      >
        {/* Status indicator */}
        <div className={`w-2 h-2 rounded-full flex-shrink-0 ${
          isListening
            ? noteStatus?.inScale
              ? 'bg-emerald-400 shadow-lg shadow-emerald-400/40'
              : noteStatus && !noteStatus.inScale
                ? 'bg-rose-400 shadow-lg shadow-rose-400/40 animate-pulse'
                : 'bg-fuchsia-400 animate-pulse'
            : 'bg-white/15'
        }`} />

        <span className="text-[10px] text-white/30 uppercase tracking-wider font-medium">Scale Corrector</span>

        {/* Quick info when collapsed */}
        {!isExpanded && detectedNote && (
          <div className="flex items-center gap-2 ml-2">
            <span className={`text-sm font-bold font-mono ${noteStatus?.inScale ? 'text-emerald-400' : 'text-rose-400'}`}>
              {detectedNote.name}{detectedNote.octave}
            </span>
            <span className="text-[9px] text-white/20 font-mono">{frequency?.toFixed(1)}Hz</span>
            <span className={`text-[8px] px-1.5 py-0.5 rounded ${
              noteStatus?.inScale
                ? 'bg-emerald-500/15 text-emerald-400'
                : 'bg-rose-500/15 text-rose-400'
            }`}>
              {noteStatus?.inScale ? '✓ In Scale' : '✗ Off Scale'}
            </span>
          </div>
        )}

        {/* Current scale display */}
        <div className="ml-auto flex items-center gap-2">
          <span className="text-[9px] text-white/20 font-mono">
            {rootNote} {SCALES[scaleType]?.name}
          </span>
          <svg
            className={`w-3 h-3 text-white/20 transition-transform ${isExpanded ? 'rotate-180' : ''}`}
            fill="none" stroke="currentColor" viewBox="0 0 24 24"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
          </svg>
        </div>
      </div>

      {/* Expanded panel */}
      {isExpanded && (
        <div className="px-3 pb-2.5 flex items-stretch gap-3" style={{ minHeight: 100 }}>

          {/* ── Left: Chromatic Circle ── */}
          <div className="flex-shrink-0 flex items-center justify-center" style={{ width: 110 }}>
            <div className="relative" style={{ width: 100, height: 100 }}>
              {NOTE_NAMES.map((note, i) => {
                const angle = (i * 30 - 90) * (Math.PI / 180);
                const radius = 40;
                const cx = 50 + radius * Math.cos(angle);
                const cy = 50 + radius * Math.sin(angle);
                const isInScale = scaleNotes.includes(note);
                const isRoot = note === rootNote;
                const isDetected = detectedNote?.name === note;
                const isDetectedInScale = isDetected && noteStatus?.inScale;
                const isDetectedOutOfScale = isDetected && !noteStatus?.inScale;

                return (
                  <div
                    key={note}
                    className={`absolute flex items-center justify-center rounded-full text-[8px] font-bold
                               transition-all duration-150 ${
                      isDetected
                        ? isDetectedInScale
                          ? 'bg-emerald-500 text-white shadow-lg shadow-emerald-500/50 scale-125 z-10'
                          : 'bg-rose-500 text-white shadow-lg shadow-rose-500/50 scale-125 z-10 animate-pulse'
                        : isRoot
                          ? 'bg-amber-500/80 text-white shadow-md shadow-amber-500/30'
                          : isInScale
                            ? 'bg-violet-500/30 text-violet-300 ring-1 ring-violet-500/20'
                            : 'bg-white/[0.04] text-white/20'
                    }`}
                    style={{
                      left: cx - 11,
                      top: cy - 11,
                      width: 22,
                      height: 22,
                    }}
                    title={`${note}${isInScale ? ' (in scale)' : ''}`}
                  >
                    {note}
                  </div>
                );
              })}

              {/* Center info */}
              <div className="absolute inset-0 flex items-center justify-center">
                {detectedNote ? (
                  <div className="text-center">
                    <div className={`text-lg font-bold leading-none ${
                      noteStatus?.inScale ? 'text-emerald-400' : 'text-rose-400'
                    }`}>
                      {detectedNote.name}
                    </div>
                    <div className="text-[8px] text-white/25 font-mono mt-0.5">
                      {detectedNote.octave}
                    </div>
                  </div>
                ) : (
                  <div className="text-[8px] text-white/15">
                    {isListening ? '...' : '♪'}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* ── Middle: Pitch meter + detected info ── */}
          <div className="flex-1 flex flex-col justify-center gap-2 min-w-0">
            {/* Detected note big display */}
            <div className="flex items-center gap-3">
              <div className="flex items-baseline gap-1">
                {detectedNote ? (
                  <>
                    <span className={`text-2xl font-bold font-mono leading-none ${
                      noteStatus?.inScale ? 'text-emerald-400' : 'text-rose-400'
                    }`}>
                      {detectedNote.name}
                    </span>
                    <span className="text-sm text-white/25 font-mono">{detectedNote.octave}</span>
                  </>
                ) : (
                  <span className="text-lg text-white/10 font-mono">--</span>
                )}
              </div>

              {detectedNote && (
                <div className={`text-[9px] px-2 py-0.5 rounded-md font-medium ${
                  noteStatus?.inScale
                    ? 'bg-emerald-500/10 text-emerald-400 ring-1 ring-emerald-500/20'
                    : 'bg-rose-500/10 text-rose-400 ring-1 ring-rose-500/20'
                }`}>
                  {noteStatus?.inScale ? '✓ Safe Note' : '✗ Outside Scale'}
                </div>
              )}

              {frequency && (
                <span className="text-[9px] text-white/20 font-mono ml-auto">
                  {frequency.toFixed(1)} Hz
                </span>
              )}
            </div>

            {/* Pitch deviation bar */}
            <div className="space-y-1">
              <div className="flex justify-between text-[8px] text-white/15">
                <span>♭ Flat</span>
                <span>In Tune</span>
                <span>Sharp ♯</span>
              </div>
              <div className="h-1.5 bg-white/[0.04] rounded-full overflow-hidden relative">
                <div className="absolute inset-y-0 left-1/2 w-px bg-emerald-400/20 -translate-x-1/2" />
                {detectedNote && (
                  <div
                    className={`absolute top-0 bottom-0 w-2 rounded-full transition-all duration-100 ${
                      Math.abs(detectedNote.cents) < 10 ? 'bg-emerald-400' : 'bg-amber-400'
                    }`}
                    style={{ left: `calc(50% + ${(detectedNote.cents / 50) * 50}% - 4px)` }}
                  />
                )}
              </div>
              {detectedNote && (
                <div className="text-[8px] text-white/20 font-mono text-center">
                  {detectedNote.cents > 0 ? '+' : ''}{detectedNote.cents} cents
                </div>
              )}
            </div>

            {/* Scale notes display */}
            <div className="flex items-center gap-1 flex-wrap">
              <span className="text-[8px] text-white/20 mr-1">Scale:</span>
              {scaleNotes.map((note, i) => (
                <span
                  key={note}
                  className={`text-[8px] px-1.5 py-0.5 rounded font-medium transition-all ${
                    detectedNote?.name === note
                      ? noteStatus?.inScale
                        ? 'bg-emerald-500/30 text-emerald-300 shadow-sm shadow-emerald-500/20'
                        : 'bg-rose-500/30 text-rose-300'
                      : i === 0
                        ? 'bg-amber-500/10 text-amber-400/70'
                        : 'bg-white/[0.03] text-white/30'
                  }`}
                >
                  {note}
                </span>
              ))}
            </div>
          </div>

          {/* ── Right: Controls ── */}
          <div className="flex flex-col items-end justify-center gap-2 flex-shrink-0" style={{ width: 140 }}>
            {/* Mic toggle */}
            <button
              onClick={(e) => { e.stopPropagation(); isListening ? stopListening() : startListening(); }}
              className={`w-full px-3 py-1.5 rounded-lg text-xs font-medium transition-all flex items-center justify-center gap-1.5 ${
                isListening
                  ? 'bg-rose-500/15 text-rose-400 ring-1 ring-rose-500/25 hover:bg-rose-500/20'
                  : 'bg-violet-500/15 text-violet-400 ring-1 ring-violet-500/25 hover:bg-violet-500/20'
              }`}
            >
              <span>{isListening ? '⏹' : '🎤'}</span>
              {isListening ? 'Stop Listening' : 'Start Mic'}
            </button>

            {/* Root note selector */}
            <div className="relative w-full">
              <button
                onClick={(e) => { e.stopPropagation(); setShowRootMenu(!showRootMenu); setShowScaleMenu(false); }}
                className="w-full px-2 py-1 rounded-md bg-white/[0.03] border border-white/[0.06]
                           text-[10px] text-white/50 hover:border-violet-500/20 transition-all flex items-center justify-between"
              >
                <span className="text-white/25">Root:</span>
                <span className="font-medium text-white/70">{rootNote}</span>
              </button>
              {showRootMenu && (
                <div className="absolute bottom-full mb-1 left-0 right-0 bg-gray-900/95 border border-white/10
                                rounded-lg shadow-xl z-50 p-1 animate-scale-in backdrop-blur-lg grid grid-cols-4 gap-0.5 max-h-40 overflow-y-auto">
                  {NOTE_NAMES.map((note) => (
                    <button
                      key={note}
                      onClick={(e) => { e.stopPropagation(); setRootNote(note); setShowRootMenu(false); }}
                      className={`px-1.5 py-1 rounded text-[10px] font-medium transition-all text-center ${
                        rootNote === note
                          ? 'bg-violet-500/20 text-violet-400'
                          : 'text-white/40 hover:bg-white/[0.06] hover:text-white/60'
                      }`}
                    >
                      {note}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Scale type selector */}
            <div className="relative w-full">
              <button
                onClick={(e) => { e.stopPropagation(); setShowScaleMenu(!showScaleMenu); setShowRootMenu(false); }}
                className="w-full px-2 py-1 rounded-md bg-white/[0.03] border border-white/[0.06]
                           text-[10px] text-white/50 hover:border-violet-500/20 transition-all flex items-center justify-between"
              >
                <span className="text-white/25">Scale:</span>
                <span className="font-medium text-white/70 truncate ml-1">{SCALES[scaleType]?.name}</span>
              </button>
              {showScaleMenu && (
                <div className="absolute bottom-full mb-1 left-0 right-0 bg-gray-900/95 border border-white/10
                                rounded-lg shadow-xl z-50 p-1 animate-scale-in backdrop-blur-lg max-h-48 overflow-y-auto">
                  {Object.entries(SCALES).map(([key, scale]) => (
                    <button
                      key={key}
                      onClick={(e) => { e.stopPropagation(); setScaleType(key); setShowScaleMenu(false); }}
                      className={`w-full text-left px-2 py-1 rounded text-[10px] font-medium transition-all ${
                        scaleType === key
                          ? 'bg-fuchsia-500/15 text-fuchsia-300'
                          : 'text-white/40 hover:bg-white/[0.06] hover:text-white/60'
                      }`}
                    >
                      {scale.name}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Error display */}
            {error && (
              <div className="text-[8px] text-rose-400/60 text-right">{error}</div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
