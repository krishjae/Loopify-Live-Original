/**
 * FXProcessor — Effect chain implementations using Web Audio API.
 *
 * Each effect is a class that creates nodes and provides connect/disconnect/setParam.
 * Supported effects: EQ, Compressor, Reverb, Delay, Chorus, Bitcrusher, Limiter.
 */

// ═══════════════════════════════════════════
//  BASE EFFECT
// ═══════════════════════════════════════════

class BaseEffect {
  constructor(ctx, type) {
    this.ctx = ctx;
    this.type = type;
    this.bypass = false;
    this.input = ctx.createGain();
    this.output = ctx.createGain();
    this.dryGain = ctx.createGain();
    this.wetGain = ctx.createGain();

    // Dry path (always connected)
    this.input.connect(this.dryGain);
    this.dryGain.connect(this.output);

    this.dryGain.gain.value = 0; // will be set by mix
    this.wetGain.gain.value = 1;
  }

  setMix(mix) {
    this.dryGain.gain.setTargetAtTime(1 - mix, this.ctx.currentTime, 0.02);
    this.wetGain.gain.setTargetAtTime(mix, this.ctx.currentTime, 0.02);
  }

  connect(destination) {
    this.output.connect(destination);
  }

  disconnect() {
    this.output.disconnect();
  }

  dispose() {
    try {
      this.input.disconnect();
      this.output.disconnect();
      this.dryGain.disconnect();
      this.wetGain.disconnect();
    } catch (e) { /* ignore */ }
  }

  getParams() { return {}; }
  setParam() {}
}

// ═══════════════════════════════════════════
//  EQ — 3-band
// ═══════════════════════════════════════════

export class EQEffect extends BaseEffect {
  constructor(ctx) {
    super(ctx, 'eq');
    this.lowShelf = ctx.createBiquadFilter();
    this.lowShelf.type = 'lowshelf';
    this.lowShelf.frequency.value = 320;
    this.lowShelf.gain.value = 0;

    this.midPeak = ctx.createBiquadFilter();
    this.midPeak.type = 'peaking';
    this.midPeak.frequency.value = 1000;
    this.midPeak.Q.value = 1;
    this.midPeak.gain.value = 0;

    this.highShelf = ctx.createBiquadFilter();
    this.highShelf.type = 'highshelf';
    this.highShelf.frequency.value = 3200;
    this.highShelf.gain.value = 0;

    // Wire: input → low → mid → high → wetGain → output
    this.input.connect(this.lowShelf);
    this.lowShelf.connect(this.midPeak);
    this.midPeak.connect(this.highShelf);
    this.highShelf.connect(this.wetGain);
    this.wetGain.connect(this.output);

    this.setMix(1); // EQ is always wet
  }

  setParam(name, value) {
    switch (name) {
      case 'lowFreq': this.lowShelf.frequency.setTargetAtTime(value, this.ctx.currentTime, 0.02); break;
      case 'lowGain': this.lowShelf.gain.setTargetAtTime(value, this.ctx.currentTime, 0.02); break;
      case 'midFreq': this.midPeak.frequency.setTargetAtTime(value, this.ctx.currentTime, 0.02); break;
      case 'midGain': this.midPeak.gain.setTargetAtTime(value, this.ctx.currentTime, 0.02); break;
      case 'midQ': this.midPeak.Q.setTargetAtTime(value, this.ctx.currentTime, 0.02); break;
      case 'highFreq': this.highShelf.frequency.setTargetAtTime(value, this.ctx.currentTime, 0.02); break;
      case 'highGain': this.highShelf.gain.setTargetAtTime(value, this.ctx.currentTime, 0.02); break;
    }
  }

  getParams() {
    return {
      lowFreq: { value: this.lowShelf.frequency.value, min: 60, max: 1000, label: 'Low Freq' },
      lowGain: { value: this.lowShelf.gain.value, min: -12, max: 12, label: 'Low Gain' },
      midFreq: { value: this.midPeak.frequency.value, min: 200, max: 5000, label: 'Mid Freq' },
      midGain: { value: this.midPeak.gain.value, min: -12, max: 12, label: 'Mid Gain' },
      midQ: { value: this.midPeak.Q.value, min: 0.1, max: 10, label: 'Mid Q' },
      highFreq: { value: this.highShelf.frequency.value, min: 1000, max: 12000, label: 'High Freq' },
      highGain: { value: this.highShelf.gain.value, min: -12, max: 12, label: 'High Gain' },
    };
  }

