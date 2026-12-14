import { describe, expect, it } from 'vitest';
import type { ThemeInfo } from '../../../../src/webview/engine/Theme';
import { buildPalette } from '../../../../src/webview/games/pong/palette';

const DARK: ThemeInfo = { kind: 'dark', background: '#000001', foreground: '#00000f', accent: '#0000aa' };
const LIGHT: ThemeInfo = { kind: 'light', background: '#fffffe', foreground: '#111111', accent: '#aa0000' };
const HIGH_CONTRAST: ThemeInfo = { kind: 'high-contrast', background: '#000000', foreground: '#ffffff', accent: '#f38518' };
const HIGH_CONTRAST_LIGHT: ThemeInfo = { kind: 'high-contrast-light', background: '#ffffff', foreground: '#000000', accent: '#0f4a85' };

const DARK_PALETTE = {
  background: '#0b1020',
  ink: '#f5f7ff',
  accent: '#3ee0ff',
  highContrast: false,
  vignetteAlpha: 0.45,
};

describe('pong palette', () => {
  it.each([
    ['dark', DARK],
    ['light', LIGHT],
  ])('uses the always-dark palette for the %s theme when themeMode is dark', (_name, theme) => {
    expect(buildPalette(theme, 'dark')).toEqual(DARK_PALETTE);
  });

  it.each([
    ['high-contrast', HIGH_CONTRAST],
    ['high-contrast-light', HIGH_CONTRAST_LIGHT],
  ])('ignores dark themeMode for the %s theme, keeping theme-derived colours', (_name, theme) => {
    expect(buildPalette(theme, 'dark')).toEqual({
      background: theme.background,
      ink: theme.foreground,
      accent: theme.accent,
      highContrast: true,
      vignetteAlpha: 0.35,
    });
  });

  it.each([
    ['dark', DARK, 0.35],
    ['light', LIGHT, 0.12],
    ['high-contrast', HIGH_CONTRAST, 0.35],
  ])('derives colours from the %s theme when themeMode is auto', (_name, theme, vignetteAlpha) => {
    expect(buildPalette(theme, 'auto')).toEqual({
      background: theme.background,
      ink: theme.foreground,
      accent: theme.accent,
      highContrast: theme.kind === 'high-contrast',
      vignetteAlpha,
    });
  });

  it('defaults to auto when themeMode is omitted', () => {
    expect(buildPalette(DARK)).toEqual(buildPalette(DARK, 'auto'));
    expect(buildPalette(LIGHT)).toEqual(buildPalette(LIGHT, 'auto'));
  });
});
