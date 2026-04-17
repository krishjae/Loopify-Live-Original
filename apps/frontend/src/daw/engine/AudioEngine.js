/**
 * AudioEngine — Web Audio API core routing
 *
 * Routing chain:
 *   Source → TrackGain → TrackPan → SendFX Bus → MasterBus → Limiter → destination
 *
 * Singleton-style class. Call AudioEngine.getInstance() to get/create.
 */

class AudioEngine {
  static _instance = null;

  static getInstance() {
    if (!AudioEngine._instance) {
      AudioEngine._instance = new AudioEngine();
    }
    return AudioEngine._instance;
  }

  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.masterLimiter = null;
    this.masterAnalyser = null;
    this.sendBus = null;
    this.sendReturn = null;
    this.tracks = new Map(); // trackId → { gainNode, panNode, analyserNode, sourceNodes[] }
    this.audioBuffers = new Map(); // bufferKey → AudioBuffer
    this._bufferSize = 512;
    this._initialized = false;
  }

  /**
   * Initialize Audio Context. Must be called after user gesture.
   */
  async init(bufferSize = 512) {
    if (this._initialized && this.ctx.state !== 'closed') {
      return;
    }

    this._bufferSize = bufferSize;

    // Use 'playback' hint for better stability (less glitches on macOS)
    // 'interactive' can cause dropouts under load
    this.ctx = new (window.AudioContext || window.webkitAudioContext)({
      latencyHint: 'playback',
      sampleRate: 44100,
    });

    // ── Master chain ──
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = 0.8;

    // Master limiter (compressor configured as limiter)
    this.masterLimiter = this.ctx.createDynamicsCompressor();
    this.masterLimiter.threshold.value = -1;
    this.masterLimiter.knee.value = 0;
    this.masterLimiter.ratio.value = 20;
    this.masterLimiter.attack.value = 0.003;
    this.masterLimiter.release.value = 0.05;

    // Master analyser for VU metering
    this.masterAnalyser = this.ctx.createAnalyser();
    this.masterAnalyser.fftSize = 2048;
    this.masterAnalyser.smoothingTimeConstant = 0.8;

    // Send/Return FX bus
    this.sendBus = this.ctx.createGain();
    this.sendBus.gain.value = 1;
    this.sendReturn = this.ctx.createGain();
    this.sendReturn.gain.value = 0.3;

    // Connect: sendBus → sendReturn → masterGain
    this.sendBus.connect(this.sendReturn);
    this.sendReturn.connect(this.masterGain);

    // Connect: masterGain → limiter → analyser → destination
    this.masterGain.connect(this.masterLimiter);
    this.masterLimiter.connect(this.masterAnalyser);
    this.masterAnalyser.connect(this.ctx.destination);

    this._initialized = true;
  }

  async ensureContext() {
    if (!this._initialized) {
      await this.init(this._bufferSize);
    }
    if (this.ctx.state === 'suspended') {
      await this.ctx.resume();
    }
  }

  /**
   * Pre-warm the AudioContext (call on first user gesture).
   * Creates a short silent buffer and plays it to initialize the audio pipeline.
   */
  async warmUp() {
    await this.ensureContext();
    // Play a tiny silent buffer to prime the audio pipeline
    const silentBuffer = this.ctx.createBuffer(1, 1, this.ctx.sampleRate);
    const source = this.ctx.createBufferSource();
    source.buffer = silentBuffer;
    source.connect(this.ctx.destination);
    source.start(0);
    source.stop(this.ctx.currentTime + 0.001);
  }

  /**
   * Export an AudioBuffer to a WAV Blob (for stem separation upload).
   */
  audioBufferToWav(audioBuffer) {
    const numChannels = audioBuffer.numberOfChannels;
    const sampleRate = audioBuffer.sampleRate;
    const length = audioBuffer.length;
    const bytesPerSample = 2; // 16-bit
    const blockAlign = numChannels * bytesPerSample;
    const byteRate = sampleRate * blockAlign;
    const dataSize = length * blockAlign;
    const bufferSize = 44 + dataSize;

    const buffer = new ArrayBuffer(bufferSize);
    const view = new DataView(buffer);

    // WAV header
    const writeString = (offset, str) => {
      for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i));
    };

    writeString(0, 'RIFF');
    view.setUint32(4, bufferSize - 8, true);
    writeString(8, 'WAVE');
    writeString(12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);           // PCM
    view.setUint16(22, numChannels, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, byteRate, true);
    view.setUint16(32, blockAlign, true);
    view.setUint16(34, 16, true);          // bits per sample
    writeString(36, 'data');
    view.setUint32(40, dataSize, true);

    // Interleave channels
    const channels = [];
    for (let ch = 0; ch < numChannels; ch++) {
      channels.push(audioBuffer.getChannelData(ch));
    }

    let offset = 44;
    for (let i = 0; i < length; i++) {
      for (let ch = 0; ch < numChannels; ch++) {
        const sample = Math.max(-1, Math.min(1, channels[ch][i]));
        view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7FFF, true);
        offset += 2;
      }
    }

    return new Blob([buffer], { type: 'audio/wav' });
  }

  /**
   * Create audio nodes for a track.
   */
  createTrackNodes(trackId) {
    if (this.tracks.has(trackId)) return this.tracks.get(trackId);

    const gainNode = this.ctx.createGain();
    gainNode.gain.value = 0.8;

    const panNode = this.ctx.createStereoPanner();
    panNode.pan.value = 0;

    const analyserNode = this.ctx.createAnalyser();
    analyserNode.fftSize = 256;
    analyserNode.smoothingTimeConstant = 0.7;

    const sendGain = this.ctx.createGain();
    sendGain.gain.value = 0;

    // Connect: gain → pan → analyser → masterGain
    gainNode.connect(panNode);
    panNode.connect(analyserNode);
    analyserNode.connect(this.masterGain);

    // Send: gain → sendGain → sendBus
    gainNode.connect(sendGain);
    sendGain.connect(this.sendBus);

    // FX chain nodes (initially empty)
    const fxNodes = [];

    const trackData = {
      gainNode,
      panNode,
      analyserNode,
      sendGain,
      fxNodes,
      sourceNodes: [],
    };

    this.tracks.set(trackId, trackData);
    return trackData;
  }

  /**
   * Remove a track's audio nodes.
   */
  removeTrackNodes(trackId) {
    const track = this.tracks.get(trackId);
    if (!track) return;

    track.sourceNodes.forEach((s) => {
      try { s.stop(); } catch (e) { /* ignore */ }
      try { s.disconnect(); } catch (e) { /* ignore */ }
    });
    track.gainNode.disconnect();
    track.panNode.disconnect();
    track.analyserNode.disconnect();
    track.sendGain.disconnect();

    this.tracks.delete(trackId);
  }

  /**
   * Set track volume.
   */
  setTrackVolume(trackId, volume) {
    const track = this.tracks.get(trackId);
    if (track) {
      track.gainNode.gain.setTargetAtTime(volume, this.ctx.currentTime, 0.02);
    }
  }

  /**
   * Set track pan (-1 to 1).
   */
  setTrackPan(trackId, pan) {
    const track = this.tracks.get(trackId);
    if (track) {
      track.panNode.pan.setTargetAtTime(pan, this.ctx.currentTime, 0.02);
    }
  }

  /**
   * Set track mute (volume to 0 or restore).
   */
  setTrackMute(trackId, muted, volume) {
    const track = this.tracks.get(trackId);
    if (track) {
      track.gainNode.gain.setTargetAtTime(muted ? 0 : volume, this.ctx.currentTime, 0.02);
    }
  }

  /**
   * Set master volume.
   */
  setMasterVolume(volume) {
    if (this.masterGain) {
      this.masterGain.gain.setTargetAtTime(volume, this.ctx.currentTime, 0.02);
    }
  }

  /**
   * Set send level for a track.
   */
  setSendLevel(trackId, level) {
    const track = this.tracks.get(trackId);
    if (track) {
      track.sendGain.gain.setTargetAtTime(level, this.ctx.currentTime, 0.02);
    }
  }

  /**
   * Load an audio file into buffer cache.
   */
  async loadAudioFile(key, file) {
    await this.ensureContext();
    const arrayBuffer = await file.arrayBuffer();
    const audioBuffer = await this.ctx.decodeAudioData(arrayBuffer);
    this.audioBuffers.set(key, audioBuffer);
    return audioBuffer;
  }

  /**
   * Extract waveform peaks from an AudioBuffer.
   */
  extractWaveform(audioBuffer, sampleCount = 800) {
    const channelData = audioBuffer.getChannelData(0);
    const blockSize = Math.floor(channelData.length / sampleCount);
    const peaks = [];

    for (let i = 0; i < sampleCount; i++) {
      let min = 1, max = -1;
      const offset = i * blockSize;
      for (let j = 0; j < blockSize; j++) {
        const val = channelData[offset + j];
        if (val < min) min = val;
        if (val > max) max = val;
      }
      peaks.push(min, max);
    }

    const absMax = peaks.reduce((m, v) => Math.max(m, Math.abs(v)), 0) || 1;
    return peaks.map((v) => v / absMax);
  }

  /**
   * Play an audio buffer on a track at a specific time.
   */
  playBuffer(trackId, bufferKey, when, offset = 0, duration = undefined) {
    const track = this.tracks.get(trackId);
    const buffer = this.audioBuffers.get(bufferKey);
    if (!track || !buffer) return null;

    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(track.gainNode);

    if (duration !== undefined) {
      source.start(when, offset, duration);
    } else {
      source.start(when, offset);
    }

    track.sourceNodes.push(source);
    source.onended = () => {
      const idx = track.sourceNodes.indexOf(source);
      if (idx > -1) track.sourceNodes.splice(idx, 1);
    };

    return source;
  }

  /**
   * Stop all sources on a track.
   */
  stopTrack(trackId) {
    const track = this.tracks.get(trackId);
    if (!track) return;
    track.sourceNodes.forEach((s) => {
      try { s.stop(); } catch (e) { /* ignore */ }
    });
    track.sourceNodes = [];
  }

  /**
   * Stop all tracks.
   */
  stopAll() {
    this.tracks.forEach((_, trackId) => this.stopTrack(trackId));
  }

  /**
   * Get peak level from an analyser node (0–1).
   */
  getPeakLevel(analyserNode) {
    if (!analyserNode) return 0;
    const data = new Float32Array(analyserNode.fftSize);
    analyserNode.getFloatTimeDomainData(data);
    let peak = 0;
    for (let i = 0; i < data.length; i++) {
      const abs = Math.abs(data[i]);
      if (abs > peak) peak = abs;
    }
    return peak;
  }

  /**
   * Get track peak level.
   */
  getTrackLevel(trackId) {
    const track = this.tracks.get(trackId);
    return track ? this.getPeakLevel(track.analyserNode) : 0;
  }

  /**
   * Get master peak level.
   */
  getMasterLevel() {
    return this.getPeakLevel(this.masterAnalyser);
  }

  /**
   * Get real-time latency in ms.
   */
  getLatency() {
    if (!this.ctx) return 0;
    return ((this.ctx.baseLatency || 0) + (this.ctx.outputLatency || 0)) * 1000;
  }

  /**
   * Get current audio context time.
   */
  getCurrentTime() {
    return this.ctx ? this.ctx.currentTime : 0;
  }

  /**
   * Dispose of everything.
   */
  dispose() {
    this.stopAll();
    this.tracks.forEach((_, id) => this.removeTrackNodes(id));
    this.audioBuffers.clear();
    if (this.ctx && this.ctx.state !== 'closed') {
      this.ctx.close();
    }
    this._initialized = false;
    AudioEngine._instance = null;
  }
}

export default AudioEngine;
