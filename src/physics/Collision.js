import {
  WORLD_WIDTH,
  HALF_PI,
  normalizeAngle,
  lerp,
} from '../core/Constants.js';

const RING_SEAM_GRACE_RAD = 0.045;

/**
 * Exact squared distance from point P(px, py) to line segment AB(ax, ay -> bx, by).
 * Zero allocations.
 */
export function pointToSegmentDistSq(px, py, ax, ay, bx, by) {
  const abx = bx - ax;
  const aby = by - ay;
  const apx = px - ax;
  const apy = py - ay;
  const abLenSq = abx * abx + aby * aby;

  let t = abLenSq > 1e-8 ? (apx * abx + apy * aby) / abLenSq : 0;
  if (t < 0) t = 0;
  else if (t > 1) t = 1;

  const cx = ax + abx * t;
  const cy = ay + aby * t;
  const dx = px - cx;
  const dy = py - cy;
  return dx * dx + dy * dy;
}

/**
 * Swept circle trigger test (Star & ColorSwitcher) using the ball's swept path segment prev -> curr.
 */
export function checkBallVsCircle(ball, cx, cy, targetRadius) {
  const combinedR = ball.radius + targetRadius;
  const distSq = pointToSegmentDistSq(cx, cy, ball.prevX, ball.prevY, ball.x, ball.y);
  return distSq <= combinedR * combinedR;
}

function testSingleRing(bx, by, ballRadius, ballColor, ox, oy, radius, colThickness, ringAngle, colors) {
  const dx = bx - ox;
  const dy = by - oy;
  const dist = Math.hypot(dx, dy);
  const hitBand = colThickness * 0.5 + ballRadius;

  if (Math.abs(dist - radius) >= hitBand) return false;
  if (dist < 1e-5) return false;

  const localAngle = normalizeAngle(Math.atan2(dy, dx) - ringAngle);
  const segIndex = Math.floor(localAngle / HALF_PI) & 3;

  if (colors[segIndex] === ballColor) {
    return false;
  }

  // Fair angular seam grace when grazing a boundary adjacent to the ball's own color
  const posInSeg = localAngle - segIndex * HALF_PI;
  if (posInSeg < RING_SEAM_GRACE_RAD && colors[(segIndex + 3) & 3] === ballColor) {
    return false;
  }
  if (HALF_PI - posInSeg < RING_SEAM_GRACE_RAD && colors[(segIndex + 1) & 3] === ballColor) {
    return false;
  }

  return true;
}

function testRingObstacleAt(bx, by, ballRadius, ballColor, obs, t) {
  const outerAngle = lerp(obs.prevAngle, obs.angle, t);
  if (
    testSingleRing(
      bx,
      by,
      ballRadius,
      ballColor,
      obs.x,
      obs.y,
      obs.radius,
      obs.getCollisionThickness(),
      outerAngle,
      obs.colors
    )
  ) {
    return true;
  }

  if (obs.hasInnerRing) {
    const innerAngle = lerp(obs.prevInnerAngle, obs.innerAngle, t);
    if (
      testSingleRing(
        bx,
        by,
        ballRadius,
        ballColor,
        obs.x,
        obs.y,
        obs.innerRadius,
        obs.getInnerCollisionThickness(),
        innerAngle,
        obs.innerColors
      )
    ) {
      return true;
    }
  }

  return false;
}

