import { describe, expect, it } from 'vitest';
import type { Tone } from '../../../../src/webview/engine/AudioSynth';
import type { GameContext } from '../../../../src/webview/engine/Game';
import { createRng } from '../../../../src/webview/engine/Rng';
import type { ThemeInfo } from '../../../../src/webview/engine/Theme';
import {
  BALL_SIZE,
  BLINK_PERIOD_MS,
  CPU_X,
  FIELD_BOTTOM,
  FIELD_TOP,
  HEIGHT,
  MATCH_END_MS,
  PADDLE_HEIGHT,
  PADDLE_WIDTH,
  PLAYER_SPEED,
  PLAYER_X,
  POINT_SCORE,
  SCORE_FLASH_MS,
  SERVE_DELAY_MS,
  WIDTH,
} from '../../../../src/webview/games/pong/config';
import { PongGame } from '../../../../src/webview/games/pong/PongGame';
import { SOUNDS } from '../../../../src/webview/games/pong/sounds';
import type { PongWorld } from '../../../../src/webview/games/pong/World';

const GRADIENT = { addColorStop(): void {} };

/**
 * A pixel buffer that records the colour of every opaque, plain-colour fill. Gradients and translucent
 * fills (glow, sheen, ghost numbers, sparks) are ignored, so assertions see the solid scene.
 */
class FakeContext {
  fillStyle: string | object = '';
  globalAlpha = 1;
  readonly pixels: (string | undefined)[];
  readonly calls: string[] = [];
  private path: [number, number, number, number] | undefined;
  private circle: [number, number, number] | undefined;

  constructor(
    readonly width: number,
    readonly height: number,
  ) {
    this.pixels = new Array<string | undefined>(width * height).fill(undefined);
  }

  createLinearGradient(): typeof GRADIENT {
    this.calls.push('gradient');
    return GRADIENT;
  }

  createRadialGradient(): typeof GRADIENT {
    this.calls.push('gradient');
    return GRADIENT;
  }

  save(): void {}
  restore(): void {}
  scale(): void {}
  beginPath(): void {
    this.path = undefined;
    this.circle = undefined;
  }
  arc(x: number, y: number, radius: number): void {
    this.circle = [x, y, radius];
    this.path = undefined;
  }
  stroke(): void {}
  translate(x: number, y: number): void {
    this.calls.push(`translate ${x} ${y}`);
  }

  set shadowBlur(value: number) {
    if (value > 0) {
      this.calls.push('glow');
    }
  }

  roundRect(x: number, y: number, w: number, h: number): void {
    this.path = [x, y, w, h];
  }

  fill(): void {
    if (this.path) {
      this.fillRect(...this.path);
    }
    if (this.circle && typeof this.fillStyle === 'string' && this.globalAlpha === 1) {
      const [cx, cy, r] = this.circle;
      for (let py = 0; py < this.height; py++) {
        for (let px = 0; px < this.width; px++) {
          if ((px + 0.5 - cx) ** 2 + (py + 0.5 - cy) ** 2 <= r * r) {
            this.pixels[py * this.width + px] = this.fillStyle;
          }
        }
      }
    }
  }

  fillRect(x: number, y: number, w: number, h: number): void {
    if (typeof this.fillStyle !== 'string' || this.globalAlpha !== 1) {
      return;
    }
    x = Math.round(x);
    y = Math.round(y);
    w = Math.round(w);
    h = Math.round(h);
    for (let py = Math.max(0, y); py < Math.min(this.height, y + h); py++) {
      for (let px = Math.max(0, x); px < Math.min(this.width, x + w); px++) {
        this.pixels[py * this.width + px] = this.fillStyle;
      }
    }
  }

  pixel(x: number, y: number): string | undefined {
    return this.pixels[y * this.width + x];
  }

  count(color: string): number {
    return this.pixels.filter((pixel) => pixel === color).length;
  }
}

const DARK: ThemeInfo = { kind: 'dark', background: '#000001', foreground: '#00000f', accent: '#0000aa' };
const LIGHT: ThemeInfo = { kind: 'light', background: '#fffffe', foreground: '#111111', accent: '#aa0000' };
const HIGH_CONTRAST: ThemeInfo = { kind: 'high-contrast', background: '#000000', foreground: '#ffffff', accent: '#f38518' };

