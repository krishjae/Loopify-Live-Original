import { create } from 'zustand';

/* ───────────────────────────────────────────
   Helpers
   ─────────────────────────────────────────── */
let _nextId = 1;
const uid = (prefix = 'id') => `${prefix}-${Date.now()}-${_nextId++}`;

const TRACK_COLORS = [
  '#8B5CF6', '#C026D3', '#F59E0B', '#3B82F6',
  '#EC4899', '#14B8A6', '#EF4444', '#6366F1',
  '#22C55E', '#84CC16', '#06B6D4', '#A855F7',
];

const TICKS_PER_BEAT = 480; // standard MIDI PPQ

/* ───────────────────────────────────────────
   Default State
   ─────────────────────────────────────────── */
const initialState = {
  // ── Transport ──
  isPlaying: false,
  isRecording: false,
  bpm: 120,
  timeSignature: [4, 4],
  currentTick: 0,
  loopEnabled: false,
  loopStartTick: 0,
  loopEndTick: TICKS_PER_BEAT * 4 * 4, // 4 bars default

  // ── Tracks ──
  tracks: [],

  // ── Selection ──
  selectedTrackId: null,
  selectedClipId: null,
  selectedNoteIds: [],

  // ── UI ──
  zoom: 1,
  scrollX: 0,
  scrollY: 0,
  snapValue: 1, // in beats: 1 = quarter, 0.5 = eighth, etc.
  detailPanelMode: null, // 'pianoroll' | 'audioeditor' | 'drumgrid' | null
  detailPanelClipId: null,

  // ── Project ──
  projectName: 'Untitled Project',
  bufferSize: 512,
};

/* ───────────────────────────────────────────
   Store
   ─────────────────────────────────────────── */
