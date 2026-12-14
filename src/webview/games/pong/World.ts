import type { Rng } from '../../engine/Rng';
import { clampPaddleY, cpuTargetY, stepCpu } from './ai';
import {
  BALL_MAX_SPEED,
  BALL_SIZE,
  BALL_SPEED_UP,
  BALL_START_SPEED,
  CPU_PROFILES,
  CPU_X,
  FIELD_BOTTOM,
  FIELD_HEIGHT,
  FIELD_TOP,
  MATCH_END_MS,
  MAX_BOUNCE_ANGLE,
  MAX_SERVE_ANGLE,
  MAX_STEP_MS,
  PADDLE_HEIGHT,
  PADDLE_WIDTH,
  PLAYER_SPEED,
  PLAYER_X,
  POINT_SCORE,
  SCORE_FLASH_MS,
  SERVE_DELAY_MS,
  WIDTH,
  WIN_BONUS_PER_LEAD_POINT,
} from './config';
import { DEFAULT_DIFFICULTY, DEFAULT_THEME_MODE, DEFAULT_WIN_SCORE, DIFFICULTY_LABELS, type PongOptions } from './manifest';

export type PongEvent = 'paddle' | 'wall' | 'score' | 'miss' | 'win' | 'lose';

export interface WorldFlags {
  readonly reducedMotion: boolean;
}

const HALF_BALL = BALL_SIZE / 2;
const HALF_PADDLE = PADDLE_HEIGHT / 2;
const CENTER_X = WIDTH / 2;
const CENTER_Y = FIELD_TOP + FIELD_HEIGHT / 2;

/** Which way the ball leaves a paddle: away from the player is `1` (right), away from the CPU `-1`. */
export type Side = 1 | -1;

/** The Pong simulation, free of rendering so it can be tested and bot-played headlessly. */
export class PongWorld {
  ballX = CENTER_X;
  ballY = CENTER_Y;
  ballVx = 0;
  ballVy = 0;
  ballSpeed = BALL_START_SPEED;
  /** Paddle centres. */
  playerY = CENTER_Y;
  cpuY = CENTER_Y;
  playerScore = 0;
  cpuScore = 0;
  /** Counts down before the ball is launched; the ball rests in the centre meanwhile. */
  serveMs = 0;
  flashMs = 0;
  /** True while the final score is shown before the game is over. */
  ending = false;
  won = false;
  isOver = false;
  /** Time left in the end-of-match pause. */
  endMs = 0;

  private serveDir: Side = 1;
  private aimOffset = 0;
  private moveUp = false;
  private moveDown = false;
  private options: PongOptions = { difficulty: DEFAULT_DIFFICULTY, winScore: DEFAULT_WIN_SCORE, themeMode: DEFAULT_THEME_MODE };
  private pending: PongOptions | undefined;
  private current: PongOptions = this.options;

  constructor(
    private readonly rng: Rng,
    private readonly flags: WorldFlags,
    private readonly onEvent: (event: PongEvent) => void = () => {},
  ) {
    this.reset();
  }

  get difficulty(): PongOptions['difficulty'] {
    return this.current.difficulty;
  }

  get winScore(): number {
    return this.current.winScore;
  }

  /** Points toward the leaderboard: 100 per player point, plus a bonus per point of lead on a win. */
  get score(): number {
    const bonus = this.won ? (this.winScore - this.cpuScore) * WIN_BONUS_PER_LEAD_POINT : 0;
    return this.playerScore * POINT_SCORE + bonus;
  }

  get scoreDetail(): string {
    return `${DIFFICULTY_LABELS[this.current.difficulty]} to ${this.current.winScore}`;
  }

  get ballVisible(): boolean {
    return !this.ending;
  }

  /** Takes effect on the next `reset()`, never mid-run. */
  configure(options: PongOptions): void {
    this.pending = options;
  }

  reset(): void {
    if (this.pending) {
      this.options = this.pending;
      this.pending = undefined;
    }
    this.current = this.options;
    this.playerScore = 0;
    this.cpuScore = 0;
    this.playerY = CENTER_Y;
    this.cpuY = CENTER_Y;
    this.flashMs = 0;
    this.ending = false;
    this.won = false;
    this.isOver = false;
    this.endMs = 0;
    this.moveUp = false;
    this.moveDown = false;
    this.startServe(this.rng.chance(0.5) ? 1 : -1);
  }

  setInput(up: boolean, down: boolean): void {
    this.moveUp = up;
    this.moveDown = down;
  }

  update(dtMs: number): void {
    if (this.isOver) {
      return;
    }
    this.flashMs = Math.max(0, this.flashMs - dtMs);
    if (this.ending) {
      this.endMs = Math.max(0, this.endMs - dtMs);
      this.isOver = this.endMs === 0;
      return;
    }
    let remaining = dtMs;
    while (remaining > 0 && !this.ending) {
      const step = Math.min(remaining, MAX_STEP_MS);
      remaining -= step;
      this.step(step);
    }
  }

