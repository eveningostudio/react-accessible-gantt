import { describe, expect, it } from 'vitest';
import { toDay } from './date';
import { dateFormat, localeWeekend, localeWeekStart } from './locale';

describe('localeWeekStart', () => {
  it('follows the locale', () => {
    expect(localeWeekStart('it-IT')).toBe(1);
    expect(localeWeekStart('de-DE')).toBe(1);
    expect(localeWeekStart('en-US')).toBe(0);
  });

  it('falls back to Monday for an invalid locale', () => {
    expect(localeWeekStart('not a locale!')).toBe(1);
  });
});

describe('localeWeekend', () => {
  it('returns Saturday and Sunday for European locales', () => {
    expect(localeWeekend('fr-FR').toSorted((a, b) => a - b)).toEqual([0, 6]);
  });
});

describe('dateFormat', () => {
  it('formats day numbers in UTC, whatever the host time zone', () => {
    const day = toDay('2026-03-02') as number;
    const format = dateFormat('it-IT', { day: 'numeric', month: 'long', year: 'numeric' });
    expect(format.format(day * 86_400_000)).toBe('2 marzo 2026');
  });

  it('caches formatters', () => {
    expect(dateFormat('en', { month: 'short' })).toBe(dateFormat('en', { month: 'short' }));
  });
});
