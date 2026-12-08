# 7. Critical path on the plan as it is

Date: 2026-12-08 · Status: accepted

## Context

Agencies juggle several jobs at once and want to see, per job, which tasks cannot slip.
Scheduling tools answer this with the critical path method (CPM): a forward pass for the
earliest dates, a backward pass for the latest, and float as the difference. That
assumes the tool owns the schedule. This chart does not: tasks come in with fixed dates
(ADR 6), and the application decides what moves.

Tried on the sample plan, plain calendar-day float showed nothing useful: a task ending
on Friday followed by one starting on Monday had two days of float, so almost no chain
was critical. A closure on its own row, measured against itself, was always critical.

## Decision

- Backward pass only, on the dates as given. A task's latest finish is the day before
  its most constraining successor's latest start or, without successors, the end of its
  top-level group. Tasks outside any group use the end of the whole plan.
- Float is counted in working days, with the weekend that the `locale` already gives the
  chart (ADR 2 days, `Intl` week info). Zero or less is critical; less means a dependency
  is violated, which is worth seeing too.
- Groups are never critical: their dates are derived.
- An arrow is critical when both ends are and no working day separates them.
- Cycles are ignored by the traversal rather than reported.
  The pass is iterative, so a 50,000-task chain does not overflow the stack.
- It is opt-in (`criticalPath`), computed only when on, and recomputed with the tasks.
- Shown with shape as well as color (double border, ring, thicker arrows) and in words in
  each description and table row, for WCAG 1.4.1. Contrast of the new colors in both
  themes is checked by a unit test reading `styles.css`.

## Consequences

- The result matches what a planner sees on screen: no hidden reschedule. A task with a
  late start that could still move earlier is judged by its current dates.
- Public holidays and custom calendars are not known, so a hand-over across a holiday
  shows a day of float. Custom non-working days are on the roadmap.
- About 0.6 kB of JavaScript and 0.3 kB of CSS, gzipped.