  private step(ms: number): void {
    const direction = (this.moveDown ? 1 : 0) - (this.moveUp ? 1 : 0);
    this.playerY = clampPaddleY(this.playerY + (direction * PLAYER_SPEED * ms) / 1000);
    const profile = CPU_PROFILES[this.current.difficulty];
    this.cpuY = stepCpu(profile, this.cpuY, cpuTargetY(profile, this.ballX, this.ballY, this.ballVx, this.aimOffset), ms);

    if (this.serveMs > 0) {
      this.serveMs -= ms;
      if (this.serveMs <= 0) {
        this.serveMs = 0;
        this.launch();
      }
      return;
    }
    this.moveBall(ms / 1000);
  }

  private moveBall(seconds: number): void {
    this.ballX += this.ballVx * seconds;
    this.ballY += this.ballVy * seconds;

    if (this.ballY - HALF_BALL < FIELD_TOP) {
      this.ballY = FIELD_TOP + HALF_BALL;
      this.ballVy = Math.abs(this.ballVy);
      this.onEvent('wall');
    } else if (this.ballY + HALF_BALL > FIELD_BOTTOM) {
      this.ballY = FIELD_BOTTOM - HALF_BALL;
      this.ballVy = -Math.abs(this.ballVy);
      this.onEvent('wall');
    }

    if (this.ballVx < 0 && this.touches(PLAYER_X, this.playerY)) {
      this.bounce(this.playerY, 1);
      this.aimOffset = this.rollAim();
    } else if (this.ballVx > 0 && this.touches(CPU_X, this.cpuY)) {
      this.bounce(this.cpuY, -1);
    } else if (this.ballX + HALF_BALL < 0) {
      this.pointTo('cpu');
    } else if (this.ballX - HALF_BALL > WIDTH) {
      this.pointTo('player');
    }
  }

  private touches(paddleX: number, paddleY: number): boolean {
    return (
      this.ballX - HALF_BALL <= paddleX + PADDLE_WIDTH &&
      this.ballX + HALF_BALL >= paddleX &&
      Math.abs(this.ballY - paddleY) <= HALF_PADDLE + HALF_BALL
    );
  }

  /** Classic Pong: the further from the paddle centre the ball lands, the steeper it leaves; every hit speeds it up. */
  private bounce(paddleY: number, away: Side): void {
    const offset = Math.max(-1, Math.min(1, (this.ballY - paddleY) / (HALF_PADDLE + HALF_BALL)));
    const angle = offset * MAX_BOUNCE_ANGLE;
    this.ballSpeed = Math.min(this.ballSpeed + BALL_SPEED_UP, BALL_MAX_SPEED);
    this.ballVx = away * this.ballSpeed * Math.cos(angle);
    this.ballVy = this.ballSpeed * Math.sin(angle);
    this.ballX = away === 1 ? PLAYER_X + PADDLE_WIDTH + HALF_BALL : CPU_X - HALF_BALL;
    this.onEvent('paddle');
  }

  private pointTo(side: 'player' | 'cpu'): void {
    if (side === 'player') {
      this.playerScore++;
      this.flashMs = this.flags.reducedMotion ? 0 : SCORE_FLASH_MS;
    } else {
      this.cpuScore++;
    }
    if (this.playerScore >= this.winScore || this.cpuScore >= this.winScore) {
      this.won = side === 'player';
      this.ending = true;
      this.endMs = MATCH_END_MS;
      this.ballVx = 0;
      this.ballVy = 0;
      this.onEvent(this.won ? 'win' : 'lose');
      return;
    }
    this.onEvent(side === 'player' ? 'score' : 'miss');
    // The side that just conceded receives the next serve.
    this.startServe(side === 'player' ? 1 : -1);
  }

  private startServe(direction: Side): void {
    this.ballX = CENTER_X;
    this.ballY = CENTER_Y;
    this.ballVx = 0;
    this.ballVy = 0;
    this.ballSpeed = BALL_START_SPEED;
    this.serveDir = direction;
    this.serveMs = SERVE_DELAY_MS;
    this.aimOffset = this.rollAim();
  }

  private launch(): void {
    const angle = this.rng.range(-MAX_SERVE_ANGLE, MAX_SERVE_ANGLE);
    this.ballVx = this.serveDir * this.ballSpeed * Math.cos(angle);
    this.ballVy = this.ballSpeed * Math.sin(angle);
  }

  private rollAim(): number {
    const error = CPU_PROFILES[this.current.difficulty].aimError;
    return this.rng.range(-error, error);
  }
}
