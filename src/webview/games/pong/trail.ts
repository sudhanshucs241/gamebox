/** Fixed-size ring buffer of recent positions that age out; purely visual, driven by the game loop's dt. */
export class Trail {
  private readonly xs: Float32Array;
  private readonly ys: Float32Array;
  private readonly ages: Float32Array;
  private head = 0;
  private count = 0;

  constructor(
    readonly capacity: number,
    private readonly maxAgeMs: number,
  ) {
    this.xs = new Float32Array(capacity);
    this.ys = new Float32Array(capacity);
    this.ages = new Float32Array(capacity);
  }

  get size(): number {
    return this.count;
  }

  /** Newest entries overwrite the oldest once full. */
  push(x: number, y: number): void {
    this.xs[this.head] = x;
    this.ys[this.head] = y;
    this.ages[this.head] = 0;
    this.head = (this.head + 1) % this.capacity;
    this.count = Math.min(this.count + 1, this.capacity);
  }

  update(dtMs: number): void {
    for (let i = 0; i < this.count; i++) {
      this.ages[this.slot(i)] += dtMs;
    }
    // Entries are ordered by age, so only the oldest can have expired.
    while (this.count > 0 && this.ages[this.slot(this.count - 1)] >= this.maxAgeMs) {
      this.count--;
    }
  }

  clear(): void {
    this.count = 0;
  }

  /** Entry `i`, where 0 is the newest. */
  x(i: number): number {
    return this.xs[this.slot(i)];
  }

  y(i: number): number {
    return this.ys[this.slot(i)];
  }

  /** Remaining visibility from 1 (new) to 0 (expired). */
  fade(i: number): number {
    return Math.max(0, 1 - this.ages[this.slot(i)] / this.maxAgeMs);
  }

  private slot(i: number): number {
    return (this.head - 1 - i + this.capacity * 2) % this.capacity;
  }
}