export const useDawStore = create((set, get) => ({
  ...initialState,

  TICKS_PER_BEAT,

  // ═══════════════════════════════════════════
  //  TRANSPORT ACTIONS
  // ═══════════════════════════════════════════

  setPlaying: (playing) => set({ isPlaying: playing }),
  setRecording: (recording) => set({ isRecording: recording }),
  toggleLoop: () => set((s) => ({ loopEnabled: !s.loopEnabled })),
  setCurrentTick: (tick) => set({ currentTick: tick }),
  returnToZero: () => set({ currentTick: 0 }),

  setBpm: (bpm) => set({ bpm: Math.max(40, Math.min(300, bpm)) }),
  setTimeSignature: (ts) => set({ timeSignature: ts }),

  setLoopRegion: (startTick, endTick) =>
    set({ loopStartTick: startTick, loopEndTick: endTick }),

  // ═══════════════════════════════════════════
  //  TRACK ACTIONS
  // ═══════════════════════════════════════════

  addTrack: (type = 'midi', name) => {
    const s = get();
    const id = uid('trk');
    const color = TRACK_COLORS[s.tracks.length % TRACK_COLORS.length];
    const track = {
      id,
      name: name || `${type === 'midi' ? 'Instrument' : type === 'audio' ? 'Audio' : 'Drums'} ${s.tracks.length + 1}`,
      type, // 'midi' | 'audio' | 'drum'
      color,
      volume: 0.8,
      pan: 0,
      mute: false,
      solo: false,
      armed: false,
      fxChain: [], // [{ id, type, params, bypass }]
      clips: [],
      // synth config for midi tracks
      synthType: type === 'midi' ? 'polysynth' : null, // 'polysynth' | 'fmsynth' | 'sampler'
      synthParams: {},
      // drum config
      drumPattern: type === 'drum' ? Array.from({ length: 4 }, () => Array(16).fill(null)) : null,
      drumSamples: type === 'drum' ? ['kick', 'snare', 'hihat', 'perc'] : null,
    };
    set({ tracks: [...s.tracks, track], selectedTrackId: id });
    return id;
  },

  removeTrack: (trackId) =>
    set((s) => {
      const tracks = s.tracks.filter((t) => t.id !== trackId);
      return {
        tracks,
        selectedTrackId: s.selectedTrackId === trackId ? null : s.selectedTrackId,
        selectedClipId:
          s.tracks.find((t) => t.id === trackId)?.clips.some((c) => c.id === s.selectedClipId)
            ? null
            : s.selectedClipId,
      };
    }),

  updateTrack: (trackId, updates) =>
    set((s) => ({
      tracks: s.tracks.map((t) => (t.id === trackId ? { ...t, ...updates } : t)),
    })),

  reorderTracks: (fromIndex, toIndex) =>
    set((s) => {
      const tracks = [...s.tracks];
      const [moved] = tracks.splice(fromIndex, 1);
      tracks.splice(toIndex, 0, moved);
      return { tracks };
    }),

  selectTrack: (trackId) => set({ selectedTrackId: trackId }),

  toggleMute: (trackId) =>
    set((s) => ({
      tracks: s.tracks.map((t) => (t.id === trackId ? { ...t, mute: !t.mute } : t)),
    })),

  toggleSolo: (trackId) =>
    set((s) => ({
      tracks: s.tracks.map((t) => (t.id === trackId ? { ...t, solo: !t.solo } : t)),
    })),

  toggleArm: (trackId) =>
    set((s) => ({
      tracks: s.tracks.map((t) => (t.id === trackId ? { ...t, armed: !t.armed } : t)),
    })),

  setTrackVolume: (trackId, volume) =>
    set((s) => ({
      tracks: s.tracks.map((t) => (t.id === trackId ? { ...t, volume } : t)),
    })),

  setTrackPan: (trackId, pan) =>
    set((s) => ({
      tracks: s.tracks.map((t) => (t.id === trackId ? { ...t, pan } : t)),
    })),

  setTrackColor: (trackId, color) =>
    set((s) => ({
      tracks: s.tracks.map((t) => (t.id === trackId ? { ...t, color } : t)),
    })),

  setTrackSynth: (trackId, synthType, synthParams = {}) =>
    set((s) => ({
      tracks: s.tracks.map((t) =>
        t.id === trackId ? { ...t, synthType, synthParams } : t
      ),
    })),

  // ── FX Chain ──
  addFx: (trackId, fxType) => {
    const fxId = uid('fx');
    set((s) => ({
      tracks: s.tracks.map((t) =>
        t.id === trackId && t.fxChain.length < 4
          ? { ...t, fxChain: [...t.fxChain, { id: fxId, type: fxType, params: {}, bypass: false }] }
          : t
      ),
    }));
    return fxId;
  },

  removeFx: (trackId, fxId) =>
    set((s) => ({
      tracks: s.tracks.map((t) =>
        t.id === trackId
          ? { ...t, fxChain: t.fxChain.filter((fx) => fx.id !== fxId) }
          : t
      ),
    })),

  updateFx: (trackId, fxId, updates) =>
    set((s) => ({
      tracks: s.tracks.map((t) =>
        t.id === trackId
          ? {
              ...t,
              fxChain: t.fxChain.map((fx) => (fx.id === fxId ? { ...fx, ...updates } : fx)),
            }
          : t
      ),
    })),

  // ═══════════════════════════════════════════
  //  CLIP ACTIONS
  // ═══════════════════════════════════════════

  addClip: (trackId, clip) => {
    const id = clip.id || uid('clip');
    const newClip = {
      id,
      trackId,
      startTick: clip.startTick ?? 0,
      durationTicks: clip.durationTicks ?? TICKS_PER_BEAT * 4,
      type: clip.type ?? 'midi', // 'midi' | 'audio'
      name: clip.name || '',
      // MIDI data
      notes: clip.notes || [],
      // Audio data pointer
      audioBufferKey: clip.audioBufferKey || null,
      audioDuration: clip.audioDuration || 0,
      waveformPeaks: clip.waveformPeaks || null,
    };
    set((s) => ({
      tracks: s.tracks.map((t) =>
        t.id === trackId ? { ...t, clips: [...t.clips, newClip] } : t
      ),
    }));
    return id;
  },

  moveClip: (clipId, newTrackId, newStartTick) =>
    set((s) => {
      let clip = null;
      const tracksWithout = s.tracks.map((t) => {
        const found = t.clips.find((c) => c.id === clipId);
        if (found) {
          clip = { ...found, trackId: newTrackId, startTick: newStartTick };
          return { ...t, clips: t.clips.filter((c) => c.id !== clipId) };
        }
        return t;
      });
      if (!clip) return {};
      return {
        tracks: tracksWithout.map((t) =>
          t.id === newTrackId ? { ...t, clips: [...t.clips, clip] } : t
        ),
      };
    }),

  resizeClip: (clipId, newDurationTicks) =>
    set((s) => ({
      tracks: s.tracks.map((t) => ({
        ...t,
        clips: t.clips.map((c) =>
          c.id === clipId ? { ...c, durationTicks: Math.max(TICKS_PER_BEAT / 4, newDurationTicks) } : c
        ),
      })),
    })),

  deleteClip: (clipId) =>
    set((s) => ({
      tracks: s.tracks.map((t) => ({
        ...t,
        clips: t.clips.filter((c) => c.id !== clipId),
      })),
      selectedClipId: s.selectedClipId === clipId ? null : s.selectedClipId,
      detailPanelClipId: s.detailPanelClipId === clipId ? null : s.detailPanelClipId,
    })),

  duplicateClip: (clipId) => {
    const s = get();
    for (const track of s.tracks) {
      const clip = track.clips.find((c) => c.id === clipId);
      if (clip) {
        const newId = uid('clip');
        const newClip = {
          ...clip,
          id: newId,
          startTick: clip.startTick + clip.durationTicks,
          notes: clip.notes.map((n) => ({ ...n, id: uid('note') })),
        };
        set((state) => ({
          tracks: state.tracks.map((t) =>
            t.id === track.id ? { ...t, clips: [...t.clips, newClip] } : t
          ),
          selectedClipId: newId,
        }));
        return newId;
      }
    }
    return null;
  },

  selectClip: (clipId) => set({ selectedClipId: clipId }),

  openClipInDetail: (clipId) => {
    const s = get();
    for (const track of s.tracks) {
      const clip = track.clips.find((c) => c.id === clipId);
      if (clip) {
        set({
          detailPanelClipId: clipId,
          detailPanelMode: clip.type === 'midi' ? 'pianoroll' : 'audioeditor',
          selectedClipId: clipId,
        });
        return;
      }
    }
  },

  closeDetailPanel: () => set({ detailPanelMode: null, detailPanelClipId: null }),

  // ═══════════════════════════════════════════
  //  MIDI NOTE ACTIONS
  // ═══════════════════════════════════════════

  addNote: (clipId, note) => {
    const id = note.id || uid('note');
    const newNote = {
      id,
      pitch: note.pitch, // MIDI number 0-127
      startTick: note.startTick,
      durationTicks: note.durationTicks ?? TICKS_PER_BEAT,
      velocity: note.velocity ?? 100,
    };
    set((s) => ({
      tracks: s.tracks.map((t) => ({
        ...t,
        clips: t.clips.map((c) =>
          c.id === clipId ? { ...c, notes: [...c.notes, newNote] } : c
        ),
      })),
    }));
    return id;
  },

  updateNote: (clipId, noteId, updates) =>
    set((s) => ({
      tracks: s.tracks.map((t) => ({
        ...t,
        clips: t.clips.map((c) =>
          c.id === clipId
            ? {
                ...c,
                notes: c.notes.map((n) => (n.id === noteId ? { ...n, ...updates } : n)),
              }
            : c
        ),
      })),
    })),

  deleteNote: (clipId, noteId) =>
    set((s) => ({
      tracks: s.tracks.map((t) => ({
        ...t,
        clips: t.clips.map((c) =>
          c.id === clipId ? { ...c, notes: c.notes.filter((n) => n.id !== noteId) } : c
        ),
      })),
    })),

  deleteSelectedNotes: () => {
    const s = get();
    if (!s.detailPanelClipId || s.selectedNoteIds.length === 0) return;
    set((state) => ({
      tracks: state.tracks.map((t) => ({
        ...t,
        clips: t.clips.map((c) =>
          c.id === s.detailPanelClipId
            ? { ...c, notes: c.notes.filter((n) => !s.selectedNoteIds.includes(n.id)) }
            : c
        ),
      })),
      selectedNoteIds: [],
    }));
  },

  selectNotes: (noteIds) => set({ selectedNoteIds: noteIds }),
  clearNoteSelection: () => set({ selectedNoteIds: [] }),

  // ── Quantise ──
  quantiseNotes: (clipId, gridTicks) =>
    set((s) => ({
      tracks: s.tracks.map((t) => ({
        ...t,
        clips: t.clips.map((c) =>
          c.id === clipId
            ? {
                ...c,
                notes: c.notes.map((n) => ({
                  ...n,
                  startTick: Math.round(n.startTick / gridTicks) * gridTicks,
                })),
              }
            : c
        ),
      })),
    })),

  // ═══════════════════════════════════════════
  //  DRUM PATTERN ACTIONS
  // ═══════════════════════════════════════════

  toggleDrumStep: (trackId, row, step) =>
    set((s) => ({
      tracks: s.tracks.map((t) => {
        if (t.id !== trackId || !t.drumPattern) return t;
        const pattern = t.drumPattern.map((r) => [...r]);
        pattern[row][step] = pattern[row][step] ? null : 100; // velocity or null
        return { ...t, drumPattern: pattern };
      }),
    })),

  setDrumStepVelocity: (trackId, row, step, velocity) =>
    set((s) => ({
      tracks: s.tracks.map((t) => {
        if (t.id !== trackId || !t.drumPattern) return t;
        const pattern = t.drumPattern.map((r) => [...r]);
        pattern[row][step] = velocity;
        return { ...t, drumPattern: pattern };
      }),
    })),

  // ═══════════════════════════════════════════
  //  UI ACTIONS
  // ═══════════════════════════════════════════

  setZoom: (zoom) => set({ zoom: Math.max(0.25, Math.min(4, zoom)) }),
  setScrollX: (x) => set({ scrollX: x }),
  setScrollY: (y) => set({ scrollY: y }),
  setSnapValue: (snap) => set({ snapValue: snap }),
  setProjectName: (name) => set({ projectName: name }),
  setBufferSize: (size) => set({ bufferSize: size }),

  // ═══════════════════════════════════════════
  //  SERIALIZATION (for save/load)
  // ═══════════════════════════════════════════

  getProjectData: () => {
    const s = get();
    return {
      projectName: s.projectName,
      bpm: s.bpm,
      timeSignature: s.timeSignature,
      loopEnabled: s.loopEnabled,
      loopStartTick: s.loopStartTick,
      loopEndTick: s.loopEndTick,
      tracks: s.tracks.map((t) => ({
        ...t,
        // strip runtime-only data
      })),
    };
  },

  loadProjectData: (data) => {
    set({
      projectName: data.projectName || 'Untitled Project',
      bpm: data.bpm || 120,
      timeSignature: data.timeSignature || [4, 4],
      loopEnabled: data.loopEnabled || false,
      loopStartTick: data.loopStartTick || 0,
      loopEndTick: data.loopEndTick || TICKS_PER_BEAT * 4 * 4,
      tracks: data.tracks || [],
      currentTick: 0,
      isPlaying: false,
      isRecording: false,
      selectedTrackId: null,
      selectedClipId: null,
      detailPanelMode: null,
      detailPanelClipId: null,
    });
  },

  // ── Reset ──
  resetProject: () => set({ ...initialState }),

  // ═══════════════════════════════════════════
  //  UTILITY
  // ═══════════════════════════════════════════

  tickToSeconds: (tick) => {
    const s = get();
    return (tick / TICKS_PER_BEAT) * (60 / s.bpm);
  },

  secondsToTick: (seconds) => {
    const s = get();
    return (seconds / 60) * s.bpm * TICKS_PER_BEAT;
  },

  tickToBarBeat: (tick) => {
    const s = get();
    const beatsPerBar = s.timeSignature[0];
    const totalBeats = tick / TICKS_PER_BEAT;
    const bar = Math.floor(totalBeats / beatsPerBar) + 1;
    const beat = Math.floor(totalBeats % beatsPerBar) + 1;
    const subdivision = Math.floor((tick % TICKS_PER_BEAT) / (TICKS_PER_BEAT / 4)) + 1;
    const ms = Math.floor(((tick % (TICKS_PER_BEAT / 4)) / TICKS_PER_BEAT) * (60000 / s.bpm));
    return { bar, beat, subdivision, ms };
  },

  snapTick: (tick) => {
    const s = get();
    const grid = s.snapValue * TICKS_PER_BEAT;
    return Math.round(tick / grid) * grid;
  },

  getTrackById: (trackId) => get().tracks.find((t) => t.id === trackId),

  getClipById: (clipId) => {
    for (const track of get().tracks) {
      const clip = track.clips.find((c) => c.id === clipId);
      if (clip) return { clip, track };
    }
    return null;
  },

  getTotalDurationTicks: () => {
    const s = get();
    let maxTick = TICKS_PER_BEAT * s.timeSignature[0] * 8; // minimum 8 bars
    for (const track of s.tracks) {
      for (const clip of track.clips) {
        const end = clip.startTick + clip.durationTicks;
        if (end > maxTick) maxTick = end;
      }
    }
    return maxTick + TICKS_PER_BEAT * s.timeSignature[0] * 2; // 2 bars padding
  },
}));

export { TICKS_PER_BEAT, TRACK_COLORS };
export default useDawStore;
