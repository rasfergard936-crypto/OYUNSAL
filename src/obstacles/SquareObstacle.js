import { COLORS, lerp } from '../core/Constants.js';
import { BaseObstacle } from './BaseObstacle.js';

/**
 * Rotating 4-sided Square obstacle.
 * Collision uses swept point-to-segment capsule tests against each side.
 */
export class SquareObstacle extends BaseObstacle {
  constructor() {
    super('square');
    this.size = 172;
  }

  reset({
    x,
    y,
    size = 172,
    thickness = 17,
    angle = 0,
    angularSpeed = 1.45,
    direction = 1,
    colors = null,
  }) {
    this.initBase({ x, y, angle, angularSpeed, direction, thickness, colors });
    this.size = size;
    // Half diagonal + half stroke thickness
    this.boundingRadius = size * Math.SQRT1_2 + thickness * 0.5 + 4;
  }

  render(ctx, alpha) {
    if (!this.active) return;

    const renderAngle = lerp(this.prevAngle, this.angle, alpha);
    const half = this.size * 0.5;

    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(renderAngle);
    ctx.lineWidth = this.thickness;
    ctx.lineCap = 'round';

    // Top side (0): (-half, -half) -> (half, -half)
    ctx.strokeStyle = COLORS[this.colors[0]];
    ctx.beginPath();
    ctx.moveTo(-half, -half);
    ctx.lineTo(half, -half);
    ctx.stroke();

    // Right side (1): (half, -half) -> (half, half)
    ctx.strokeStyle = COLORS[this.colors[1]];
    ctx.beginPath();
    ctx.moveTo(half, -half);
    ctx.lineTo(half, half);
    ctx.stroke();

    // Bottom side (2): (half, half) -> (-half, half)
    ctx.strokeStyle = COLORS[this.colors[2]];
    ctx.beginPath();
    ctx.moveTo(half, half);
    ctx.lineTo(-half, half);
    ctx.stroke();

    // Left side (3): (-half, half) -> (-half, -half)
    ctx.strokeStyle = COLORS[this.colors[3]];
    ctx.beginPath();
    ctx.moveTo(-half, half);
    ctx.lineTo(-half, -half);
    ctx.stroke();

    // Subtle crisp corner joints (zero GC)
    ctx.fillStyle = '#0F0F1A';
    ctx.beginPath();
    ctx.arc(-half, -half, 3.2, 0, Math.PI * 2);
    ctx.arc(half, -half, 3.2, 0, Math.PI * 2);
    ctx.arc(half, half, 3.2, 0, Math.PI * 2);
    ctx.arc(-half, half, 3.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }
}
