import { useEffect, useRef } from 'react';

/**
 * TrackContextMenu — Floating right-click context menu for tracks.
 */
export default function TrackContextMenu({ x, y, track, onClose, onAction }) {
  const menuRef = useRef(null);

  // Close on click outside or Escape
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        onClose();
      }
    };
    const handleEscape = (e) => {
      if (e.key === 'Escape') onClose();
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [onClose]);

  // Adjust position to stay in viewport
  const adjustedX = Math.min(x, window.innerWidth - 220);
  const adjustedY = Math.min(y, window.innerHeight - 300);

  const hasAudioClips = track?.type === 'audio' && track?.clips?.length > 0;

  const menuItems = [
    // Stem separation — only for audio tracks with clips
    ...(hasAudioClips ? [{
      id: 'separate-stems',
      label: 'Separate Stems (Demucs)',
      icon: '🎯',
      desc: 'AI-powered stem isolation',
      accent: 'text-fuchsia-400',
      separator: true,
    }] : []),
    {
      id: 'rename',
      label: 'Rename Track',
      icon: '✏️',
    },
    {
      id: 'duplicate',
      label: 'Duplicate Track',
      icon: '📑',
    },
    {
      id: 'color',
      label: 'Change Color',
      icon: '🎨',
    },
    {
      id: 'mute',
      label: track?.mute ? 'Unmute Track' : 'Mute Track',
      icon: track?.mute ? '🔊' : '🔇',
    },
    {
      id: 'solo',
      label: track?.solo ? 'Unsolo Track' : 'Solo Track',
      icon: '🎧',
    },
    {
      id: 'delete',
      label: 'Delete Track',
      icon: '🗑️',
      accent: 'text-rose-400',
      separator: true,
    },
  ];

  return (
    <div
      ref={menuRef}
      className="fixed z-[100] animate-scale-in"
      style={{ left: adjustedX, top: adjustedY }}
    >
      <div className="w-52 bg-gray-900/95 border border-white/10 rounded-xl shadow-2xl
                      backdrop-blur-xl overflow-hidden py-1">
        {/* Header */}
        <div className="px-3 py-2 border-b border-white/[0.06]">
          <div className="text-[10px] text-white/30 uppercase tracking-wider font-medium">Track Actions</div>
          <div className="text-xs text-white/60 font-medium truncate mt-0.5" style={{ color: track?.color }}>
            {track?.name || 'Track'}
          </div>
        </div>

        {/* Menu items */}
        <div className="py-1">
          {menuItems.map((item, i) => (
            <div key={item.id}>
              {item.separator && i > 0 && (
                <div className="h-px bg-white/[0.06] mx-2 my-1" />
              )}
              <button
                onClick={() => { onAction(item.id, track); onClose(); }}
                className={`w-full flex items-center gap-2.5 px-3 py-2 text-left transition-all
                           hover:bg-white/[0.06] group ${item.accent || 'text-white/70'}`}
              >
                <span className="text-sm flex-shrink-0 w-5 text-center">{item.icon}</span>
                <div className="flex-1 min-w-0">
                  <div className="text-xs font-medium">{item.label}</div>
                  {item.desc && (
                    <div className="text-[9px] text-white/25 mt-0.5">{item.desc}</div>
                  )}
                </div>
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
