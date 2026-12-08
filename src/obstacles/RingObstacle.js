import { COLORS, HALF_PI, lerp } from '../core/Constants.js';
import { BaseObstacle } from './BaseObstacle.js';

/**
 * Single 4-color Ring obstacle or Counter-Rotating Concentric Double Ring (Score 15+).
 */
export class RingObstacle extends BaseObstacle {
  constructor() {
    super('ring');
    this.radius = 96;
    this.hasInnerRing = false;
    this.innerRadius = 68;
    this.innerThickness = 14;
    this.innerAngle = 0;
    this.prevInnerAngle = 0;
    this.innerAngularSpeed = 1.4;
    this.innerDirection = -1;
    this.innerColors = [0, 1, 2, 3];
  }

  reset({
    x,
    y,
    radius = 96,
    thickness = 18,
    angle = 0,
    angularSpeed = 1.25,
    direction = 1,
    colors = null,
    hasInnerRing = false,
    innerRadius = 70,
    innerThickness = 15,
    innerAngle = 0,
    innerAngularSpeed = 1.45,
    innerDirection = -1,
    innerColors = null,
  }) {
    this.initBase({ x, y, angle, angularSpeed, direction, thickness, colors });
    this.radius = radius;
    this.hasInnerRing = hasInnerRing;
    this.innerRadius = innerRadius;
    this.innerThickness = innerThickness;
    this.innerAngle = innerAngle;
    this.prevInnerAngle = innerAngle;
    this.innerAngularSpeed = innerAngularSpeed;
    this.innerDirection = innerDirection;

    if (innerColors) {
      for (let i = 0; i < 4; i++) {
        this.innerColors[i] = innerColors[i];
      }
    } else {
      this.innerColors[0] = 0;
      this.innerColors[1] = 1;
      this.innerColors[2] = 2;
      this.innerColors[3] = 3;
    }

    this.boundingRadius = this.radius + this.thickness * 0.5 + 4;
  }

  savePrevState() {
    super.savePrevState();
    this.prevInnerAngle = this.innerAngle;
  }

  update(dt) {
    if (!this.active) return;
    super.update(dt);
    if (this.hasInnerRing) {
      this.innerAngle += this.innerAngularSpeed * this.innerDirection * dt;
    }
  }

  ensureColor(expectedColor) {
    super.ensureColor(expectedColor);
    if (this.hasInnerRing) {
      let found = false;
      for (let i = 0; i < 4; i++) {
        if (this.innerColors[i] === expectedColor) {
          found = true;
          break;
        }
      }
      if (!found) {
        this.innerColors[0] = expectedColor;
      }
    }
  }

  getInnerCollisionThickness() {
    return Math.max(4, this.innerThickness - 2.5);
  }

  _drawRing(ctx, radius, thickness, angle, colors) {
    ctx.save();
    ctx.rotate(angle);
    ctx.lineCap = 'butt';
    ctx.lineWidth = thickness;

    for (let i = 0; i < 4; i++) {
      const start = i * HALF_PI;
      const end = (i + 1) * HALF_PI;

      // Subtle dark separation hairline for crisp visual segmentation
      ctx.strokeStyle = COLORS[colors[i]];
      ctx.beginPath();
      ctx.arc(0, 0, radius, start, end);
      ctx.stroke();
    }

    // Crisp subtle specular inner rim
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, radius - thickness * 0.5 + 1.5, 0, HALF_PI * 4);
    ctx.stroke();

    ctx.restore();
  }

  render(ctx, alpha) {
    if (!this.active) return;

    const renderAngle = lerp(this.prevAngle, this.angle, alpha);

    ctx.save();
    ctx.translate(this.x, this.y);
    this._drawRing(ctx, this.radius, this.thickness, renderAngle, this.colors);

    if (this.hasInnerRing) {
      const renderInnerAngle = lerp(this.prevInnerAngle, this.innerAngle, alpha);
      this._drawRing(ctx, this.innerRadius, this.innerThickness, renderInnerAngle, this.innerColors);
    }

    ctx.restore();
  }
}