  /** Get frequency response data for drawing curve */
  getFrequencyResponse(numPoints = 256) {
    const freqs = new Float32Array(numPoints);
    for (let i = 0; i < numPoints; i++) {
      freqs[i] = 20 * Math.pow(1000, i / numPoints); // 20Hz to 20kHz log scale
    }
    const magL = new Float32Array(numPoints);
    const magM = new Float32Array(numPoints);
    const magH = new Float32Array(numPoints);
    const phaseL = new Float32Array(numPoints);
    const phaseM = new Float32Array(numPoints);
    const phaseH = new Float32Array(numPoints);

    this.lowShelf.getFrequencyResponse(freqs, magL, phaseL);
    this.midPeak.getFrequencyResponse(freqs, magM, phaseM);
    this.highShelf.getFrequencyResponse(freqs, magH, phaseH);

    const combined = new Float32Array(numPoints);
    for (let i = 0; i < numPoints; i++) {
      combined[i] = magL[i] * magM[i] * magH[i];
    }
    return { freqs, magnitudes: combined };
  }
}

// ═══════════════════════════════════════════
//  COMPRESSOR
// ═══════════════════════════════════════════

export class CompressorEffect extends BaseEffect {
  constructor(ctx) {
    super(ctx, 'compressor');
    this.compressor = ctx.createDynamicsCompressor();
    this.compressor.threshold.value = -24;
    this.compressor.knee.value = 10;
    this.compressor.ratio.value = 4;
    this.compressor.attack.value = 0.01;
    this.compressor.release.value = 0.1;

    this.makeupGain = ctx.createGain();
    this.makeupGain.gain.value = 1;

    this.input.connect(this.compressor);
    this.compressor.connect(this.makeupGain);
    this.makeupGain.connect(this.wetGain);
    this.wetGain.connect(this.output);

    this.setMix(1);
  }

  setParam(name, value) {
    switch (name) {
      case 'threshold': this.compressor.threshold.setTargetAtTime(value, this.ctx.currentTime, 0.02); break;
      case 'ratio': this.compressor.ratio.setTargetAtTime(value, this.ctx.currentTime, 0.02); break;
      case 'attack': this.compressor.attack.setTargetAtTime(value, this.ctx.currentTime, 0.02); break;
      case 'release': this.compressor.release.setTargetAtTime(value, this.ctx.currentTime, 0.02); break;
      case 'knee': this.compressor.knee.setTargetAtTime(value, this.ctx.currentTime, 0.02); break;
      case 'makeupGain': this.makeupGain.gain.setTargetAtTime(value, this.ctx.currentTime, 0.02); break;
    }
  }

  getParams() {
    return {
      threshold: { value: this.compressor.threshold.value, min: -60, max: 0, label: 'Threshold' },
      ratio: { value: this.compressor.ratio.value, min: 1, max: 20, label: 'Ratio' },
      attack: { value: this.compressor.attack.value, min: 0, max: 1, label: 'Attack' },
      release: { value: this.compressor.release.value, min: 0.01, max: 1, label: 'Release' },
      knee: { value: this.compressor.knee.value, min: 0, max: 40, label: 'Knee' },
      makeupGain: { value: this.makeupGain.gain.value, min: 0, max: 4, label: 'Makeup' },
    };
  }

  getGainReduction() {
    return this.compressor.reduction;
  }
}

// ═══════════════════════════════════════════
//  REVERB (Convolution)
// ═══════════════════════════════════════════

export class ReverbEffect extends BaseEffect {
  constructor(ctx) {
    super(ctx, 'reverb');
    this.convolver = ctx.createConvolver();
    this.preDelay = ctx.createDelay(0.5);
    this.preDelay.delayTime.value = 0.01;

    this._roomSize = 0.5;
    this._decay = 2;

    this._generateIR();

    this.input.connect(this.preDelay);
    this.preDelay.connect(this.convolver);
    this.convolver.connect(this.wetGain);
    this.wetGain.connect(this.output);

    this.setMix(0.3);
  }

  _generateIR() {
    const sampleRate = this.ctx.sampleRate;
    const length = sampleRate * this._decay;
    const ir = this.ctx.createBuffer(2, length, sampleRate);

    for (let ch = 0; ch < 2; ch++) {
      const data = ir.getChannelData(ch);
      for (let i = 0; i < length; i++) {
        const t = i / sampleRate;
        data[i] = (Math.random() * 2 - 1) * Math.exp(-t / (this._decay * this._roomSize)) * 0.5;
      }
    }

    this.convolver.buffer = ir;
  }

