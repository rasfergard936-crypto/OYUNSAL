import {
  WORLD_CENTER_X,
  COLORS,
  MAX_ANGULAR_SPEED,
  MAX_BAR_SPEED,
  TWO_PI,
} from '../core/Constants.js';
import { RingObstacle } from '../obstacles/RingObstacle.js';
import { SquareObstacle } from '../obstacles/SquareObstacle.js';
import { CrossObstacle } from '../obstacles/CrossObstacle.js';
import { BarObstacle } from '../obstacles/BarObstacle.js';
import { Star, ColorSwitcher } from './Collectibles.js';

const INITIAL_SPAWN_Y = 330;
const SPAWN_LOOKAHEAD = 760;
const RECYCLE_MARGIN = 150;

/**
 * Manages difficulty-scaled obstacle generation, Object Pooling for zero-GC recycling,
 * and deterministic expectedColor tracking so no impossible obstacle can ever spawn.
 */
export class ObstacleSpawner {
  constructor(rng = Math.random) {
    this.rng = rng;

    // Pre-allocated object pools
    this._pools = {
      ring: [],
      square: [],
      cross: [],
      bar: [],
      star: [],
      switcher: [],
    };

    for (let i = 0; i < 8; i++) this._pools.ring.push(new RingObstacle());
    for (let i = 0; i < 6; i++) this._pools.square.push(new SquareObstacle());
    for (let i = 0; i < 6; i++) this._pools.cross.push(new CrossObstacle());
    for (let i = 0; i < 6; i++) this._pools.bar.push(new BarObstacle());
    for (let i = 0; i < 12; i++) this._pools.star.push(new Star());
    for (let i = 0; i < 12; i++) this._pools.switcher.push(new ColorSwitcher());

    // Active entity lists
    this.obstacles = [];
    this.stars = [];
    this.switchers = [];

    this.expectedColor = 0;
    this.nextSpawnY = INITIAL_SPAWN_Y;
    this.spawnedCount = 0;
    this._lastDirection = 1;
    this._lastCrossSide = 1;
  }

  _acquireObstacle(type) {
    const pool = this._pools[type];
    if (pool.length > 0) {
      return pool.pop();
    }
    if (type === 'ring') return new RingObstacle();
    if (type === 'square') return new SquareObstacle();
    if (type === 'cross') return new CrossObstacle();
    return new BarObstacle();
  }

  _releaseObstacle(obs) {
    obs.deactivate();
    this._pools[obs.type].push(obs);
  }

  _acquireStar() {
    return this._pools.star.length > 0 ? this._pools.star.pop() : new Star();
  }

  _releaseStar(star) {
    star.active = false;
    this._pools.star.push(star);
  }

  _acquireSwitcher() {
    return this._pools.switcher.length > 0 ? this._pools.switcher.pop() : new ColorSwitcher();
  }

  _releaseSwitcher(switcher) {
    switcher.active = false;
    this._pools.switcher.push(switcher);
  }

  reset(initialColorIndex = 0) {
    while (this.obstacles.length > 0) {
      this._releaseObstacle(this.obstacles.pop());
    }
    while (this.stars.length > 0) {
      this._releaseStar(this.stars.pop());
    }
    while (this.switchers.length > 0) {
      this._releaseSwitcher(this.switchers.pop());
    }

    this.expectedColor = initialColorIndex;
    this.nextSpawnY = INITIAL_SPAWN_Y;
    this.spawnedCount = 0;
    this._lastDirection = 1;
    this._lastCrossSide = 1;

    this.fillAhead(0, 0);
  }

  _pickNextDistinctColor(currentColor) {
    const offset = 1 + Math.floor(this.rng() * (COLORS.length - 1));
    return (currentColor + offset) % COLORS.length;
  }

