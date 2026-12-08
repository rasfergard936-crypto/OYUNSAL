/**
 * Core virtual world constants, color palette, and 120Hz physics parameters.
 */

export const WORLD_WIDTH = 450;
export const WORLD_HEIGHT = 800;
export const WORLD_CENTER_X = WORLD_WIDTH * 0.5;

// Fixed timestep simulation (120Hz)
export const FIXED_DT = 1 / 120;
export const MAX_FRAME_TIME = 0.05;

// Four high-contrast colors tuned for #0F0F1A dark canvas
export const COLORS = Object.freeze([
  '#00E5FF', // 0: Cyan
  '#FFD600', // 1: Yellow
  '#FF2E93', // 2: Magenta
  '#9D4EDD', // 3: Purple
]);

export const COLOR_NAMES = Object.freeze(['Cyan', 'Yellow', 'Magenta', 'Purple']);

export const BG_COLOR = '#0F0F1A';
export const RAIL_COLOR = 'rgba(245, 247, 255, 0.06)';
export const STAR_COLOR = '#FFD600';
export const STAR_CORE_COLOR = '#FFF7CC';

// Ball physics & anti-tunneling invariants
export const BALL_RADIUS = 12;
export const BALL_START_Y = 610;
export const GRAVITY = 1480;
export const JUMP_VELOCITY = -495;
// Anti-tunneling guarantee: MAX_FALL_SPEED * FIXED_DT = 660 / 120 = 5.5 < 0.5 * BALL_RADIUS (6.0)
export const MAX_FALL_SPEED = 660;
export const READY_BOB_AMPLITUDE = 8;
export const READY_BOB_FREQUENCY = 4.2;

// Forgiving hitbox margin (collision stroke is 2.5 units narrower than visual stroke)
export const HITBOX_FORGIVENESS = 2.5;

// Camera parameters
export const CAMERA_FOLLOW_ANCHOR = 0.46; // Ball climbs above 46% screen height -> camera tracks up
export const CAMERA_SMOOTHING = 9.0;
export const CAMERA_DEATH_MARGIN = 26;

// Input & Juice timings
export const INPUT_BUFFER_DURATION = 0.12;
export const HITSTOP_DURATION = 0.055;
export const DEATH_DELAY_DURATION = 0.58;

// Difficulty curve caps
export const MAX_ANGULAR_SPEED = 2.25;
export const MAX_BAR_SPEED = 195;

// Math helpers
export const TWO_PI = Math.PI * 2;
export const HALF_PI = Math.PI * 0.5;

export function normalizeAngle(angle) {
  let a = angle % TWO_PI;
  if (a < 0) a += TWO_PI;
  return a;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}
