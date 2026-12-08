import { INPUT_BUFFER_DURATION } from './Constants.js';

/**
 * Unified Mouse, Touch (Pointer), and Keyboard input manager with edge-triggering
 * and fixed-timestep input buffering.
 */
export class InputManager {
  constructor(canvas, { onPauseToggle, onMuteToggle, onConfirmStart } = {}) {
    this.canvas = canvas;
    this.onPauseToggle = onPauseToggle || null;
    this.onMuteToggle = onMuteToggle || null;
    this.onConfirmStart = onConfirmStart || null;

    this.jumpBufferTimer = 0;
    this.heldKeys = new Set();

    this._onKeyDown = this._onKeyDown.bind(this);
    this._onKeyUp = this._onKeyUp.bind(this);
    this._onPointerDown = this._onPointerDown.bind(this);
    this._onBlur = this._onBlur.bind(this);

    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    window.addEventListener('blur', this._onBlur);
    if (this.canvas) {
      this.canvas.addEventListener('pointerdown', this._onPointerDown);
    }
  }

  bufferJump() {
    this.jumpBufferTimer = INPUT_BUFFER_DURATION;
  }

  consumeJump() {
    if (this.jumpBufferTimer > 0) {
      this.jumpBufferTimer = 0;
      return true;
    }
    return false;
  }

  update(dt) {
    if (this.jumpBufferTimer > 0) {
      this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);
    }
  }

  clearAll() {
    this.jumpBufferTimer = 0;
    this.heldKeys.clear();
  }

  _onKeyDown(event) {
    const code = event.code;

    if (code === 'Space' || code === 'ArrowUp' || code === 'KeyW') {
      event.preventDefault();
      if (event.repeat || this.heldKeys.has(code)) return;
      this.heldKeys.add(code);

      if (this.onConfirmStart && this.onConfirmStart(code)) {
        return;
      }
      this.bufferJump();
      return;
    }

    if (code === 'Enter') {
      if (event.repeat) return;
      if (this.onConfirmStart && this.onConfirmStart(code)) {
        event.preventDefault();
      }
      return;
    }

    if (code === 'Escape' || code === 'KeyP') {
      if (event.repeat) return;
      event.preventDefault();
      if (this.onPauseToggle) this.onPauseToggle();
      return;
    }

    if (code === 'KeyM') {
      if (event.repeat) return;
      event.preventDefault();
      if (this.onMuteToggle) this.onMuteToggle();
    }
  }

  _onKeyUp(event) {
    this.heldKeys.delete(event.code);
  }

  _onPointerDown(event) {
    // Only primary mouse button or touch/pen
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    if (event.target && typeof event.target.closest === 'function' && event.target.closest('button')) {
      return;
    }
    event.preventDefault();
    this.bufferJump();
  }

  _onBlur() {
    this.clearAll();
  }

  destroy() {
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
    window.removeEventListener('blur', this._onBlur);
    if (this.canvas) {
      this.canvas.removeEventListener('pointerdown', this._onPointerDown);
    }
  }
}
