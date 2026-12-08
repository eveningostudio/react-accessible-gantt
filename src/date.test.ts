import { describe, expect, it } from 'vitest';
import {
  addMonths,
  dayOfWeek,
  endOfMonth,
  formatIsoDay,
  fromDay,
  isoWeek,
  startOfMonth,
  startOfWeek,
  startOfYear,
  toDay,
} from './date';

const d = (iso: string): number => toDay(iso) as number;

describe('toDay', () => {
  it('gives the same answer for a string it has seen before', () => {
    expect(toDay('2026-02-30')).toBeUndefined();
    expect(toDay('2026-02-30')).toBeUndefined();
    expect(toDay('2026-03-02')).toBe(20514);
    expect(toDay('2026-03-02')).toBe(20514);
  });

  it('counts days from 1970-01-01', () => {
    expect(toDay('1970-01-01')).toBe(0);
    expect(toDay('1970-01-02')).toBe(1);
    expect(toDay('1969-12-31')).toBe(-1);
    expect(toDay('2026-03-02')).toBe(20514);
  });

  it('ignores the time part of ISO strings', () => {
    expect(toDay('2026-03-02T23:59:59Z')).toBe(d('2026-03-02'));
  });

  it('uses the local calendar date of a Date', () => {
    expect(toDay(new Date(2026, 2, 2, 23, 30))).toBe(d('2026-03-02'));
    expect(toDay(new Date(2026, 2, 2, 0, 0))).toBe(d('2026-03-02'));
  });

  it('is not affected by DST changes', () => {
    // Europe switches to summer time on 2026-03-29.
    expect(d('2026-03-30') - d('2026-03-28')).toBe(2);
    expect(toDay(new Date(2026, 2, 30)) as number).toBe(d('2026-03-30'));
  });

  it.each(['', 'yesterday', '2026-02-30', '2026-13-01', '2026-3-1', '02/03/2026'])(
    'rejects %j',
    (input) => {
      expect(toDay(input)).toBeUndefined();
    },
  );

  it('rejects invalid Dates', () => {
    expect(toDay(new Date('nope'))).toBeUndefined();
  });

  it('handles leap years', () => {
    expect(toDay('2028-02-29')).toBeDefined();
    expect(toDay('2026-02-29')).toBeUndefined();
  });
});

describe('fromDay / formatIsoDay', () => {
  it('round-trips', () => {
    for (const iso of ['1970-01-01', '2000-02-29', '2026-12-31', '1969-07-20']) {
      expect(formatIsoDay(d(iso))).toBe(iso);
      expect(fromDay(d(iso)).getUTCHours()).toBe(0);
    }
  });
});

describe('weeks', () => {
  it('knows the day of the week', () => {
    expect(dayOfWeek(d('1970-01-01'))).toBe(4); // Thursday
    expect(dayOfWeek(d('2026-12-08'))).toBe(2); // Tuesday
    expect(dayOfWeek(d('1969-12-28'))).toBe(0); // Sunday, negative day number
  });

  it('finds the start of the week for any first weekday', () => {
    const tuesday = d('2026-12-08');
    expect(formatIsoDay(startOfWeek(tuesday, 1))).toBe('2026-12-07');
    expect(formatIsoDay(startOfWeek(tuesday, 0))).toBe('2026-12-06');
    expect(formatIsoDay(startOfWeek(tuesday, 6))).toBe('2026-12-05');
    expect(formatIsoDay(startOfWeek(tuesday, 2))).toBe('2026-12-08');
  });

  it.each([
    ['2026-01-01', 1],
    ['2026-12-08', 50],
    ['2026-12-31', 53],
    ['2027-01-03', 53],
    ['2027-01-04', 1],
    ['2024-12-30', 1],
  ])('ISO week of %s is %i', (iso, week) => {
    expect(isoWeek(d(iso))).toBe(week);
  });
});

describe('months and years', () => {
  it('finds month boundaries', () => {
    expect(formatIsoDay(startOfMonth(d('2026-02-17')))).toBe('2026-02-01');
    expect(formatIsoDay(endOfMonth(d('2026-02-17')))).toBe('2026-02-28');
    expect(formatIsoDay(endOfMonth(d('2028-02-01')))).toBe('2028-02-29');
  });

  it('adds months across years', () => {
    expect(formatIsoDay(addMonths(d('2026-11-30'), 2))).toBe('2027-01-01');
    expect(formatIsoDay(addMonths(d('2026-01-31'), -1))).toBe('2025-12-01');
  });

  it('finds the start of the year', () => {
    expect(formatIsoDay(startOfYear(d('2026-12-08')))).toBe('2026-01-01');
  });
});
