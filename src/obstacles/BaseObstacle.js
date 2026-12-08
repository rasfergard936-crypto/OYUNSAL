import { HITBOX_FORGIVENESS, lerp } from '../core/Constants.js';

/**
 * Abstract base class for all pooled obstacle types.
 * Stores prev/curr transforms for 120Hz alpha interpolation and Swept CCD.
 */
export class BaseObstacle {
  constructor(type) {
    this.type = type;
    this.active = false;
    this.x = 0;
    this.y = 0;
    this.angle = 0;
    this.prevAngle = 0;
    this.angularSpeed = 1.2;
    this.direction = 1;
    this.thickness = 16;
    this.boundingRadius = 100;
    this.colors = [0, 1, 2, 3];
    this.hitFlash = 0;
  }

  initBase({ x, y, angle = 0, angularSpeed = 1.2, direction = 1, thickness = 16, colors = null }) {
    this.active = true;
    this.x = x;
    this.y = y;
    this.angle = angle;
    this.prevAngle = angle;
    this.angularSpeed = angularSpeed;
    this.direction = direction;
    this.thickness = thickness;
    this.hitFlash = 0;

    if (colors) {
      for (let i = 0; i < 4; i++) {
        this.colors[i] = colors[i];
      }
    } else {
      this.colors[0] = 0;
      this.colors[1] = 1;
      this.colors[2] = 2;
      this.colors[3] = 3;
    }
  }

  deactivate() {
    this.active = false;
  }

  savePrevState() {
    this.prevAngle = this.angle;
  }

  update(dt) {
    if (!this.active) return;
    this.savePrevState();
    this.angle += this.angularSpeed * this.direction * dt;
    if (this.hitFlash > 0) {
      this.hitFlash = Math.max(0, this.hitFlash - 6 * dt);
    }
  }

  getInterpolatedAngle(alpha) {
    return lerp(this.prevAngle, this.angle, alpha);
  }

  /**
   * Forgiving collision thickness: 2.5 units narrower than rendered stroke thickness.
   */
  getCollisionThickness() {
    return Math.max(4, this.thickness - HITBOX_FORGIVENESS);
  }

  /**
   * Guarantees the obstacle contains at least one segment matching expectedColor.
   */
  ensureColor(expectedColor) {
    for (let i = 0; i < this.colors.length; i++) {
      if (this.colors[i] === expectedColor) return;
    }
    this.colors[0] = expectedColor;
  }

  hasColor(colorIndex) {
    for (let i = 0; i < this.colors.length; i++) {
      if (this.colors[i] === colorIndex) return true;
    }
    return false;
  }

  getTopY() {
    return this.y - this.boundingRadius;
  }

  getBottomY() {
    return this.y + this.boundingRadius;
  }

  // eslint-disable-next-line no-unused-vars
  render(ctx, alpha) {
    // Implemented by subclasses
  }
}