  /**
   * Computes difficulty parameters strictly from score:
   * - Score 0-4: Single rings and horizontal bars (slow rotation, wide spacing)
   * - Score 5-14: Adds squares & offset crosses, higher speed, varied directions
   * - Score 15+: Adds counter-rotating concentric double rings & tighter spacing (speed capped)
   */
  getDifficultyProfile(score) {
    if (score <= 4) {
      const t = score / 4;
      return {
        tier: 1,
        angularSpeed: 1.15 + t * 0.25,
        barSpeed: 96 + t * 22,
        spacing: 390 - t * 18,
      };
    }

    if (score <= 14) {
      const t = (score - 5) / 9;
      return {
        tier: 2,
        angularSpeed: 1.45 + t * 0.45,
        barSpeed: 124 + t * 42,
        spacing: 365 - t * 22,
      };
    }

    const extra = Math.min((score - 15) / 20, 1);
    return {
      tier: 3,
      angularSpeed: Math.min(MAX_ANGULAR_SPEED, 1.9 + extra * 0.35),
      barSpeed: Math.min(MAX_BAR_SPEED, 168 + extra * 27),
      spacing: 338 - extra * 18,
    };
  }

  _chooseObstacleSpec(score) {
    // Guarantee the very first obstacle of every run is an iconic single Ring
    if (this.spawnedCount === 0) {
      return { type: 'ring', variant: 'single' };
    }

    const r = this.rng();

    if (score <= 4) {
      return r < 0.68 ? { type: 'ring', variant: 'single' } : { type: 'bar', variant: 'single' };
    }

    if (score <= 14) {
      if (r < 0.28) return { type: 'ring', variant: 'single' };
      if (r < 0.56) return { type: 'square', variant: 'single' };
      if (r < 0.80) return { type: 'cross', variant: 'offset' };
      return { type: 'bar', variant: score >= 10 ? 'double' : 'single' };
    }

    // Score 15+: Counter-rotating concentric double rings + full mix
    if (r < 0.38) return { type: 'ring', variant: 'double' };
    if (r < 0.60) return { type: 'square', variant: 'single' };
    if (r < 0.80) return { type: 'cross', variant: 'offset' };
    return { type: 'bar', variant: 'double' };
  }

  _spawnNextNode(score) {
    const profile = this.getDifficultyProfile(score);
    const spec = this._chooseObstacleSpec(score);

    // Alternate or vary rotation direction cleanly
    const direction =
      profile.tier === 1
        ? this.spawnedCount % 2 === 0
          ? 1
          : -1
        : this.rng() < 0.65
          ? -this._lastDirection
          : this._lastDirection;
    this._lastDirection = direction;

    const y = this.nextSpawnY;
    const startAngle = this.rng() * TWO_PI;
    let obstacle = null;
    let starY = y;

    if (spec.type === 'ring') {
      obstacle = this._acquireObstacle('ring');
      const isDouble = spec.variant === 'double';
      const outerRadius = isDouble ? 108 : 94 + this.rng() * 8;
      const innerSpeed = Math.min(MAX_ANGULAR_SPEED, profile.angularSpeed * 0.92);

      obstacle.reset({
        x: WORLD_CENTER_X,
        y,
        radius: outerRadius,
        thickness: isDouble ? 16 : 18,
        angle: startAngle,
        angularSpeed: isDouble ? Math.min(MAX_ANGULAR_SPEED, profile.angularSpeed * 0.86) : profile.angularSpeed,
        direction,
        hasInnerRing: isDouble,
        innerRadius: 74,
        innerThickness: 14,
        innerAngle: startAngle + Math.PI * 0.25,
        innerAngularSpeed: innerSpeed,
        innerDirection: -direction,
      });
      starY = y;
    } else if (spec.type === 'square') {
      obstacle = this._acquireObstacle('square');
      obstacle.reset({
        x: WORLD_CENTER_X,
        y,
        size: 168 + this.rng() * 12,
        thickness: 17,
        angle: startAngle,
        angularSpeed: Math.min(MAX_ANGULAR_SPEED, profile.angularSpeed * 0.95),
        direction,
      });
      starY = y;
    } else if (spec.type === 'cross') {
      obstacle = this._acquireObstacle('cross');
      const armLength = 80 + this.rng() * 8;
      this._lastCrossSide = -this._lastCrossSide;
      const offsetX = this._lastCrossSide * (armLength * 0.72);

      obstacle.reset({
        x: WORLD_CENTER_X + offsetX,
        y,
        armLength,
        thickness: 16,
        angle: startAngle,
        angularSpeed: Math.min(MAX_ANGULAR_SPEED, profile.angularSpeed * 1.02),
        direction,
      });
      // Place star safely above the sweeping cross lane along center line
      starY = y - 58;
    } else {
      obstacle = this._acquireObstacle('bar');
      const isDouble = spec.variant === 'double';
      obstacle.reset({
        x: WORLD_CENTER_X,
        y,
        thickness: 18,
        speed: profile.barSpeed,
        direction,
        offsetX: this.rng() * 450,
        rows: isDouble ? 2 : 1,
        rowGap: 108,
        row2OffsetX: this.rng() * 450,
        row2Direction: -direction,
      });
      starY = isDouble ? y : y - 54;
    }

    // Impossible Obstacle Protection: guarantee obstacle contains the ball's expectedColor
    obstacle.ensureColor(this.expectedColor);
    this.obstacles.push(obstacle);

    // Spawn Star reward
    const star = this._acquireStar();
    star.reset(WORLD_CENTER_X, starY);
    this.stars.push(star);

    // Spawn ColorSwitcher between this obstacle and the next, updating expectedColor deterministically
    const spacing = profile.spacing;
    const switcherY = y - spacing * 0.52;
    const nextColor = this._pickNextDistinctColor(this.expectedColor);
    const switcher = this._acquireSwitcher();
    switcher.reset(WORLD_CENTER_X, switcherY, nextColor);
    this.switchers.push(switcher);

    this.expectedColor = nextColor;
    this.nextSpawnY = y - spacing;
    this.spawnedCount++;
  }

