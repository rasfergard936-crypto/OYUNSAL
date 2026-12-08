import { COLORS, HALF_PI, TWO_PI, lerp } from '../core/Constants.js';
import { BaseObstacle } from './BaseObstacle.js';

/**
 * Offset rotating 4-arm Cross (propeller) obstacle.
 * Positioned horizontally off-center so the ball flies cleanly through the sweeping arm lane.
 */
export class CrossObstacle extends BaseObstacle {
  constructor() {
    super('cross');
    this.armLength = 84;
    this.hubRadius = 9;
  }

  reset({
    x,
    y,
    armLength = 84,
    thickness = 16,
    angle = 0,
    angularSpeed = 1.65,
    direction = 1,
    colors = null,
  }) {
    this.initBase({ x, y, angle, angularSpeed, direction, thickness, colors });
    this.armLength = armLength;
    this.hubRadius = Math.max(7, thickness * 0.52);
    this.boundingRadius = armLength + thickness * 0.5 + 4;
  }

  render(ctx, alpha) {
    if (!this.active) return;

    const renderAngle = lerp(this.prevAngle, this.angle, alpha);

    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(renderAngle);
    ctx.lineWidth = this.thickness;
    ctx.lineCap = 'round';

    for (let i = 0; i < 4; i++) {
      const a = i * HALF_PI;
      const cos = Math.cos(a);
      const sin = Math.sin(a);
      ctx.strokeStyle = COLORS[this.colors[i]];
      ctx.beginPath();
      ctx.moveTo(cos * this.hubRadius, sin * this.hubRadius);
      ctx.lineTo(cos * this.armLength, sin * this.armLength);
      ctx.stroke();
    }

    // Neutral structural hub cap at the pivot
    ctx.fillStyle = '#1D1D33';
    ctx.beginPath();
    ctx.arc(0, 0, this.hubRadius + 1.5, 0, TWO_PI);
    ctx.fill();

    ctx.strokeStyle = 'rgba(245, 247, 255, 0.25)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, this.hubRadius * 0.55, 0, TWO_PI);
    ctx.stroke();

    ctx.restore();
  }
}
