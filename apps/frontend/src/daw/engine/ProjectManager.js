/**
 * ProjectManager — Save/Load/Export functionality.
 */
import { openDB } from 'idb';
import { saveAs } from 'file-saver';

const DB_NAME = 'loopify-daw';
const DB_VERSION = 1;
const STORE_NAME = 'projects';

async function getDB() {
  return openDB(DB_NAME, DB_VERSION, {
    upgrade(db) {
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id', autoIncrement: true });
      }
    },
  });
}

const ProjectManager = {
  /**
   * Save project to IndexedDB.
   */
  async saveProject(projectData) {
    const db = await getDB();
    const record = {
      ...projectData,
      savedAt: new Date().toISOString(),
    };

    if (projectData.id) {
      await db.put(STORE_NAME, record);
      return record;
    } else {
      const id = await db.add(STORE_NAME, record);
      return { ...record, id };
    }
  },

  /**
   * Load project from IndexedDB.
   */
  async loadProject(id) {
    const db = await getDB();
    return db.get(STORE_NAME, id);
  },

  /**
   * List all saved projects.
   */
  async listProjects() {
    const db = await getDB();
    const all = await db.getAll(STORE_NAME);
    return all.sort((a, b) => new Date(b.savedAt) - new Date(a.savedAt));
  },

  /**
   * Delete a project.
   */
  async deleteProject(id) {
    const db = await getDB();
    await db.delete(STORE_NAME, id);
  },

  /**
   * Export project as WAV file using OfflineAudioContext.
   * @param {object} store — dawStore state
   * @param {object} audioEngine — AudioEngine instance
   * @param {function} onProgress — progress callback (0-1)
   */
  async exportWav(store, audioEngine, onProgress) {
    const state = store.getState();
    const bpm = state.bpm;
    const ticksPerSecond = (bpm / 60) * state.TICKS_PER_BEAT;
    const totalTicks = state.getTotalDurationTicks();
    const totalSeconds = totalTicks / ticksPerSecond;

    const sampleRate = 44100;
    const numChannels = 2;
    const numFrames = Math.ceil(totalSeconds * sampleRate);

    onProgress?.(0);

    const offlineCtx = new OfflineAudioContext(numChannels, numFrames, sampleRate);

    // Master gain + limiter
    const masterGain = offlineCtx.createGain();
    masterGain.gain.value = 0.8;

    const limiter = offlineCtx.createDynamicsCompressor();
    limiter.threshold.value = -1;
    limiter.knee.value = 0;
    limiter.ratio.value = 20;
    limiter.attack.value = 0.003;
    limiter.release.value = 0.05;

    masterGain.connect(limiter);
    limiter.connect(offlineCtx.destination);

    // Schedule each track
    for (const track of state.tracks) {
      if (track.mute) continue;

      const trackGain = offlineCtx.createGain();
      trackGain.gain.value = track.volume;

      const trackPan = offlineCtx.createStereoPanner();
      trackPan.pan.value = track.pan;

      trackGain.connect(trackPan);
      trackPan.connect(masterGain);

      // Schedule audio clips
      for (const clip of track.clips) {
        if (clip.type === 'audio' && clip.audioBufferKey) {
          const buffer = audioEngine.audioBuffers.get(clip.audioBufferKey);
          if (buffer) {
            const source = offlineCtx.createBufferSource();
            source.buffer = buffer;
            source.connect(trackGain);
            const startTime = clip.startTick / ticksPerSecond;
            source.start(startTime);
          }
        }
      }
    }

    onProgress?.(0.3);

    // Render
    const renderedBuffer = await offlineCtx.startRendering();
    onProgress?.(0.8);

    // Convert to WAV
    const wavBlob = audioBufferToWav(renderedBuffer);
    saveAs(wavBlob, `${state.projectName || 'export'}.wav`);
    onProgress?.(1);
  },

  /**
   * Export MIDI track using midi-writer-js.
   */
  async exportMidi(store, trackId) {
    const MidiWriter = await import('midi-writer-js');
    const state = store.getState();
    const track = state.tracks.find((t) => t.id === trackId);
    if (!track) return;

    const midiTrack = new MidiWriter.Track();
    midiTrack.setTempo(state.bpm);

    for (const clip of track.clips) {
      if (clip.type !== 'midi') continue;
      for (const note of clip.notes || []) {
        const startTick = clip.startTick + note.startTick;
        midiTrack.addEvent(
          new MidiWriter.NoteEvent({
            pitch: note.pitch,
            duration: `T${note.durationTicks}`,
            velocity: note.velocity,
            startTick,
          })
        );
      }
    }

    const write = new MidiWriter.Writer([midiTrack]);
    const blob = new Blob([write.buildFile()], { type: 'audio/midi' });
    saveAs(blob, `${track.name || 'track'}.mid`);
  },

  /**
   * Import a MIDI file and create clips.
   */
  async importMidi(file, store) {
    const { Midi } = await import('@tonejs/midi');
    const arrayBuffer = await file.arrayBuffer();
    const midi = new Midi(arrayBuffer);
    const state = store.getState();

    midi.tracks.forEach((midiTrack, i) => {
      if (midiTrack.notes.length === 0) return;

      const trackId = state.addTrack('midi', midiTrack.name || `MIDI Track ${i + 1}`);
      const ticksMultiplier = state.TICKS_PER_BEAT / midi.header.ppq;

      const notes = midiTrack.notes.map((n) => ({
        pitch: n.midi,
        startTick: Math.round(n.ticks * ticksMultiplier),
        durationTicks: Math.round(n.durationTicks * ticksMultiplier),
        velocity: Math.round(n.velocity * 127),
      }));

      const maxTick = notes.reduce((max, n) => Math.max(max, n.startTick + n.durationTicks), 0);

      state.addClip(trackId, {
        type: 'midi',
        name: midiTrack.name || 'MIDI Clip',
        startTick: 0,
        durationTicks: maxTick,
        notes,
      });
    });
  },
};

/**
 * Convert AudioBuffer to WAV Blob.
 */
function audioBufferToWav(buffer) {
  const numChannels = buffer.numberOfChannels;
  const sampleRate = buffer.sampleRate;
  const format = 1; // PCM
  const bitDepth = 16;

  const channelData = [];
  for (let i = 0; i < numChannels; i++) {
    channelData.push(buffer.getChannelData(i));
  }

  const dataLength = channelData[0].length * numChannels * (bitDepth / 8);
  const headerLength = 44;
  const totalLength = headerLength + dataLength;

  const arrayBuffer = new ArrayBuffer(totalLength);
  const view = new DataView(arrayBuffer);

  // WAV header
  const writeString = (offset, str) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeString(0, 'RIFF');
  view.setUint32(4, totalLength - 8, true);
  writeString(8, 'WAVE');
  writeString(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, format, true);
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * numChannels * (bitDepth / 8), true);
  view.setUint16(32, numChannels * (bitDepth / 8), true);
  view.setUint16(34, bitDepth, true);
  writeString(36, 'data');
  view.setUint32(40, dataLength, true);

  // Interleave and write samples
  let offset = 44;
  for (let i = 0; i < channelData[0].length; i++) {
    for (let ch = 0; ch < numChannels; ch++) {
      let sample = channelData[ch][i];
      sample = Math.max(-1, Math.min(1, sample));
      sample = sample < 0 ? sample * 0x8000 : sample * 0x7FFF;
      view.setInt16(offset, sample, true);
      offset += 2;
    }
  }

  return new Blob([arrayBuffer], { type: 'audio/wav' });
}

export default ProjectManager;
