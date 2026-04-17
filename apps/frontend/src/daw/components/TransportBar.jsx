import { useState, useEffect, useRef } from 'react';
import useDawStore from '../store/dawStore';
import RotaryKnob from './ui/RotaryKnob';

const TIME_SIGNATURES = [
  [4, 4], [3, 4], [6, 8], [5, 4], [7, 8], [2, 4],
];

/**
 * TransportBar — Top persistent zone.
 */
export default function TransportBar({ audioEngine, onSave, onLoad, onExport }) {
  const {
    isPlaying, isRecording, bpm, timeSignature, currentTick,
    loopEnabled, projectName,
    setPlaying, setRecording, setBpm, setTimeSignature,
    toggleLoop, returnToZero, setProjectName, tickToBarBeat,
  } = useDawStore();

  const [masterVolume, setMasterVolumeLocal] = useState(0.8);
  const [latency, setLatency] = useState(0);
  const [showTsMenu, setShowTsMenu] = useState(false);
  const bpmRef = useRef(null);

  // Update latency display
  useEffect(() => {
    const interval = setInterval(() => {
      if (audioEngine) {
        setLatency(audioEngine.getLatency());
      }
    }, 1000);
    return () => clearInterval(interval);
  }, [audioEngine]);

  const handleMasterVolume = (v) => {
    setMasterVolumeLocal(v);
    audioEngine?.setMasterVolume(v);
  };

  const timecode = tickToBarBeat(currentTick);

  const handlePlay = async () => {
    if (audioEngine) await audioEngine.ensureContext();
    setPlaying(!isPlaying);
  };

  const handleStop = () => {
    setPlaying(false);
    returnToZero();
  };

  const handleRecord = () => {
    setRecording(!isRecording);
    if (!isPlaying) {
      setPlaying(true);
    }
  };

  return (
    <div className="daw-transport flex items-center gap-2 px-3 py-1.5 bg-[rgba(10,10,28,0.95)] border-b border-white/[0.06] select-none"
         style={{ height: 52 }}>

      {/* Project name */}
      <input
        type="text"
        value={projectName}
        onChange={(e) => setProjectName(e.target.value)}
        className="w-32 bg-transparent text-white/80 text-xs font-semibold border-b border-transparent
                   hover:border-white/10 focus:border-violet-500/50 outline-none truncate mr-2"
        title="Project Name"
      />

      <div className="w-px h-6 bg-white/[0.06]" />

      {/* Transport buttons */}
      <div className="flex items-center gap-1 mx-2">
        {/* Rewind */}
        <button
          onClick={returnToZero}
          className="daw-btn w-8 h-8 rounded-lg flex items-center justify-center"
          title="Return to Zero (Enter)"
        >
          <svg className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 24 24">
            <path d="M6 6h2v12H6V6zm3.5 6l8.5 6V6l-8.5 6z" />
          </svg>
        </button>

        {/* Stop */}
        <button
          onClick={handleStop}
          className="daw-btn w-8 h-8 rounded-lg flex items-center justify-center"
          title="Stop"
        >
          <svg className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 24 24">
            <path d="M6 6h12v12H6V6z" />
          </svg>
        </button>

        {/* Play */}
        <button
          onClick={handlePlay}
          className={`w-10 h-10 rounded-full flex items-center justify-center transition-all ${
            isPlaying
              ? 'bg-violet-500 text-white shadow-lg shadow-violet-500/40'
              : 'bg-white/[0.06] text-white/60 hover:bg-white/[0.1] hover:text-white'
          }`}
          title="Play / Pause (Space)"
        >
          {isPlaying ? (
            <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
              <path d="M6 4h4v16H6V4zm8 0h4v16h-4V4z" />
            </svg>
          ) : (
            <svg className="w-4 h-4 ml-0.5" fill="currentColor" viewBox="0 0 24 24">
              <path d="M8 5v14l11-7z" />
            </svg>
          )}
        </button>

        {/* Record */}
        <button
          onClick={handleRecord}
          className={`w-8 h-8 rounded-lg flex items-center justify-center transition-all ${
            isRecording
              ? 'bg-rose-500 text-white shadow-md shadow-rose-500/40'
              : 'daw-btn'
          }`}
          title="Record (R)"
        >
          <div className={`w-3 h-3 rounded-full ${isRecording ? 'bg-white animate-pulse' : 'bg-rose-500'}`} />
        </button>

        {/* Loop */}
        <button
          onClick={toggleLoop}
          className={`w-8 h-8 rounded-lg flex items-center justify-center transition-all ${
            loopEnabled
              ? 'bg-amber-500/20 text-amber-400 ring-1 ring-amber-500/30'
              : 'daw-btn'
          }`}
          title="Loop Toggle"
        >
          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
          </svg>
        </button>
      </div>

      <div className="w-px h-6 bg-white/[0.06]" />

      {/* BPM */}
      <div className="flex items-center gap-1.5 mx-2">
        <span className="text-[9px] text-white/30 uppercase tracking-wider">BPM</span>
        <input
          ref={bpmRef}
          type="number"
          min={40}
          max={300}
          value={bpm}
          onChange={(e) => setBpm(parseInt(e.target.value) || 120)}
          onWheel={(e) => {
            e.preventDefault();
            setBpm(bpm + (e.deltaY < 0 ? 1 : -1));
          }}
          className="w-12 bg-black/30 border border-white/[0.06] rounded-md text-white text-xs
                     font-mono text-center py-1 outline-none focus:border-violet-500/40"
        />
      </div>

      {/* Time Signature */}
      <div className="relative">
        <button
          onClick={() => setShowTsMenu(!showTsMenu)}
          className="daw-btn px-2 py-1 rounded-md text-xs font-mono"
          title="Time Signature"
        >
          {timeSignature[0]}/{timeSignature[1]}
        </button>
        {showTsMenu && (
          <div className="absolute top-full mt-1 left-0 bg-gray-900/95 border border-white/10 rounded-lg shadow-xl z-50 p-1">
            {TIME_SIGNATURES.map(([n, d]) => (
              <button
                key={`${n}/${d}`}
                onClick={() => { setTimeSignature([n, d]); setShowTsMenu(false); }}
                className={`block w-full px-3 py-1.5 text-xs font-mono text-left rounded hover:bg-white/[0.06] transition-colors ${
                  timeSignature[0] === n && timeSignature[1] === d ? 'text-violet-400' : 'text-white/60'
                }`}
              >
                {n}/{d}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="w-px h-6 bg-white/[0.06]" />

      {/* Timecode */}
      <div className="font-mono text-sm text-white bg-black/40 px-3 py-1.5 rounded-lg border border-white/[0.04] tracking-wider min-w-[140px] text-center"
           title="Bar . Beat . Sub . Ms">
        <span className="text-violet-400">{String(timecode.bar).padStart(3, '0')}</span>
        <span className="text-white/20"> . </span>
        <span className="text-white/80">{timecode.beat}</span>
        <span className="text-white/20"> . </span>
        <span className="text-white/50">{timecode.subdivision}</span>
        <span className="text-white/20"> . </span>
        <span className="text-white/30">{String(timecode.ms).padStart(3, '0')}</span>
      </div>

      {/* Spacer */}
      <div className="flex-1" />

      {/* Master Volume */}
      <RotaryKnob
        value={masterVolume}
        min={0}
        max={1}
        step={0.01}
        size={36}
        label="Master"
        color="#8B5CF6"
        onChange={handleMasterVolume}
        formatValue={(v) => v === 0 ? '-∞' : `${Math.round(20 * Math.log10(v))}`}
        unit="dB"
      />

      <div className="w-px h-6 bg-white/[0.06] mx-1" />

      {/* CPU / Latency */}
      <div className="flex flex-col items-end gap-0.5 mr-2" title="Audio Latency">
        <div className="flex items-center gap-1">
          <div className={`w-1.5 h-1.5 rounded-full ${latency < 20 ? 'bg-emerald-400' : latency < 50 ? 'bg-amber-400' : 'bg-rose-400'}`} />
          <span className="text-[9px] text-white/30 font-mono">{latency.toFixed(1)}ms</span>
        </div>
        <span className="text-[8px] text-white/20">latency</span>
      </div>

      {/* Save / Export buttons */}
      <div className="flex items-center gap-1">
        {onSave && (
          <button onClick={onSave} className="daw-btn px-2.5 py-1.5 rounded-md text-[10px] font-medium" title="Save Project">
            💾
          </button>
        )}
        {onLoad && (
          <button onClick={onLoad} className="daw-btn px-2.5 py-1.5 rounded-md text-[10px] font-medium" title="Load Project">
            📂
          </button>
        )}
        {onExport && (
          <button onClick={onExport} className="daw-btn px-2.5 py-1.5 rounded-md text-[10px] font-medium" title="Export">
            📤
          </button>
        )}
      </div>
    </div>
  );
}
