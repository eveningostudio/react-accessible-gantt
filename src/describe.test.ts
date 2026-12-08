import { describe, expect, it } from 'vitest';
import { toDay as parseDay } from './date';
import { createFormatters } from './describe';

const toDay = (iso: string): number => parseDay(iso) ?? Number.NaN;

describe('createFormatters', () => {
  it('writes days in ranges as in single dates', () => {
    const italian = createFormatters('it-IT');
    expect(italian.formatDay(toDay('2026-01-05'))).toBe('5 gen 2026');
    expect(italian.formatRange(toDay('2026-01-05'), toDay('2026-02-19'))).toMatch(
      /^5 gen\s*–\s*19 feb 2026$/,
    );
    expect(italian.formatRange(toDay('2026-01-05'), toDay('2026-01-09'))).toMatch(
      /^5\s*–\s*9 gen 2026$/,
    );
  });

  it('leaves other locales as Intl formats them', () => {
    const en = createFormatters('en-US');
    const day = toDay('2026-01-05');
    expect(en.formatRange(day, toDay('2026-02-19'))).toBe(
      en.date.formatRange(day * 86_400_000, toDay('2026-02-19') * 86_400_000),
    );
  });
});