  setParam(name, value) {
    switch (name) {
      case 'roomSize':
        this._roomSize = value;
        this._generateIR();
        break;
      case 'decay':
        this._decay = value;
        this._generateIR();
        break;
      case 'preDelay':
        this.preDelay.delayTime.setTargetAtTime(value, this.ctx.currentTime, 0.02);
        break;
      case 'mix':
        this.setMix(value);
        break;
    }
  }

  getParams() {
    return {
      roomSize: { value: this._roomSize, min: 0.1, max: 1, label: 'Room Size' },
      decay: { value: this._decay, min: 0.5, max: 10, label: 'Decay' },
      preDelay: { value: this.preDelay.delayTime.value, min: 0, max: 0.1, label: 'Pre-Delay' },
      mix: { value: this.wetGain.gain.value, min: 0, max: 1, label: 'Mix' },
    };
  }
}

// ═══════════════════════════════════════════
//  DELAY
// ═══════════════════════════════════════════

export class DelayEffect extends BaseEffect {
  constructor(ctx) {
    super(ctx, 'delay');
    this.delayNode = ctx.createDelay(2);
    this.delayNode.delayTime.value = 0.3;

    this.feedbackGain = ctx.createGain();
    this.feedbackGain.gain.value = 0.4;

    this.input.connect(this.delayNode);
    this.delayNode.connect(this.feedbackGain);
    this.feedbackGain.connect(this.delayNode); // feedback loop
    this.delayNode.connect(this.wetGain);
    this.wetGain.connect(this.output);

    this.setMix(0.3);
  }

  setParam(name, value) {
    switch (name) {
      case 'time': this.delayNode.delayTime.setTargetAtTime(value, this.ctx.currentTime, 0.02); break;
      case 'feedback': this.feedbackGain.gain.setTargetAtTime(Math.min(0.95, value), this.ctx.currentTime, 0.02); break;
      case 'mix': this.setMix(value); break;
    }
  }

  getParams() {
    return {
      time: { value: this.delayNode.delayTime.value, min: 0.01, max: 2, label: 'Time' },
      feedback: { value: this.feedbackGain.gain.value, min: 0, max: 0.95, label: 'Feedback' },
      mix: { value: this.wetGain.gain.value, min: 0, max: 1, label: 'Mix' },
    };
  }
}

// ═══════════════════════════════════════════
//  CHORUS / FLANGER
// ═══════════════════════════════════════════

export class ChorusEffect extends BaseEffect {
  constructor(ctx) {
    super(ctx, 'chorus');
    this.delayNode = ctx.createDelay(0.05);
    this.delayNode.delayTime.value = 0.003;

    this.lfo = ctx.createOscillator();
    this.lfo.type = 'sine';
    this.lfo.frequency.value = 1.5;

    this.lfoGain = ctx.createGain();
    this.lfoGain.gain.value = 0.002;

    this.feedbackGain = ctx.createGain();
    this.feedbackGain.gain.value = 0;

    this.lfo.connect(this.lfoGain);
    this.lfoGain.connect(this.delayNode.delayTime);
    this.lfo.start();

    this.input.connect(this.delayNode);
    this.delayNode.connect(this.feedbackGain);
    this.feedbackGain.connect(this.delayNode);
    this.delayNode.connect(this.wetGain);
    this.wetGain.connect(this.output);

    this.setMix(0.5);
  }

  setParam(name, value) {
    switch (name) {
      case 'rate': this.lfo.frequency.setTargetAtTime(value, this.ctx.currentTime, 0.02); break;
      case 'depth': this.lfoGain.gain.setTargetAtTime(value * 0.01, this.ctx.currentTime, 0.02); break;
      case 'feedback': this.feedbackGain.gain.setTargetAtTime(Math.min(0.9, value), this.ctx.currentTime, 0.02); break;
      case 'mix': this.setMix(value); break;
    }
  }

  getParams() {
    return {
      rate: { value: this.lfo.frequency.value, min: 0.1, max: 10, label: 'Rate' },
      depth: { value: this.lfoGain.gain.value * 100, min: 0, max: 100, label: 'Depth' },
      feedback: { value: this.feedbackGain.gain.value, min: 0, max: 0.9, label: 'Feedback' },
      mix: { value: this.wetGain.gain.value, min: 0, max: 1, label: 'Mix' },
    };
  }

