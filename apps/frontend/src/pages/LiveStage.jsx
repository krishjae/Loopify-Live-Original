import { useState, useEffect, useRef, useCallback } from 'react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/Toast';

// DAW Components
import TransportBar from '../daw/components/TransportBar';
import TrackListPanel from '../daw/components/TrackListPanel';
import ArrangementView from '../daw/components/ArrangementView';
import DetailPanel from '../daw/components/DetailPanel';
import MixerPanel from '../daw/components/MixerPanel';
import FXPluginUI from '../daw/components/FXPluginUI';
import DrumGrid from '../daw/components/DrumGrid';
import ExportDialog from '../daw/components/ExportDialog';
import TrackContextMenu from '../daw/components/TrackContextMenu';
import ScaleCorrectorPanel from '../daw/components/ScaleCorrectorPanel';
import ResizeDivider from '../daw/components/ui/ResizeDivider';

// Engine
import AudioEngine from '../daw/engine/AudioEngine';
import SynthEngine from '../daw/engine/SynthEngine';
import DrumMachine from '../daw/engine/DrumMachine';
import Scheduler from '../daw/engine/Scheduler';
import ProjectManager from '../daw/engine/ProjectManager';
import { setupKeyboardShortcuts } from '../daw/engine/KeyboardShortcuts';

// State
import useDawStore, { TICKS_PER_BEAT } from '../daw/store/dawStore';
import useUndoStore from '../daw/store/undoStore';

// Background features (preserved from original)
import LiveIntelligence from '../components/LiveIntelligence';
import StemSeparationModal from '../components/StemSeparationModal';
import SavedItemsDrawer from '../components/SavedItemsDrawer';
import { separateStems, saveProject as apiSaveProject, getSavedProjects, getSavedProjectById, deleteSavedProject, updateSavedProject } from '../utils/api';

const STEM_COLORS = {
  vocals: '#EC4899', drums: '#F59E0B', bass: '#3B82F6', other: '#14B8A6', no_vocals: '#6366F1',
};
const API_BASE = 'http://localhost:3001';

