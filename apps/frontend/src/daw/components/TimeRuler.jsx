import { useRef, useEffect, useCallback } from 'react';
import useDawStore, { TICKS_PER_BEAT } from '../store/dawStore';

/**
 * TimeRuler — Bar/beat ruler at the top of the timeline.
 */
export default function TimeRuler({ width, pixelsPerTick, scrollX, onSeek, onLoopDrag }) {
  const canvasRef = useRef(null);
  const { bpm, timeSignature, zoom, loopEnabled, loopStartTick, loopEndTick, currentTick, snapTick, setLoopRegion } = useDawStore();
  const isDraggingLoop = useRef(false);
  const loopDragStart = useRef(0);

  const beatsPerBar = timeSignature[0];
  const ticksPerBar = TICKS_PER_BEAT * beatsPerBar;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    const dpr = window.devicePixelRatio || 1;
    const h = 28;
    canvas.width = width * dpr;
    canvas.height = h * dpr;
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, width, h);

    // Loop region highlight
    if (loopEnabled) {
      const loopStartX = loopStartTick * pixelsPerTick;
      const loopEndX = loopEndTick * pixelsPerTick;
      ctx.fillStyle = 'rgba(245, 158, 11, 0.08)';
      ctx.fillRect(loopStartX, 0, loopEndX - loopStartX, h);
      ctx.strokeStyle = 'rgba(245, 158, 11, 0.3)';
      ctx.lineWidth = 1;
      ctx.strokeRect(loopStartX, 0, loopEndX - loopStartX, h);
    }

    // Determine appropriate grid level based on zoom
    let stepTicks, subStepTicks;
    if (pixelsPerTick * TICKS_PER_BEAT >= 80) {
      stepTicks = TICKS_PER_BEAT; // quarter note
      subStepTicks = TICKS_PER_BEAT / 4;
    } else if (pixelsPerTick * TICKS_PER_BEAT >= 40) {
      stepTicks = TICKS_PER_BEAT * 2; // half note
      subStepTicks = TICKS_PER_BEAT;
    } else {
      stepTicks = ticksPerBar; // bar
      subStepTicks = TICKS_PER_BEAT;
    }

    const startTick = Math.floor((scrollX / pixelsPerTick) / stepTicks) * stepTicks;
    const endTick = Math.ceil(((scrollX + width) / pixelsPerTick) / stepTicks) * stepTicks + stepTicks;

    // Sub-gridlines
    ctx.strokeStyle = 'rgba(255,255,255,0.04)';
    ctx.lineWidth = 0.5;
    for (let tick = startTick; tick <= endTick; tick += subStepTicks) {
      const x = tick * pixelsPerTick - scrollX;
      if (x < 0 || x > width) continue;
      ctx.beginPath();
      ctx.moveTo(x, 20);
      ctx.lineTo(x, h);
      ctx.stroke();
    }

    // Main gridlines & labels
    for (let tick = startTick; tick <= endTick; tick += stepTicks) {
      const x = tick * pixelsPerTick - scrollX;
      if (x < -50 || x > width + 50) continue;

      const isBar = tick % ticksPerBar === 0;
      const barNum = Math.floor(tick / ticksPerBar) + 1;
      const beatInBar = Math.floor((tick % ticksPerBar) / TICKS_PER_BEAT) + 1;

      ctx.strokeStyle = isBar ? 'rgba(255,255,255,0.15)' : 'rgba(255,255,255,0.06)';
      ctx.lineWidth = isBar ? 1 : 0.5;
      ctx.beginPath();
      ctx.moveTo(x, isBar ? 0 : 14);
      ctx.lineTo(x, h);
      ctx.stroke();

      // Label
      ctx.fillStyle = isBar ? 'rgba(255,255,255,0.5)' : 'rgba(255,255,255,0.2)';
      ctx.font = isBar ? 'bold 10px Inter, sans-serif' : '9px Inter, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(isBar ? `${barNum}` : `${barNum}.${beatInBar}`, x + 3, 12);
    }

    // Playhead position
    const playheadX = currentTick * pixelsPerTick - scrollX;
    if (playheadX >= 0 && playheadX <= width) {
      ctx.fillStyle = '#EF4444';
      ctx.beginPath();
      ctx.moveTo(playheadX - 5, 0);
      ctx.lineTo(playheadX + 5, 0);
      ctx.lineTo(playheadX, 6);
      ctx.closePath();
      ctx.fill();
    }
  }, [width, pixelsPerTick, scrollX, bpm, timeSignature, zoom, loopEnabled, loopStartTick, loopEndTick, currentTick]);

  const handleClick = useCallback((e) => {
    const rect = canvasRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left + scrollX;
    const tick = x / pixelsPerTick;
    onSeek?.(snapTick(tick));
  }, [scrollX, pixelsPerTick, onSeek, snapTick]);

  const handleMouseDown = useCallback((e) => {
    if (e.shiftKey || e.altKey) {
      // Start loop drag
      isDraggingLoop.current = true;
      const rect = canvasRef.current.getBoundingClientRect();
      const x = e.clientX - rect.left + scrollX;
      loopDragStart.current = snapTick(x / pixelsPerTick);
    }
  }, [scrollX, pixelsPerTick, snapTick]);

  const handleMouseMove = useCallback((e) => {
    if (!isDraggingLoop.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left + scrollX;
    const tick = snapTick(x / pixelsPerTick);
    const start = Math.min(loopDragStart.current, tick);
    const end = Math.max(loopDragStart.current, tick);
    setLoopRegion(start, end);
  }, [scrollX, pixelsPerTick, snapTick, setLoopRegion]);

  const handleMouseUp = useCallback(() => {
    isDraggingLoop.current = false;
  }, []);

  return (
    <canvas
      ref={canvasRef}
      style={{ width, height: 28, cursor: 'pointer' }}
      onClick={handleClick}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseUp}
    />
  );
}
