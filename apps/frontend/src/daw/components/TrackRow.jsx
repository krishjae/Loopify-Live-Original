import { useState, useRef } from 'react';
import useDawStore from '../store/dawStore';
import ColorPicker from './ui/ColorPicker';

/**
 * TrackRow — Individual track row used in TrackListPanel.
 * Supports right-click context menu, drag reordering, and inline editing.
 */
export default function TrackRow({ track, index, isSelected, onSelect, onContextMenu, compact = false }) {
  const { updateTrack, toggleMute, toggleSolo, toggleArm, setTrackVolume, setTrackPan, setTrackColor, removeTrack } = useDawStore();
  const [isEditing, setIsEditing] = useState(false);
  const [showColor, setShowColor] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const nameRef = useRef(null);

  const typeIcons = {
    midi: (
      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M9 9l10.5-3m0 6.553v3.75a2.25 2.25 0 01-1.632 2.163l-1.32.377a1.803 1.803 0 11-.99-3.467l2.31-.66a2.25 2.25 0 001.632-2.163zm0 0V2.25L9 5.25v10.303m0 0v3.75a2.25 2.25 0 01-1.632 2.163l-1.32.377a1.803 1.803 0 01-.99-3.467l2.31-.66A2.25 2.25 0 009 15.553z" />
      </svg>
    ),
    audio: (
      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M19.114 5.636a9 9 0 010 12.728M16.463 8.288a5.25 5.25 0 010 7.424M6.75 8.25l4.72-4.72a.75.75 0 011.28.53v15.88a.75.75 0 01-1.28.53l-4.72-4.72H4.51c-.88 0-1.704-.507-1.938-1.354A9.01 9.01 0 012.25 12c0-.83.112-1.633.322-2.396C2.806 8.756 3.63 8.25 4.51 8.25H6.75z" />
      </svg>
    ),
    drum: (
      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v12m-3-2.818l.879.659c1.171.879 3.07.879 4.242 0 1.172-.879 1.172-2.303 0-3.182C13.536 12.219 12.768 12 12 12c-.725 0-1.45-.22-2.003-.659-1.106-.879-1.106-2.303 0-3.182s2.9-.879 4.006 0l.415.33M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
      </svg>
    ),
  };

  const handleDoubleClick = (e) => {
    e.stopPropagation();
    setIsEditing(true);
    setTimeout(() => nameRef.current?.select(), 10);
  };

  const commitName = () => {
    setIsEditing(false);
  };

  const handleRightClick = (e) => {
    e.preventDefault();
    e.stopPropagation();
    onContextMenu?.(e, track);
  };

  const handleDeleteTrack = (e) => {
    e.stopPropagation();
    removeTrack(track.id);
  };

  return (
    <div
      className={`group relative flex items-center gap-1 px-2 py-1.5 border-b border-white/[0.04] cursor-pointer
                  transition-colors ${isSelected ? 'bg-violet-500/[0.08]' : 'hover:bg-white/[0.02]'}`}
      style={{ height: compact ? 32 : 48 }}
      onClick={() => onSelect?.(track.id)}
      onContextMenu={handleRightClick}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      {/* Color strip */}
      <div
        className="w-1 rounded-full cursor-pointer relative flex-shrink-0"
        style={{ height: compact ? 20 : 32, background: track.color }}
        onClick={(e) => { e.stopPropagation(); setShowColor(!showColor); }}
      >
        {showColor && (
          <div className="absolute left-4 top-0 z-50">
            <ColorPicker
              currentColor={track.color}
              onChange={(c) => setTrackColor(track.id, c)}
              onClose={() => setShowColor(false)}
            />
          </div>
        )}
      </div>

      {/* Type icon */}
      <div className="text-white/30 flex-shrink-0" title={track.type}>
        {typeIcons[track.type] || typeIcons.midi}
      </div>

      {/* Name */}
      {isEditing ? (
        <input
          ref={nameRef}
          type="text"
          value={track.name}
          onChange={(e) => updateTrack(track.id, { name: e.target.value })}
          onBlur={commitName}
          onKeyDown={(e) => e.key === 'Enter' && commitName()}
          className="flex-1 min-w-0 bg-black/30 border border-violet-500/30 rounded text-[11px] text-white px-1 py-0.5 outline-none"
          autoFocus
          onClick={(e) => e.stopPropagation()}
        />
      ) : (
        <span
          className="flex-1 min-w-0 text-[11px] text-white/80 truncate font-medium"
          onDoubleClick={handleDoubleClick}
          style={{ color: track.color }}
        >
          {track.name}
        </span>
      )}

      {!compact && (
        <div className="flex items-center gap-0.5">
          {/* Solo */}
          <button
            onClick={(e) => { e.stopPropagation(); e.preventDefault(); toggleSolo(track.id); }}
            onMouseDown={(e) => e.stopPropagation()}
            className={`w-5 h-5 rounded text-[9px] font-bold flex items-center justify-center transition-all ${
              track.solo
                ? 'bg-amber-500 text-black shadow-sm shadow-amber-500/30'
                : 'bg-white/[0.04] text-white/25 hover:text-white/50 hover:bg-white/[0.08]'
            }`}
            title="Solo (S)"
          >
            S
          </button>

          {/* Mute */}
          <button
            onClick={(e) => { e.stopPropagation(); e.preventDefault(); toggleMute(track.id); }}
            onMouseDown={(e) => e.stopPropagation()}
            className={`w-5 h-5 rounded text-[9px] font-bold flex items-center justify-center transition-all ${
              track.mute
                ? 'bg-rose-500 text-white shadow-sm shadow-rose-500/30'
                : 'bg-white/[0.04] text-white/25 hover:text-white/50 hover:bg-white/[0.08]'
            }`}
            title="Mute (M)"
          >
            M
          </button>

          {/* Arm */}
          <button
            onClick={(e) => { e.stopPropagation(); e.preventDefault(); toggleArm(track.id); }}
            onMouseDown={(e) => e.stopPropagation()}
            className={`w-5 h-5 rounded flex items-center justify-center transition-all ${
              track.armed
                ? 'bg-rose-500 text-white animate-pulse'
                : 'bg-white/[0.04] text-white/20 hover:text-rose-400 hover:bg-white/[0.08]'
            }`}
            title="Arm for Recording"
          >
            <div className={`w-2 h-2 rounded-full ${track.armed ? 'bg-white' : 'bg-rose-500/50'}`} />
          </button>

          {/* Delete button — visible on hover */}
          <button
            onClick={handleDeleteTrack}
            onMouseDown={(e) => e.stopPropagation()}
            className={`w-5 h-5 rounded text-[9px] flex items-center justify-center transition-all
                        ${isHovered || isSelected
                          ? 'bg-white/[0.04] text-white/20 hover:text-rose-400 hover:bg-rose-500/10 opacity-100'
                          : 'opacity-0 pointer-events-none'
                        }`}
            title="Delete Track"
          >
            <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0" />
            </svg>
          </button>
        </div>
      )}

      {/* Volume mini fader */}
      {!compact && (
        <input
          type="range"
          min={0}
          max={1}
          step={0.01}
          value={track.volume}
          onChange={(e) => { e.stopPropagation(); setTrackVolume(track.id, parseFloat(e.target.value)); }}
          onClick={(e) => e.stopPropagation()}
          onMouseDown={(e) => e.stopPropagation()}
          className="w-12 h-0.5 bg-white/10 rounded appearance-none cursor-pointer
                     [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-2
                     [&::-webkit-slider-thumb]:h-2 [&::-webkit-slider-thumb]:rounded-full
                     [&::-webkit-slider-thumb]:bg-white [&::-webkit-slider-thumb]:shadow-sm"
          title={`Volume: ${Math.round(track.volume * 100)}%`}
        />
      )}
    </div>
  );
}
