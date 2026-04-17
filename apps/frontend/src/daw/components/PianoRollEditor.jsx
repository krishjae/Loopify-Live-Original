import { useState, useRef, useEffect, useCallback } from 'react';
import useDawStore, { TICKS_PER_BEAT } from '../store/dawStore';

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const QUANTISE_VALUES = [
  { label: '1/4', ticks: TICKS_PER_BEAT },
  { label: '1/8', ticks: TICKS_PER_BEAT / 2 },
  { label: '1/16', ticks: TICKS_PER_BEAT / 4 },
  { label: '1/32', ticks: TICKS_PER_BEAT / 8 },
];

const KEY_HEIGHT = 12;
const MIN_PITCH = 24; // C1
const MAX_PITCH = 96; // C7
const PITCH_RANGE = MAX_PITCH - MIN_PITCH;
const KEYBOARD_WIDTH = 48;

/**
 * PianoRollEditor — MIDI note editor with piano keyboard.
 */
export default function PianoRollEditor({ clipId }) {
  const { getClipById, addNote, updateNote, deleteNote, selectedNoteIds, selectNotes, quantiseNotes } = useDawStore();
  const result = getClipById(clipId);
  const clip = result?.clip;
  const track = result?.track;

  const canvasRef = useRef(null);
  const velCanvasRef = useRef(null);
  const containerRef = useRef(null);
  const [tool, setTool] = useState('draw'); // 'draw' | 'select' | 'erase'
  const [gridSize, setGridSize] = useState(TICKS_PER_BEAT / 4); // 1/16 default
  const [xZoom, setXZoom] = useState(1);
  const [yZoom, setYZoom] = useState(1);
  const [dragging, setDragging] = useState(null);
  const [containerSize, setContainerSize] = useState({ width: 600, height: 300 });

  const pixelsPerTick = 0.15 * xZoom;
  const totalWidth = clip ? clip.durationTicks * pixelsPerTick : 600;
  const totalHeight = PITCH_RANGE * KEY_HEIGHT * yZoom;
  const velHeight = 60;

  // Measure container
  useEffect(() => {
    if (!containerRef.current) return;
    const obs = new ResizeObserver((e) => {
      setContainerSize({ width: e[0].contentRect.width, height: e[0].contentRect.height });
    });
    obs.observe(containerRef.current);
    return () => obs.disconnect();
  }, []);

  // Draw note grid
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !clip) return;

    const ctx = canvas.getContext('2d');
    const dpr = window.devicePixelRatio || 1;
    const w = totalWidth;
    const h = totalHeight;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, w, h);

    const kh = KEY_HEIGHT * yZoom;

    // Row backgrounds (alternating for white/black keys)
    for (let pitch = MIN_PITCH; pitch <= MAX_PITCH; pitch++) {
      const y = (MAX_PITCH - pitch) * kh;
      const noteInOctave = pitch % 12;
      const isBlack = [1, 3, 6, 8, 10].includes(noteInOctave);
      ctx.fillStyle = isBlack ? 'rgba(0,0,0,0.2)' : 'rgba(255,255,255,0.02)';
      ctx.fillRect(0, y, w, kh);

      // C note highlight
      if (noteInOctave === 0) {
        ctx.fillStyle = 'rgba(139,92,246,0.04)';
        ctx.fillRect(0, y, w, kh);
      }

      // Horizontal grid line
      ctx.strokeStyle = 'rgba(255,255,255,0.03)';
      ctx.lineWidth = 0.5;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    // Vertical grid lines (beat subdivisions)
    for (let tick = 0; tick <= clip.durationTicks; tick += gridSize) {
      const x = tick * pixelsPerTick;
      const isBar = tick % (TICKS_PER_BEAT * 4) === 0;
      const isBeat = tick % TICKS_PER_BEAT === 0;
      ctx.strokeStyle = isBar ? 'rgba(255,255,255,0.12)' : isBeat ? 'rgba(255,255,255,0.06)' : 'rgba(255,255,255,0.02)';
      ctx.lineWidth = isBar ? 1 : 0.5;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }

    // Draw notes
    const color = track?.color || '#8B5CF6';
    (clip.notes || []).forEach((note) => {
      const x = note.startTick * pixelsPerTick;
      const noteWidth = Math.max(2, note.durationTicks * pixelsPerTick);
      const y = (MAX_PITCH - note.pitch) * kh;
      const isSelected = selectedNoteIds.includes(note.id);

      ctx.fillStyle = isSelected ? '#FFFFFF' : color;
      ctx.globalAlpha = (note.velocity / 127) * 0.8 + 0.2;
      ctx.fillRect(x, y + 1, noteWidth, kh - 2);
      ctx.globalAlpha = 1;

      ctx.strokeStyle = isSelected ? '#FFFFFF' : color;
      ctx.lineWidth = isSelected ? 1.5 : 0.5;
      ctx.strokeRect(x, y + 1, noteWidth, kh - 2);
    });
  }, [clip, track, xZoom, yZoom, gridSize, pixelsPerTick, totalWidth, totalHeight, selectedNoteIds]);

  // Draw velocity bars
  useEffect(() => {
    const canvas = velCanvasRef.current;
    if (!canvas || !clip) return;

    const ctx = canvas.getContext('2d');
    const dpr = window.devicePixelRatio || 1;
    canvas.width = totalWidth * dpr;
    canvas.height = velHeight * dpr;
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, totalWidth, velHeight);

    const color = track?.color || '#8B5CF6';

    (clip.notes || []).forEach((note) => {
      const x = note.startTick * pixelsPerTick;
      const barH = (note.velocity / 127) * (velHeight - 4);
      const isSelected = selectedNoteIds.includes(note.id);

      ctx.fillStyle = isSelected ? '#FFFFFF80' : color + '80';
      ctx.fillRect(x, velHeight - barH, Math.max(3, note.durationTicks * pixelsPerTick * 0.5), barH);
    });
  }, [clip, track, xZoom, pixelsPerTick, totalWidth, selectedNoteIds]);

  // Handle canvas interaction
  const handleCanvasMouseDown = useCallback((e) => {
    if (!clip || !canvasRef.current) return;

    const rect = canvasRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const kh = KEY_HEIGHT * yZoom;

    const clickTick = Math.floor(x / pixelsPerTick / gridSize) * gridSize;
    const clickPitch = MAX_PITCH - Math.floor(y / kh);

    if (clickPitch < MIN_PITCH || clickPitch > MAX_PITCH) return;

    if (tool === 'draw') {
      // Check if clicking on existing note
      const existingNote = clip.notes?.find((n) => {
        const nx = n.startTick * pixelsPerTick;
        const nw = n.durationTicks * pixelsPerTick;
        const ny = (MAX_PITCH - n.pitch) * kh;
        return x >= nx && x <= nx + nw && y >= ny && y <= ny + kh;
      });

      if (existingNote) {
        // Select it
        selectNotes(e.shiftKey ? [...selectedNoteIds, existingNote.id] : [existingNote.id]);
      } else {
        // Create new note
        addNote(clipId, {
          pitch: clickPitch,
          startTick: clickTick,
          durationTicks: gridSize,
          velocity: 100,
        });
      }
    } else if (tool === 'erase') {
      const noteToDelete = clip.notes?.find((n) => {
        const nx = n.startTick * pixelsPerTick;
        const nw = n.durationTicks * pixelsPerTick;
        const ny = (MAX_PITCH - n.pitch) * kh;
        return x >= nx && x <= nx + nw && y >= ny && y <= ny + kh;
      });
      if (noteToDelete) {
        deleteNote(clipId, noteToDelete.id);
      }
    } else if (tool === 'select') {
      const clickedNote = clip.notes?.find((n) => {
        const nx = n.startTick * pixelsPerTick;
        const nw = n.durationTicks * pixelsPerTick;
        const ny = (MAX_PITCH - n.pitch) * kh;
        return x >= nx && x <= nx + nw && y >= ny && y <= ny + kh;
      });
      if (clickedNote) {
        selectNotes(e.shiftKey ? [...selectedNoteIds, clickedNote.id] : [clickedNote.id]);
      } else {
        selectNotes([]);
      }
    }
  }, [clip, clipId, tool, pixelsPerTick, yZoom, gridSize, addNote, deleteNote, selectNotes, selectedNoteIds]);

  if (!clip) {
    return (
      <div className="flex items-center justify-center h-full text-white/20 text-xs">
        Select a MIDI clip to edit
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full" ref={containerRef}>
      {/* Toolbar */}
      <div className="flex items-center gap-2 px-3 py-1.5 border-b border-white/[0.04] bg-white/[0.02] flex-shrink-0">
        {/* Tools */}
        <div className="flex bg-white/[0.03] rounded-md p-0.5 border border-white/[0.04]">
          {[
            { id: 'draw', label: '✏️', title: 'Draw' },
            { id: 'select', label: '◻️', title: 'Select' },
            { id: 'erase', label: '🗑️', title: 'Erase' },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setTool(t.id)}
              className={`px-2 py-0.5 rounded text-[10px] transition-all ${
                tool === t.id ? 'bg-violet-500/20 text-violet-400' : 'text-white/30 hover:text-white/50'
              }`}
              title={t.title}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="w-px h-4 bg-white/[0.06]" />

        {/* Grid size */}
        <span className="text-[9px] text-white/25">Grid:</span>
        <div className="flex bg-white/[0.03] rounded-md p-0.5 border border-white/[0.04]">
          {[
            { label: '1/4', ticks: TICKS_PER_BEAT },
            { label: '1/8', ticks: TICKS_PER_BEAT / 2 },
            { label: '1/16', ticks: TICKS_PER_BEAT / 4 },
            { label: '1/32', ticks: TICKS_PER_BEAT / 8 },
          ].map((g) => (
            <button
              key={g.label}
              onClick={() => setGridSize(g.ticks)}
              className={`px-1.5 py-0.5 rounded text-[9px] transition-all ${
                gridSize === g.ticks ? 'bg-fuchsia-500/20 text-fuchsia-400' : 'text-white/30 hover:text-white/50'
              }`}
            >
              {g.label}
            </button>
          ))}
        </div>

        <div className="w-px h-4 bg-white/[0.06]" />

        {/* Quantise button */}
        {QUANTISE_VALUES.map((q) => (
          <button
            key={q.label}
            onClick={() => quantiseNotes(clipId, q.ticks)}
            className="text-[9px] text-white/25 hover:text-amber-400 transition-colors px-1"
            title={`Quantise to ${q.label}`}
          >
            Q{q.label}
          </button>
        ))}

        <div className="flex-1" />

        {/* Zoom */}
        <div className="flex items-center gap-1">
          <span className="text-[8px] text-white/20">H:</span>
          <input
            type="range" min={0.5} max={3} step={0.1} value={xZoom}
            onChange={(e) => setXZoom(parseFloat(e.target.value))}
            className="w-12 h-0.5 bg-white/10 rounded appearance-none cursor-pointer
                       [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-2
                       [&::-webkit-slider-thumb]:h-2 [&::-webkit-slider-thumb]:rounded-full
                       [&::-webkit-slider-thumb]:bg-white"
          />
          <span className="text-[8px] text-white/20 ml-2">V:</span>
          <input
            type="range" min={0.5} max={2} step={0.1} value={yZoom}
            onChange={(e) => setYZoom(parseFloat(e.target.value))}
            className="w-12 h-0.5 bg-white/10 rounded appearance-none cursor-pointer
                       [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-2
                       [&::-webkit-slider-thumb]:h-2 [&::-webkit-slider-thumb]:rounded-full
                       [&::-webkit-slider-thumb]:bg-white"
          />
        </div>
      </div>

      {/* Piano roll area */}
      <div className="flex flex-1 overflow-hidden">
        {/* Keyboard */}
        <div className="flex-shrink-0 overflow-y-auto border-r border-white/[0.06]" style={{ width: KEYBOARD_WIDTH }}>
          <div style={{ height: totalHeight }}>
            {Array.from({ length: PITCH_RANGE }, (_, i) => {
              const pitch = MAX_PITCH - i;
              const noteInOctave = pitch % 12;
              const isBlack = [1, 3, 6, 8, 10].includes(noteInOctave);
              const noteName = NOTE_NAMES[noteInOctave];
              const octave = Math.floor(pitch / 12) - 1;
              const isC = noteInOctave === 0;
              const kh = KEY_HEIGHT * yZoom;

              return (
                <div
                  key={pitch}
                  className={`flex items-center justify-end pr-1.5 border-b text-[8px] font-mono cursor-pointer
                             transition-colors hover:bg-white/[0.06] ${
                    isBlack
                      ? 'bg-[rgba(0,0,0,0.3)] border-white/[0.02] text-white/20'
                      : 'bg-[rgba(20,20,40,0.5)] border-white/[0.03] text-white/30'
                  } ${isC ? 'text-violet-400/60 font-bold' : ''}`}
                  style={{ height: kh }}
                >
                  {isC || pixelsPerTick > 0.1 ? `${noteName}${octave}` : ''}
                </div>
              );
            })}
          </div>
        </div>

        {/* Note grid + velocity */}
        <div className="flex-1 flex flex-col overflow-hidden">
          <div className="flex-1 overflow-auto">
            <canvas
              ref={canvasRef}
              style={{ width: totalWidth, height: totalHeight, cursor: tool === 'draw' ? 'crosshair' : tool === 'erase' ? 'not-allowed' : 'default' }}
              onMouseDown={handleCanvasMouseDown}
            />
          </div>

          {/* Velocity lane */}
          <div className="flex-shrink-0 border-t border-white/[0.06] overflow-x-auto" style={{ height: velHeight }}>
            <canvas
              ref={velCanvasRef}
              style={{ width: totalWidth, height: velHeight }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
