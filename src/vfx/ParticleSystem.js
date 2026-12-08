import { COLORS, STAR_COLOR, TWO_PI } from '../core/Constants.js';

const PARTICLE_POOL_SIZE = 220;
const RING_POOL_SIZE = 16;
const POPUP_POOL_SIZE = 12;

/**
 * Zero-GC Object Pool based particle, shockwave ring, and floating score popup VFX system.
 */
export class ParticleSystem {
  constructor() {
    this.particles = new Array(PARTICLE_POOL_SIZE);
    for (let i = 0; i < PARTICLE_POOL_SIZE; i++) {
      this.particles[i] = {
        active: false,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        size: 4,
        color: '#FFFFFF',
        life: 0,
        maxLife: 1,
        gravity: 0,
        drag: 0.98,
        shape: 0, // 0 = circle, 1 = diamond/shard
        rotation: 0,
        vRot: 0,
      };
    }

    this.rings = new Array(RING_POOL_SIZE);
    for (let i = 0; i < RING_POOL_SIZE; i++) {
      this.rings[i] = {
        active: false,
        x: 0,
        y: 0,
        radius: 10,
        maxRadius: 80,
        color: '#FFFFFF',
        life: 0,
        maxLife: 0.35,
        lineWidth: 3,
      };
    }

    this.popups = new Array(POPUP_POOL_SIZE);
    for (let i = 0; i < POPUP_POOL_SIZE; i++) {
      this.popups[i] = {
        active: false,
        x: 0,
        y: 0,
        vy: -55,
        text: '+1',
        color: STAR_COLOR,
        life: 0,
        maxLife: 0.72,
      };
    }

    this._particleCursor = 0;
    this._ringCursor = 0;
    this._popupCursor = 0;
  }

  clear() {
    for (let i = 0; i < PARTICLE_POOL_SIZE; i++) {
      this.particles[i].active = false;
    }
    for (let i = 0; i < RING_POOL_SIZE; i++) {
      this.rings[i].active = false;
    }
    for (let i = 0; i < POPUP_POOL_SIZE; i++) {
      this.popups[i].active = false;
    }
  }

  _acquireParticle() {
    for (let i = 0; i < PARTICLE_POOL_SIZE; i++) {
      const idx = (this._particleCursor + i) % PARTICLE_POOL_SIZE;
      if (!this.particles[idx].active) {
        this._particleCursor = (idx + 1) % PARTICLE_POOL_SIZE;
        return this.particles[idx];
      }
    }
    // Overwrite oldest slot if pool is completely saturated (never allocates)
    const slot = this.particles[this._particleCursor];
    this._particleCursor = (this._particleCursor + 1) % PARTICLE_POOL_SIZE;
    return slot;
  }

  _acquireRing() {
    for (let i = 0; i < RING_POOL_SIZE; i++) {
      const idx = (this._ringCursor + i) % RING_POOL_SIZE;
      if (!this.rings[idx].active) {
        this._ringCursor = (idx + 1) % RING_POOL_SIZE;
        return this.rings[idx];
      }
    }
    const slot = this.rings[this._ringCursor];
    this._ringCursor = (this._ringCursor + 1) % RING_POOL_SIZE;
    return slot;
  }

  _acquirePopup() {
    for (let i = 0; i < POPUP_POOL_SIZE; i++) {
      const idx = (this._popupCursor + i) % POPUP_POOL_SIZE;
      if (!this.popups[idx].active) {
        this._popupCursor = (idx + 1) % POPUP_POOL_SIZE;
        return this.popups[idx];
      }
    }
    const slot = this.popups[this._popupCursor];
    this._popupCursor = (this._popupCursor + 1) % POPUP_POOL_SIZE;
    return slot;
  }

  emitJump(x, y, colorHex) {
    for (let i = 0; i < 6; i++) {
      const p = this._acquireParticle();
      const spread = (Math.random() - 0.5) * 1.15;
      const speed = 60 + Math.random() * 90;
      p.active = true;
      p.x = x + (Math.random() - 0.5) * 8;
      p.y = y + 8;
      p.vx = Math.sin(spread) * speed;
      p.vy = Math.abs(Math.cos(spread)) * speed * 0.7 + 45;
      p.size = 2.5 + Math.random() * 2.5;
      p.color = colorHex;
      p.life = 0;
      p.maxLife = 0.24 + Math.random() * 0.14;
      p.gravity = 260;
      p.drag = 0.94;
      p.shape = 0;
      p.rotation = 0;
      p.vRot = 0;
    }
  }

  emitStarCollect(x, y) {
    for (let i = 0; i < 16; i++) {
      const p = this._acquireParticle();
      const angle = (i / 16) * TWO_PI + (Math.random() - 0.5) * 0.25;
      const speed = 110 + Math.random() * 145;
      p.active = true;
      p.x = x;
      p.y = y;
      p.vx = Math.cos(angle) * speed;
      p.vy = Math.sin(angle) * speed;
      p.size = 3 + Math.random() * 3.5;
      p.color = i % 3 === 0 ? '#FFF7CC' : STAR_COLOR;
      p.life = 0;
      p.maxLife = 0.42 + Math.random() * 0.22;
      p.gravity = 280;
      p.drag = 0.93;
      p.shape = 1;
      p.rotation = angle;
      p.vRot = (Math.random() - 0.5) * 9;
    }

    const ring = this._acquireRing();
    ring.active = true;
    ring.x = x;
    ring.y = y;
    ring.radius = 12;
    ring.maxRadius = 64;
    ring.color = STAR_COLOR;
    ring.life = 0;
    ring.maxLife = 0.34;
    ring.lineWidth = 3;

    const pop = this._acquirePopup();
    pop.active = true;
    pop.x = x;
    pop.y = y - 8;
    pop.vy = -64;
    pop.text = '+1';
    pop.color = STAR_COLOR;
    pop.life = 0;
    pop.maxLife = 0.72;
  }

