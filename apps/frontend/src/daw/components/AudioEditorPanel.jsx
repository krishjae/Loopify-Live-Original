import { useRef, useEffect, useState } from 'react';
import useDawStore from '../store/dawStore';

/**
 * AudioEditorPanel — Audio clip waveform editor.
 */
export default function AudioEditorPanel({ clipId }) {
  const { getClipById } = useDawStore();
  const result = getClipById(clipId);
  const clip = result?.clip;
  const track = result?.track;

  const canvasRef = useRef(null);
  const [zoom, setZoom] = useState(1);
  const [gain, setGain] = useState(1);

  // Draw waveform
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !clip?.waveformPeaks) return;

    const ctx = canvas.getContext('2d');
    const dpr = window.devicePixelRatio || 1;
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, width, height);

    const peaks = clip.waveformPeaks;
    const numSamples = peaks.length / 2;
    const step = width / numSamples;
    const centerY = height / 2;
    const color = track?.color || '#8B5CF6';

    // Draw waveform filled
    ctx.beginPath();
    for (let i = 0; i < numSamples; i++) {
      const max = peaks[i * 2 + 1] * gain;
      const x = i * step;
      const y = centerY - max * centerY * 0.9;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    for (let i = numSamples - 1; i >= 0; i--) {
      const min = peaks[i * 2] * gain;
      const x = i * step;
      const y = centerY - min * centerY * 0.9;
      ctx.lineTo(x, y);
    }
    ctx.closePath();

    const gradient = ctx.createLinearGradient(0, 0, 0, height);
    gradient.addColorStop(0, color + 'AA');
    gradient.addColorStop(0.5, color + 'DD');
    gradient.addColorStop(1, color + 'AA');
    ctx.fillStyle = gradient;
    ctx.fill();

    // Center line
    ctx.strokeStyle = color + '40';
    ctx.lineWidth = 0.5;
    ctx.beginPath();
    ctx.moveTo(0, centerY);
    ctx.lineTo(width, centerY);
    ctx.stroke();

    // dB grid lines
    [0.25, 0.5, 0.75].forEach((level) => {
      ctx.strokeStyle = 'rgba(255,255,255,0.04)';
      ctx.lineWidth = 0.5;
      ctx.beginPath();
      ctx.moveTo(0, centerY - level * centerY);
      ctx.lineTo(width, centerY - level * centerY);
      ctx.moveTo(0, centerY + level * centerY);
      ctx.lineTo(width, centerY + level * centerY);
      ctx.stroke();
    });
  }, [clip, track, zoom, gain]);

  if (!clip) {
    return (
      <div className="flex items-center justify-center h-full text-white/20 text-xs">
        Select an audio clip to edit
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full">
      {/* Toolbar */}
      <div className="flex items-center gap-3 px-3 py-1.5 border-b border-white/[0.04] bg-white/[0.02] flex-shrink-0">
        <span className="text-[10px] text-white/40 font-medium">{clip.name || 'Audio Clip'}</span>

        <div className="w-px h-4 bg-white/[0.06]" />

        <div className="flex items-center gap-1.5">
          <span className="text-[9px] text-white/25">Gain:</span>
          <input
            type="range"
            min={0}
            max={2}
            step={0.01}
            value={gain}
            onChange={(e) => setGain(parseFloat(e.target.value))}
            className="w-16 h-0.5 bg-white/10 rounded appearance-none cursor-pointer
                       [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-2.5
                       [&::-webkit-slider-thumb]:h-2.5 [&::-webkit-slider-thumb]:rounded-full
                       [&::-webkit-slider-thumb]:bg-violet-400"
          />
          <span className="text-[9px] text-white/30 font-mono w-8">
            {gain === 0 ? '-∞' : `${(20 * Math.log10(gain)).toFixed(1)}`}dB
          </span>
        </div>

        <div className="w-px h-4 bg-white/[0.06]" />

        <div className="flex items-center gap-1.5">
          <span className="text-[9px] text-white/25">Zoom:</span>
          <button
            onClick={() => setZoom(Math.max(0.5, zoom - 0.25))}
            className="daw-btn w-4 h-4 rounded text-[10px] flex items-center justify-center"
          >
            −
          </button>
          <span className="text-[9px] text-white/25 font-mono w-6 text-center">{Math.round(zoom * 100)}%</span>
          <button
            onClick={() => setZoom(Math.min(4, zoom + 0.25))}
            className="daw-btn w-4 h-4 rounded text-[10px] flex items-center justify-center"
          >
            +
          </button>
        </div>
      </div>

      {/* Waveform view */}
      <div className="flex-1 overflow-auto p-2">
        <canvas
          ref={canvasRef}
          className="w-full rounded-lg"
          style={{ height: '100%', minHeight: 120 }}
        />

        {!clip.waveformPeaks && (
          <div className="absolute inset-0 flex items-center justify-center text-white/20 text-xs">
            No waveform data available
          </div>
        )}
      </div>
    </div>
  );
}
