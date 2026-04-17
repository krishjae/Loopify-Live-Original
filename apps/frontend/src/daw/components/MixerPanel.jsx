import { useState, useEffect, useRef } from 'react';
import useDawStore from '../store/dawStore';
import ChannelStrip from './ChannelStrip';

/**
 * MixerPanel — Bottom mixer area with channel strips.
 * Accepts a dynamic height prop for resizable layout.
 */
export default function MixerPanel({ audioEngine, onOpenFx, height }) {
  const { tracks } = useDawStore();
  const [levels, setLevels] = useState({});
  const [masterLevel, setMasterLevel] = useState(0);
  const [masterVolume, setMasterVolume] = useState(0.8);
  const animRef = useRef(null);

  // Animate VU meters
  useEffect(() => {
    const update = () => {
      if (audioEngine) {
        const newLevels = {};
        tracks.forEach((t) => {
          newLevels[t.id] = audioEngine.getTrackLevel(t.id);
        });
        setLevels(newLevels);
        setMasterLevel(audioEngine.getMasterLevel());
      }
      animRef.current = requestAnimationFrame(update);
    };
    animRef.current = requestAnimationFrame(update);
    return () => {
      if (animRef.current) cancelAnimationFrame(animRef.current);
    };
  }, [audioEngine, tracks]);

  const handleMasterVolume = (v) => {
    setMasterVolume(v);
    audioEngine?.setMasterVolume(v);
  };

  return (
    <div
      className="daw-mixer flex flex-col bg-[rgba(8,8,22,0.95)] border-t border-white/[0.06]"
      style={height ? { height, maxHeight: height } : undefined}
    >
      {/* Header */}
      <div className="flex items-center justify-between px-3 py-1.5 border-b border-white/[0.04] bg-white/[0.02] flex-shrink-0">
        <span className="text-[10px] text-white/30 uppercase tracking-wider font-medium">Mixer</span>
        <span className="text-[9px] text-white/20 font-mono">{tracks.length} ch</span>
      </div>

      {/* Channel strips */}
      <div className="flex-1 overflow-x-auto overflow-y-hidden p-2">
        <div className="flex gap-1.5 h-full items-stretch">
          {tracks.map((track) => (
            <ChannelStrip
              key={track.id}
              track={track}
              level={levels[track.id] || 0}
              onOpenFx={onOpenFx}
            />
          ))}

          {tracks.length === 0 && (
            <div className="flex items-center justify-center text-white/10 text-[10px] w-full">
              Add tracks to see mixer channels
            </div>
          )}

          {/* Separator */}
          {tracks.length > 0 && (
            <div className="w-px bg-white/[0.06] flex-shrink-0 mx-1" />
          )}

          {/* Master channel */}
          <ChannelStrip
            isMaster
            level={masterLevel}
            masterVolume={masterVolume}
            onMasterVolume={handleMasterVolume}
          />
        </div>
      </div>
    </div>
  );
}
