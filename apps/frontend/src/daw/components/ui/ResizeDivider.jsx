import { useState, useCallback, useEffect } from 'react';

/**
 * ResizeDivider — Horizontal drag handle between two panels.
 * Drag up/down to resize the panel below.
 */
export default function ResizeDivider({ onResize, direction = 'vertical' }) {
  const [isDragging, setIsDragging] = useState(false);

  const handleMouseDown = useCallback((e) => {
    e.preventDefault();
    setIsDragging(true);

    const startY = e.clientY;

    const handleMouseMove = (me) => {
      const delta = me.clientY - startY;
      onResize?.(delta, false);
    };

    const handleMouseUp = (me) => {
      const delta = me.clientY - startY;
      onResize?.(delta, true);
      setIsDragging(false);
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
    };

    document.body.style.cursor = 'ns-resize';
    document.body.style.userSelect = 'none';
    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);
  }, [onResize]);

  // Touch support
  const handleTouchStart = useCallback((e) => {
    const touch = e.touches[0];
    const startY = touch.clientY;

    const handleTouchMove = (te) => {
      const delta = te.touches[0].clientY - startY;
      onResize?.(delta, false);
    };

    const handleTouchEnd = (te) => {
      const lastTouch = te.changedTouches[0];
      const delta = lastTouch.clientY - startY;
      onResize?.(delta, true);
      setIsDragging(false);
      document.removeEventListener('touchmove', handleTouchMove);
      document.removeEventListener('touchend', handleTouchEnd);
    };

    setIsDragging(true);
    document.addEventListener('touchmove', handleTouchMove, { passive: false });
    document.addEventListener('touchend', handleTouchEnd);
  }, [onResize]);

  return (
    <div
      className={`daw-resize-divider group relative flex items-center justify-center flex-shrink-0
                  cursor-ns-resize select-none transition-colors
                  ${isDragging ? 'bg-violet-500/20' : 'hover:bg-violet-500/10'}`}
      style={{ height: 8 }}
      onMouseDown={handleMouseDown}
      onTouchStart={handleTouchStart}
    >
      {/* Track line */}
      <div className={`absolute inset-x-0 top-1/2 -translate-y-1/2 h-px transition-colors
                       ${isDragging ? 'bg-violet-500/50' : 'bg-white/[0.06] group-hover:bg-violet-500/30'}`} />

      {/* Grip dots */}
      <div className={`relative flex items-center gap-1 px-3 py-0.5 rounded-full transition-all z-10
                       ${isDragging ? 'bg-violet-500/25' : 'bg-white/[0.03] group-hover:bg-white/[0.06]'}`}>
        {[...Array(5)].map((_, i) => (
          <div
            key={i}
            className={`w-1 h-1 rounded-full transition-colors
                       ${isDragging ? 'bg-violet-400/60' : 'bg-white/15 group-hover:bg-white/30'}`}
          />
        ))}
      </div>
    </div>
  );
}
