import { useState } from 'react';
import DraggableModal from './ui/DraggableModal';

/**
 * ExportDialog — Export options modal.
 */
export default function ExportDialog({ onClose, onExportWav, onExportMidi, tracks }) {
  const [exportProgress, setExportProgress] = useState(null);
  const [midiTrackId, setMidiTrackId] = useState(null);

  const handleExportWav = async () => {
    setExportProgress(0);
    try {
      await onExportWav?.((p) => setExportProgress(p));
    } catch (e) {
      console.error('Export failed:', e);
    }
    setTimeout(() => setExportProgress(null), 1500);
  };

  const handleExportMidi = async (trackId) => {
    try {
      await onExportMidi?.(trackId);
    } catch (e) {
      console.error('MIDI export failed:', e);
    }
  };

  return (
    <DraggableModal title="📤 Export" onClose={onClose} width={340}>
      <div className="space-y-4">
        {/* WAV Export */}
        <div className="bg-white/[0.03] rounded-xl p-4 border border-white/[0.06]">
          <div className="flex items-center justify-between mb-2">
            <div>
              <div className="text-xs font-semibold text-white/80">Export WAV</div>
              <div className="text-[9px] text-white/30">Stereo 44.1kHz 16-bit WAV</div>
            </div>
            <button
              onClick={handleExportWav}
              disabled={exportProgress !== null}
              className="px-3 py-1.5 rounded-lg bg-violet-500/20 text-violet-400 text-xs font-medium
                         ring-1 ring-violet-500/30 hover:bg-violet-500/30 transition-all
                         disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {exportProgress !== null ? 'Rendering…' : 'Export'}
            </button>
          </div>

          {/* Progress bar */}
          {exportProgress !== null && (
            <div className="mt-2">
              <div className="h-1.5 bg-black/30 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-violet-500 to-fuchsia-500 transition-all duration-300 rounded-full"
                  style={{ width: `${exportProgress * 100}%` }}
                />
              </div>
              <div className="text-[9px] text-white/25 font-mono mt-1 text-center">
                {Math.round(exportProgress * 100)}%
              </div>
            </div>
          )}
        </div>

        {/* MIDI Export */}
        <div className="bg-white/[0.03] rounded-xl p-4 border border-white/[0.06]">
          <div className="text-xs font-semibold text-white/80 mb-2">Export MIDI</div>
          <div className="text-[9px] text-white/30 mb-3">Export individual tracks as .mid files</div>

          <div className="space-y-1 max-h-32 overflow-y-auto">
            {tracks.filter((t) => t.type === 'midi').map((track) => (
              <button
                key={track.id}
                onClick={() => handleExportMidi(track.id)}
                className="w-full flex items-center gap-2 px-2 py-1.5 rounded-md
                           hover:bg-white/[0.04] transition-colors text-left"
              >
                <div className="w-2 h-2 rounded-full" style={{ background: track.color }} />
                <span className="text-[10px] text-white/60 flex-1 truncate">{track.name}</span>
                <span className="text-[9px] text-white/20">↓ .mid</span>
              </button>
            ))}
            {tracks.filter((t) => t.type === 'midi').length === 0 && (
              <div className="text-[10px] text-white/15 text-center py-2">
                No MIDI tracks to export
              </div>
            )}
          </div>
        </div>
      </div>
    </DraggableModal>
  );
}
