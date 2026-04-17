import { useState, useRef, useCallback } from 'react';
import useDawStore from '../store/dawStore';
import TrackRow from './TrackRow';

/**
 * TrackListPanel — Left sidebar with track list.
 * Supports drag-and-drop audio file import and browse-to-open.
 */
export default function TrackListPanel({ scrollY, onScrollY, onDropFile, onContextMenu }) {
  const { tracks, selectedTrackId, selectTrack, addTrack, removeTrack, reorderTracks } = useDawStore();
  const [showAddMenu, setShowAddMenu] = useState(false);
  const [dragIndex, setDragIndex] = useState(null);
  const [dragOverIndex, setDragOverIndex] = useState(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const fileInputRef = useRef(null);

  const handleAddTrack = (type) => {
    addTrack(type);
    setShowAddMenu(false);
  };

  // Drag-and-drop reordering
  const handleDragStart = (e, index) => {
    setDragIndex(index);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', index);
  };

  const handleDragOver = (e, index) => {
    e.preventDefault();
    setDragOverIndex(index);
  };

  const handleDrop = (e, toIndex) => {
    e.preventDefault();
    if (dragIndex !== null && dragIndex !== toIndex) {
      reorderTracks(dragIndex, toIndex);
    }
    setDragIndex(null);
    setDragOverIndex(null);
  };

  const handleDragEnd = () => {
    setDragIndex(null);
    setDragOverIndex(null);
  };

  // File drag-and-drop handling
  const handleFileDragOver = useCallback((e) => {
    e.preventDefault();
    e.stopPropagation();
    // Only show drop indicator for files (not track reordering)
    if (e.dataTransfer?.types?.includes('Files')) {
      e.dataTransfer.dropEffect = 'copy';
      setIsDragOver(true);
    }
  }, []);

  const handleFileDragLeave = useCallback((e) => {
    e.preventDefault();
    setIsDragOver(false);
  }, []);

  const handleFileDrop = useCallback((e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);

    const files = Array.from(e.dataTransfer?.files || []);
    const audioFiles = files.filter((f) =>
      f.type.startsWith('audio/') || /\.(wav|mp3|flac|ogg|m4a|aac)$/i.test(f.name)
    );

    if (audioFiles.length > 0 && onDropFile) {
      onDropFile(audioFiles);
    }
  }, [onDropFile]);

  // Browse file handler
  const handleBrowseFiles = () => {
    fileInputRef.current?.click();
  };

  const handleFileInputChange = (e) => {
    const files = Array.from(e.target.files || []);
    const audioFiles = files.filter((f) =>
      f.type.startsWith('audio/') || /\.(wav|mp3|flac|ogg|m4a|aac)$/i.test(f.name)
    );
    if (audioFiles.length > 0 && onDropFile) {
      onDropFile(audioFiles);
    }
    e.target.value = '';
  };

  return (
    <div
      className={`daw-tracklist flex flex-col bg-[rgba(8,8,22,0.95)] border-r border-white/[0.06] transition-all ${
        isDragOver ? 'ring-2 ring-inset ring-violet-500/40 bg-violet-500/[0.03]' : ''
      }`}
      style={{ width: 220 }}
      onDragOver={handleFileDragOver}
      onDragLeave={handleFileDragLeave}
      onDrop={handleFileDrop}
    >
      {/* Hidden file input */}
      <input
        ref={fileInputRef}
        type="file"
        accept="audio/*,.wav,.mp3,.flac,.ogg,.m4a,.aac"
        multiple
        className="hidden"
        onChange={handleFileInputChange}
      />

      {/* Header */}
      <div className="flex items-center justify-between px-3 py-2 border-b border-white/[0.06] bg-white/[0.02]">
        <span className="text-[10px] text-white/30 uppercase tracking-wider font-medium">Tracks</span>
        <span className="text-[10px] text-white/20 font-mono">{tracks.length}</span>
      </div>

      {/* Drop overlay */}
      {isDragOver && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-violet-500/[0.05] border-2 border-dashed border-violet-500/30 rounded-lg m-1 pointer-events-none">
          <div className="text-center">
            <div className="text-2xl mb-1">🎵</div>
            <div className="text-xs text-violet-400 font-medium">Drop audio files</div>
            <div className="text-[9px] text-white/25 mt-0.5">to create tracks</div>
          </div>
        </div>
      )}

      {/* Track list */}
      <div
        className="flex-1 overflow-y-auto overflow-x-hidden relative"
        style={{ marginTop: -scrollY }}
      >
        {tracks.map((track, index) => (
          <div
            key={track.id}
            draggable
            onDragStart={(e) => handleDragStart(e, index)}
            onDragOver={(e) => handleDragOver(e, index)}
            onDrop={(e) => handleDrop(e, index)}
            onDragEnd={handleDragEnd}
            className={`${dragOverIndex === index ? 'border-t-2 border-violet-500' : ''} ${
              dragIndex === index ? 'opacity-40' : ''
            }`}
          >
            <TrackRow
              track={track}
              index={index}
              isSelected={selectedTrackId === track.id}
              onSelect={selectTrack}
              onContextMenu={onContextMenu}
            />
          </div>
        ))}

        {tracks.length === 0 && (
          <div className="flex flex-col items-center justify-center py-10 text-white/15">
            <svg className="w-8 h-8 mb-2 opacity-50" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 19V6l12-3v13M9 19c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zm12-3c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zM9 10l12-3" />
            </svg>
            <p className="text-[10px]">No tracks yet</p>
            <p className="text-[9px] text-white/10 mt-0.5">Drop audio files or add below</p>
          </div>
        )}
      </div>

      {/* Bottom actions */}
      <div className="relative border-t border-white/[0.06] p-2 space-y-1">
        {/* Add Track button */}
        <button
          onClick={() => setShowAddMenu(!showAddMenu)}
          className="w-full px-3 py-2 rounded-lg bg-white/[0.03] border border-dashed border-white/[0.08]
                     hover:border-violet-500/30 hover:bg-violet-500/[0.03] transition-all
                     text-white/30 hover:text-violet-400 text-xs font-medium flex items-center justify-center gap-1.5"
        >
          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
          Add Track
        </button>

        {/* Browse files button */}
        <button
          onClick={handleBrowseFiles}
          className="w-full px-3 py-1.5 rounded-lg bg-white/[0.02] border border-white/[0.06]
                     hover:border-violet-500/20 hover:bg-violet-500/[0.02] transition-all
                     text-white/20 hover:text-violet-400 text-[10px] font-medium flex items-center justify-center gap-1.5"
        >
          <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" />
          </svg>
          Browse Audio Files
        </button>

        {/* Type selector popup */}
        {showAddMenu && (
          <div className="absolute bottom-full mb-1 left-2 right-2 bg-gray-900/95 border border-white/10
                          rounded-lg shadow-xl z-50 p-1 animate-scale-in backdrop-blur-lg">
            {[
              { type: 'midi', label: 'Instrument', icon: '🎹', desc: 'MIDI synth track' },
              { type: 'audio', label: 'Audio', icon: '🎙️', desc: 'Audio recording/import' },
              { type: 'drum', label: 'Drum Machine', icon: '🥁', desc: '16-step sequencer' },
            ].map(({ type, label, icon, desc }) => (
              <button
                key={type}
                onClick={() => handleAddTrack(type)}
                className="w-full flex items-center gap-2 px-3 py-2 rounded-md hover:bg-white/[0.06] transition-colors text-left"
              >
                <span className="text-base">{icon}</span>
                <div>
                  <div className="text-xs text-white/80 font-medium">{label}</div>
                  <div className="text-[9px] text-white/30">{desc}</div>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
