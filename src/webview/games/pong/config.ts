/** All Pong tunables. Units: logical pixels, pixels per second and milliseconds. */

export const WIDTH = 128;
export const HEIGHT = 72;

/** The court sits below a strip for the scoreboard; 1px walls are drawn just outside it. */
export const FIELD_TOP = 10;
export const FIELD_BOTTOM = HEIGHT - 2;
export const FIELD_HEIGHT = FIELD_BOTTOM - FIELD_TOP;

export const PADDLE_WIDTH = 3;
export const PADDLE_HEIGHT = 16;
export const PADDLE_MARGIN = 4;
export const PLAYER_X = PADDLE_MARGIN;
export const CPU_X = WIDTH - PADDLE_MARGIN - PADDLE_WIDTH;
export const PLAYER_SPEED = 80;

export const BALL_SIZE = 3;
export const BALL_START_SPEED = 70;
export const BALL_SPEED_UP = 6;
export const BALL_MAX_SPEED = 150;
/** A ball hitting the very edge of a paddle leaves at this angle from horizontal (radians, 60°). */
export const MAX_BOUNCE_ANGLE = Math.PI / 3;
/** Serves leave within this angle of horizontal (radians, 30°). */
export const MAX_SERVE_ANGLE = Math.PI / 6;

export const SERVE_DELAY_MS = 800;
export const MATCH_END_MS = 1200;
export const SCORE_FLASH_MS = 600;
export const BLINK_PERIOD_MS = 150;
/** Longest physics step, so a fast ball cannot skip through a paddle. */
export const MAX_STEP_MS = 8;

export const POINT_SCORE = 100;
/** Extra score for winning the match, per point the CPU did not win. */
export const WIN_BONUS_PER_LEAD_POINT = 50;

export interface CpuProfile {
  /** Paddle speed in px/s. */
  readonly speed: number;
  /** Each return aims up to this many px off the ball's height, picked at random. */
  readonly aimError: number;
  /** The CPU only starts tracking once the ball passes this fraction of the court width. */
  readonly reactAt: number;
  /** The CPU stops moving when this close to its aim point. */
  readonly deadZone: number;
}

export const CPU_PROFILES = {
  easy: { speed: 36, aimError: 12, reactAt: 0.55, deadZone: 3 },
  normal: { speed: 58, aimError: 6, reactAt: 0.35, deadZone: 2 },
  hard: { speed: 82, aimError: 2, reactAt: 0.1, deadZone: 1 },
} as const satisfies Record<string, CpuProfile>;