  emitColorSwitch(x, y, newColorHex) {
    for (let i = 0; i < 18; i++) {
      const p = this._acquireParticle();
      const angle = (i / 18) * TWO_PI;
      const speed = 120 + Math.random() * 130;
      p.active = true;
      p.x = x;
      p.y = y;
      p.vx = Math.cos(angle) * speed;
      p.vy = Math.sin(angle) * speed;
      p.size = 3 + Math.random() * 2.5;
      p.color = i % 2 === 0 ? newColorHex : COLORS[i % 4];
      p.life = 0;
      p.maxLife = 0.36 + Math.random() * 0.16;
      p.gravity = 160;
      p.drag = 0.92;
      p.shape = 0;
      p.rotation = 0;
      p.vRot = 0;
    }

    const ring = this._acquireRing();
    ring.active = true;
    ring.x = x;
    ring.y = y;
    ring.radius = 14;
    ring.maxRadius = 72;
    ring.color = newColorHex;
    ring.life = 0;
    ring.maxLife = 0.32;
    ring.lineWidth = 3.5;
  }

  emitExplosion(x, y, ballColorHex) {
    for (let i = 0; i < 42; i++) {
      const p = this._acquireParticle();
      const angle = Math.random() * TWO_PI;
      const speed = 90 + Math.random() * 340;
      p.active = true;
      p.x = x;
      p.y = y;
      p.vx = Math.cos(angle) * speed;
      p.vy = Math.sin(angle) * speed - 40;
      p.size = 3.5 + Math.random() * 5.2;
      if (i < 22) {
        p.color = ballColorHex;
      } else if (i < 32) {
        p.color = COLORS[i % 4];
      } else {
        p.color = '#F5F7FF';
      }
      p.life = 0;
      p.maxLife = 0.52 + Math.random() * 0.42;
      p.gravity = 520;
      p.drag = 0.96;
      p.shape = i % 2;
      p.rotation = Math.random() * TWO_PI;
      p.vRot = (Math.random() - 0.5) * 14;
    }

    const ring1 = this._acquireRing();
    ring1.active = true;
    ring1.x = x;
    ring1.y = y;
    ring1.radius = 10;
    ring1.maxRadius = 110;
    ring1.color = ballColorHex;
    ring1.life = 0;
    ring1.maxLife = 0.42;
    ring1.lineWidth = 4;

    const ring2 = this._acquireRing();
    ring2.active = true;
    ring2.x = x;
    ring2.y = y;
    ring2.radius = 6;
    ring2.maxRadius = 70;
    ring2.color = '#F5F7FF';
    ring2.life = 0;
    ring2.maxLife = 0.28;
    ring2.lineWidth = 2.5;
  }

  update(dt) {
    const dragPow = dt * 60;

    for (let i = 0; i < PARTICLE_POOL_SIZE; i++) {
      const p = this.particles[i];
      if (!p.active) continue;

      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        continue;
      }

      const d = Math.pow(p.drag, dragPow);
      p.vx *= d;
      p.vy = p.vy * d + p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rotation += p.vRot * dt;
    }

    for (let i = 0; i < RING_POOL_SIZE; i++) {
      const r = this.rings[i];
      if (!r.active) continue;

      r.life += dt;
      if (r.life >= r.maxLife) {
        r.active = false;
      }
    }

    for (let i = 0; i < POPUP_POOL_SIZE; i++) {
      const pop = this.popups[i];
      if (!pop.active) continue;

      pop.life += dt;
      if (pop.life >= pop.maxLife) {
        pop.active = false;
        continue;
      }
      pop.y += pop.vy * dt;
      pop.vy *= Math.pow(0.95, dragPow);
    }
  }

  render(ctx) {
    // 1. Shockwave rings
    for (let i = 0; i < RING_POOL_SIZE; i++) {
      const r = this.rings[i];
      if (!r.active) continue;

      const t = r.life / r.maxLife;
      const eased = 1 - Math.pow(1 - t, 3);
      const radius = r.radius + (r.maxRadius - r.radius) * eased;

      ctx.globalAlpha = (1 - t) * 0.85;
      ctx.strokeStyle = r.color;
      ctx.lineWidth = Math.max(0.5, r.lineWidth * (1 - t * 0.7));
      ctx.beginPath();
      ctx.arc(r.x, r.y, radius, 0, TWO_PI);
      ctx.stroke();
    }

    // 2. Pooled particles
    for (let i = 0; i < PARTICLE_POOL_SIZE; i++) {
      const p = this.particles[i];
      if (!p.active) continue;

      const t = p.life / p.maxLife;
      const alpha = 1 - t * t;
      const size = p.size * (1 - t * 0.45);
      if (size <= 0.2) continue;

      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;

      if (p.shape === 0) {
        ctx.beginPath();
        ctx.arc(p.x, p.y, size, 0, TWO_PI);
        ctx.fill();
      } else {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.beginPath();
        ctx.moveTo(0, -size * 1.25);
        ctx.lineTo(size * 0.85, 0);
        ctx.lineTo(0, size * 1.25);
        ctx.lineTo(-size * 0.85, 0);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }

    // 3. Floating score popups
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = "800 18px 'Avenir Next', 'Segoe UI', system-ui, sans-serif";
    for (let i = 0; i < POPUP_POOL_SIZE; i++) {
      const pop = this.popups[i];
      if (!pop.active) continue;

      const t = pop.life / pop.maxLife;
      ctx.globalAlpha = 1 - t * t;
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, pop.x, pop.y);
    }

    ctx.globalAlpha = 1;
  }
}
