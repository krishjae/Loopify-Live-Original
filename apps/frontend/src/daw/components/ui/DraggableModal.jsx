import { useState, useRef, useEffect, useCallback } from 'react';

/**
 * DraggableModal — Draggable modal container with z-index management.
 */

let _topZ = 1000;

export default function DraggableModal({
  title = 'Plugin',
  children,
  onClose,
  width = 360,
  initialX,
  initialY,
  className = '',
}) {
  const [pos, setPos] = useState({
    x: initialX ?? Math.max(100, window.innerWidth / 2 - width / 2),
    y: initialY ?? 100,
  });
  const [zIndex, setZIndex] = useState(++_topZ);
  const [isDragging, setIsDragging] = useState(false);
  const dragRef = useRef({ startX: 0, startY: 0, startPosX: 0, startPosY: 0 });

  const bringToFront = () => {
    setZIndex(++_topZ);
  };

  const handleTitleMouseDown = useCallback((e) => {
    e.preventDefault();
    bringToFront();
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      startPosX: pos.x,
      startPosY: pos.y,
    };
    setIsDragging(true);
  }, [pos]);

  useEffect(() => {
    if (!isDragging) return;

    const handleMouseMove = (e) => {
      const dx = e.clientX - dragRef.current.startX;
      const dy = e.clientY - dragRef.current.startY;
      setPos({
        x: dragRef.current.startPosX + dx,
        y: Math.max(0, dragRef.current.startPosY + dy),
      });
    };

    const handleMouseUp = () => setIsDragging(false);

    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);
    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isDragging]);

  return (
    <div
      className={`fixed rounded-xl overflow-hidden shadow-2xl shadow-black/50 border border-white/10 ${className}`}
      style={{
        left: pos.x,
        top: pos.y,
        width,
        zIndex,
        background: 'rgba(12, 12, 30, 0.95)',
        backdropFilter: 'blur(24px)',
      }}
      onMouseDown={bringToFront}
    >
      {/* Title bar */}
      <div
        className="flex items-center justify-between px-3 py-2 bg-white/[0.04] border-b border-white/[0.06] cursor-move select-none"
        onMouseDown={handleTitleMouseDown}
      >
        <span className="text-xs font-semibold text-white/70">{title}</span>
        <button
          onClick={(e) => { e.stopPropagation(); onClose?.(); }}
          className="w-5 h-5 rounded-full bg-white/[0.06] hover:bg-rose-500/20 text-white/40 hover:text-rose-400
                     flex items-center justify-center text-[10px] transition-colors"
        >
          ×
        </button>
      </div>

      {/* Content */}
      <div className="p-4">
        {children}
      </div>
    </div>
  );
}