function setup({ reducedMotion = true, theme = DARK, options = {} }: { reducedMotion?: boolean; theme?: ThemeInfo; options?: Record<string, string | number> } = {}) {
  const screen = new FakeContext(WIDTH, HEIGHT);
  const played: (readonly Tone[])[] = [];
  const context = {
    ctx: screen as unknown as CanvasRenderingContext2D,
    width: WIDTH,
    height: HEIGHT,
    rng: createRng(1),
    audio: { play: (tones: readonly Tone[]) => played.push(tones) },
    theme,
    reducedMotion,
  } as unknown as GameContext;
  const game = new PongGame();
  game.init(context);
  game.configure(options);
  game.reset();
  const world = (game as unknown as { world: PongWorld }).world;
  return { game, world, screen, played };
}

/** Rolls the ball past the paddle that defends the given side. */
function scorePoint(world: PongWorld, game: PongGame, side: 'player' | 'cpu'): void {
  world.playerY = 14;
  world.cpuY = 14;
  world.serveMs = 0;
  world.ballY = FIELD_BOTTOM - 2;
  world.ballVy = 0;
  world.ballX = side === 'player' ? CPU_X - 10 : PLAYER_X + 10;
  world.ballVx = side === 'player' ? 100 : -100;
  const before = world.playerScore + world.cpuScore;
  for (let i = 0; i < 100 && world.playerScore + world.cpuScore === before; i++) {
    game.update(16);
  }
}

describe('PongGame state', () => {
  it('starts a fresh run with default options', () => {
    const { game } = setup();
    expect(game.score).toBe(0);
    expect(game.isOver).toBe(false);
    expect(game.scoreFlash).toBe(false);
    expect(game.scoreDetail).toBe('Normal to 7');
  });

  it('applies configured options from the next reset', () => {
    const { game } = setup({ options: { difficulty: 'hard', winScore: 11 } });
    expect(game.scoreDetail).toBe('Hard to 11');
    game.configure({ difficulty: 'easy', winScore: 5 });
    expect(game.scoreDetail).toBe('Hard to 11');
    game.reset();
    expect(game.scoreDetail).toBe('Easy to 5');
  });

  it('falls back to defaults for invalid option values', () => {
    const { game } = setup({ options: { difficulty: 'nightmare', winScore: 3 } });
    expect(game.scoreDetail).toBe('Normal to 7');
  });

  it('moves the paddle while up or down is held and stops on release', () => {
    const { game, world } = setup();
    const start = world.playerY;
    game.onAction('up', true);
    game.update(100);
    expect(world.playerY).toBeCloseTo(start - PLAYER_SPEED * 0.1, 5);
    game.onAction('up', false);
    const y = world.playerY;
    game.update(100);
    expect(world.playerY).toBe(y);
    game.onAction('down', true);
    game.update(100);
    expect(world.playerY).toBeCloseTo(y + PLAYER_SPEED * 0.1, 5);
  });

  it('keeps moving the other way when one of two held keys is released', () => {
    const { game, world } = setup();
    game.onAction('up', true);
    game.onAction('down', true);
    const y = world.playerY;
    game.update(100);
    expect(world.playerY).toBe(y);
    game.onAction('up', false);
    game.update(100);
    expect(world.playerY).toBeGreaterThan(y);
  });

  it('ignores unknown actions', () => {
    const { game, world } = setup();
    const y = world.playerY;
    game.onAction('jump', true);
    game.update(100);
    expect(world.playerY).toBe(y);
  });

  it('reports the world score and ends when the match ends', () => {
    const { game, world } = setup({ options: { winScore: 5 } });
    for (let i = 0; i < 5; i++) {
      scorePoint(world, game, 'player');
    }
    expect(game.isOver).toBe(false);
    game.update(MATCH_END_MS + 16);
    expect(game.isOver).toBe(true);
    expect(game.score).toBe(world.score);
    expect(game.score).toBeGreaterThan(5 * POINT_SCORE);
  });

  it('is also over after a lost match, keeping only the points won', () => {
    const { game, world } = setup({ options: { winScore: 5 } });
    scorePoint(world, game, 'player');
    for (let i = 0; i < 5; i++) {
      scorePoint(world, game, 'cpu');
    }
    game.update(MATCH_END_MS + 16);
    expect(game.isOver).toBe(true);
    expect(game.score).toBe(POINT_SCORE);
  });

  it('starts over on reset and releases held keys', () => {
    const { game, world } = setup({ options: { winScore: 5 } });
    game.onAction('up', true);
    scorePoint(world, game, 'player');
    game.reset();
    expect(game.score).toBe(0);
    expect(game.isOver).toBe(false);
    expect(world.serveMs).toBe(SERVE_DELAY_MS);
    const y = world.playerY;
    game.update(100);
    expect(world.playerY).toBe(y);
    game.onAction('down', true);
    game.update(100);
    expect(world.playerY).toBeGreaterThan(y);
  });

  it('flashes the score for a moment after the player scores, unless motion is reduced', () => {
    const animated = setup({ reducedMotion: false });
    scorePoint(animated.world, animated.game, 'player');
    const seen = new Set<boolean>();
    for (let elapsed = 0; elapsed < SCORE_FLASH_MS; elapsed += 10) {
      seen.add(animated.game.scoreFlash);
      animated.game.update(10);
    }
    expect(seen).toEqual(new Set([true, false]));
    expect(animated.game.scoreFlash).toBe(false);

    const reduced = setup({ reducedMotion: true });
    scorePoint(reduced.world, reduced.game, 'player');
    expect(reduced.game.scoreFlash).toBe(false);
  });

  it('plays the matching sound for each event', () => {
    const { game, world, played } = setup();
    world.serveMs = 0;
    world.ballX = WIDTH / 2;
    world.ballY = FIELD_TOP + 1;
    world.ballVx = 0;
    world.ballVy = -100;
    game.update(16);
    expect(played.at(-1)).toBe(SOUNDS.wall);

    world.playerY = 30;
    world.ballX = PLAYER_X + PADDLE_WIDTH + 2;
    world.ballY = 30;
    world.ballVx = -100;
    world.ballVy = 0;
    game.update(16);
    expect(played.at(-1)).toBe(SOUNDS.paddle);

    scorePoint(world, game, 'player');
    expect(played.at(-1)).toBe(SOUNDS.score);
    scorePoint(world, game, 'cpu');
    expect(played.at(-1)).toBe(SOUNDS.miss);
  });

  it('plays the win and lose sounds', () => {
    const win = setup({ options: { winScore: 5 } });
    for (let i = 0; i < 5; i++) {
      scorePoint(win.world, win.game, 'player');
    }
    expect(win.played.at(-1)).toBe(SOUNDS.win);
    const lose = setup({ options: { winScore: 5 } });
    for (let i = 0; i < 5; i++) {
      scorePoint(lose.world, lose.game, 'cpu');
    }
    expect(lose.played.at(-1)).toBe(SOUNDS.lose);
  });

  it('disposes without error', () => {
    expect(() => setup().game.dispose()).not.toThrow();
  });
});

