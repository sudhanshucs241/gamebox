import type { Rng } from '../../engine/Rng';

export interface BurstOptions {
  readonly x: number;
  readonly y: number;
  /** Centre direction in radians. */
  readonly angle: number;
  /** Sparks leave within ±spread of the centre direction. */
  readonly spread: number;
  readonly count: number;
  /** Speed range in px/ms. */
  readonly minSpeed: number;
  readonly maxSpeed: number;
  readonly minLifeMs: number;
  readonly maxLifeMs: number;
  /** Colour slot the renderer maps to a palette entry. */
  readonly tint: number;
}

const DRAG_PER_MS = 0.004;

/** Fixed-capacity spark pool; spawning when full drops the spark. A disabled pool never spawns. */
export class Sparks {
  readonly x: Float32Array;
  readonly y: Float32Array;
  readonly tints: Uint8Array;
  private readonly vx: Float32Array;
  private readonly vy: Float32Array;
  private readonly life: Float32Array;
  private readonly maxLife: Float32Array;
  private readonly alive: Uint8Array;

  constructor(
    readonly capacity: number,
    private readonly enabled: boolean,
  ) {
    this.x = new Float32Array(capacity);
    this.y = new Float32Array(capacity);
    this.tints = new Uint8Array(capacity);
    this.vx = new Float32Array(capacity);
    this.vy = new Float32Array(capacity);
    this.life = new Float32Array(capacity);
    this.maxLife = new Float32Array(capacity);
    this.alive = new Uint8Array(capacity);
  }

  get activeCount(): number {
    let count = 0;
    for (let i = 0; i < this.capacity; i++) {
      count += this.alive[i];
    }
    return count;
  }

  isActive(i: number): boolean {
    return this.alive[i] === 1;
  }

  /** Remaining life from 1 (new) to 0. */
  fade(i: number): number {
    return this.life[i] / this.maxLife[i];
  }

  burst(rng: Rng, options: BurstOptions): void {
    if (!this.enabled) {
      return;
    }
    for (let n = 0; n < options.count; n++) {
      const i = this.alive.indexOf(0);
      if (i < 0) {
        return;
      }
      const angle = options.angle + rng.range(-options.spread, options.spread);
      const speed = rng.range(options.minSpeed, options.maxSpeed);
      this.alive[i] = 1;
      this.x[i] = options.x;
      this.y[i] = options.y;
      this.vx[i] = Math.cos(angle) * speed;
      this.vy[i] = Math.sin(angle) * speed;
      this.life[i] = this.maxLife[i] = rng.range(options.minLifeMs, options.maxLifeMs);
      this.tints[i] = options.tint;
    }
  }

  update(dtMs: number): void {
    const drag = Math.max(0, 1 - DRAG_PER_MS * dtMs);
    for (let i = 0; i < this.capacity; i++) {
      if (this.alive[i] === 0) {
        continue;
      }
      this.life[i] -= dtMs;
      if (this.life[i] <= 0) {
        this.alive[i] = 0;
        continue;
      }
      this.vx[i] *= drag;
      this.vy[i] *= drag;
      this.x[i] += this.vx[i] * dtMs;
      this.y[i] += this.vy[i] * dtMs;
    }
  }

  clear(): void {
    this.alive.fill(0);
  }
}