function testSquareObstacleAt(bx, by, ballRadius, ballColor, obs, t) {
  const ang = lerp(obs.prevAngle, obs.angle, t);
  const cos = Math.cos(ang);
  const sin = Math.sin(ang);
  const half = obs.size * 0.5;
  const colThick = obs.getCollisionThickness();
  const thresh = colThick * 0.5 + ballRadius;
  const threshSq = thresh * thresh;

  // Trim corners slightly to prevent unfair phantom hits when passing next to a matching corner
  const trim = colThick * 0.42;

  // 4 rotated square corners
  const c0x = obs.x + (-half * cos - -half * sin);
  const c0y = obs.y + (-half * sin + -half * cos);
  const c1x = obs.x + (half * cos - -half * sin);
  const c1y = obs.y + (half * sin + -half * cos);
  const c2x = obs.x + (half * cos - half * sin);
  const c2y = obs.y + (half * sin + half * cos);
  const c3x = obs.x + (-half * cos - half * sin);
  const c3y = obs.y + (-half * sin + half * cos);

  const trimRatio = trim / obs.size;

  // Side 0: c0 -> c1
  if (obs.colors[0] !== ballColor) {
    const ax = c0x + (c1x - c0x) * trimRatio;
    const ay = c0y + (c1y - c0y) * trimRatio;
    const ex = c1x - (c1x - c0x) * trimRatio;
    const ey = c1y - (c1y - c0y) * trimRatio;
    if (pointToSegmentDistSq(bx, by, ax, ay, ex, ey) < threshSq) return true;
  }

  // Side 1: c1 -> c2
  if (obs.colors[1] !== ballColor) {
    const ax = c1x + (c2x - c1x) * trimRatio;
    const ay = c1y + (c2y - c1y) * trimRatio;
    const ex = c2x - (c2x - c1x) * trimRatio;
    const ey = c2y - (c2y - c1y) * trimRatio;
    if (pointToSegmentDistSq(bx, by, ax, ay, ex, ey) < threshSq) return true;
  }

  // Side 2: c2 -> c3
  if (obs.colors[2] !== ballColor) {
    const ax = c2x + (c3x - c2x) * trimRatio;
    const ay = c2y + (c3y - c2y) * trimRatio;
    const ex = c3x - (c3x - c2x) * trimRatio;
    const ey = c3y - (c3y - c2y) * trimRatio;
    if (pointToSegmentDistSq(bx, by, ax, ay, ex, ey) < threshSq) return true;
  }

  // Side 3: c3 -> c0
  if (obs.colors[3] !== ballColor) {
    const ax = c3x + (c0x - c3x) * trimRatio;
    const ay = c3y + (c0y - c3y) * trimRatio;
    const ex = c0x - (c0x - c3x) * trimRatio;
    const ey = c0y - (c0y - c3y) * trimRatio;
    if (pointToSegmentDistSq(bx, by, ax, ay, ex, ey) < threshSq) return true;
  }

  return false;
}

function testCrossObstacleAt(bx, by, ballRadius, ballColor, obs, t) {
  const ang = lerp(obs.prevAngle, obs.angle, t);
  const colThick = obs.getCollisionThickness();
  const thresh = colThick * 0.5 + ballRadius;
  const threshSq = thresh * thresh;
  const startR = obs.hubRadius + 2;
  const endR = obs.armLength;

  for (let i = 0; i < 4; i++) {
    if (obs.colors[i] === ballColor) continue;

    const armAngle = ang + i * HALF_PI;
    const cos = Math.cos(armAngle);
    const sin = Math.sin(armAngle);

    const ax = obs.x + cos * startR;
    const ay = obs.y + sin * startR;
    const ex = obs.x + cos * endR;
    const ey = obs.y + sin * endR;

    if (pointToSegmentDistSq(bx, by, ax, ay, ex, ey) < threshSq) {
      return true;
    }
  }

  return false;
}

function testBarRowAt(bx, by, ballRadius, ballColor, rowY, offsetX, colThick, segW, colors) {
  const thresh = colThick * 0.5 + ballRadius;
  if (Math.abs(by - rowY) >= thresh) return false;

  const threshSq = thresh * thresh;
  const wrapped = ((offsetX % WORLD_WIDTH) + WORLD_WIDTH) % WORLD_WIDTH;
  const seamTrim = 2.5;

  for (let cycle = -1; cycle <= 1; cycle++) {
    const base = wrapped + cycle * WORLD_WIDTH;
    for (let i = 0; i < 4; i++) {
      if (colors[i] === ballColor) continue;

      const x1 = base + i * segW + seamTrim;
      const x2 = base + (i + 1) * segW - seamTrim;
      if (x2 < -ballRadius || x1 > WORLD_WIDTH + ballRadius) continue;

      if (pointToSegmentDistSq(bx, by, x1, rowY, x2, rowY) < threshSq) {
        return true;
      }
    }
  }

  return false;
}

