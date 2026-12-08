import {
  WORLD_CENTER_X,
  BALL_START_Y,
  BALL_RADIUS,
  COLORS,
  GRAVITY,
  JUMP_VELOCITY,
  MAX_FALL_SPEED,
  READY_BOB_AMPLITUDE,
  READY_BOB_FREQUENCY,
  TWO_PI,
  lerp,
} from '../core/Constants.js';

const TRAIL_CAPACITY = 16;

/**
 * Player ball entity with fixed-step physics, zero-GC ring-buffer trail,
 * squash-and-stretch, and render interpolation.
 */
export class Ball {
  constructor() {
    this.x = WORLD_CENTER_X;
    this.y = BALL_START_Y;
    this.prevX = WORLD_CENTER_X;
    this.prevY = BALL_START_Y;
    this.vy = 0;
    this.radius = BALL_RADIUS;
    this.colorIndex = 0;
    this.alive = true;
    this.visible = true;

    this.scaleX = 1;
    this.scaleY = 1;
    this.readyTime = 0;
    this.colorFlash = 0;

    // Pre-allocated zero-GC ring buffer for motion trail
    this._trail = new Array(TRAIL_CAPACITY);
    for (let i = 0; i < TRAIL_CAPACITY; i++) {
      this._trail[i] = { x: 0, y: 0, colorIndex: 0, active: false };
    }
    this._trailHead = 0;
    this._trailTick = 0;
  }

  reset(initialColorIndex = 0) {
    this.x = WORLD_CENTER_X;
    this.y = BALL_START_Y;
    this.prevX = WORLD_CENTER_X;
    this.prevY = BALL_START_Y;
    this.vy = 0;
    this.colorIndex = initialColorIndex;
    this.alive = true;
    this.visible = true;
    this.scaleX = 1;
    this.scaleY = 1;
    this.readyTime = 0;
    this.colorFlash = 0;
    this._trailHead = 0;
    this._trailTick = 0;

    for (let i = 0; i < TRAIL_CAPACITY; i++) {
      this._trail[i].active = false;
    }
  }

  savePrevState() {
    this.prevX = this.x;
    this.prevY = this.y;
  }

  jump() {
    this.vy = JUMP_VELOCITY;
    this.scaleX = 0.78;
    this.scaleY = 1.24;
  }

  setColor(newColorIndex) {
    this.colorIndex = newColorIndex;
    this.colorFlash = 1.0;
  }

  _recordTrail() {
    this._trailTick++;
    if (this._trailTick % 2 !== 0) return;

    const slot = this._trail[this._trailHead];
    slot.x = this.x;
    slot.y = this.y;
    slot.colorIndex = this.colorIndex;
    slot.active = true;
    this._trailHead = (this._trailHead + 1) % TRAIL_CAPACITY;
  }

  updateReady(dt) {
    this.savePrevState();
    this.readyTime += dt;
    this.y = BALL_START_Y + Math.sin(this.readyTime * READY_BOB_FREQUENCY) * READY_BOB_AMPLITUDE;
    this.vy = 0;
    this._dampVisuals(dt);
  }

  updatePhysics(dt) {
    this.savePrevState();

    this.vy += GRAVITY * dt;
    if (this.vy > MAX_FALL_SPEED) {
      this.vy = MAX_FALL_SPEED;
    }
    this.y += this.vy * dt;

    this._recordTrail();
    this._dampVisuals(dt);
  }

  _dampVisuals(dt) {
    const damp = 1 - Math.exp(-16 * dt);
    this.scaleX += (1 - this.scaleX) * damp;
    this.scaleY += (1 - this.scaleY) * damp;
    if (this.colorFlash > 0) {
      this.colorFlash = Math.max(0, this.colorFlash - 3.6 * dt);
    }
  }

  getColorHex() {
    return COLORS[this.colorIndex];
  }

  render(ctx, alpha) {
    if (!this.visible) return;

    const renderX = lerp(this.prevX, this.x, alpha);
    const renderY = lerp(this.prevY, this.y, alpha);

    // Draw pooled trail from oldest to newest
    for (let i = 0; i < TRAIL_CAPACITY; i++) {
      const idx = (this._trailHead + i) % TRAIL_CAPACITY;
      const slot = this._trail[idx];
      if (!slot.active) continue;

      const t = (i + 1) / TRAIL_CAPACITY;
      const trailRadius = this.radius * (0.28 + 0.56 * t);
      ctx.globalAlpha = t * 0.28;
      ctx.fillStyle = COLORS[slot.colorIndex];
      ctx.beginPath();
      ctx.arc(slot.x, slot.y, trailRadius, 0, TWO_PI);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    const colorHex = COLORS[this.colorIndex];

    ctx.save();
    ctx.translate(renderX, renderY);

    // Expanding chromatic pulse ring after color switch
    if (this.colorFlash > 0) {
      const ringScale = 1 + (1 - this.colorFlash) * 1.45;
      ctx.globalAlpha = this.colorFlash * 0.7;
      ctx.strokeStyle = colorHex;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, this.radius * ringScale, 0, TWO_PI);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    ctx.scale(this.scaleX, this.scaleY);

    // Subtle soft ambient outer halo
    ctx.globalAlpha = 0.22;
    ctx.fillStyle = colorHex;
    ctx.beginPath();
    ctx.arc(0, 0, this.radius + 5, 0, TWO_PI);
    ctx.fill();
    ctx.globalAlpha = 1;

    // Main ball body
    ctx.fillStyle = colorHex;
    ctx.beginPath();
    ctx.arc(0, 0, this.radius, 0, TWO_PI);
    ctx.fill();

    // Crisp specular highlight for depth
    ctx.fillStyle = 'rgba(255, 255, 255, 0.42)';
    ctx.beginPath();
    ctx.arc(-this.radius * 0.28, -this.radius * 0.28, this.radius * 0.32, 0, TWO_PI);
    ctx.fill();

    ctx.restore();
  }
}
