

/**
 * ColorPicker — Track colour selector popup.
 */
export default function ColorPicker({ currentColor, onChange, onClose }) {
  const colors = [
    '#8B5CF6', '#C026D3', '#F59E0B', '#3B82F6',
    '#EC4899', '#14B8A6', '#EF4444', '#6366F1',
    '#22C55E', '#84CC16', '#06B6D4', '#A855F7',
    '#F97316', '#0EA5E9', '#D946EF', '#10B981',
  ];

  return (
    <div className="absolute z-50 p-2 rounded-lg bg-gray-900/95 border border-white/10 shadow-xl backdrop-blur-lg animate-scale-in">
      <div className="grid grid-cols-4 gap-1.5">
        {colors.map((color) => (
          <button
            key={color}
            onClick={() => { onChange?.(color); onClose?.(); }}
            className={`w-6 h-6 rounded-full transition-all hover:scale-110 ${
              currentColor === color ? 'ring-2 ring-white ring-offset-2 ring-offset-gray-900' : ''
            }`}
            style={{ background: color, boxShadow: `0 0 8px ${color}40` }}
          />
        ))}
      </div>
    </div>
  );
}
