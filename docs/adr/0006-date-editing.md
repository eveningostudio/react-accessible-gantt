# 6. Date editing: reported, not applied

Date: 2026-12-08 · Status: accepted

## Context

Moving and resizing bars is the feature people expect most from a Gantt chart, and the
one most often built for the mouse only. WCAG 2.2 asks for more than a keyboard
alternative: 2.5.7 (Dragging Movements, AA) wants a single-pointer way that needs no
drag, and 4.1.3 (Status Messages) wants the result announced without moving focus.

The chart is otherwise stateless about tasks: they come in as a prop.

## Decision

- Editing is turned on by `onDateChange`. The chart reports `{ task, start, end }` and
  never changes `tasks` itself, like a controlled input. Validation, undo, rescheduling
  dependent tasks and saving belong to the application.
- Three inputs share one pure model (`src/edit.ts`): pointer drag (body moves, 8px edges
  resize), Alt+←/→ and Alt+Shift+←/→ on the focused row, and step buttons next to the
  selected bar. All work in whole days.
- The step buttons are hidden from assistive technology and not focusable: keyboard and
  screen reader users already have the Alt keys, and focusable buttons inside a grid cell
  would break the one-tab-stop model of ADR 1. They are 24 × 24 px (WCAG 2.5.8).
- A polite live region announces the new dates once they come back in `tasks`, so a
  change the application rejects is not announced as done.
- Groups are not editable: their dates are derived from their children.
- Key handling starts from the cell that receives the key event, not only from the
  remembered focus, because browsers skip focus events while the window is in the
  background.

## Consequences

- The library stays small (editing adds about 1.5 kB of JavaScript and 0.4 kB of CSS, gzipped) and has no opinion on
  scheduling rules; the README shows the five-line state update.
- Dragging a task does not move the tasks that depend on it. Applications that want
  that can do it in `onDateChange`.
- Steps are one day at every zoom; in the month zoom a drag still snaps to days.
