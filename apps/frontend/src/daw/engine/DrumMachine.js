/**
 * DrumMachine — 16-step grid sequencer engine.
 *
 * Manages sample loading and step scheduling for drum tracks.
 */
import AudioEngine from './AudioEngine';

// Built-in drum sample generation via Web Audio synthesis
const DRUM_PRESETS = {
  kick: {
    generate: (ctx) => {
      const len = 0.5;
      const buf = ctx.createBuffer(1, ctx.sampleRate * len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i++) {
        const t = i / ctx.sampleRate;
        const freq = 150 * Math.exp(-t * 20) + 40;
        data[i] = Math.sin(2 * Math.PI * freq * t) * Math.exp(-t * 8) * 0.9;
      }
      return buf;
    },
  },
  snare: {
    generate: (ctx) => {
      const len = 0.3;
      const buf = ctx.createBuffer(1, ctx.sampleRate * len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i++) {
        const t = i / ctx.sampleRate;
        const tone = Math.sin(2 * Math.PI * 200 * t) * Math.exp(-t * 20) * 0.5;
        const noise = (Math.random() * 2 - 1) * Math.exp(-t * 12) * 0.5;
        data[i] = tone + noise;
      }
      return buf;
    },
  },
  hihat: {
    generate: (ctx) => {
      const len = 0.15;
      const buf = ctx.createBuffer(1, ctx.sampleRate * len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i++) {
        const t = i / ctx.sampleRate;
        data[i] = (Math.random() * 2 - 1) * Math.exp(-t * 40) * 0.4;
      }
      return buf;
    },
  },
  perc: {
    generate: (ctx) => {
      const len = 0.25;
      const buf = ctx.createBuffer(1, ctx.sampleRate * len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i++) {
        const t = i / ctx.sampleRate;
        const freq = 800 * Math.exp(-t * 30);
        data[i] = Math.sin(2 * Math.PI * freq * t) * Math.exp(-t * 15) * 0.6;
      }
      return buf;
    },
  },
};

class DrumMachine {
  constructor() {
    this.samples = new Map(); // sampleName → AudioBuffer
    this._loaded = false;
  }

  /**
   * Load default drum samples (synthesized).
   */
  async loadDefaults() {
    const engine = AudioEngine.getInstance();
    await engine.ensureContext();

    for (const [name, preset] of Object.entries(DRUM_PRESETS)) {
      if (!this.samples.has(name)) {
        const buffer = preset.generate(engine.ctx);
        this.samples.set(name, buffer);
      }
    }
    this._loaded = true;
  }

  /**
   * Load a custom sample from a file.
   */
  async loadSample(name, file) {
    const engine = AudioEngine.getInstance();
    await engine.ensureContext();
    const arrayBuffer = await file.arrayBuffer();
    const audioBuffer = await engine.ctx.decodeAudioData(arrayBuffer);
    this.samples.set(name, audioBuffer);
    return audioBuffer;
  }

  /**
   * Get a sample buffer by name.
   */
  getSample(name) {
    return this.samples.get(name);
  }

  /**
   * Play a drum hit on a track at a specific time.
   */
  playHit(trackId, sampleName, when, velocity = 1) {
    const engine = AudioEngine.getInstance();
    const buffer = this.samples.get(sampleName);
    const track = engine.tracks.get(trackId);
    if (!buffer || !track) return;

    const source = engine.ctx.createBufferSource();
    source.buffer = buffer;

    const gainNode = engine.ctx.createGain();
    gainNode.gain.value = velocity / 127;

    source.connect(gainNode);
    gainNode.connect(track.gainNode);
    source.start(when);

    source.onended = () => {
      try { gainNode.disconnect(); } catch (e) { /* ignore */ }
    };
  }

  /**
   * Schedule a full pattern for a time range.
   * @param {string} trackId
   * @param {number[][]} pattern — 4 rows × 16 steps, value = velocity or null
   * @param {string[]} sampleNames — sample name per row
   * @param {number} fromStep — start step (0-based)
   * @param {number} toStep — end step (exclusive)
   * @param {number} stepDuration — duration of one step in seconds
   * @param {number} startTime — AudioContext time for step 0
   */
  schedulePattern(trackId, pattern, sampleNames, fromStep, toStep, stepDuration, startTime) {
    for (let row = 0; row < pattern.length; row++) {
      for (let step = fromStep; step < toStep && step < 16; step++) {
        const vel = pattern[row][step];
        if (vel !== null && vel > 0) {
          const when = startTime + step * stepDuration;
          this.playHit(trackId, sampleNames[row], when, vel);
        }
      }
    }
  }

  isLoaded() {
    return this._loaded;
  }
}

export default DrumMachine;