function testBarObstacleAt(bx, by, ballRadius, ballColor, obs, t) {
  const colThick = obs.getCollisionThickness();
  const off1 = lerp(obs.prevOffsetX, obs.offsetX, t);
  if (
    testBarRowAt(
      bx,
      by,
      ballRadius,
      ballColor,
      obs.getRowY(0),
      off1,
      colThick,
      obs.segmentWidth,
      obs.colors
    )
  ) {
    return true;
  }

  if (obs.rows > 1) {
    const off2 = lerp(obs.prevRow2OffsetX, obs.row2OffsetX, t);
    if (
      testBarRowAt(
        bx,
        by,
        ballRadius,
        ballColor,
        obs.getRowY(1),
        off2,
        colThick,
        obs.segmentWidth,
        obs.row2Colors
      )
    ) {
      return true;
    }
  }

  return false;
}

/**
 * Swept Continuous Collision Detection (CCD) testing the ball's path (prev -> curr)
 * against the obstacle's motion (prevAngle/prevOffset -> angle/offset) using adaptive sub-steps.
 */
export function checkBallVsObstacle(ball, obs) {
  if (!obs.active) return false;

  // Broad-phase vertical AABB rejection
  const minBallY = Math.min(ball.prevY, ball.y) - ball.radius;
  const maxBallY = Math.max(ball.prevY, ball.y) + ball.radius;
  if (maxBallY < obs.getTopY() - 8 || minBallY > obs.getBottomY() + 8) {
    return false;
  }

  // Adaptive swept sub-stepping covering both ball velocity and obstacle rotation/translation
  const ballTravel = Math.hypot(ball.x - ball.prevX, ball.y - ball.prevY);
  let obsTravel = Math.abs(obs.angle - obs.prevAngle) * obs.boundingRadius;

  if (obs.type === 'bar') {
    const barTravel1 = Math.abs(obs.offsetX - obs.prevOffsetX);
    const barTravel2 = obs.rows > 1 ? Math.abs(obs.row2OffsetX - obs.prevRow2OffsetX) : 0;
    obsTravel = Math.max(obsTravel, barTravel1, barTravel2);
  } else if (obs.type === 'ring' && obs.hasInnerRing) {
    obsTravel = Math.max(
      obsTravel,
      Math.abs(obs.innerAngle - obs.prevInnerAngle) * obs.innerRadius
    );
  }

  const maxStepDisp = Math.max(ballTravel, obsTravel);
  const substeps = Math.max(4, Math.min(24, Math.ceil(maxStepDisp / (ball.radius * 0.25))));

  for (let s = 0; s <= substeps; s++) {
    const t = s / substeps;
    const bx = lerp(ball.prevX, ball.x, t);
    const by = lerp(ball.prevY, ball.y, t);

    let hit = false;
    if (obs.type === 'ring') {
      hit = testRingObstacleAt(bx, by, ball.radius, ball.colorIndex, obs, t);
    } else if (obs.type === 'square') {
      hit = testSquareObstacleAt(bx, by, ball.radius, ball.colorIndex, obs, t);
    } else if (obs.type === 'cross') {
      hit = testCrossObstacleAt(bx, by, ball.radius, ball.colorIndex, obs, t);
    } else if (obs.type === 'bar') {
      hit = testBarObstacleAt(bx, by, ball.radius, ball.colorIndex, obs, t);
    }

    if (hit) return true;
  }

  return false;
}