describe('PongGame rendering', () => {
  it('clears to the theme background and draws the net, paddles and ball, without wall lines', () => {
    const { game, world, screen } = setup();
    game.render();
    expect(screen.pixel(0, 0)).toBe(DARK.background);
    expect(screen.pixel(WIDTH - 1, HEIGHT - 1)).toBe(DARK.background);
    expect(screen.pixel(10, FIELD_TOP - 1)).toBe(DARK.background);
    expect(screen.pixel(10, FIELD_BOTTOM)).toBe(DARK.background);
    expect(screen.pixel(WIDTH / 2 - 1, FIELD_TOP)).toBe(DARK.foreground);
    expect(screen.pixel(WIDTH / 2 - 1, FIELD_TOP + 3)).toBe(DARK.background);

    const top = Math.round(world.playerY - PADDLE_HEIGHT / 2);
    expect(screen.pixel(PLAYER_X, top)).toBe(DARK.foreground);
    expect(screen.pixel(PLAYER_X + PADDLE_WIDTH - 1, top + PADDLE_HEIGHT - 1)).toBe(DARK.foreground);
    expect(screen.pixel(PLAYER_X, top - 1)).toBe(DARK.background);
    expect(screen.pixel(PLAYER_X, top + PADDLE_HEIGHT)).toBe(DARK.background);
    expect(screen.pixel(CPU_X, top)).toBe(DARK.accent);
    expect(screen.pixel(CPU_X + PADDLE_WIDTH - 1, top + PADDLE_HEIGHT - 1)).toBe(DARK.accent);

    const bx = Math.floor(world.ballX);
    const by = Math.floor(world.ballY);
    expect(screen.pixel(bx, by)).toBe(DARK.foreground);
    expect(screen.pixel(bx - Math.ceil(BALL_SIZE), by - Math.ceil(BALL_SIZE))).toBe(DARK.background);
  });

  it('draws paddles and ball where the world says they are', () => {
    const { game, world, screen } = setup();
    world.playerY = 20;
    world.cpuY = 50;
    world.serveMs = 0;
    world.ballX = 40;
    world.ballY = 35;
    game.render();
    expect(screen.pixel(PLAYER_X, 20)).toBe(DARK.foreground);
    expect(screen.pixel(PLAYER_X, 50)).toBe(DARK.background);
    expect(screen.pixel(CPU_X, 50)).toBe(DARK.accent);
    expect(screen.pixel(CPU_X, 20)).toBe(DARK.background);
    expect(screen.pixel(40, 35)).toBe(DARK.foreground);
    expect(screen.pixel(60, 35)).toBe(DARK.background);
  });

  it('draws both scores in the scoreboard strip', () => {
    const { game, world, screen } = setup();
    game.render();
    const blank = screen.count(DARK.foreground);
    world.playerScore = 8;
    world.cpuScore = 1;
    game.render();
    const inStrip = (x0: number, x1: number) => {
      let lit = 0;
      for (let y = 0; y < FIELD_TOP - 1; y++) {
        for (let x = x0; x < x1; x++) {
          lit += screen.pixel(x, y) === DARK.foreground ? 1 : 0;
        }
      }
      return lit;
    };
    expect(inStrip(0, WIDTH / 2 - 1)).toBe(13);
    expect(inStrip(WIDTH / 2, WIDTH)).toBe(8);
    expect(screen.count(DARK.foreground)).toBeGreaterThan(blank - 30);
  });

  it('draws two-digit scores without overlapping the net', () => {
    const { game, world, screen } = setup();
    world.playerScore = 11;
    world.cpuScore = 10;
    game.render();
    for (let y = 0; y < FIELD_TOP - 1; y++) {
      expect(screen.pixel(WIDTH / 2 - 1, y)).toBe(DARK.background);
    }
  });

  it.each([
    ['light', LIGHT],
    ['high-contrast', HIGH_CONTRAST],
  ])('draws in the %s theme colours', (_name, theme) => {
    const { game, screen } = setup({ theme });
    game.render();
    expect(screen.pixel(0, 0)).toBe(theme.background);
    expect(screen.pixel(10, FIELD_BOTTOM)).toBe(theme.background);
    expect(screen.count(theme.accent)).toBe(PADDLE_WIDTH * PADDLE_HEIGHT);
    expect(screen.count(DARK.foreground)).toBe(0);
  });

  it('redraws in the new colours after a theme change', () => {
    const { game, screen } = setup();
    game.render();
    game.onThemeChange(LIGHT);
    game.render();
    expect(screen.pixel(0, 0)).toBe(LIGHT.background);
    expect(screen.count(DARK.background)).toBe(0);
    expect(screen.count(LIGHT.accent)).toBe(PADDLE_WIDTH * PADDLE_HEIGHT);
  });

  it('draws the always-dark palette when the theme option is dark', () => {
    const { game, screen } = setup({ options: { theme: 'dark' } });
    game.render();
    expect(screen.pixel(0, 0)).toBe('#0b1020');
    expect(screen.pixel(10, FIELD_BOTTOM)).toBe('#0b1020');
    expect(screen.count('#3ee0ff')).toBe(PADDLE_WIDTH * PADDLE_HEIGHT);
  });

  it('updates the palette immediately on configure, without a reset', () => {
    const { game, screen } = setup();
    game.render();
    expect(screen.pixel(0, 0)).toBe(DARK.background);
    game.configure({ theme: 'dark' });
    game.render();
    expect(screen.pixel(0, 0)).toBe('#0b1020');
  });

  it('keeps the dark palette through a VS Code theme change while themeMode is dark', () => {
    const { game, screen } = setup({ options: { theme: 'dark' } });
    game.onThemeChange(LIGHT);
    game.render();
    expect(screen.pixel(0, 0)).toBe('#0b1020');
    expect(screen.pixel(10, FIELD_BOTTOM)).toBe('#0b1020');
  });

  it('keeps re-deriving colours from the active theme while themeMode is auto', () => {
    const { game, screen } = setup({ options: { theme: 'auto' } });
    game.onThemeChange(LIGHT);
    game.render();
    expect(screen.pixel(0, 0)).toBe(LIGHT.background);
    expect(screen.count(LIGHT.accent)).toBe(PADDLE_WIDTH * PADDLE_HEIGHT);
  });

  it('hides the ball once the match has ended', () => {
    const { game, world, screen } = setup({ options: { winScore: 5 } });
    for (let i = 0; i < 5; i++) {
      scorePoint(world, game, 'player');
    }
    game.render();
    const ink = screen.count(DARK.foreground);
    const bx = Math.round(world.ballX - BALL_SIZE / 2);
    const by = Math.round(world.ballY - BALL_SIZE / 2);
    expect(screen.pixel(bx, by)).not.toBe(DARK.foreground);
    expect(ink).toBeGreaterThan(0);
  });

  it('blinks the winner’s score at the end of a match, unless motion is reduced', () => {
    const lit = (game: PongGame, screen: FakeContext): number => {
      game.render();
      let count = 0;
      for (let y = 0; y < FIELD_TOP - 1; y++) {
        for (let x = 0; x < WIDTH / 2 - 1; x++) {
          count += screen.pixel(x, y) === DARK.foreground ? 1 : 0;
        }
      }
      return count;
    };
    const animated = setup({ reducedMotion: false, options: { winScore: 5 } });
    for (let i = 0; i < 5; i++) {
      scorePoint(animated.world, animated.game, 'player');
    }
    const seen = new Set<number>();
    for (let elapsed = 0; elapsed < 2 * BLINK_PERIOD_MS; elapsed += 10) {
      seen.add(lit(animated.game, animated.screen));
      animated.game.update(10);
    }
    expect(seen.has(0)).toBe(true);
    expect(seen.size).toBe(2);

    const reduced = setup({ reducedMotion: true, options: { winScore: 5 } });
    for (let i = 0; i < 5; i++) {
      scorePoint(reduced.world, reduced.game, 'player');
    }
    const steady = new Set<number>();
    for (let elapsed = 0; elapsed < 2 * BLINK_PERIOD_MS; elapsed += 10) {
      steady.add(lit(reduced.game, reduced.screen));
      reduced.game.update(10);
    }
    expect(steady.size).toBe(1);
  });
});

