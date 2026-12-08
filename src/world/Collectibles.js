import {
  COLORS,
  STAR_COLOR,
  STAR_CORE_COLOR,
  TWO_PI,
  HALF_PI,
  lerp,
} from '../core/Constants.js';

/**
 * Pooled Star collectible awarding +1 score.
 */
export class Star {
  constructor() {
    this.active = false;
    this.collected = false;
    this.x = 0;
    this.y = 0;
    this.radius = 15;
    this.angle = 0;
    this.prevAngle = 0;
    this.pulseTime = 0;
  }

  reset(x, y) {
    this.active = true;
    this.collected = false;
    this.x = x;
    this.y = y;
    this.angle = 0;
    this.prevAngle = 0;
    this.pulseTime = 0;
  }

  update(dt) {
    if (!this.active) return;
    this.prevAngle = this.angle;
    this.angle += 1.45 * dt;
    this.pulseTime += dt;
  }

  collect() {
    if (!this.active || this.collected) return false;
    this.collected = true;
    this.active = false;
    return true;
  }

  getTopY() {
    return this.y - this.radius;
  }

  render(ctx, alpha) {
    if (!this.active) return;

    const renderAngle = lerp(this.prevAngle, this.angle, alpha);
    const pulse = 1 + Math.sin(this.pulseTime * 5.2) * 0.08;
    const outerR = this.radius * pulse;
    const innerR = outerR * 0.46;

    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(renderAngle);

    // Subtle warm glow halo
    ctx.globalAlpha = 0.22;
    ctx.fillStyle = STAR_COLOR;
    ctx.beginPath();
    ctx.arc(0, 0, outerR * 1.18, 0, TWO_PI);
    ctx.fill();
    ctx.globalAlpha = 1;

    // 5-pointed star polygon
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? outerR : innerR;
      const a = (i * Math.PI) / 5 - HALF_PI;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = STAR_COLOR;
    ctx.fill();

    // Inner bright star core
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = (i % 2 === 0 ? outerR : innerR) * 0.52;
      const a = (i * Math.PI) / 5 - HALF_PI;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = STAR_CORE_COLOR;
    ctx.fill();

    ctx.restore();
  }
}

/**
 * Pooled ColorSwitcher orb that transitions the ball to one of the 3 remaining colors
 * and immediately marks consumed = true to prevent double-triggering.
 */
export class ColorSwitcher {
  constructor() {
    this.active = false;
    this.consumed = false;
    this.x = 0;
    this.y = 0;
    this.radius = 16;
    this.angle = 0;
    this.prevAngle = 0;
    this.targetColor = null;
  }

  reset(x, y, targetColor = null) {
    this.active = true;
    this.consumed = false;
    this.x = x;
    this.y = y;
    this.angle = 0;
    this.prevAngle = 0;
    this.targetColor = targetColor;
  }

  update(dt) {
    if (!this.active) return;
    this.prevAngle = this.angle;
    this.angle += 2.35 * dt;
  }

  /**
   * Consumes the switcher immediately and returns the new color index (guaranteed !== ball.colorIndex).
   */
  trigger(ball, rng = Math.random) {
    if (!this.active || this.consumed) return -1;

    // Immediate consumption prevents double-triggering on consecutive substeps
    this.consumed = true;
    this.active = false;

    const current = ball.colorIndex;
    let nextColor = this.targetColor;

    if (nextColor === null || nextColor === current || nextColor < 0 || nextColor >= COLORS.length) {
      // Strictly select from the 3 colors excluding current
      const offset = 1 + Math.floor(rng() * (COLORS.length - 1));
      nextColor = (current + offset) % COLORS.length;
    }

    ball.setColor(nextColor);
    return nextColor;
  }

  getTopY() {
    return this.y - this.radius;
  }

  render(ctx, alpha) {
    if (!this.active) return;

    const renderAngle = lerp(this.prevAngle, this.angle, alpha);

    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(renderAngle);

    // Outer subtle rim ring
    ctx.strokeStyle = 'rgba(245, 247, 255, 0.25)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, this.radius + 2.5, 0, TWO_PI);
    ctx.stroke();

    // 4 chromatic pie quadrants
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = COLORS[i];
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, this.radius, i * HALF_PI, (i + 1) * HALF_PI);
      ctx.closePath();
      ctx.fill();
    }

    // Dark center core dot for clean contrast
    ctx.fillStyle = '#0F0F1A';
    ctx.beginPath();
    ctx.arc(0, 0, 4.2, 0, TWO_PI);
    ctx.fill();

    ctx.restore();
  }
}
