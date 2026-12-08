# 2. Whole calendar days instead of timestamps

Date: 2026-12-08 · Status: accepted

## Context

Project plans speak in days: "starts 3 March, ends 14 March". JavaScript `Date` objects
are instants in time. Mixing the two causes the classic bugs: a task drawn one day off
for users west of UTC, or a bar one hour short across a daylight saving change. Date
libraries (date-fns, Day.js, Luxon) solve this but add kilobytes, and `Temporal` is not
yet available in every browser the component targets.

## Decision

Convert every input to an integer **day number** (days since 1970-01-01) as soon as it
enters the component. `YYYY-MM-DD` strings are parsed by hand; `Date` objects use their
local calendar date. All layout math (positions, ranges, weeks, months) is integer
arithmetic on day numbers. For display, day numbers become UTC-midnight timestamps and
are formatted with `Intl.DateTimeFormat` using `timeZone: 'UTC'`.

## Consequences

- No time zone or DST bugs by construction, covered by unit tests.
- No date library: one small, fully tested module (`src/date.ts`).
- Sub-day scheduling (hours) is out of scope. It would need a different model.