  fillAhead(cameraTopY, score) {
    while (this.nextSpawnY > cameraTopY - SPAWN_LOOKAHEAD) {
      this._spawnNextNode(score);
    }
  }

  update(dt) {
    for (let i = 0; i < this.obstacles.length; i++) {
      this.obstacles[i].update(dt);
    }
    for (let i = 0; i < this.stars.length; i++) {
      this.stars[i].update(dt);
    }
    for (let i = 0; i < this.switchers.length; i++) {
      this.switchers[i].update(dt);
    }
  }

  /**
   * Recycles off-screen obstacles, stars, and switchers back into their Object Pools (swap-pop, zero GC).
   */
  recycleBelow(cameraBottomY) {
    const cutoff = cameraBottomY + RECYCLE_MARGIN;

    for (let i = this.obstacles.length - 1; i >= 0; i--) {
      const obs = this.obstacles[i];
      if (!obs.active || obs.getTopY() > cutoff) {
        const last = this.obstacles.pop();
        if (i < this.obstacles.length) this.obstacles[i] = last;
        this._releaseObstacle(obs);
      }
    }

    for (let i = this.stars.length - 1; i >= 0; i--) {
      const star = this.stars[i];
      if (!star.active || star.getTopY() > cutoff) {
        const last = this.stars.pop();
        if (i < this.stars.length) this.stars[i] = last;
        this._releaseStar(star);
      }
    }

    for (let i = this.switchers.length - 1; i >= 0; i--) {
      const sw = this.switchers[i];
      if (!sw.active || sw.getTopY() > cutoff) {
        const last = this.switchers.pop();
        if (i < this.switchers.length) this.switchers[i] = last;
        this._releaseSwitcher(sw);
      }
    }
  }

  render(ctx, alpha) {
    for (let i = 0; i < this.obstacles.length; i++) {
      this.obstacles[i].render(ctx, alpha);
    }
    for (let i = 0; i < this.switchers.length; i++) {
      this.switchers[i].render(ctx, alpha);
    }
    for (let i = 0; i < this.stars.length; i++) {
      this.stars[i].render(ctx, alpha);
    }
  }
}
