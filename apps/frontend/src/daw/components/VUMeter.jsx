import { useRef, useEffect, useState } from 'react';

/**
 * VUMeter — Animated level meter with peak hold.
 */
export default function VUMeter({ level = 0, color = '#8B5CF6', height = 120, width = 6 }) {
  const [peak, setPeak] = useState(0);
  const peakTimeout = useRef(null);
  const canvasRef = useRef(null);

  // Peak hold logic
  useEffect(() => {
    if (level > peak) {
      setPeak(level);
      if (peakTimeout.current) clearTimeout(peakTimeout.current);
      peakTimeout.current = setTimeout(() => {
        setPeak(0);
      }, 1500);
    }
    return () => {
      if (peakTimeout.current) clearTimeout(peakTimeout.current);
    };
  }, [level]);

  // Canvas rendering for smooth VU
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    const dpr = window.devicePixelRatio || 1;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, width, height);

    const meterH = level * height;
    const peakY = height - peak * height;

    // Level fill
    if (meterH > 0) {
      const gradient = ctx.createLinearGradient(0, height, 0, height - meterH);
      gradient.addColorStop(0, color);
      if (level > 0.85) {
        gradient.addColorStop(0.7, '#F59E0B');
        gradient.addColorStop(1, '#EF4444');
      } else {
        gradient.addColorStop(1, color + '88');
      }
      ctx.fillStyle = gradient;
      ctx.fillRect(0, height - meterH, width, meterH);
    }

    // Peak indicator
    if (peak > 0.01) {
      ctx.fillStyle = peak > 0.85 ? '#EF4444' : '#FFFFFF';
      ctx.fillRect(0, peakY, width, 1.5);
    }

    // Segment lines
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    const segmentH = height / 24;
    for (let i = 1; i < 24; i++) {
      ctx.fillRect(0, i * segmentH, width, 0.5);
    }
  }, [level, peak, color, height, width]);

  return (
    <canvas
      ref={canvasRef}
      style={{ width, height, display: 'block', borderRadius: 2 }}
      className="bg-black/30"
    />
  );
}
