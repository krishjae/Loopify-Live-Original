import AudioEngine from './AudioEngine';

/**
 * Scheduler — Look-ahead scheduling loop.
 *
 * Uses setTimeout + AudioContext.currentTime for sample-accurate scheduling.
 * Schedules events ahead with drift correction for tight timing.
 */

const LOOK_AHEAD = 0.15;     // seconds — larger look-ahead for more scheduling headroom
const SCHEDULE_INTERVAL = 20; // ms — tighter scheduling loop

class Scheduler {
  constructor(store) {
    this.store = store; // reference to dawStore
    this.engine = null;
    this._timer = null;
    this._startTime = 0;  // AudioContext time when playback started
    this._startTick = 0;  // tick at playback start
    this._lastScheduledTick = 0;
    this._callbacks = []; // [{ handler(tick, time), id }]
    this._animFrame = null;
    this._onTick = null; // UI callback for playhead
    this._lastScheduleTime = 0; // for drift correction
  }

  /**
   * Register a callback that fires for each tick window.
   * `handler(fromTick, toTick, audioTime)` — schedule events in this range.
   */
  onSchedule(handler) {
    const id = Date.now() + Math.random();
    this._callbacks.push({ handler, id });
    return id;
  }

  removeCallback(id) {
    this._callbacks = this._callbacks.filter((cb) => cb.id !== id);
  }

  /**
   * Set a UI callback that fires on every animation frame with the current tick.
   */
  onTickUpdate(callback) {
    this._onTick = callback;
  }

  /**
   * Start the scheduling loop.
   */
  start() {
    // Stop any existing loop first
    this.stop();

    this.engine = AudioEngine.getInstance();
    if (!this.engine.ctx) return;

    const state = this.store.getState();
    this._startTick = state.currentTick;
    this._startTime = this.engine.ctx.currentTime;
    this._lastScheduledTick = this._startTick;
    this._lastScheduleTime = performance.now();

    // Clear old callbacks to prevent duplicates
    // (new callbacks will be registered by the play effect)

    this._schedule();
    this._updatePlayhead();
  }

  /**
   * Stop scheduling.
   */
  stop() {
    if (this._timer) {
      clearTimeout(this._timer);
      this._timer = null;
    }
    if (this._animFrame) {
      cancelAnimationFrame(this._animFrame);
      this._animFrame = null;
    }
    // Clear callbacks on stop to prevent stale references
    this._callbacks = [];
  }

  /**
   * Convert a tick to AudioContext time based on current start reference.
   */
  tickToAudioTime(tick) {
    const state = this.store.getState();
    const bpm = state.bpm;
    const ticksPerSecond = (bpm / 60) * state.TICKS_PER_BEAT;
    const deltaTicks = tick - this._startTick;
    return this._startTime + deltaTicks / ticksPerSecond;
  }

  /**
   * Get the current tick based on AudioContext time.
   */
  getCurrentTick() {
    if (!this.engine?.ctx) return this._startTick;
    const state = this.store.getState();
    const elapsed = this.engine.ctx.currentTime - this._startTime;
    const ticksPerSecond = (state.bpm / 60) * state.TICKS_PER_BEAT;
    return this._startTick + elapsed * ticksPerSecond;
  }

  /** @private */
  _schedule() {
    if (!this.engine?.ctx) return;

    const now = performance.now();
    const state = this.store.getState();
    const bpm = state.bpm;
    const ticksPerSecond = (bpm / 60) * state.TICKS_PER_BEAT;

    const currentContextTime = this.engine.ctx.currentTime;
    const lookAheadEndTime = currentContextTime + LOOK_AHEAD;
    const lookAheadEndTick = this._startTick + (lookAheadEndTime - this._startTime) * ticksPerSecond;

    // Handle looping
    let effectiveEndTick = lookAheadEndTick;
    if (state.loopEnabled && lookAheadEndTick >= state.loopEndTick) {
      // Schedule up to loop end
      effectiveEndTick = state.loopEndTick;

      // Reset for loop restart
      const loopEndAudioTime = this.tickToAudioTime(state.loopEndTick);
      if (currentContextTime >= loopEndAudioTime - LOOK_AHEAD) {
        this._startTick = state.loopStartTick;
        this._startTime = loopEndAudioTime;
        this._lastScheduledTick = state.loopStartTick;
      }
    }

    // Fire schedule callbacks
    if (effectiveEndTick > this._lastScheduledTick) {
      const fromTick = this._lastScheduledTick;
      const toTick = effectiveEndTick;
      for (const cb of this._callbacks) {
        try {
          cb.handler(fromTick, toTick, currentContextTime);
        } catch (e) {
          console.error('Scheduler callback error:', e);
        }
      }
      this._lastScheduledTick = toTick;
    }

    // Check if we've passed the total duration (non-loop mode)
    if (!state.loopEnabled) {
      const totalDuration = state.getTotalDurationTicks();
      if (this.getCurrentTick() >= totalDuration) {
        this.stop();
        state.setPlaying(false);
        state.setCurrentTick(0);
        return;
      }
    }

    // Drift correction — compensate for setTimeout inaccuracy
    const elapsed = performance.now() - now;
    const drift = Math.max(0, elapsed - SCHEDULE_INTERVAL);
    const nextInterval = Math.max(5, SCHEDULE_INTERVAL - drift);
    this._lastScheduleTime = now;

    this._timer = setTimeout(() => this._schedule(), nextInterval);
  }

  /** @private — update playhead position via requestAnimationFrame */
  _updatePlayhead() {
    const currentTick = this.getCurrentTick();
    const state = this.store.getState();

    // Handle loop wrapping for UI
    if (state.loopEnabled && currentTick >= state.loopEndTick) {
      const loopLength = state.loopEndTick - state.loopStartTick;
      const wrapped = state.loopStartTick + ((currentTick - state.loopStartTick) % loopLength);
      this.store.getState().setCurrentTick(wrapped);
    } else {
      this.store.getState().setCurrentTick(currentTick);
    }

    if (this._onTick) {
      this._onTick(currentTick);
    }

    if (this.store.getState().isPlaying) {
      this._animFrame = requestAnimationFrame(() => this._updatePlayhead());
    }
  }
}

export default Scheduler;
