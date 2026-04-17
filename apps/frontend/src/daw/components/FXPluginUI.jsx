import { useState, useEffect, useRef } from 'react';
import DraggableModal from './ui/DraggableModal';
import RotaryKnob from './ui/RotaryKnob';
import { createEffect, FX_LIST } from '../engine/FXProcessor';
import AudioEngine from '../engine/AudioEngine';

/**
 * FXPluginUI — Knob-based effect parameter UI in a draggable modal.
 */
export default function FXPluginUI({ trackId, fx, onClose, onUpdate }) {
  const [params, setParams] = useState({});
  const [gainReduction, setGainReduction] = useState(0);
  const effectRef = useRef(null);
  const curveCanvasRef = useRef(null);
  const animRef = useRef(null);

  const fxInfo = FX_LIST.find((f) => f.type === fx.type) || { name: fx.type, icon: '🎛️' };

  // Initialize effect instance (just for reading params, actual audio is in engine)
  useEffect(() => {
    const engine = AudioEngine.getInstance();
    if (!engine.ctx) return;

    // For UI purposes, get default params
    const tempEffect = createEffect(engine.ctx, fx.type);
    const defaultParams = tempEffect.getParams();

    // Merge with saved params
    const merged = {};
    Object.entries(defaultParams).forEach(([key, config]) => {
      merged[key] = {
        ...config,
        value: fx.params[key] ?? config.value,
      };
    });
    setParams(merged);
    effectRef.current = tempEffect;

    // Apply saved params
    Object.entries(fx.params).forEach(([key, value]) => {
      tempEffect.setParam(key, value);
    });

    return () => {
      tempEffect.dispose();
      if (animRef.current) cancelAnimationFrame(animRef.current);
    };
  }, [fx.type]);

  // Animate gain reduction for compressor
  useEffect(() => {
    if (fx.type !== 'compressor' && fx.type !== 'limiter') return;

    const update = () => {
      if (effectRef.current?.getGainReduction) {
        setGainReduction(effectRef.current.getGainReduction());
      }
      animRef.current = requestAnimationFrame(update);
    };
    animRef.current = requestAnimationFrame(update);
    return () => {
      if (animRef.current) cancelAnimationFrame(animRef.current);
    };
  }, [fx.type]);

  // Draw EQ frequency response curve
  useEffect(() => {
    if (fx.type !== 'eq' || !effectRef.current || !curveCanvasRef.current) return;

    const canvas = curveCanvasRef.current;
    const ctx = canvas.getContext('2d');
    const dpr = window.devicePixelRatio || 1;
    const w = 320;
    const h = 80;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, w, h);

    try {
      const { freqs, magnitudes } = effectRef.current.getFrequencyResponse(w);
      const centerY = h / 2;

      // Grid
      ctx.strokeStyle = 'rgba(255,255,255,0.04)';
      ctx.lineWidth = 0.5;
      ctx.beginPath();
      ctx.moveTo(0, centerY);
      ctx.lineTo(w, centerY);
      ctx.stroke();

      // Curve
      ctx.beginPath();
      for (let i = 0; i < w; i++) {
        const db = 20 * Math.log10(magnitudes[i] || 1);
        const y = centerY - (db / 24) * centerY;
        if (i === 0) ctx.moveTo(i, y);
        else ctx.lineTo(i, y);
      }
      ctx.strokeStyle = '#8B5CF6';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Fill under curve
      ctx.lineTo(w, centerY);
      ctx.lineTo(0, centerY);
      ctx.closePath();
      ctx.fillStyle = 'rgba(139,92,246,0.1)';
      ctx.fill();
    } catch (e) {
      // EQ response may not be available
    }
  }, [fx.type, params]);

  const handleParamChange = (key, value) => {
    setParams((prev) => ({
      ...prev,
      [key]: { ...prev[key], value },
    }));

    if (effectRef.current) {
      effectRef.current.setParam(key, value);
    }

    // Persist to store
    const newParams = { ...fx.params, [key]: value };
    onUpdate?.(trackId, fx.id, { params: newParams });
  };

  const handleBypassToggle = () => {
    onUpdate?.(trackId, fx.id, { bypass: !fx.bypass });
  };

  return (
    <DraggableModal
      title={`${fxInfo.icon} ${fxInfo.name}`}
      onClose={onClose}
      width={360}
    >
      {/* Bypass toggle */}
      <div className="flex items-center justify-between mb-3">
        <span className="text-[10px] text-white/30 uppercase tracking-wider">Parameters</span>
        <button
          onClick={handleBypassToggle}
          className={`px-2 py-0.5 rounded text-[9px] font-medium transition-all ${
            fx.bypass
              ? 'bg-rose-500/20 text-rose-400 ring-1 ring-rose-500/30'
              : 'bg-emerald-500/20 text-emerald-400 ring-1 ring-emerald-500/30'
          }`}
        >
          {fx.bypass ? 'Bypassed' : 'Active'}
        </button>
      </div>

      {/* EQ frequency response curve */}
      {fx.type === 'eq' && (
        <div className="mb-3 rounded-lg overflow-hidden bg-black/30 border border-white/[0.04]">
          <canvas
            ref={curveCanvasRef}
            style={{ width: '100%', height: 80 }}
          />
        </div>
      )}

      {/* Gain reduction meter for compressor/limiter */}
      {(fx.type === 'compressor' || fx.type === 'limiter') && (
        <div className="mb-3 bg-black/30 rounded-lg p-2 border border-white/[0.04]">
          <div className="flex items-center justify-between mb-1">
            <span className="text-[8px] text-white/25">Gain Reduction</span>
            <span className="text-[9px] text-amber-400 font-mono">{gainReduction.toFixed(1)} dB</span>
          </div>
          <div className="h-2 bg-black/40 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-amber-500 to-rose-500 transition-all duration-75"
              style={{ width: `${Math.min(100, Math.abs(gainReduction) * 5)}%` }}
            />
          </div>
        </div>
      )}

      {/* Knobs grid */}
      <div className={`grid gap-3 ${Object.keys(params).length > 4 ? 'grid-cols-4' : 'grid-cols-3'}`}>
        {Object.entries(params).map(([key, config]) => (
          <RotaryKnob
            key={key}
            value={config.value}
            min={config.min}
            max={config.max}
            step={(config.max - config.min) / 100}
            size={44}
            label={config.label || key}
            color="#8B5CF6"
            onChange={(v) => handleParamChange(key, v)}
            formatValue={(v) => {
              if (Math.abs(v) >= 1000) return `${(v / 1000).toFixed(1)}k`;
              if (Number.isInteger(config.min) && Number.isInteger(config.max)) return Math.round(v);
              return v.toFixed(2);
            }}
          />
        ))}
      </div>
    </DraggableModal>
  );
}
