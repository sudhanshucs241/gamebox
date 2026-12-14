import type { Rng } from '../../engine/Rng';

/** A short decaying camera jolt. The offset is rolled in `update`, so rendering stays deterministic. */
export class Shake {
  offsetX = 0;
  offsetY = 0;
  private remainingMs = 0;

  constructor(
    private readonly durationMs: number,
    private readonly amplitude: number,
    private readonly enabled: boolean,
  ) {}

  get active(): boolean {
    return this.remainingMs > 0;
  }

  trigger(): void {
    if (this.enabled) {
      this.remainingMs = this.durationMs;
    }
  }

  update(dtMs: number, rng: Rng): void {
    this.remainingMs = Math.max(0, this.remainingMs - dtMs);
    if (this.remainingMs === 0) {
      this.offsetX = 0;
      this.offsetY = 0;
      return;
    }
    const strength = (this.remainingMs / this.durationMs) * this.amplitude;
    this.offsetX = rng.range(-strength, strength);
    this.offsetY = rng.range(-strength, strength);
  }

  reset(): void {
    this.remainingMs = 0;
    this.offsetX = 0;
    this.offsetY = 0;
  }
}
