import { useState, useRef, useCallback, useEffect } from 'react';

/**
 * RotaryKnob — Rotary drag control.
 * - Drag vertically to change value
 * - Double-click to type exact value
 * - Shows tooltip with parameter name + value
 */
export default function RotaryKnob({
  value = 0,
  min = 0,
  max = 1,
  step = 0.01,
  label = '',
  unit = '',
  size = 40,
  color = '#8B5CF6',
  onChange,
  formatValue,
  bipolar = false,
}) {
  const [isDragging, setIsDragging] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [showTooltip, setShowTooltip] = useState(false);
  const [editValue, setEditValue] = useState('');
  const dragRef = useRef({ startY: 0, startValue: 0 });
  const inputRef = useRef(null);

  const normalised = (value - min) / (max - min);
  const startAngle = -135;
  const endAngle = 135;
  const angle = startAngle + normalised * (endAngle - startAngle);

  const displayValue = formatValue
    ? formatValue(value)
    : Number.isInteger(step) ? Math.round(value) : value.toFixed(2);

  const handleMouseDown = useCallback((e) => {
    e.preventDefault();
    dragRef.current = { startY: e.clientY, startValue: value };
    setIsDragging(true);
  }, [value]);

  useEffect(() => {
    if (!isDragging) return;

    const handleMouseMove = (e) => {
      const deltaY = dragRef.current.startY - e.clientY;
      const sensitivity = (max - min) / (e.shiftKey ? 400 : 150);
      let newValue = dragRef.current.startValue + deltaY * sensitivity;
      newValue = Math.round(newValue / step) * step;
      newValue = Math.max(min, Math.min(max, newValue));
      onChange?.(newValue);
    };

    const handleMouseUp = () => {
      setIsDragging(false);
    };

    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);
    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isDragging, min, max, step, onChange]);

  const handleDoubleClick = () => {
    setEditValue(String(displayValue));
    setIsEditing(true);
    setTimeout(() => inputRef.current?.select(), 10);
  };

  const commitEdit = () => {
    setIsEditing(false);
    const parsed = parseFloat(editValue);
    if (!isNaN(parsed)) {
      onChange?.(Math.max(min, Math.min(max, parsed)));
    }
  };

  const r = size / 2 - 4;
  const cx = size / 2;
  const cy = size / 2;

  // Arc path
  const polarToCart = (cx, cy, r, angleDeg) => {
    const rad = ((angleDeg - 90) * Math.PI) / 180;
    return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
  };

  const arcStart = polarToCart(cx, cy, r, startAngle);
  const arcEnd = polarToCart(cx, cy, r, angle);
  const arcBgEnd = polarToCart(cx, cy, r, endAngle);
  const largeArcBg = endAngle - startAngle > 180 ? 1 : 0;
  const largeArc = angle - startAngle > 180 ? 1 : 0;

  const bgPath = `M ${arcStart.x} ${arcStart.y} A ${r} ${r} 0 ${largeArcBg} 1 ${arcBgEnd.x} ${arcBgEnd.y}`;
  const valuePath = `M ${arcStart.x} ${arcStart.y} A ${r} ${r} 0 ${largeArc} 1 ${arcEnd.x} ${arcEnd.y}`;

  // Indicator dot
  const dotR = r - 6;
  const dotPos = polarToCart(cx, cy, dotR, angle);

  return (
    <div
      className="relative flex flex-col items-center select-none"
      onMouseEnter={() => setShowTooltip(true)}
      onMouseLeave={() => setShowTooltip(false)}
    >
      {/* Tooltip */}
      {showTooltip && !isEditing && (
        <div className="absolute -top-8 left-1/2 -translate-x-1/2 bg-gray-900 text-white text-[10px] px-2 py-1 rounded-md whitespace-nowrap z-50 border border-white/10 shadow-lg">
          {label}: {displayValue}{unit}
        </div>
      )}

      {/* SVG Knob */}
      <svg
        width={size}
        height={size}
        className={`cursor-grab ${isDragging ? 'cursor-grabbing' : ''}`}
        onMouseDown={handleMouseDown}
        onDoubleClick={handleDoubleClick}
      >
        {/* Background track */}
        <path d={bgPath} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="3" strokeLinecap="round" />
        {/* Value arc */}
        {normalised > 0.005 && (
          <path d={valuePath} fill="none" stroke={color} strokeWidth="3" strokeLinecap="round"
            style={{ filter: `drop-shadow(0 0 4px ${color}60)` }} />
        )}
        {/* Center circle */}
        <circle cx={cx} cy={cy} r={r - 10} fill="rgba(255,255,255,0.04)" stroke="rgba(255,255,255,0.08)" strokeWidth="1" />
        {/* Indicator dot */}
        <circle cx={dotPos.x} cy={dotPos.y} r={2} fill="white" />
      </svg>

      {/* Value / Edit */}
      {isEditing ? (
        <input
          ref={inputRef}
          type="text"
          value={editValue}
          onChange={(e) => setEditValue(e.target.value)}
          onBlur={commitEdit}
          onKeyDown={(e) => e.key === 'Enter' && commitEdit()}
          className="w-12 text-center text-[9px] bg-black/50 border border-white/20 rounded text-white outline-none mt-0.5"
          autoFocus
        />
      ) : (
        <span className="text-[9px] text-white/40 mt-0.5 font-mono leading-none">
          {displayValue}{unit}
        </span>
      )}

      {/* Label */}
      {label && (
        <span className="text-[8px] text-white/25 uppercase tracking-wider mt-0.5 leading-none">
          {label}
        </span>
      )}
    </div>
  );
}
