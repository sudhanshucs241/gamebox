import { describe, expect, it } from 'vitest';
import { sanitizeDetail } from '../../../../src/shared/scoring';
import {
  DEFAULT_DIFFICULTY,
  DEFAULT_THEME_MODE,
  DEFAULT_WIN_SCORE,
  DIFFICULTY_LABELS,
  manifest,
  PONG_DIFFICULTIES,
  PONG_THEME_MODES,
  PONG_WIN_SCORES,
  THEME_MODE_LABELS,
  toPongOptions,
} from '../../../../src/webview/games/pong/manifest';

describe('pong manifest', () => {
  it('declares the difficulty, win score and theme options', () => {
    expect(manifest.id).toBe('pong');
    expect(manifest.title).toBe('Pong');
    expect(manifest.actions).toEqual(['up', 'down', 'pause']);
    expect(manifest.modes).toEqual(['single']);
    expect(manifest.options).toEqual([
      { id: 'difficulty', values: PONG_DIFFICULTIES },
      { id: 'winScore', values: PONG_WIN_SCORES },
      { id: 'theme', values: PONG_THEME_MODES },
    ]);
    expect(PONG_DIFFICULTIES).toContain(DEFAULT_DIFFICULTY);
    expect(PONG_WIN_SCORES).toContain(DEFAULT_WIN_SCORE);
    expect(PONG_THEME_MODES).toContain(DEFAULT_THEME_MODE);
    expect(DEFAULT_WIN_SCORE).toBe(7);
    expect(DEFAULT_THEME_MODE).toBe('auto');
  });

  it('labels every difficulty with a valid score detail', () => {
    expect(Object.keys(DIFFICULTY_LABELS).sort()).toEqual([...PONG_DIFFICULTIES].sort());
    for (const difficulty of PONG_DIFFICULTIES) {
      const detail = `${DIFFICULTY_LABELS[difficulty]} to 11`;
      expect(sanitizeDetail(detail)).toBe(detail);
    }
  });

  it('labels every theme mode', () => {
    expect(Object.keys(THEME_MODE_LABELS).sort()).toEqual([...PONG_THEME_MODES].sort());
    expect(THEME_MODE_LABELS.auto).toBe('Auto');
    expect(THEME_MODE_LABELS.dark).toBe('Dark');
  });

  it('keeps valid options', () => {
    expect(toPongOptions({ difficulty: 'hard', winScore: 11, theme: 'dark' })).toEqual({
      difficulty: 'hard',
      winScore: 11,
      themeMode: 'dark',
    });
  });

  it.each([
    ['missing', {}],
    ['unknown values', { difficulty: 'insane', winScore: 9, theme: 'neon' }],
    ['wrong types', { difficulty: 1, winScore: '7', theme: 1 }],
  ])('falls back to defaults when %s', (_label, raw) => {
    expect(toPongOptions(raw)).toEqual({ difficulty: DEFAULT_DIFFICULTY, winScore: DEFAULT_WIN_SCORE, themeMode: DEFAULT_THEME_MODE });
  });

  it.each([
    ['missing', {}],
    ['unknown value', { theme: 'neon' }],
    ['wrong type', { theme: 1 }],
  ])('falls back to auto theme when %s', (_label, raw) => {
    expect(toPongOptions(raw).themeMode).toBe(DEFAULT_THEME_MODE);
  });

  it('keeps a valid theme mode', () => {
    expect(toPongOptions({ theme: 'dark' }).themeMode).toBe('dark');
    expect(toPongOptions({ theme: 'auto' }).themeMode).toBe('auto');
  });
});
