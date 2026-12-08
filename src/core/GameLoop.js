import { FIXED_DT, MAX_FRAME_TIME } from './Constants.js';

/**
 * Fixed-timestep (120Hz) game loop with clamped frameTime and render alpha interpolation.
 */
export class GameLoop {
  constructor({ onFixedUpdate, onRender }) {
    this.onFixedUpdate = onFixedUpdate;
    this.onRender = onRender;
    this.running = false;
    this.rafId = 0;
    this.lastTimestamp = 0;
    this.accumulator = 0;
    this._tick = this._tick.bind(this);
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.lastTimestamp = 0;
    this.accumulator = 0;
    this.rafId = requestAnimationFrame(this._tick);
  }

  stop() {
    this.running = false;
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    }
  }

  resetClock() {
    this.lastTimestamp = 0;
    this.accumulator = 0;
  }

  _tick(timestamp) {
    if (!this.running) return;

    if (this.lastTimestamp === 0) {
      this.lastTimestamp = timestamp;
    }

    let frameTime = (timestamp - this.lastTimestamp) * 0.001;
    this.lastTimestamp = timestamp;

    if (frameTime < 0) frameTime = 0;
    if (frameTime > MAX_FRAME_TIME) frameTime = MAX_FRAME_TIME;

    this.accumulator += frameTime;

    while (this.accumulator >= FIXED_DT) {
      this.onFixedUpdate(FIXED_DT);
      this.accumulator -= FIXED_DT;
    }

    const alpha = this.accumulator / FIXED_DT;
    this.onRender(alpha, frameTime);

    this.rafId = requestAnimationFrame(this._tick);
  }
}
