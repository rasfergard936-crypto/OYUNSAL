import {
  WORLD_HEIGHT,
  CAMERA_FOLLOW_ANCHOR,
  CAMERA_SMOOTHING,
  CAMERA_DEATH_MARGIN,
  lerp,
} from '../core/Constants.js';

/**
 * One-way upward smooth-following camera with trauma-based screen shake.
 */
export class Camera {
  constructor() {
    this.y = 0;
    this.prevY = 0;
    this.targetY = 0;
    this.trauma = 0;
    this.shakePhase = 0;
    this.shakeX = 0;
    this.shakeY = 0;
  }

  reset() {
    this.y = 0;
    this.prevY = 0;
    this.targetY = 0;
    this.trauma = 0;
    this.shakePhase = 0;
    this.shakeX = 0;
    this.shakeY = 0;
  }

  savePrevState() {
    this.prevY = this.y;
  }

  follow(ballY, dt) {
    this.savePrevState();
    const thresholdY = this.targetY + WORLD_HEIGHT * CAMERA_FOLLOW_ANCHOR;
    if (ballY < thresholdY) {
      const candidateTarget = ballY - WORLD_HEIGHT * CAMERA_FOLLOW_ANCHOR;
      // One-way upward only: targetY never increases
      if (candidateTarget < this.targetY) {
        this.targetY = candidateTarget;
      }
    }

    const factor = 1 - Math.exp(-CAMERA_SMOOTHING * dt);
    this.y += (this.targetY - this.y) * factor;
    // Clamp to guarantee never drifting downward due to floating-point noise
    if (this.y > this.prevY) {
      this.y = this.prevY;
    }
  }

  addTrauma(amount) {
    this.trauma = Math.min(1, this.trauma + amount);
  }

  updateShake(realDt) {
    if (this.trauma <= 0) {
      this.shakeX = 0;
      this.shakeY = 0;
      return;
    }

    this.trauma = Math.max(0, this.trauma - 2.3 * realDt);
    this.shakePhase += realDt * 68;
    const magnitude = this.trauma * this.trauma * 15;
    this.shakeX = Math.sin(this.shakePhase * 1.3) * magnitude;
    this.shakeY = Math.cos(this.shakePhase * 1.7) * magnitude;
  }

  getRenderY(alpha) {
    return lerp(this.prevY, this.y, alpha) + this.shakeY;
  }

  getRenderX() {
    return this.shakeX;
  }

  getBottomBound() {
    return this.y + WORLD_HEIGHT;
  }

  getTopBound() {
    return this.y;
  }

  getDeathY() {
    return this.y + WORLD_HEIGHT + CAMERA_DEATH_MARGIN;
  }
}
