import type { ThemeInfo } from '../../engine/Theme';
import type { PongThemeMode } from './manifest';

/** The player's paddle, ball, walls and scoreboard use `ink`; the CPU paddle uses `accent`. */
export interface PongPalette {
  readonly background: string;
  readonly ink: string;
  readonly accent: string;
  /** High-contrast themes draw flat shapes only: no glow, gradients, transparency or particles. */
  readonly highContrast: boolean;
  /** Opacity of the dark vignette over the court. */
  readonly vignetteAlpha: number;
}

/** A polished, always-dark court used when `themeMode` is `'dark'`, regardless of the active VS Code theme. */
const DARK_PALETTE: PongPalette = {
  background: '#0b1020',
  ink: '#f5f7ff',
  accent: '#3ee0ff',
  highContrast: false,
  vignetteAlpha: 0.45,
};

/** Theme values are raw CSS colours, used directly as `fillStyle`, so high-contrast themes carry through. */
export function buildPalette(theme: ThemeInfo, themeMode: PongThemeMode = 'auto'): PongPalette {
  const highContrast = theme.kind === 'high-contrast' || theme.kind === 'high-contrast-light';
  if (!highContrast && themeMode === 'dark') {
    return DARK_PALETTE;
  }
  return {
    background: theme.background,
    ink: theme.foreground,
    accent: theme.accent,
    highContrast,
    vignetteAlpha: theme.kind === 'light' ? 0.12 : 0.35,
  };
}
