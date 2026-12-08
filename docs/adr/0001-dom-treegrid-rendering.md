# 1. DOM treegrid instead of canvas or SVG

Date: 2026-12-08 · Status: accepted

## Context

A Gantt chart is mostly a picture, and pictures are where accessibility usually gets
lost. The three ways to draw one in the browser:

- **Canvas**: fast for huge charts, but nothing inside it exists for assistive
  technology. An accessible canvas chart needs a second, hidden DOM that mirrors it,
  so the DOM work is not saved, only duplicated.
- **SVG for everything**: crisp and easy to position, but ARIA grid roles inside SVG
  are poorly supported by screen readers, text does not wrap or truncate, and keyboard
  focus inside SVG is awkward.
- **HTML elements**: real focus, real text, ARIA roles that every screen reader knows,
  and CSS for layout, sticky headers and theming.

## Decision

Render the chart as an ARIA **treegrid** made of `div`s with CSS grid: one row per task,
cells for name, dates and progress, and one wide timeline cell holding the bar as an
absolutely positioned element. Only the dependency arrows are drawn in a single SVG
overlay, hidden from assistive technology, because their information is already in each
timeline cell's text.

Rows are virtualized (fixed row height, only rows in view are rendered) with
`aria-rowcount` and `aria-rowindex`, so screen readers still announce real positions.

## Consequences

- Every bar is reachable with the keyboard and readable as text.
- `div`s with roles instead of `<table>`: needed for virtualization and CSS grid layout;
  the lint rule that prefers native table elements is turned off for this reason.
  A real `<table>` is offered as `view="table"`.
- Performance depends on the number of rendered rows, not the total; columns are not
  virtualized, so a multi-year day zoom renders many header cells (roadmap item).
