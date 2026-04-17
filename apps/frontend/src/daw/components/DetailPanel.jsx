import { useState } from 'react';
import useDawStore from '../store/dawStore';
import PianoRollEditor from './PianoRollEditor';
import AudioEditorPanel from './AudioEditorPanel';

/**
 * DetailPanel — Context-sensitive bottom panel.
 * Switches between Piano Roll and Audio Editor based on clip type.
 */
export default function DetailPanel() {
  const { detailPanelMode, detailPanelClipId, closeDetailPanel } = useDawStore();
  const [height, setHeight] = useState(280);
  const [isResizing, setIsResizing] = useState(false);

  if (!detailPanelMode || !detailPanelClipId) {
    return (
      <div className="daw-detail-collapsed h-8 border-t border-white/[0.06] bg-[rgba(8,8,22,0.95)]
                       flex items-center justify-center text-[10px] text-white/15 select-none">
        Double-click a clip to edit
      </div>
    );
  }

  // Resize handle
  const handleResizeMouseDown = (e) => {
    e.preventDefault();
    const startY = e.clientY;
    const startHeight = height;
    setIsResizing(true);

    const onMove = (me) => {
      const delta = startY - me.clientY;
      setHeight(Math.max(150, Math.min(600, startHeight + delta)));
    };

    const onUp = () => {
      setIsResizing(false);
      document.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseup', onUp);
    };

    document.addEventListener('mousemove', onMove);
    document.addEventListener('mouseup', onUp);
  };

  return (
    <div
      className="daw-detail border-t border-white/[0.06] bg-[rgba(8,8,22,0.95)] flex flex-col"
      style={{ height }}
    >
      {/* Resize handle */}
      <div
        className="h-1 cursor-ns-resize hover:bg-violet-500/20 transition-colors flex-shrink-0"
        onMouseDown={handleResizeMouseDown}
      >
        <div className="w-10 h-0.5 bg-white/10 rounded-full mx-auto mt-px" />
      </div>

      {/* Header */}
      <div className="flex items-center justify-between px-3 py-1 border-b border-white/[0.04] bg-white/[0.02] flex-shrink-0">
        <div className="flex items-center gap-2">
          <span className="text-[10px] text-white/40 uppercase tracking-wider font-medium">
            {detailPanelMode === 'pianoroll' ? '🎹 Piano Roll' : '🎙️ Audio Editor'}
          </span>
        </div>
        <button
          onClick={closeDetailPanel}
          className="daw-btn w-5 h-5 rounded text-[10px] flex items-center justify-center hover:text-rose-400"
          title="Close"
        >
          ×
        </button>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-hidden">
        {detailPanelMode === 'pianoroll' && (
          <PianoRollEditor clipId={detailPanelClipId} />
        )}
        {detailPanelMode === 'audioeditor' && (
          <AudioEditorPanel clipId={detailPanelClipId} />
        )}
      </div>
    </div>
  );
}
