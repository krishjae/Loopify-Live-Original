import { useState, useRef, useEffect } from 'react';
import useDawStore from '../store/dawStore';
import FaderSlider from './ui/FaderSlider';
import RotaryKnob from './ui/RotaryKnob';
import VUMeter from './VUMeter';
import { FX_LIST } from '../engine/FXProcessor';

/**
 * ChannelStrip — Individual mixer channel.
 */
export default function ChannelStrip({ track, level = 0, isMaster = false, onOpenFx, onMasterVolume, masterVolume: masterVol }) {
  const { setTrackVolume, setTrackPan, toggleMute, toggleSolo, addFx, removeFx } = useDawStore();
  const [showFxMenu, setShowFxMenu] = useState(false);
  const fxMenuRef = useRef(null);

  const volume = isMaster ? (masterVol ?? 0.8) : track.volume;
  const pan = isMaster ? 0 : track.pan;

  // Click outside handler for FX menu
  useEffect(() => {
    if (!showFxMenu) return;
    const handleClickOutside = (e) => {
      if (fxMenuRef.current && !fxMenuRef.current.contains(e.target)) {
        setShowFxMenu(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [showFxMenu]);

  const handleVolumeChange = (v) => {
    if (isMaster) {
      onMasterVolume?.(v);
    } else {
      setTrackVolume(track.id, v);
    }
  };

  return (
    <div className={`flex flex-col items-center px-2 py-3 rounded-xl border transition-all
                     ${isMaster
                       ? 'bg-violet-500/[0.05] border-violet-500/20 min-w-[80px]'
                       : 'bg-white/[0.02] border-white/[0.06] min-w-[72px] hover:bg-white/[0.04]'
                     }`}>
      {/* Track name */}
      <div
        className="text-[9px] font-medium truncate w-full text-center mb-2"
        style={{ color: isMaster ? '#A78BFA' : track?.color || '#fff' }}
      >
        {isMaster ? 'MASTER' : track?.name || 'Track'}
      </div>

      {/* FX chain slots */}
      {!isMaster && (
        <div className="w-full space-y-0.5 mb-2">
          {(track?.fxChain || []).map((fx, i) => (
            <button
              key={fx.id}
              onClick={(e) => { e.stopPropagation(); onOpenFx?.(track.id, fx); }}
              className={`w-full text-[7px] px-1 py-0.5 rounded truncate text-left transition-colors ${
                fx.bypass
                  ? 'bg-white/[0.03] text-white/15 line-through'
                  : 'bg-white/[0.06] text-white/50 hover:bg-white/[0.1]'
              }`}
            >
              {FX_LIST.find((f) => f.type === fx.type)?.name || fx.type}
            </button>
          ))}
          {(track?.fxChain?.length || 0) < 4 && (
            <div className="relative" ref={fxMenuRef}>
              <button
                onClick={(e) => { e.stopPropagation(); setShowFxMenu(!showFxMenu); }}
                className="w-full text-[7px] px-1 py-0.5 rounded bg-white/[0.02] text-white/15
                           border border-dashed border-white/[0.06] hover:border-violet-500/20
                           hover:text-white/30 transition-all text-center"
              >
                + FX
              </button>
              {showFxMenu && (
                <div className="absolute bottom-full mb-1 left-0 right-0 bg-gray-900/95 border border-white/10
                                rounded-lg shadow-xl z-50 p-1 animate-scale-in backdrop-blur-lg">
                  {FX_LIST.map((fx) => (
                    <button
                      key={fx.type}
                      onClick={(e) => { e.stopPropagation(); addFx(track.id, fx.type); setShowFxMenu(false); }}
                      className="w-full text-[9px] text-left px-2 py-1 rounded hover:bg-white/[0.06]
                                 text-white/60 transition-colors flex items-center gap-1.5"
                    >
                      <span>{fx.icon}</span>
                      <span>{fx.name}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* VU Meter */}
      <div className="flex gap-0.5 mb-2">
        <VUMeter level={level} color={isMaster ? '#8B5CF6' : track?.color || '#8B5CF6'} height={100} width={5} />
        <VUMeter level={level * 0.95} color={isMaster ? '#8B5CF6' : track?.color || '#8B5CF6'} height={100} width={5} />
      </div>

      {/* Fader */}
      <FaderSlider
        value={volume}
        onChange={handleVolumeChange}
        height={100}
        color={isMaster ? '#8B5CF6' : track?.color || '#8B5CF6'}
        showDb={false}
      />

      {/* Pan */}
      <div className="mt-2">
        <RotaryKnob
          value={pan}
          min={-1}
          max={1}
          step={0.05}
          size={28}
          label="Pan"
          color={isMaster ? '#8B5CF6' : track?.color || '#8B5CF6'}
          onChange={isMaster ? undefined : (v) => setTrackPan(track.id, v)}
          formatValue={(v) => v === 0 ? 'C' : v > 0 ? `R${Math.round(v * 100)}` : `L${Math.round(Math.abs(v) * 100)}`}
          bipolar
        />
      </div>

      {/* Mute/Solo */}
      {!isMaster && (
        <div className="flex gap-1 mt-2">
          <button
            onClick={(e) => { e.stopPropagation(); toggleMute(track.id); }}
            className={`w-6 h-5 rounded text-[8px] font-bold flex items-center justify-center transition-all ${
              track?.mute
                ? 'bg-rose-500 text-white shadow-sm shadow-rose-500/30'
                : 'bg-white/[0.04] text-white/25 hover:text-white/50'
            }`}
          >
            M
          </button>
          <button
            onClick={(e) => { e.stopPropagation(); toggleSolo(track.id); }}
            className={`w-6 h-5 rounded text-[8px] font-bold flex items-center justify-center transition-all ${
              track?.solo
                ? 'bg-amber-500 text-black shadow-sm shadow-amber-500/30'
                : 'bg-white/[0.04] text-white/25 hover:text-white/50'
            }`}
          >
            S
          </button>
        </div>
      )}

      {/* Color indicator */}
      <div
        className="w-full h-0.5 rounded-full mt-2"
        style={{ background: isMaster ? '#8B5CF6' : track?.color || '#8B5CF6' }}
      />
    </div>
  );
}
