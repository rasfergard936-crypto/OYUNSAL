import { COLORS, WORLD_WIDTH, lerp } from '../core/Constants.js';
import { BaseObstacle } from './BaseObstacle.js';

/**
 * Horizontal scrolling multi-color Bar obstacle (1 or 2 counter-scrolling rows).
 * Uses seamless horizontal wrap-around and swept segment collision.
 */
export class BarObstacle extends BaseObstacle {
  constructor() {
    super('bar');
    this.speed = 110;
    this.offsetX = 0;
    this.prevOffsetX = 0;
    this.segmentWidth = WORLD_WIDTH / 4;
    this.rows = 1;
    this.rowGap = 96;
    this.row2OffsetX = 0;
    this.prevRow2OffsetX = 0;
    this.row2Direction = -1;
    this.row2Colors = [2, 3, 0, 1];
  }

  reset({
    x = WORLD_WIDTH * 0.5,
    y,
    thickness = 18,
    speed = 110,
    direction = 1,
    offsetX = 0,
    colors = null,
    rows = 1,
    rowGap = 96,
    row2OffsetX = 0,
    row2Direction = -1,
    row2Colors = null,
  }) {
    this.initBase({ x, y, angle: 0, angularSpeed: 0, direction, thickness, colors });
    this.speed = speed;
    this.offsetX = offsetX;
    this.prevOffsetX = offsetX;
    this.segmentWidth = WORLD_WIDTH / 4;
    this.rows = rows;
    this.rowGap = rowGap;
    this.row2OffsetX = row2OffsetX;
    this.prevRow2OffsetX = row2OffsetX;
    this.row2Direction = row2Direction;

    if (row2Colors) {
      for (let i = 0; i < 4; i++) {
        this.row2Colors[i] = row2Colors[i];
      }
    } else {
      this.row2Colors[0] = 2;
      this.row2Colors[1] = 3;
      this.row2Colors[2] = 0;
      this.row2Colors[3] = 1;
    }

    this.boundingRadius = (rows > 1 ? rowGap * 0.5 : 0) + thickness * 0.5 + 8;
  }

  savePrevState() {
    super.savePrevState();
    this.prevOffsetX = this.offsetX;
    this.prevRow2OffsetX = this.row2OffsetX;
  }

  update(dt) {
    if (!this.active) return;
    this.savePrevState();
    this.offsetX += this.speed * this.direction * dt;
    if (this.rows > 1) {
      this.row2OffsetX += this.speed * 1.08 * this.row2Direction * dt;
    }
    if (this.hitFlash > 0) {
      this.hitFlash = Math.max(0, this.hitFlash - 6 * dt);
    }
  }

  ensureColor(expectedColor) {
    super.ensureColor(expectedColor);
    if (this.rows > 1) {
      let found = false;
      for (let i = 0; i < 4; i++) {
        if (this.row2Colors[i] === expectedColor) {
          found = true;
          break;
        }
      }
      if (!found) {
        this.row2Colors[0] = expectedColor;
      }
    }
  }

  getRowY(rowIndex) {
    if (this.rows === 1) return this.y;
    return rowIndex === 0 ? this.y + this.rowGap * 0.5 : this.y - this.rowGap * 0.5;
  }

  getTopY() {
    return this.getRowY(this.rows - 1) - this.thickness * 0.5;
  }

  getBottomY() {
    return this.getRowY(0) + this.thickness * 0.5;
  }

  _drawRow(ctx, rowY, offsetX, colors) {
    const wrapped = ((offsetX % WORLD_WIDTH) + WORLD_WIDTH) % WORLD_WIDTH;
    const halfT = this.thickness * 0.5;
    const segW = this.segmentWidth;

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, rowY - halfT - 2, WORLD_WIDTH, this.thickness + 4);
    ctx.clip();

    // Draw two tiled cycles so wrapping is completely seamless across [0, WORLD_WIDTH]
    for (let cycle = -1; cycle <= 1; cycle++) {
      const base = wrapped + cycle * WORLD_WIDTH;
      for (let i = 0; i < 4; i++) {
        const x1 = base + i * segW;
        if (x1 > WORLD_WIDTH || x1 + segW < 0) continue;

        ctx.fillStyle = COLORS[colors[i]];
        ctx.fillRect(x1 + 1, rowY - halfT, segW - 2, this.thickness);

        // Top subtle specular edge
        ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
        ctx.fillRect(x1 + 1, rowY - halfT, segW - 2, 2.5);
      }
    }

    ctx.restore();
  }

  render(ctx, alpha) {
    if (!this.active) return;

    const rOff1 = lerp(this.prevOffsetX, this.offsetX, alpha);
    this._drawRow(ctx, this.getRowY(0), rOff1, this.colors);

    if (this.rows > 1) {
      const rOff2 = lerp(this.prevRow2OffsetX, this.row2OffsetX, alpha);
      this._drawRow(ctx, this.getRowY(1), rOff2, this.row2Colors);
    }
  }
}
