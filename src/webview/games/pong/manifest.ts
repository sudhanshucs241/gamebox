import type { GameManifestSource, GameOptionValue } from '../../../shared/types';

export const PONG_DIFFICULTIES = ['easy', 'normal', 'hard'] as const;
export const PONG_WIN_SCORES = [5, 7, 11] as const;
export const PONG_THEME_MODES = ['auto', 'dark'] as const;

export type PongDifficulty = (typeof PONG_DIFFICULTIES)[number];
export type PongWinScore = (typeof PONG_WIN_SCORES)[number];
export type PongThemeMode = (typeof PONG_THEME_MODES)[number];

export const DEFAULT_DIFFICULTY: PongDifficulty = 'normal';
export const DEFAULT_WIN_SCORE: PongWinScore = 7;
export const DEFAULT_THEME_MODE: PongThemeMode = 'auto';

export const DIFFICULTY_LABELS: Readonly<Record<PongDifficulty, string>> = {
  easy: 'Easy',
  normal: 'Normal',
  hard: 'Hard',
};

export const THEME_MODE_LABELS: Readonly<Record<PongThemeMode, string>> = {
  auto: 'Auto',
  dark: 'Dark',
};

export interface PongOptions {
  readonly difficulty: PongDifficulty;
  readonly winScore: PongWinScore;
  readonly themeMode: PongThemeMode;
}

export const manifest: GameManifestSource = {
  id: 'pong',
  title: 'Pong',
  description: 'Classic paddle duel against the CPU.',
  icon: 'circle-filled',
  actions: ['up', 'down', 'pause'],
  modes: ['single'],
  options: [
    { id: 'difficulty', values: PONG_DIFFICULTIES },
    { id: 'winScore', values: PONG_WIN_SCORES },
    { id: 'theme', values: PONG_THEME_MODES },
  ],
};

/** Narrows raw option values (settings are user-editable) to valid Pong options, falling back to defaults. */
export function toPongOptions(raw: Readonly<Record<string, GameOptionValue>>): PongOptions {
  const difficulty = PONG_DIFFICULTIES.find((value) => value === raw.difficulty) ?? DEFAULT_DIFFICULTY;
  const winScore = PONG_WIN_SCORES.find((value) => value === raw.winScore) ?? DEFAULT_WIN_SCORE;
  const themeMode = PONG_THEME_MODES.find((value) => value === raw.theme) ?? DEFAULT_THEME_MODE;
  return { difficulty, winScore, themeMode };
}
