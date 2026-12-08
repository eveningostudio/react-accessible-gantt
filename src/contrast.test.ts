// Checks the contrast ratios the README promises (WCAG 1.4.3 and 1.4.11), straight from
// the custom properties in styles.css, for the light and the dark theme.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const css = readFileSync(new URL('./styles.css', import.meta.url), 'utf8');

function block(selector: string): Record<string, string> {
  const start = css.indexOf(`${selector} {`);
  const body = css.slice(start, css.indexOf('}', start));
  const vars: Record<string, string> = {};
  for (const [, name, value] of body.matchAll(/--rag-([\w-]+):\s*(#[0-9a-f]{6})/gi)) {
    if (name && value) vars[name] = value;
  }
  return vars;
}

function luminance(hex: string): number {
  const channel = (i: number): number => {
    const c = Number.parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.040_45 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
}

function ratio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].toSorted((x, y) => y - x);
  return ((hi ?? 0) + 0.05) / ((lo ?? 0) + 0.05);
}

const themes = {
  light: block('.rag'),
  dark: block(".rag[data-theme='dark']"),
};

describe.each(Object.entries(themes))('%s theme', (_theme, color) => {
  const c = (name: string): string => {
    const value = color[name];
    if (!value) throw new Error(`--rag-${name} not found`);
    return value;
  };

  it.each([
    ['text', 'fg', 'bg', 4.5],
    ['secondary text', 'muted', 'bg', 4.5],
    ['task bar outline', 'bar', 'bg', 3],
    ['task progress against its track', 'bar', 'bar-track', 3],
    ['milestone', 'milestone', 'bg', 3],
    ['late marker', 'late', 'bg', 3],
    ['dependency arrows', 'dependency', 'bg', 3],
    ['critical bars and arrows', 'critical', 'bg', 3],
    ['critical bars on weekends', 'critical', 'weekend', 3],
    ['critical progress against its track', 'critical', 'critical-track', 3],
  ])('%s: --rag-%s on --rag-%s ≥ %s:1', (_, fg, bg, min) => {
    expect(ratio(c(fg), c(bg))).toBeGreaterThanOrEqual(min);
  });
});

it('defines the same colors in the automatic dark theme as in the dark one', () => {
  const start = css.indexOf('@media (prefers-color-scheme: dark)');
  const auto = css.slice(start, css.indexOf('}', start));
  for (const [name, value] of Object.entries(themes.dark)) {
    expect(auto, `--rag-${name}`).toContain(`--rag-${name}: ${value}`);
  }
});
