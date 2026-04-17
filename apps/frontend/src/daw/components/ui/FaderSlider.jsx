import { useState, useRef, useEffect, useCallback } from 'react';

/**
 * FaderSlider — Vertical fader control with dB markings.
 */
export default function FaderSlider({
  value = 0.8,
  min = 0,
  max = 1,
  step = 0.01,
  height = 120,
  color = '#8B5CF6',
  label = '',
  onChange,
  showDb = true,
}) {
  const [isDragging, setIsDragging] = useState(false);
  const [showTooltip, setShowTooltip] = useState(false);
  const trackRef = useRef(null);
  const dragRef = useRef({ startY: 0, startValue: 0 });

  const normalised = (value - min) / (max - min);

  const dbValue = value === 0 ? '-∞' : `${Math.round(20 * Math.log10(value))}`;

  const handleMouseDown = useCallback((e) => {
    e.preventDefault();
    dragRef.current = { startY: e.clientY, startValue: value };
    setIsDragging(true);
  }, [value]);

  const handleTrackClick = useCallback((e) => {
    if (!trackRef.current) return;
    const rect = trackRef.current.getBoundingClientRect();
    const y = e.clientY - rect.top;
    const newNorm = 1 - y / rect.height;
    const newValue = min + Math.max(0, Math.min(1, newNorm)) * (max - min);
    onChange?.(Math.round(newValue / step) * step);
  }, [min, max, step, onChange]);

  useEffect(() => {
    if (!isDragging) return;

    const handleMouseMove = (e) => {
      const deltaY = dragRef.current.startY - e.clientY;
      const sensitivity = (max - min) / (e.shiftKey ? 500 : 200);
      let newValue = dragRef.current.startValue + deltaY * sensitivity;
      newValue = Math.round(newValue / step) * step;
      newValue = Math.max(min, Math.min(max, newValue));
      onChange?.(newValue);
    };

    const handleMouseUp = () => setIsDragging(false);

    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);
    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isDragging, min, max, step, onChange]);

  // dB markers
  const dbMarks = [0, -6, -12, -24, -48];
  const getMarkPosition = (db) => {
    const vol = Math.pow(10, db / 20);
    return (1 - (vol - min) / (max - min)) * 100;
  };

  return (
    <div
      className="relative flex flex-col items-center select-none"
      onMouseEnter={() => setShowTooltip(true)}
      onMouseLeave={() => setShowTooltip(false)}
    >
      {/* Tooltip */}
      {showTooltip && (
        <div className="absolute -top-6 left-1/2 -translate-x-1/2 bg-gray-900 text-white text-[10px] px-2 py-0.5 rounded-md whitespace-nowrap z-50 border border-white/10">
          {label}: {dbValue} dB
        </div>
      )}

      <div className="relative flex items-center" style={{ height }}>
        {/* dB marks */}
        {showDb && (
          <div className="absolute -left-5 top-0 bottom-0 text-[7px] text-white/20 font-mono">
            {dbMarks.map((db) => (
              <div
                key={db}
                className="absolute right-0 leading-none"
                style={{ top: `${getMarkPosition(db)}%`, transform: 'translateY(-50%)' }}
              >
                {db}
              </div>
            ))}
          </div>
        )}

        {/* Track */}
        <div
          ref={trackRef}
          className="relative w-2 rounded-full bg-white/[0.06] cursor-pointer"
          style={{ height }}
          onClick={handleTrackClick}
        >
          {/* Fill */}
          <div
            className="absolute bottom-0 w-full rounded-full transition-[height] duration-75"
            style={{
              height: `${normalised * 100}%`,
              background: `linear-gradient(to top, ${color}, ${color}88)`,
            }}
          />

          {/* dB mark lines */}
          {dbMarks.map((db) => (
            <div
              key={db}
              className="absolute w-full h-px bg-white/[0.06]"
              style={{ top: `${getMarkPosition(db)}%` }}
            />
          ))}
        </div>

        {/* Fader handle */}
        <div
          className="absolute left-1/2 -translate-x-1/2 w-6 h-3 rounded-sm cursor-grab active:cursor-grabbing
                     bg-gradient-to-b from-gray-100 to-gray-300 shadow-md shadow-black/30
                     transition-[bottom] duration-75 hover:from-white hover:to-gray-200"
          style={{ bottom: `calc(${normalised * 100}% - 6px)` }}
          onMouseDown={handleMouseDown}
        >
          {/* Center line */}
          <div className="absolute top-1/2 left-1 right-1 h-px bg-gray-500/50 -translate-y-1/2" />
        </div>
      </div>

      {/* Value display */}
      <span className="text-[9px] text-white/30 mt-1.5 font-mono">
        {dbValue}dB
      </span>

      {label && (
        <span className="text-[8px] text-white/20 uppercase tracking-wider mt-0.5">
          {label}
        </span>
      )}
    </div>
  );
}