export default function LiveStage() {
  const { user, token } = useAuth();
  const [ToastContainer, showToast] = useToast();

  // Engine instances
  const audioEngineRef = useRef(null);
  const synthEngineRef = useRef(null);
  const drumMachineRef = useRef(null);
  const schedulerRef = useRef(null);

  // UI state
  const [openFx, setOpenFx] = useState(null); // { trackId, fx }
  const [showExport, setShowExport] = useState(false);
  const [showLiveIntel, setShowLiveIntel] = useState(false);
  const [screenTooSmall, setScreenTooSmall] = useState(false);
  const [scaleSettings, setScaleSettings] = useState({ rootNote: 'C', scaleType: 'major', scaleNotes: [] });
  const [detectedNote, setDetectedNote] = useState(null);

  // Resize state for mixer panel
  const [mixerHeight, setMixerHeight] = useState(220);
  const mixerBaseHeightRef = useRef(220);

  // Context menu state
  const [contextMenu, setContextMenu] = useState(null); // { x, y, track }

  // Stem separation
  const [separationModal, setSeparationModal] = useState({ open: false, trackName: '' });
  const separationCancelledRef = useRef(false);

  // Saved projects (MongoDB)
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [savedItems, setSavedItems] = useState([]);
  const [savedLoading, setSavedLoading] = useState(false);
  const [currentSaveId, setCurrentSaveId] = useState(null);

  // DAW store
  const {
    isPlaying, tracks, selectedTrackId, bpm, detailPanelMode, detailPanelClipId,
    setPlaying, addTrack, addClip, updateTrack, updateFx, removeTrack,
    toggleMute, toggleSolo, setTrackColor,
  } = useDawStore();

  // ── Initialize engines ──
  useEffect(() => {
    audioEngineRef.current = AudioEngine.getInstance();
    synthEngineRef.current = new SynthEngine();
    drumMachineRef.current = new DrumMachine();
    schedulerRef.current = new Scheduler(useDawStore);

    // Pre-warm audio context on first user gesture
    const warmUp = async () => {
      try {
        await audioEngineRef.current.warmUp();
      } catch (e) {
        // Warm-up may fail silently before user gesture — that's okay
      }
      document.removeEventListener('click', warmUp);
      document.removeEventListener('keydown', warmUp);
      document.removeEventListener('touchstart', warmUp);
    };
    document.addEventListener('click', warmUp, { once: true });
    document.addEventListener('keydown', warmUp, { once: true });
    document.addEventListener('touchstart', warmUp, { once: true });

    return () => {
      schedulerRef.current?.stop();
      synthEngineRef.current?.disposeAll();
      audioEngineRef.current?.dispose();
      document.removeEventListener('click', warmUp);
      document.removeEventListener('keydown', warmUp);
      document.removeEventListener('touchstart', warmUp);
    };
  }, []);

  // ── Keyboard shortcuts ──
  useEffect(() => {
    return setupKeyboardShortcuts(useDawStore, useUndoStore);
  }, []);

  // ── Responsive check ──
  useEffect(() => {
    const check = () => setScreenTooSmall(window.innerWidth < 1024);
    check();
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, []);

  // ── Play/Stop sync with scheduler ──
  useEffect(() => {
    const engine = audioEngineRef.current;
    const scheduler = schedulerRef.current;
    const synth = synthEngineRef.current;

    if (isPlaying) {
      (async () => {
        await engine.ensureContext();
        await drumMachineRef.current.loadDefaults();

        // Create track audio nodes for any new tracks
        const state = useDawStore.getState();
        state.tracks.forEach((track) => {
          if (!engine.tracks.has(track.id)) {
            engine.createTrackNodes(track.id);
          }
          // Apply current volume/pan/mute
          engine.setTrackVolume(track.id, track.volume);
          engine.setTrackPan(track.id, track.pan);
          if (track.mute) engine.setTrackMute(track.id, true, track.volume);

          // Create synths for MIDI tracks
          if (track.type === 'midi' && !synth.getSynth(track.id)) {
            const trackNodes = engine.tracks.get(track.id);
            synth.createSynth(track.id, track.synthType || 'polysynth', track.synthParams, trackNodes?.gainNode);
          }
        });

        // Schedule MIDI notes — read state once in callback
        scheduler.onSchedule((fromTick, toTick, audioTime) => {
          const s = useDawStore.getState();
          const currentBpm = s.bpm;
          s.tracks.forEach((track) => {
            if (track.mute) return;

            if (track.type === 'midi') {
              track.clips.forEach((clip) => {
                (clip.notes || []).forEach((note) => {
                  const noteTick = clip.startTick + note.startTick;
                  if (noteTick >= fromTick && noteTick < toTick) {
                    const when = scheduler.tickToAudioTime(noteTick);
                    const durationSec = (note.durationTicks / TICKS_PER_BEAT) * (60 / currentBpm);
                    synth.triggerNote(track.id, note.pitch, durationSec, when, note.velocity / 127);
                  }
                });
              });
            }

            // Schedule audio clips
            if (track.type === 'audio') {
              track.clips.forEach((clip) => {
                if (clip.audioBufferKey && clip.startTick >= fromTick && clip.startTick < toTick) {
                  const when = scheduler.tickToAudioTime(clip.startTick);
                  engine.playBuffer(track.id, clip.audioBufferKey, when);
                }
              });
            }
          });
        });

        scheduler.start();
      })();
    } else {
      scheduler.stop();
      engine.stopAll();
      synth.synths.forEach((_, id) => synth.releaseAll(id));
    }
  }, [isPlaying]);

  // ── Track volume/pan/mute sync ──
  useEffect(() => {
    const engine = audioEngineRef.current;
    if (!engine._initialized) return;

    tracks.forEach((track) => {
      if (engine.tracks.has(track.id)) {
        engine.setTrackVolume(track.id, track.mute ? 0 : track.volume);
        engine.setTrackPan(track.id, track.pan);
      }
    });
  }, [tracks.map((t) => `${t.volume}-${t.pan}-${t.mute}-${t.solo}`).join(',')]);

  // ── Handle audio file drop on timeline ──
  const handleDropAudioFile = useCallback(async (files, trackIndex, tickPosition) => {
    const engine = audioEngineRef.current;
    await engine.ensureContext();

    for (const file of files) {
      const trackId = addTrack('audio', file.name.replace(/\.[^/.]+$/, ''));
      const bufferKey = `audio-${trackId}-${Date.now()}`;

      try {
        const audioBuffer = await engine.loadAudioFile(bufferKey, file);
        const waveformPeaks = engine.extractWaveform(audioBuffer);

        // Create audio clip
        const durationTicks = (audioBuffer.duration / 60) * bpm * TICKS_PER_BEAT;
        addClip(trackId, {
          type: 'audio',
          name: file.name.replace(/\.[^/.]+$/, ''),
          startTick: Math.round(tickPosition || 0),
          durationTicks: Math.round(durationTicks),
          audioBufferKey: bufferKey,
          audioDuration: audioBuffer.duration,
          waveformPeaks,
        });

        engine.createTrackNodes(trackId);
        showToast(`Loaded: ${file.name}`, 'success');
      } catch (err) {
        console.error('Failed to load audio:', err);
        showToast(`Failed to load ${file.name}`, 'error');
      }
    }
  }, [bpm, addTrack, addClip, showToast]);

  // ── Handle file drop on track list panel (always starts at tick 0) ──
  const handleTrackListDropFile = useCallback(async (files) => {
    await handleDropAudioFile(files, 0, 0);
  }, [handleDropAudioFile]);

  // ── FX UI ──
  const handleOpenFx = (trackId, fx) => {
    setOpenFx({ trackId, fx });
  };

  const handleUpdateFx = (trackId, fxId, updates) => {
    updateFx(trackId, fxId, updates);
  };

  // ── Context Menu ──
  const handleTrackContextMenu = (e, track) => {
    setContextMenu({ x: e.clientX, y: e.clientY, track });
  };

  const handleContextMenuAction = useCallback(async (action, track) => {
    switch (action) {
      case 'separate-stems':
        handleStemSeparation(track);
        break;
      case 'rename':
        // Trigger inline rename by selecting the track (TrackRow handles double-click)
        useDawStore.getState().selectTrack(track.id);
        showToast('Double-click the track name to rename', 'info');
        break;
      case 'duplicate': {
        const newId = addTrack(track.type, `${track.name} (Copy)`);
        const newTrack = useDawStore.getState().getTrackById(newId);
        if (newTrack) {
          updateTrack(newId, {
            volume: track.volume,
            pan: track.pan,
            color: track.color,
            synthType: track.synthType,
            synthParams: track.synthParams,
          });
        }
        showToast('Track duplicated', 'success');
        break;
      }
      case 'color':
        // ColorPicker is already handled in TrackRow via click on color strip
        showToast('Click the color strip on the track to change color', 'info');
        break;
      case 'mute':
        toggleMute(track.id);
        break;
      case 'solo':
        toggleSolo(track.id);
        break;
      case 'delete':
        removeTrack(track.id);
        showToast('Track deleted', 'success');
        break;
    }
    setContextMenu(null);
  }, [addTrack, updateTrack, removeTrack, toggleMute, toggleSolo, showToast]);

  // ── Stem Separation (Demucs) ──
  const handleStemSeparation = useCallback(async (track) => {
    // Re-fetch track from store to get the latest data including clips
    const freshTrack = useDawStore.getState().getTrackById(track.id);
    if (!freshTrack || freshTrack.type !== 'audio' || !freshTrack.clips?.length) {
      showToast('Select an audio track with clips to separate', 'error');
      return;
    }

    const engine = audioEngineRef.current;
    const firstClip = freshTrack.clips[0];
    const audioBuffer = engine.audioBuffers.get(firstClip.audioBufferKey);

    if (!audioBuffer) {
      showToast('Audio buffer not found. Please re-import the audio file.', 'error');
      return;
    }

    // Show separation modal
    separationCancelledRef.current = false;
    setSeparationModal({ open: true, trackName: freshTrack.name });

    try {
      // Export AudioBuffer to WAV blob
      const wavBlob = engine.audioBufferToWav(audioBuffer);
      const wavFile = new File([wavBlob], `${freshTrack.name}.wav`, { type: 'audio/wav' });

      // Send to backend for Demucs separation
      console.log('🎵 Sending audio for stem separation...');
      const result = await separateStems(wavFile);
      console.log('🎶 Demucs result:', result);

      if (separationCancelledRef.current) return;

      if (!result.stems || Object.keys(result.stems).length === 0) {
        throw new Error('No stems returned from Demucs. Check if Demucs is installed on the backend.');
      }

      // Mute the original track (keep it alongside stems)
      updateTrack(freshTrack.id, { mute: true });
      if (engine.tracks.has(freshTrack.id)) {
        engine.setTrackMute(freshTrack.id, true, freshTrack.volume);
      }

      // Create stem tracks — backend returns:
      // { stems: { "vocals": { name, url, filename }, "drums": { name, url, filename }, ... } }
      const stemNames = ['vocals', 'drums', 'bass', 'other'];
      const stemEntries = Object.entries(result.stems || {}).filter(([name]) =>
        stemNames.includes(name)
      );

      console.log(`🎯 Processing ${stemEntries.length} stems...`);

      let loadedCount = 0;
      for (const [stemName, stemData] of stemEntries) {
        // stemData is an object: { name: "Vocals", url: "/separated/...", filename: "vocals.wav" }
        const stemUrl = stemData.url || stemData;
        const displayName = stemData.name || stemName.charAt(0).toUpperCase() + stemName.slice(1);

        const stemTrackId = addTrack('audio', `${freshTrack.name} - ${displayName}`);

        try {
          // Load stem audio from backend — URL is relative like "/separated/uuid/htdemucs/filename/vocals.wav"
          const fullUrl = `${API_BASE}${stemUrl}`;
          console.log(`  📥 Loading stem: ${stemName} from ${fullUrl}`);

          const stemResponse = await fetch(fullUrl);
          if (!stemResponse.ok) {
            throw new Error(`HTTP ${stemResponse.status}: ${stemResponse.statusText}`);
          }

          const stemArrayBuffer = await stemResponse.arrayBuffer();
          if (stemArrayBuffer.byteLength === 0) {
            throw new Error('Empty audio data received');
          }

          await engine.ensureContext();
          const stemAudioBuffer = await engine.ctx.decodeAudioData(stemArrayBuffer.slice(0));

          const stemBufferKey = `stem-${stemTrackId}-${stemName}-${Date.now()}`;
          engine.audioBuffers.set(stemBufferKey, stemAudioBuffer);
          const stemWaveform = engine.extractWaveform(stemAudioBuffer);

          // Set stem track color
          updateTrack(stemTrackId, { color: STEM_COLORS[stemName] || '#8B5CF6' });

          // Create clip at the same position as the original
          const currentBpm = useDawStore.getState().bpm;
          const stemDurationTicks = (stemAudioBuffer.duration / 60) * currentBpm * TICKS_PER_BEAT;
          addClip(stemTrackId, {
            type: 'audio',
            name: displayName,
            startTick: firstClip.startTick,
            durationTicks: Math.round(stemDurationTicks),
            audioBufferKey: stemBufferKey,
            audioDuration: stemAudioBuffer.duration,
            waveformPeaks: stemWaveform,
          });

          engine.createTrackNodes(stemTrackId);
          loadedCount++;
          console.log(`  ✅ Stem loaded: ${stemName} (${stemAudioBuffer.duration.toFixed(1)}s)`);
        } catch (stemErr) {
          console.error(`  ❌ Failed to load stem ${stemName}:`, stemErr);
          showToast(`Failed to load ${displayName} stem: ${stemErr.message}`, 'error');
        }
      }

      setSeparationModal({ open: false, trackName: '' });
      if (loadedCount > 0) {
        showToast(`✅ ${loadedCount} stems separated for "${freshTrack.name}"!`, 'success');
      } else {
        showToast('Stems were separated but none could be loaded. Check backend logs.', 'error');
      }
    } catch (err) {
      setSeparationModal({ open: false, trackName: '' });
      if (!separationCancelledRef.current) {
        console.error('Stem separation failed:', err);
        showToast(`Stem separation failed: ${err.message}`, 'error');
      }
    }
  }, [bpm, addTrack, addClip, updateTrack, showToast]);

  // ── Mixer resize handler ──
  const handleMixerResize = useCallback((delta, isFinal) => {
    if (isFinal) {
      const newHeight = Math.max(120, Math.min(400, mixerBaseHeightRef.current - delta));
      setMixerHeight(newHeight);
      mixerBaseHeightRef.current = newHeight;
    } else {
      const newHeight = Math.max(120, Math.min(400, mixerBaseHeightRef.current - delta));
      setMixerHeight(newHeight);
    }
  }, []);

  // ── Export handlers ──
  const handleExportWav = async (onProgress) => {
    await ProjectManager.exportWav(useDawStore, audioEngineRef.current, onProgress);
    showToast('WAV exported!', 'success');
  };

  const handleExportMidi = async (trackId) => {
    await ProjectManager.exportMidi(useDawStore, trackId);
    showToast('MIDI exported!', 'success');
  };

  // ── Project save/load (MongoDB + IndexedDB) ──
  const handleSave = async () => {
    try {
      const projectData = useDawStore.getState().getProjectData();

      // Save to IndexedDB
      await ProjectManager.saveProject(projectData);

      // Also save to MongoDB if authenticated
      if (user && token) {
        const trackData = tracks.map((t) => ({
          name: t.name, volume: t.volume, pan: t.pan, muted: t.mute, solo: t.solo,
          color: t.color, type: t.type, clips: t.clips.length,
        }));
        const data = { projectName: projectData.projectName, tracks: trackData };
        if (currentSaveId) {
          await updateSavedProject(currentSaveId, data, token);
        } else {
          const result = await apiSaveProject(data, token);
          setCurrentSaveId(result._id);
        }
      }
      showToast('Project saved!', 'success');
    } catch (err) {
      showToast(err.message || 'Save failed', 'error');
    }
  };

  const handleOpenDrawer = async () => {
    setDrawerOpen(true);
    if (!token) return;
    setSavedLoading(true);
    try {
      const items = await getSavedProjects(token);
      setSavedItems(items);
    } catch { setSavedItems([]); }
    setSavedLoading(false);
  };

  const handleLoadProject = async (item) => {
    try {
      const full = await getSavedProjectById(item._id, token);
      useDawStore.getState().setProjectName(full.projectName || 'Untitled');
      setCurrentSaveId(full._id);
      setDrawerOpen(false);
      showToast('Project metadata loaded', 'info');
    } catch { showToast('Failed to load', 'error'); }
  };

  const handleDeleteProject = async (id) => {
    try {
      await deleteSavedProject(id, token);
      setSavedItems((p) => p.filter((i) => i._id !== id));
      if (currentSaveId === id) setCurrentSaveId(null);
      showToast('Deleted', 'success');
    } catch { showToast('Delete failed', 'error'); }
  };

  // ── MIDI file import ──
  const handleMidiImport = useCallback(async (e) => {
    const file = e.target?.files?.[0];
    if (!file) return;
    try {
      await ProjectManager.importMidi(file, useDawStore.getState());
      showToast('MIDI imported!', 'success');
    } catch (err) {
      showToast('MIDI import failed', 'error');
    }
    e.target.value = '';
  }, [showToast]);

  // ── Screen too small message ──
  if (screenTooSmall) {
    return (
      <div className="fixed inset-0 bg-bg flex items-center justify-center z-50 p-8">
        <div className="text-center max-w-md">
          <div className="text-5xl mb-4">🎹</div>
          <h2 className="text-xl font-bold text-white mb-2">Wider Screen Required</h2>
          <p className="text-white/40 text-sm">
            The DAW requires at least 1024px width for a proper experience. Please use a wider screen or resize your browser.
          </p>
          <div className="text-[10px] text-white/20 mt-4 font-mono">
            Current: {typeof window !== 'undefined' ? window.innerWidth : 0}px · Required: 1024px
          </div>
        </div>
      </div>
    );
  }

  // Selected drum track for drum grid panel
  const selectedTrack = tracks.find((t) => t.id === selectedTrackId);
  const showDrumGrid = selectedTrack?.type === 'drum' && !detailPanelMode;

  return (
    <div className="daw-container fixed inset-0 flex flex-col bg-[#060610] overflow-hidden" style={{ top: 64 }}>
      <ToastContainer />

      {/* ── TRANSPORT BAR ── */}
      <TransportBar
        audioEngine={audioEngineRef.current}
        onSave={handleSave}
        onLoad={handleOpenDrawer}
        onExport={() => setShowExport(true)}
      />

      {/* ── MAIN AREA (Track List + Timeline) ── */}
      <div className="flex flex-1 overflow-hidden">
        {/* Track list (left sidebar) */}
        <TrackListPanel
          scrollY={0}
          onScrollY={() => {}}
          onDropFile={handleTrackListDropFile}
          onContextMenu={handleTrackContextMenu}
        />

        {/* Timeline (main) */}
        <ArrangementView onDropAudioFile={handleDropAudioFile} />
      </div>

      {/* ── DETAIL PANEL (bottom) ── */}
      {showDrumGrid ? (
        <div className="border-t border-white/[0.06] bg-[rgba(8,8,22,0.95)]" style={{ height: 200 }}>
          <DrumGrid trackId={selectedTrackId} />
        </div>
      ) : (
        <DetailPanel />
      )}

      {/* ── RESIZE DIVIDER ── */}
      <ResizeDivider onResize={handleMixerResize} />

      {/* ── MIXER PANEL ── */}
      <MixerPanel
        audioEngine={audioEngineRef.current}
        onOpenFx={handleOpenFx}
        height={mixerHeight}
      />

      {/* ── SCALE CORRECTOR PANEL ── */}
      <ScaleCorrectorPanel />

      {/* ── CONTEXT MENU (floating) ── */}
      {contextMenu && (
        <TrackContextMenu
          x={contextMenu.x}
          y={contextMenu.y}
          track={contextMenu.track}
          onClose={() => setContextMenu(null)}
          onAction={handleContextMenuAction}
        />
      )}

      {/* ── FX Plugin UI (floating modal) ── */}
      {openFx && (
        <FXPluginUI
          trackId={openFx.trackId}
          fx={openFx.fx}
          onClose={() => setOpenFx(null)}
          onUpdate={handleUpdateFx}
        />
      )}

      {/* ── Export Dialog ── */}
      {showExport && (
        <ExportDialog
          onClose={() => setShowExport(false)}
          onExportWav={handleExportWav}
          onExportMidi={handleExportMidi}
          tracks={tracks}
        />
      )}

      {/* ── Stem Separation Modal ── */}
      <StemSeparationModal
        isOpen={separationModal.open}
        trackName={separationModal.trackName}
        onCancel={() => { separationCancelledRef.current = true; setSeparationModal({ open: false, trackName: '' }); }}
      />

      {/* ── Saved Projects Drawer ── */}
      <SavedItemsDrawer
        isOpen={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title="My Projects"
        items={savedItems}
        loading={savedLoading}
        onSelect={handleLoadProject}
        onDelete={handleDeleteProject}
        emptyIcon="🎛️"
        emptyMessage="No saved projects yet."
        renderItem={(item) => (
          <>
            <div className="text-sm font-medium text-white truncate">{item.projectName || 'Untitled'}</div>
            <div className="flex items-center gap-3 mt-1 text-[11px] text-white/30">
              <span>{item.trackCount || 0} tracks</span>
              <span>{new Date(item.updatedAt).toLocaleDateString('en-US',{ month:'short', day:'numeric' })}</span>
            </div>
          </>
        )}
      />
    </div>
  );
}
