import { useRef, useEffect, memo } from 'react';

/**
 * ClipBlock — Individual clip rendering with canvas waveform/MIDI preview.
 */
const ClipBlock = memo(function ClipBlock({
  clip,
  track,
  pixelsPerTick,
  isSelected,
  onSelect,
  onDoubleClick,
  onDragStart,
  onResizeStart,
}) {
  const canvasRef = useRef(null);
  const width = Math.max(4, clip.durationTicks * pixelsPerTick);
  const height = 44;

  // Draw clip content
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    const dpr = window.devicePixelRatio || 1;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, width, height);

    const color = track.color;

    if (clip.type === 'audio' && clip.waveformPeaks) {
      // Draw waveform
      const peaks = clip.waveformPeaks;
      const numSamples = peaks.length / 2;
      const step = width / numSamples;
      const centerY = height / 2;

      ctx.beginPath();
      for (let i = 0; i < numSamples; i++) {
        const max = peaks[i * 2 + 1];
        const x = i * step;
        const y = centerY - max * centerY * 0.85;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      for (let i = numSamples - 1; i >= 0; i--) {
        const min = peaks[i * 2];
        const x = i * step;
        const y = centerY - min * centerY * 0.85;
        ctx.lineTo(x, y);
      }
      ctx.closePath();

      const gradient = ctx.createLinearGradient(0, 0, 0, height);
      gradient.addColorStop(0, color + 'AA');
      gradient.addColorStop(0.5, color + 'DD');
      gradient.addColorStop(1, color + 'AA');
      ctx.fillStyle = gradient;
      ctx.fill();
    } else if (clip.type === 'midi' && clip.notes?.length > 0) {
      // Draw MIDI notes preview
      const notes = clip.notes;
      let minPitch = 127, maxPitch = 0;
      notes.forEach((n) => {
        if (n.pitch < minPitch) minPitch = n.pitch;
        if (n.pitch > maxPitch) maxPitch = n.pitch;
      });
      const pitchRange = Math.max(maxPitch - minPitch + 1, 12);
      const noteHeight = Math.max(2, (height - 4) / pitchRange);

      notes.forEach((note) => {
        const x = (note.startTick / clip.durationTicks) * width;
        const w = Math.max(2, (note.durationTicks / clip.durationTicks) * width);
        const y = height - 2 - ((note.pitch - minPitch) / pitchRange) * (height - 4);

        ctx.fillStyle = color + 'CC';
        ctx.fillRect(x, y - noteHeight, w, noteHeight);
        ctx.strokeStyle = color;
        ctx.lineWidth = 0.5;
        ctx.strokeRect(x, y - noteHeight, w, noteHeight);
      });
    } else {
      // Empty clip — draw faint pattern
      ctx.fillStyle = color + '15';
      ctx.fillRect(0, 0, width, height);
      ctx.strokeStyle = color + '30';
      ctx.lineWidth = 0.5;
      for (let x = 0; x < width; x += 20) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
        ctx.stroke();
      }
    }
  }, [clip, track.color, width, height, pixelsPerTick]);

  const handleMouseDown = (e) => {
    if (e.target.dataset.resize) return;
    e.stopPropagation();
    onSelect?.(clip.id);
    onDragStart?.(e, clip);
  };

  return (
    <div
      className={`absolute top-0.5 rounded-md overflow-hidden cursor-pointer transition-shadow
                  ${isSelected ? 'ring-1 ring-white/30 shadow-lg' : 'hover:ring-1 hover:ring-white/10'}`}
      style={{
        left: clip.startTick * pixelsPerTick,
        width,
        height,
        background: `linear-gradient(180deg, ${track.color}30, ${track.color}10)`,
        borderLeft: `2px solid ${track.color}`,
      }}
      onMouseDown={handleMouseDown}
      onDoubleClick={(e) => { e.stopPropagation(); onDoubleClick?.(clip.id); }}
    >
      {/* Clip name */}
      <div className="absolute top-0 left-1 right-0 text-[8px] text-white/40 truncate leading-none pt-0.5 pointer-events-none">
        {clip.name}
      </div>

      {/* Canvas */}
      <canvas
        ref={canvasRef}
        style={{ width, height, display: 'block', pointerEvents: 'none' }}
      />

      {/* Resize handle (right edge) */}
      <div
        data-resize="true"
        className="absolute right-0 top-0 bottom-0 w-1.5 cursor-ew-resize hover:bg-white/20 transition-colors"
        onMouseDown={(e) => {
          e.stopPropagation();
          onResizeStart?.(e, clip);
        }}
      >
        <div className="absolute right-px top-1/2 -translate-y-1/2 w-px h-4 bg-white/30 rounded-full" />
      </div>
    </div>
  );
});

export default ClipBlock;