describe('PongGame effects', () => {
  it('adds glow and gradients in normal themes but keeps flat shapes in high contrast', () => {
    const normal = setup();
    normal.game.render();
    expect(normal.screen.calls).toContain('glow');
    expect(normal.screen.calls).toContain('gradient');

    const flat = setup({ theme: HIGH_CONTRAST, reducedMotion: false });
    scorePoint(flat.world, flat.game, 'player');
    flat.game.render();
    expect(flat.screen.calls).not.toContain('glow');
    expect(flat.screen.calls).not.toContain('gradient');
    expect((flat.game as unknown as { sparks: { activeCount: number } }).sparks.activeCount).toBe(0);
  });

  it('bursts sparks and shakes the screen on a goal, then settles', () => {
    const { game, world, screen } = setup({ reducedMotion: false });
    scorePoint(world, game, 'player');
    const sparks = (game as unknown as { sparks: { activeCount: number } }).sparks;
    expect(sparks.activeCount).toBeGreaterThan(0);
    game.render();
    expect(screen.calls.find((call) => call.startsWith('translate'))).not.toBe('translate 0 0');
    game.update(1000);
    expect(sparks.activeCount).toBe(0);
    screen.calls.length = 0;
    game.render();
    expect(screen.calls.find((call) => call.startsWith('translate'))).toBe('translate 0 0');
  });

  it('skips sparks, shake and the ball trail when motion is reduced', () => {
    const { game, world, screen } = setup({ reducedMotion: true });
    world.serveMs = 0;
    world.ballVx = 60;
    world.ballVy = 10;
    scorePoint(world, game, 'player');
    game.update(16);
    const internals = game as unknown as { sparks: { activeCount: number }; trail: { size: number } };
    expect(internals.sparks.activeCount).toBe(0);
    expect(internals.trail.size).toBe(0);
    game.render();
    expect(screen.calls.find((call) => call.startsWith('translate'))).toBe('translate 0 0');
  });

  it('records a ball trail while the ball moves', () => {
    const { game, world } = setup({ reducedMotion: false });
    world.serveMs = 0;
    world.ballX = 40;
    world.ballY = 35;
    world.ballVx = 20;
    world.ballVy = 0;
    for (let i = 0; i < 5; i++) {
      game.update(16);
    }
    expect((game as unknown as { trail: { size: number } }).trail.size).toBeGreaterThan(1);
  });
});