import { useRef, useState, useEffect, useCallback } from 'react';
import useDawStore, { TICKS_PER_BEAT } from '../store/dawStore';
import TimeRuler from './TimeRuler';
import ClipBlock from './ClipBlock';

const SNAP_VALUES = [
  { label: '1 Bar', beats: 4 },
  { label: '1/2', beats: 2 },
  { label: '1/4', beats: 1 },
  { label: '1/8', beats: 0.5 },
  { label: '1/16', beats: 0.25 },
];

const TRACK_HEIGHT = 48;

/**
 * ArrangementView — Main scrollable/zoomable timeline area.
 */
export default function ArrangementView({ onDropAudioFile }) {
  const {
    tracks, zoom, scrollX, scrollY, snapValue, selectedClipId, currentTick,
    loopEnabled, loopStartTick, loopEndTick, bpm, timeSignature,
    setZoom, setScrollX, setScrollY, setSnapValue, selectClip,
    moveClip, resizeClip, deleteClip, duplicateClip, openClipInDetail,
    addClip, getTotalDurationTicks, snapTick, setCurrentTick,
  } = useDawStore();

  const containerRef = useRef(null);
  const [containerWidth, setContainerWidth] = useState(800);
  const [dragging, setDragging] = useState(null); // { type: 'move'|'resize', clipId, startX, startTick, startDuration }

  const beatsPerBar = timeSignature[0];
  const ticksPerBar = TICKS_PER_BEAT * beatsPerBar;

  // Pixels per tick based on zoom
  const basePixelsPerBeat = 30;
  const pixelsPerTick = (basePixelsPerBeat * zoom) / TICKS_PER_BEAT;

  const totalTicks = getTotalDurationTicks();
  const totalWidth = Math.max(totalTicks * pixelsPerTick, containerWidth);

  // Measure container width
  useEffect(() => {
    if (!containerRef.current) return;
    const observer = new ResizeObserver((entries) => {
      setContainerWidth(entries[0].contentRect.width);
    });
    observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, []);

  // Zoom with scroll wheel
  const handleWheel = useCallback((e) => {
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
      const delta = e.deltaY > 0 ? -0.15 : 0.15;
      setZoom(zoom + delta);
    } else if (e.shiftKey) {
      setScrollX(Math.max(0, scrollX + e.deltaY));
    }
  }, [zoom, scrollX, setZoom, setScrollX]);

  // Drag interactions
  useEffect(() => {
    if (!dragging) return;

    const handleMouseMove = (e) => {
      const deltaX = e.clientX - dragging.startX;
      const deltaTicks = deltaX / pixelsPerTick;

      if (dragging.type === 'move') {
        const newTick = snapTick(Math.max(0, dragging.startTick + deltaTicks));
        moveClip(dragging.clipId, dragging.trackId, newTick);
      } else if (dragging.type === 'resize') {
        const newDuration = snapTick(Math.max(TICKS_PER_BEAT / 4, dragging.startDuration + deltaTicks));
        resizeClip(dragging.clipId, newDuration);
      }
    };

    const handleMouseUp = () => setDragging(null);

    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);
    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };
  }, [dragging, pixelsPerTick, snapTick, moveClip, resizeClip]);

  const handleClipDragStart = (e, clip) => {
    setDragging({
      type: 'move',
      clipId: clip.id,
      trackId: clip.trackId,
      startX: e.clientX,
      startTick: clip.startTick,
    });
  };

  const handleClipResizeStart = (e, clip) => {
    setDragging({
      type: 'resize',
      clipId: clip.id,
      startX: e.clientX,
      startDuration: clip.durationTicks,
    });
  };

  const handleTimelineClick = useCallback((e) => {
    if (e.target !== e.currentTarget && !e.target.classList.contains('daw-track-lane')) return;
    const rect = containerRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left + scrollX;
    const tick = snapTick(x / pixelsPerTick);
    setCurrentTick(tick);
    selectClip(null);
  }, [scrollX, pixelsPerTick, snapTick, setCurrentTick, selectClip]);

  // Handle drag-and-drop audio files
  const handleDrop = useCallback((e) => {
    e.preventDefault();
    const files = Array.from(e.dataTransfer?.files || []);
    const audioFiles = files.filter((f) =>
      f.type.startsWith('audio/') || /\.(wav|mp3|flac|ogg)$/i.test(f.name)
    );
    if (audioFiles.length > 0 && onDropAudioFile) {
      const rect = containerRef.current.getBoundingClientRect();
      const x = e.clientX - rect.left + scrollX;
      const y = e.clientY - rect.top;
      const trackIndex = Math.floor(y / TRACK_HEIGHT);
      onDropAudioFile(audioFiles, trackIndex, x / pixelsPerTick);
    }
  }, [scrollX, pixelsPerTick, onDropAudioFile]);

  const handleDragOver = (e) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
  };

  // Seek handler for TimeRuler
  const handleSeek = useCallback((tick) => {
    setCurrentTick(tick);
  }, [setCurrentTick]);

  // Playhead position
  const playheadX = currentTick * pixelsPerTick;

  // Draw vertical grid lines
  const gridLines = [];
  const startTick = Math.floor((scrollX / pixelsPerTick) / ticksPerBar) * ticksPerBar;
  const endTick = Math.ceil(((scrollX + containerWidth) / pixelsPerTick) / ticksPerBar) * ticksPerBar + ticksPerBar;
  for (let tick = startTick; tick <= endTick; tick += ticksPerBar) {
    const x = tick * pixelsPerTick;
    gridLines.push(x);
  }

  return (
    <div className="daw-arrangement flex-1 flex flex-col bg-[rgba(6,6,16,0.95)] overflow-hidden">
      {/* Toolbar */}
      <div className="flex items-center justify-between px-3 py-1 border-b border-white/[0.04] bg-white/[0.02]">
        <div className="flex items-center gap-2">
          <span className="text-[9px] text-white/30 uppercase tracking-wider">Snap</span>
          <div className="flex bg-white/[0.03] rounded-md p-0.5 border border-white/[0.04]">
            {SNAP_VALUES.map(({ label, beats }) => (
              <button
                key={label}
                onClick={() => setSnapValue(beats)}
                className={`px-1.5 py-0.5 rounded text-[9px] font-medium transition-all ${
                  snapValue === beats
                    ? 'bg-violet-500/20 text-violet-400'
                    : 'text-white/30 hover:text-white/50'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setZoom(zoom - 0.25)}
            className="daw-btn w-5 h-5 rounded text-[10px] flex items-center justify-center"
            title="Zoom Out (-)"
          >
            −
          </button>
          <span className="text-[9px] text-white/25 font-mono w-8 text-center">{Math.round(zoom * 100)}%</span>
          <button
            onClick={() => setZoom(zoom + 0.25)}
            className="daw-btn w-5 h-5 rounded text-[10px] flex items-center justify-center"
            title="Zoom In (+)"
          >
            +
          </button>
        </div>
      </div>

      {/* Ruler */}
      <div className="border-b border-white/[0.04]" style={{ marginLeft: 0 }}>
        <TimeRuler
          width={containerWidth}
          pixelsPerTick={pixelsPerTick}
          scrollX={scrollX}
          onSeek={handleSeek}
        />
      </div>

      {/* Tracks area */}
      <div
        ref={containerRef}
        className="relative flex-1 overflow-auto"
        onWheel={handleWheel}
        onClick={handleTimelineClick}
        onDrop={handleDrop}
        onDragOver={handleDragOver}
        onScroll={(e) => {
          setScrollX(e.currentTarget.scrollLeft);
          setScrollY(e.currentTarget.scrollTop);
        }}
      >
        <div style={{ width: totalWidth, minHeight: Math.max(tracks.length * TRACK_HEIGHT, 200) }}>
          {/* Grid lines */}
          {gridLines.map((x, i) => (
            <div
              key={i}
              className="absolute top-0 bottom-0 w-px bg-white/[0.03] pointer-events-none"
              style={{ left: x }}
            />
          ))}

          {/* Loop region overlay */}
          {loopEnabled && (
            <div
              className="absolute top-0 bottom-0 bg-amber-500/[0.04] border-l border-r border-amber-500/20 pointer-events-none z-10"
              style={{
                left: loopStartTick * pixelsPerTick,
                width: (loopEndTick - loopStartTick) * pixelsPerTick,
              }}
            />
          )}

          {/* Track lanes */}
          {tracks.map((track, index) => (
            <div
              key={track.id}
              className={`daw-track-lane relative border-b border-white/[0.03] ${
                track.mute ? 'opacity-40' : ''
              }`}
              style={{ height: TRACK_HEIGHT }}
            >
              {/* Track background (subtle color tint for selected) */}
              {useDawStore.getState().selectedTrackId === track.id && (
                <div className="absolute inset-0 bg-violet-500/[0.04] pointer-events-none" />
              )}

              {/* Clips */}
              {track.clips.map((clip) => (
                <ClipBlock
                  key={clip.id}
                  clip={clip}
                  track={track}
                  pixelsPerTick={pixelsPerTick}
                  isSelected={selectedClipId === clip.id}
                  onSelect={selectClip}
                  onDoubleClick={openClipInDetail}
                  onDragStart={handleClipDragStart}
                  onResizeStart={handleClipResizeStart}
                />
              ))}
            </div>
          ))}

          {/* Empty state */}
          {tracks.length === 0 && (
            <div className="flex flex-col items-center justify-center h-full text-white/15 py-20">
              <svg className="w-12 h-12 mb-3 opacity-30" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M9 19V6l12-3v13M9 19c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zm12-3c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zM9 10l12-3" />
              </svg>
              <p className="text-xs">Add tracks and drop audio files here</p>
              <p className="text-[10px] text-white/10 mt-1">Drag WAV, MP3, FLAC, or OGG files onto the timeline</p>
            </div>
          )}

          {/* Playhead */}
          <div
            className="absolute top-0 bottom-0 w-px bg-red-500 z-30 pointer-events-none"
            style={{ left: playheadX, boxShadow: '0 0 6px rgba(239,68,68,0.4)' }}
          >
            <div className="absolute -top-0 left-1/2 -translate-x-1/2 w-0 h-0
                            border-l-[5px] border-r-[5px] border-t-[7px]
                            border-l-transparent border-r-transparent border-t-red-500" />
          </div>
        </div>
      </div>
    </div>
  );
}
