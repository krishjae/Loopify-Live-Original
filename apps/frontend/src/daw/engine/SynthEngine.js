/**
 * SynthEngine — Tone.js-based synthesiser manager.
 *
 * Provides PolySynth, FMSynth, and Sampler instruments.
 * Each MIDI track gets its own synth instance.
 */
import * as Tone from 'tone';

class SynthEngine {
  constructor() {
    this.synths = new Map(); // trackId → Tone synth
    this._connected = new Map(); // trackId → boolean
  }

  /**
   * Create a synth for a track and connect to its gain node.
   * @param {string} trackId
   * @param {string} synthType — 'polysynth' | 'fmsynth' | 'sampler'
   * @param {object} params — optional synth parameters
   * @param {AudioNode} destinationNode — track's gain node from AudioEngine
   */
  createSynth(trackId, synthType = 'polysynth', params = {}, destinationNode = null) {
    // Dispose old synth if any
    this.disposeSynth(trackId);

    let synth;

    switch (synthType) {
      case 'polysynth':
        synth = new Tone.PolySynth(Tone.Synth, {
          maxPolyphony: 16,
          voice: Tone.Synth,
          options: {
            oscillator: {
              type: params.oscType || 'sawtooth',
            },
            envelope: {
              attack: params.attack ?? 0.02,
              decay: params.decay ?? 0.3,
              sustain: params.sustain ?? 0.5,
              release: params.release ?? 0.8,
            },
            filter: {
              type: 'lowpass',
              frequency: params.filterFreq ?? 4000,
              Q: params.filterQ ?? 1,
            },
            filterEnvelope: {
              attack: 0.05,
              decay: 0.2,
              sustain: 0.5,
              release: 0.8,
              baseFrequency: 200,
              octaves: params.filterOctaves ?? 4,
            },
          },
        });
        break;

      case 'fmsynth':
        synth = new Tone.PolySynth(Tone.FMSynth, {
          maxPolyphony: 8,
          options: {
            harmonicity: params.harmonicity ?? 3,
            modulationIndex: params.modulationIndex ?? 10,
            oscillator: { type: params.oscType || 'sine' },
            modulation: { type: params.modType || 'square' },
            envelope: {
              attack: params.attack ?? 0.01,
              decay: params.decay ?? 0.2,
              sustain: params.sustain ?? 0.3,
              release: params.release ?? 0.5,
            },
            modulationEnvelope: {
              attack: params.modAttack ?? 0.02,
              decay: params.modDecay ?? 0.3,
              sustain: params.modSustain ?? 0.5,
              release: params.modRelease ?? 0.8,
            },
          },
        });
        break;

      case 'sampler':
        // Default sampler with a piano-like sample mapped across ranges
        synth = new Tone.Sampler({
          urls: params.urls || {},
          baseUrl: params.baseUrl || '',
          onload: () => console.log(`Sampler loaded for track ${trackId}`),
        });
        break;

      default:
        synth = new Tone.PolySynth(Tone.Synth, { maxPolyphony: 16 });
    }

    // Connect to Web Audio destination node if provided
    if (destinationNode) {
      synth.connect(destinationNode);
    } else {
      synth.toDestination();
    }

    this.synths.set(trackId, synth);
    this._connected.set(trackId, true);
    return synth;
  }

  /**
   * Get synth for a track.
   */
  getSynth(trackId) {
    return this.synths.get(trackId);
  }

  /**
   * Trigger a note on.
   */
  noteOn(trackId, note, velocity = 0.8, time) {
    const synth = this.synths.get(trackId);
    if (!synth) return;

    const freq = Tone.Frequency(note, 'midi').toNote();
    try {
      synth.triggerAttack(freq, time, velocity);
    } catch (e) {
      // May exceed polyphony
    }
  }

  /**
   * Trigger a note off.
   */
  noteOff(trackId, note, time) {
    const synth = this.synths.get(trackId);
    if (!synth) return;

    const freq = Tone.Frequency(note, 'midi').toNote();
    try {
      synth.triggerRelease(freq, time);
    } catch (e) {
      // ignore
    }
  }

  /**
   * Trigger attack-release (for scheduling).
   */
  triggerNote(trackId, note, duration, time, velocity = 0.8) {
    const synth = this.synths.get(trackId);
    if (!synth) return;

    const freq = Tone.Frequency(note, 'midi').toNote();
    try {
      synth.triggerAttackRelease(freq, duration, time, velocity);
    } catch (e) {
      // May exceed polyphony
    }
  }

  /**
   * Update synth parameters after creation.
   */
  updateParams(trackId, params) {
    const synth = this.synths.get(trackId);
    if (!synth) return;

    try {
      if (params.oscType && synth.set) {
        synth.set({ oscillator: { type: params.oscType } });
      }
      if (params.attack !== undefined) {
        synth.set({ envelope: { attack: params.attack } });
      }
      if (params.decay !== undefined) {
        synth.set({ envelope: { decay: params.decay } });
      }
      if (params.sustain !== undefined) {
        synth.set({ envelope: { sustain: params.sustain } });
      }
      if (params.release !== undefined) {
        synth.set({ envelope: { release: params.release } });
      }
    } catch (e) {
      console.warn('Failed to update synth params:', e);
    }
  }

  /**
   * Release all notes on a track.
   */
  releaseAll(trackId) {
    const synth = this.synths.get(trackId);
    if (synth) {
      try {
        synth.releaseAll();
      } catch (e) {
        // ignore
      }
    }
  }

  /**
   * Dispose a track's synth.
   */
  disposeSynth(trackId) {
    const synth = this.synths.get(trackId);
    if (synth) {
      try {
        synth.releaseAll();
        synth.dispose();
      } catch (e) {
        // ignore
      }
      this.synths.delete(trackId);
      this._connected.delete(trackId);
    }
  }

  /**
   * Dispose all synths.
   */
  disposeAll() {
    this.synths.forEach((_, id) => this.disposeSynth(id));
  }
}

export default SynthEngine;