  dispose() {
    this.lfo.stop();
    super.dispose();
  }
}

// ═══════════════════════════════════════════
//  BITCRUSHER / DISTORTION
// ═══════════════════════════════════════════

export class BitcrusherEffect extends BaseEffect {
  constructor(ctx) {
    super(ctx, 'bitcrusher');
    this.waveshaper = ctx.createWaveShaper();
    this.toneFilter = ctx.createBiquadFilter();
    this.toneFilter.type = 'lowpass';
    this.toneFilter.frequency.value = 8000;

    this._drive = 2;
    this._updateCurve();

    this.input.connect(this.waveshaper);
    this.waveshaper.connect(this.toneFilter);
    this.toneFilter.connect(this.wetGain);
    this.wetGain.connect(this.output);

    this.setMix(1);
  }

  _updateCurve() {
    const samples = 44100;
    const curve = new Float32Array(samples);
    for (let i = 0; i < samples; i++) {
      const x = (i * 2) / samples - 1;
      curve[i] = (Math.PI + this._drive) * x / (Math.PI + this._drive * Math.abs(x));
    }
    this.waveshaper.curve = curve;
  }

  setParam(name, value) {
    switch (name) {
      case 'drive':
        this._drive = value;
        this._updateCurve();
        break;
      case 'tone':
        this.toneFilter.frequency.setTargetAtTime(value, this.ctx.currentTime, 0.02);
        break;
      case 'mix':
        this.setMix(value);
        break;
    }
  }

  getParams() {
    return {
      drive: { value: this._drive, min: 0.5, max: 50, label: 'Drive' },
      tone: { value: this.toneFilter.frequency.value, min: 200, max: 12000, label: 'Tone' },
      mix: { value: this.wetGain.gain.value, min: 0, max: 1, label: 'Mix' },
    };
  }
}

// ═══════════════════════════════════════════
//  LIMITER (master chain)
// ═══════════════════════════════════════════

export class LimiterEffect extends BaseEffect {
  constructor(ctx) {
    super(ctx, 'limiter');
    this.limiter = ctx.createDynamicsCompressor();
    this.limiter.threshold.value = -1;
    this.limiter.knee.value = 0;
    this.limiter.ratio.value = 20;
    this.limiter.attack.value = 0.001;
    this.limiter.release.value = 0.05;

    this.input.connect(this.limiter);
    this.limiter.connect(this.output);
  }

  setParam(name, value) {
    switch (name) {
      case 'ceiling': this.limiter.threshold.setTargetAtTime(value, this.ctx.currentTime, 0.02); break;
      case 'release': this.limiter.release.setTargetAtTime(value, this.ctx.currentTime, 0.02); break;
    }
  }

  getParams() {
    return {
      ceiling: { value: this.limiter.threshold.value, min: -12, max: 0, label: 'Ceiling' },
      release: { value: this.limiter.release.value, min: 0.01, max: 0.5, label: 'Release' },
    };
  }

  getGainReduction() {
    return this.limiter.reduction;
  }
}

// ═══════════════════════════════════════════
//  FACTORY
// ═══════════════════════════════════════════

const FX_TYPES = {
  eq: EQEffect,
  compressor: CompressorEffect,
  reverb: ReverbEffect,
  delay: DelayEffect,
  chorus: ChorusEffect,
  bitcrusher: BitcrusherEffect,
  limiter: LimiterEffect,
};

export const FX_LIST = [
  { type: 'eq', name: 'EQ', icon: '📊' },
  { type: 'compressor', name: 'Compressor', icon: '📉' },
  { type: 'reverb', name: 'Reverb', icon: '🏛️' },
  { type: 'delay', name: 'Delay', icon: '📡' },
  { type: 'chorus', name: 'Chorus', icon: '🌊' },
  { type: 'bitcrusher', name: 'Distortion', icon: '⚡' },
  { type: 'limiter', name: 'Limiter', icon: '🔒' },
];

export function createEffect(ctx, type) {
  const EffectClass = FX_TYPES[type];
  if (!EffectClass) throw new Error(`Unknown effect type: ${type}`);
  return new EffectClass(ctx);
}

export default { createEffect, FX_LIST, FX_TYPES };
