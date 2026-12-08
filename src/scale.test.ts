import { describe, expect, it } from 'vitest';
import { formatIsoDay, toDay } from './date';
import { messagesEn } from './messages';
import { buildScale, PX_PER_DAY, timelineRange, weekendBackground } from './scale';

const d = (iso: string): number => toDay(iso) as number;
const iso = (range: { start: number; end: number }): [string, string] => [
  formatIsoDay(range.start),
  formatIsoDay(range.end),
];

describe('timelineRange', () => {
  const min = d('2026-03-04'); // Wednesday
  const max = d('2026-03-20'); // Friday

  it('pads by a week and aligns to whole weeks in the day zoom', () => {
    expect(iso(timelineRange(min, max, 'day', 1))).toEqual(['2026-02-23', '2026-03-29']);
    expect(iso(timelineRange(min, max, 'day', 0))).toEqual(['2026-02-22', '2026-03-28']);
  });

  it('pads by two weeks in the week zoom', () => {
    expect(iso(timelineRange(min, max, 'week', 1))).toEqual(['2026-02-16', '2026-04-05']);
  });

  it('pads by a month and aligns to whole months in the month zoom', () => {
    expect(iso(timelineRange(min, max, 'month', 1))).toEqual(['2026-02-01', '2026-04-30']);
  });
});

describe('buildScale', () => {
  it('labels days and months in the day zoom', () => {
    const range = { start: d('2026-03-30'), end: d('2026-04-02') };
    const scale = buildScale(range, 'day', 'en-GB', 1, messagesEn);
    expect(scale.top.map((c) => c.label)).toEqual(['March 2026', 'April 2026']);
    expect(scale.top.map((c) => iso(c))).toEqual([
      ['2026-03-30', '2026-03-31'],
      ['2026-04-01', '2026-04-02'],
    ]);
    expect(scale.bottom.map((c) => `${c.sublabel} ${c.label}`)).toEqual([
      'M 30',
      'T 31',
      'W 1',
      'T 2',
    ]);
  });

  it('labels weeks with their first day and ISO week number', () => {
    const range = { start: d('2026-03-02'), end: d('2026-03-15') };
    const scale = buildScale(range, 'week', 'it-IT', 1, messagesEn);
    expect(scale.bottom.map((c) => [c.label, c.sublabel])).toEqual([
      ['2 mar', 'W10'],
      ['9 mar', 'W11'],
    ]);
  });

  it('omits ISO week numbers when weeks start on Sunday', () => {
    const range = { start: d('2026-03-01'), end: d('2026-03-07') };
    const scale = buildScale(range, 'week', 'en-US', 0, messagesEn);
    expect(scale.bottom[0]?.sublabel).toBeUndefined();
  });

  it('labels years and months in the month zoom', () => {
    const range = { start: d('2026-11-01'), end: d('2027-02-28') };
    const scale = buildScale(range, 'month', 'en-GB', 1, messagesEn);
    expect(scale.top.map((c) => c.label)).toEqual(['2026', '2027']);
    expect(scale.bottom.map((c) => c.label)).toEqual(['Nov', 'Dec', 'Jan', 'Feb']);
    expect(iso(scale.top[0] as { start: number; end: number })).toEqual([
      '2026-11-01',
      '2026-12-31',
    ]);
  });

  it('clips cells to the range', () => {
    const range = { start: d('2026-03-04'), end: d('2026-03-10') };
    const scale = buildScale(range, 'week', 'en', 1, messagesEn);
    expect(iso(scale.bottom[0] as { start: number; end: number })).toEqual([
      '2026-03-04',
      '2026-03-08',
    ]);
    expect(iso(scale.bottom.at(-1) as { start: number; end: number })).toEqual([
      '2026-03-09',
      '2026-03-10',
    ]);
  });
});

describe('weekendBackground', () => {
  it('shades Saturday and Sunday in a repeating week', () => {
    const range = { start: d('2026-03-02'), end: d('2026-03-15') }; // starts on Monday
    const bg = weekendBackground(range, 'day', [6, 0]);
    const px = PX_PER_DAY.day;
    expect(bg?.size).toBe(`${7 * px}px 100%`);
    expect(bg?.image).toContain(`var(--rag-weekend) ${5 * px}px ${6 * px}px`);
    expect(bg?.image).toContain(`var(--rag-weekend) ${6 * px}px ${7 * px}px`);
    expect(bg?.image).toContain(`transparent 0px ${px}px`);
  });

  it('is not drawn in the month zoom', () => {
    expect(weekendBackground({ start: 0, end: 10 }, 'month', [6, 0])).toBeUndefined();
  });
});
