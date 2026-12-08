import test from 'node:test';
import assert from 'node:assert/strict';

import {
  FIXED_DT,
  MAX_FALL_SPEED,
  BALL_RADIUS,
  MAX_ANGULAR_SPEED,
  WORLD_CENTER_X,
  HALF_PI,
} from './core/Constants.js';
import { StateMachine, GameState } from './core/StateMachine.js';
import { Ball } from './world/Ball.js';
import { ColorSwitcher, Star } from './world/Collectibles.js';
import { RingObstacle } from './obstacles/RingObstacle.js';
import { SquareObstacle } from './obstacles/SquareObstacle.js';
import { CrossObstacle } from './obstacles/CrossObstacle.js';
import { BarObstacle } from './obstacles/BarObstacle.js';
import { ObstacleSpawner } from './world/ObstacleSpawner.js';
import {
  pointToSegmentDistSq,
  checkBallVsObstacle,
  checkBallVsCircle,
} from './physics/Collision.js';

test('anti-tunneling invariant: max fall distance per 120Hz step < 0.5 * BALL_RADIUS', () => {
  const maxStepDistance = MAX_FALL_SPEED * FIXED_DT;
  assert.ok(
    maxStepDistance < 0.5 * BALL_RADIUS,
    `Expected ${maxStepDistance} < ${0.5 * BALL_RADIUS}`
  );
});

test('pointToSegmentDistSq computes exact capsule distances', () => {
  assert.equal(pointToSegmentDistSq(5, 3, 0, 0, 10, 0), 9);
  assert.equal(pointToSegmentDistSq(-4, 3, 0, 0, 10, 0), 25);
  assert.equal(pointToSegmentDistSq(14, 0, 0, 0, 10, 0), 16);
});

test('RingObstacle collision: matching color passes, mismatched hits, swept CCD stops tunneling', () => {
  const ball = new Ball();
  ball.reset(1); // Yellow (segment 1 is [PI/2, PI], bottom-left quadrant; bottom is PI/2)

  const ring = new RingObstacle();
  ring.reset({
    x: WORLD_CENTER_X,
    y: 400,
    radius: 90,
    thickness: 18,
    angle: -HALF_PI * 0.5, // Rotated so segment 1 (Yellow) spans bottom center (PI/2)
    angularSpeed: 0,
  });

  // Ball directly on bottom arc (angle = PI/2 -> localAngle = 0.75 * PI -> segment 1 = Yellow)
  ball.prevX = WORLD_CENTER_X;
  ball.prevY = 490;
  ball.x = WORLD_CENTER_X;
  ball.y = 490;
  assert.equal(checkBallVsObstacle(ball, ring), false, 'Matching color should pass through ring');

  // Change ball color to Magenta (2) -> must collide
  ball.setColor(2);
  assert.equal(checkBallVsObstacle(ball, ring), true, 'Mismatched color must collide with ring');

  // Swept CCD tunneling test: ball teleports straight across the thin bottom arc in one step
  ball.prevY = 530;
  ball.y = 450;
  assert.equal(
    checkBallVsObstacle(ball, ring),
    true,
    'Swept CCD must catch fast ball crossing mismatched ring arc'
  );

  // Center hole of ring is completely safe
  ball.prevY = 400;
  ball.y = 400;
  assert.equal(checkBallVsObstacle(ball, ring), false, 'Center of ring is empty and safe');
});

test('SquareObstacle, CrossObstacle, and BarObstacle swept capsule collisions', () => {
  const ball = new Ball();
  ball.reset(0); // Cyan

  // Square: bottom side is colors[2] (Magenta = 2) at y = 400 + 80 = 480
  const sq = new SquareObstacle();
  sq.reset({ x: WORLD_CENTER_X, y: 400, size: 160, thickness: 18, angle: 0 });

  ball.prevY = 480;
  ball.y = 480;
  assert.equal(checkBallVsObstacle(ball, sq), true, 'Cyan ball hits Magenta bottom side of square');

  ball.setColor(2); // Magenta matches bottom side
  assert.equal(checkBallVsObstacle(ball, sq), false, 'Magenta ball passes Magenta bottom side');

  // Cross: arm 0 extends right (+X) with color 0 (Cyan)
  const cross = new CrossObstacle();
  cross.reset({
    x: WORLD_CENTER_X - 50,
    y: 400,
    armLength: 90,
    thickness: 16,
    angle: 0,
  });
  ball.setColor(2);
  ball.prevY = 400;
  ball.y = 400;
  assert.equal(checkBallVsObstacle(ball, cross), true, 'Magenta ball hits Cyan cross arm');
  ball.setColor(0);
  assert.equal(checkBallVsObstacle(ball, cross), false, 'Cyan ball passes Cyan cross arm');

  // Bar: segment 2 covers [225, 337.5] with color 2 when offsetX = 0
  const bar = new BarObstacle();
  bar.reset({ y: 400, thickness: 18, offsetX: 0, speed: 0 });
  ball.x = 280;
  ball.prevX = 280;
  ball.prevY = 440;
  ball.y = 360; // Swept crossing
  ball.setColor(0);
  assert.equal(checkBallVsObstacle(ball, bar), true, 'Swept CCD catches Cyan ball crossing Magenta bar');
  ball.setColor(2);
  assert.equal(checkBallVsObstacle(ball, bar), false, 'Magenta ball passes Magenta bar segment');
});

