import { useEffect, useRef } from 'react';

export default function TrackContextMenu({ x, y, track, onClose, onExtractStems, onDeleteTrack, onMuteToggle, onSoloToggle }) {
    const menuRef = useRef(null);

    useEffect(() => {
        function handleClickOutside(e) {
            if (menuRef.current && !menuRef.current.contains(e.target)) {
                onClose();
            }
        }
        function handleEscape(e) {
            if (e.key === 'Escape') onClose();
        }
        document.addEventListener('mousedown', handleClickOutside);
        document.addEventListener('keydown', handleEscape);
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
            document.removeEventListener('keydown', handleEscape);
        };
    }, [onClose]);

    // Adjust position so menu stays on screen
    const style = {
        position: 'fixed',
        left: x,
        top: y,
        zIndex: 9999,
    };

    const items = [
        {
            label: '✂️  Extract Stems',
            sublabel: 'AI Separation (Demucs)',
            onClick: () => { onExtractStems(track); onClose(); },
            accent: true,
        },
        { divider: true },
        {
            label: track?.muted ? '🔊  Unmute' : '🔇  Mute',
            onClick: () => { onMuteToggle(track.id); onClose(); },
        },
        {
            label: track?.solo ? '🎚️  Unsolo' : '🎚️  Solo',
            onClick: () => { onSoloToggle(track.id); onClose(); },
        },
        { divider: true },
        {
            label: '🗑️  Delete Track',
            onClick: () => { onDeleteTrack(track.id); onClose(); },
            danger: true,
        },
    ];

    return (
        <div ref={menuRef} style={style}>
            <div className="min-w-[220px] py-1.5 rounded-xl border border-white/[0.1] shadow-2xl shadow-black/60 overflow-hidden"
                style={{ background: 'linear-gradient(135deg, rgba(20,20,35,0.98), rgba(30,25,50,0.98))', backdropFilter: 'blur(20px)' }}>

                {/* Header */}
                <div className="px-3.5 py-2 border-b border-white/[0.06]">
                    <div className="flex items-center gap-2">
                        <div className="w-2.5 h-2.5 rounded-full" style={{ background: track?.color, boxShadow: `0 0 8px ${track?.color}60` }} />
                        <span className="text-xs font-semibold text-white/70 truncate max-w-[160px]">{track?.name}</span>
                    </div>
                </div>

                {/* Menu Items */}
                {items.map((item, i) => {
                    if (item.divider) {
                        return <div key={i} className="h-px bg-white/[0.06] my-1" />;
                    }
                    return (
                        <button
                            key={i}
                            onClick={item.onClick}
                            className={`w-full text-left px-3.5 py-2 flex flex-col transition-colors ${item.danger
                                    ? 'hover:bg-rose-500/15 text-rose-400'
                                    : item.accent
                                        ? 'hover:bg-violet-500/15 text-violet-300'
                                        : 'hover:bg-white/[0.06] text-white/80'
                                }`}
                        >
                            <span className="text-xs font-medium">{item.label}</span>
                            {item.sublabel && (
                                <span className="text-[10px] text-white/30 mt-0.5">{item.sublabel}</span>
                            )}
                        </button>
                    );
                })}
            </div>
        </div>
    );
}
