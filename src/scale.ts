import {
  addMonths,
  dayOfWeek,
  endOfMonth,
  isoWeek,
  startOfMonth,
  startOfWeek,
  startOfYear,
} from './date';
import { dateFormat } from './locale';
import type { GanttMessages } from './messages';
import type { Zoom } from './types';

/** Horizontal size of one day for each zoom level. */
export const PX_PER_DAY: Record<Zoom, number> = { day: 36, week: 16, month: 4 };

/** Inclusive range of day numbers shown on the timeline. */
export interface DayRange {
  start: number;
  end: number;
}

/** The visible range: the tasks' dates plus some room, aligned to the header units. */
export function timelineRange(
  min: number,
  max: number,
  zoom: Zoom,
  weekStartsOn: number,
): DayRange {
  switch (zoom) {
    case 'day':
      return {
        start: startOfWeek(min - 7, weekStartsOn),
        end: startOfWeek(max + 7, weekStartsOn) + 6,
      };
    case 'week':
      return {
        start: startOfWeek(min - 14, weekStartsOn),
        end: startOfWeek(max + 14, weekStartsOn) + 6,
      };
    case 'month':
      return { start: addMonths(min, -1), end: endOfMonth(addMonths(max, 1)) };
  }
}

/** A header cell covering the days `start`…`end` (inclusive, clipped to the range). */
export interface ScaleCell {
  key: string;
  start: number;
  end: number;
  label: string;
  sublabel?: string;
}

export interface Scale {
  top: ScaleCell[];
  bottom: ScaleCell[];
}

const toMs = (day: number): number => day * 86_400_000;

function cells(
  range: DayRange,
  first: number,
  next: (start: number) => number,
  make: (start: number) => Omit<ScaleCell, 'start' | 'end' | 'key'>,
): ScaleCell[] {
  const result: ScaleCell[] = [];
  for (let start = first; start <= range.end; start = next(start)) {
    const end = next(start) - 1;
    result.push({
      key: String(start),
      start: Math.max(start, range.start),
      end: Math.min(end, range.end),
      ...make(start),
    });
  }
  return result;
}

/** Two header rows for a zoom level, labelled with `Intl` in the given locale. */
export function buildScale(
  range: DayRange,
  zoom: Zoom,
  locale: string | undefined,
  weekStartsOn: number,
  messages: Pick<GanttMessages, 'week'>,
): Scale {
  const monthYear = dateFormat(locale, { month: 'long', year: 'numeric' });
  const months = (): ScaleCell[] =>
    cells(
      range,
      startOfMonth(range.start),
      (s) => addMonths(s, 1),
      (s) => ({
        label: monthYear.format(toMs(s)),
      }),
    );

  switch (zoom) {
    case 'day': {
      const dayNumber = dateFormat(locale, { day: 'numeric' });
      const weekday = dateFormat(locale, { weekday: 'narrow' });
      return {
        top: months(),
        bottom: cells(
          range,
          range.start,
          (s) => s + 1,
          (s) => ({
            label: dayNumber.format(toMs(s)),
            sublabel: weekday.format(toMs(s)),
          }),
        ),
      };
    }
    case 'week': {
      const dayMonth = dateFormat(locale, { day: 'numeric', month: 'short' });
      return {
        top: months(),
        bottom: cells(
          range,
          startOfWeek(range.start, weekStartsOn),
          (s) => s + 7,
          (s) => ({
            label: dayMonth.format(toMs(s)),
            // ISO week numbers only make sense for weeks starting on Monday.
            ...(weekStartsOn === 1 ? { sublabel: messages.week(isoWeek(s)) } : {}),
          }),
        ),
      };
    }
    case 'month': {
      const year = dateFormat(locale, { year: 'numeric' });
      const month = dateFormat(locale, { month: 'short' });
      return {
        top: cells(
          range,
          startOfYear(range.start),
          (s) => startOfYear(s + 366),
          (s) => ({
            label: year.format(toMs(s)),
          }),
        ),
        bottom: cells(
          range,
          startOfMonth(range.start),
          (s) => addMonths(s, 1),
          (s) => ({
            label: month.format(toMs(s)),
          }),
        ),
      };
    }
  }
}

/**
 * CSS background that shades weekend days, repeating every week.
 * `undefined` for the month zoom, where a day is too narrow to shade.
 */
export function weekendBackground(
  range: DayRange,
  zoom: Zoom,
  weekend: readonly number[],
): { image: string; size: string } | undefined {
  if (zoom === 'month' || weekend.length === 0) return undefined;
  const px = PX_PER_DAY[zoom];
  const stops: string[] = [];
  for (let i = 0; i < 7; i++) {
    const shaded = weekend.includes(dayOfWeek(range.start + i));
    const color = shaded ? 'var(--rag-weekend)' : 'transparent';
    stops.push(`${color} ${i * px}px ${(i + 1) * px}px`);
  }
  return { image: `linear-gradient(to right, ${stops.join(', ')})`, size: `${7 * px}px 100%` };
}