test('ColorSwitcher prevents double-triggering and never selects the same color', () => {
  const ball = new Ball();
  ball.reset(2);

  for (let trial = 0; trial < 40; trial++) {
    const sw = new ColorSwitcher();
    sw.reset(WORLD_CENTER_X, 500);
    const prevColor = ball.colorIndex;

    const first = sw.trigger(ball);
    assert.notEqual(first, -1);
    assert.notEqual(first, prevColor, 'New color must strictly exclude previous color');
    assert.equal(sw.consumed, true);
    assert.equal(sw.active, false);

    // Attempting a second trigger immediately must return -1 and keep ball color unchanged
    const second = sw.trigger(ball);
    assert.equal(second, -1, 'Consumed ColorSwitcher must not double-trigger');
    assert.equal(ball.colorIndex, first);
  }
});

test('Swept circle trigger catches fast Star pickup without tunneling', () => {
  const ball = new Ball();
  ball.reset(0);
  const star = new Star();
  star.reset(WORLD_CENTER_X, 400);

  ball.prevY = 460;
  ball.y = 340;
  assert.equal(checkBallVsCircle(ball, star.x, star.y, star.radius), true);
  assert.equal(star.collect(), true);
  assert.equal(star.collect(), false, 'Star cannot be collected twice');
});

test('ObstacleSpawner enforces expectedColor guarantee, difficulty curve, and Object Pool recycling', () => {
  let seed = 42;
  const deterministicRng = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };

  const spawner = new ObstacleSpawner(deterministicRng);
  spawner.reset(1);

  // Verify difficulty profiles
  const pLow = spawner.getDifficultyProfile(2);
  const pMid = spawner.getDifficultyProfile(10);
  const pHigh = spawner.getDifficultyProfile(35);
  assert.equal(pLow.tier, 1);
  assert.equal(pMid.tier, 2);
  assert.equal(pHigh.tier, 3);
  assert.ok(pMid.angularSpeed > pLow.angularSpeed);
  assert.ok(pHigh.angularSpeed <= MAX_ANGULAR_SPEED, 'High-tier speed must be capped');
  assert.ok(pHigh.spacing < pLow.spacing, 'Spacing narrows at higher scores');

  // Verify every spawned obstacle contains the ball color expected at that node
  const ball = new Ball();
  ball.reset(1);
  for (let i = 0; i < spawner.obstacles.length; i++) {
    assert.equal(
      spawner.obstacles[i].hasColor(ball.colorIndex),
      true,
      `Obstacle ${i} must contain expected color ${ball.colorIndex}`
    );
    if (spawner.switchers[i]) {
      spawner.switchers[i].trigger(ball);
    }
  }

  // Simulate climbing upward across 60 obstacles and verify pooling bounds active memory
  let camTop = 0;
  for (let step = 0; step < 30; step++) {
    camTop -= 400;
    spawner.fillAhead(camTop, step);
    spawner.recycleBelow(camTop + 800);
  }
  assert.ok(
    spawner.obstacles.length <= 12,
    `Active obstacles should remain bounded via pooling, got ${spawner.obstacles.length}`
  );
});

test('StateMachine manages states and persists highScore in storage', () => {
  const mem = new Map<string, string>();
  const mockStorage = {
    get length() {
      return mem.size;
    },
    clear: () => mem.clear(),
    key: (index: number) => Array.from(mem.keys())[index] ?? null,
    removeItem: (k: string) => {
      mem.delete(k);
    },
    getItem: (k: string) => (mem.has(k) ? mem.get(k)! : null),
    setItem: (k: string, v: string) => {
      mem.set(k, v);
    },
  } as Storage;

  const sm = new StateMachine(mockStorage);
  assert.equal(sm.state, GameState.MENU);
  assert.equal(sm.highScore, 0);

  assert.equal(sm.transition(GameState.READY), true);
  assert.equal(sm.transition(GameState.PLAYING), true);
  sm.addScore(1);
  sm.addScore(1);
  sm.addScore(1);
  assert.equal(sm.score, 3);
  assert.equal(sm.highScore, 3);
  assert.equal(sm.isNewBest, true);

  assert.equal(sm.transition(GameState.PAUSED), true);
  assert.equal(sm.transition(GameState.PLAYING), true);
  assert.equal(sm.transition(GameState.GAME_OVER), true);
  assert.equal(sm.lastRunSnapshot.score, 3);
  assert.equal(sm.lastRunSnapshot.highScore, 3);

  // Reloading StateMachine reads persisted highScore
  const sm2 = new StateMachine(mockStorage);
  assert.equal(sm2.highScore, 3);
});
