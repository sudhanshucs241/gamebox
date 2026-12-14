import { describe, expect, it } from 'vitest';
import { createRng } from '../../../../src/webview/engine/Rng';
import { Sparks } from '../../../../src/webview/games/pong/particles';
import { Shake } from '../../../../src/webview/games/pong/shake';
import { Trail } from '../../../../src/webview/games/pong/trail';

describe('Trail', () => {
  it('returns entries newest first and overwrites the oldest when full', () => {
    const trail = new Trail(3, 1000);
    for (let i = 1; i <= 4; i++) {
      trail.push(i, i * 10);
    }
    expect(trail.size).toBe(3);
    expect([trail.x(0), trail.x(1), trail.x(2)]).toEqual([4, 3, 2]);
    expect(trail.y(0)).toBe(40);
  });

  it('fades and drops entries as they age out', () => {
    const trail = new Trail(4, 100);
    trail.push(1, 1);
    trail.update(60);
    trail.push(2, 2);
    expect(trail.fade(0)).toBe(1);
    expect(trail.fade(1)).toBeCloseTo(0.4, 5);
    trail.update(50);
    expect(trail.size).toBe(1);
    expect(trail.x(0)).toBe(2);
    trail.update(100);
    expect(trail.size).toBe(0);
  });

  it('clears', () => {
    const trail = new Trail(2, 100);
    trail.push(1, 1);
    trail.clear();
    expect(trail.size).toBe(0);
  });
});

describe('Sparks', () => {
  const burst = { x: 10, y: 20, angle: 0, spread: 0.5, count: 5, minSpeed: 0.02, maxSpeed: 0.05, minLifeMs: 100, maxLifeMs: 200, tint: 1 };

  it('spawns a burst, moves it and expires it', () => {
    const sparks = new Sparks(8, true);
    sparks.burst(createRng(3), burst);
    expect(sparks.activeCount).toBe(5);
    sparks.update(50);
    const moved = Array.from({ length: 8 }, (_, i) => i).filter((i) => sparks.isActive(i) && sparks.x[i] > 10);
    expect(moved.length).toBe(5);
    sparks.update(300);
    expect(sparks.activeCount).toBe(0);
  });

  it('caps the live count', () => {
    const sparks = new Sparks(6, true);
    sparks.burst(createRng(3), burst);
    sparks.burst(createRng(4), burst);
    expect(sparks.activeCount).toBe(6);
  });

  it('never spawns when disabled', () => {
    const sparks = new Sparks(6, false);
    sparks.burst(createRng(3), burst);
    expect(sparks.activeCount).toBe(0);
  });

  it('is deterministic for a given seed', () => {
    const a = new Sparks(8, true);
    const b = new Sparks(8, true);
    a.burst(createRng(9), burst);
    b.burst(createRng(9), burst);
    a.update(30);
    b.update(30);
    expect(Array.from(a.x)).toEqual(Array.from(b.x));
  });
});

describe('Shake', () => {
  it('jolts, decays and settles at zero', () => {
    const rng = createRng(5);
    const shake = new Shake(200, 2, true);
    shake.trigger();
    shake.update(20, rng);
    expect(shake.active).toBe(true);
    expect(Math.abs(shake.offsetX)).toBeLessThanOrEqual(2);
    shake.update(300, rng);
    expect(shake.active).toBe(false);
    expect([shake.offsetX, shake.offsetY]).toEqual([0, 0]);
  });

  it('does nothing when disabled', () => {
    const shake = new Shake(200, 2, false);
    shake.trigger();
    expect(shake.active).toBe(false);
  });
});
