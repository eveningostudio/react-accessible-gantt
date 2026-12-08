# react-accessible-gantt

## 0.3.1

### Patch Changes

- 2dd297b: Screen readers no longer meet silent cells: an empty Progress cell reads "Milestone" or "No progress" behind its dash (new `noProgress` string in every language), and a chart with no tasks takes the Tab stop itself and is described as "No tasks", instead of being skipped.

## 0.3.0

### Minor Changes

- b372c6e: Add `criticalPath`: highlights the tasks and milestones that would delay the end of their project if they ended a working day later, and the arrows between them. Float counts working days with the locale's weekend. Critical tasks get a double border or ring, thicker arrows and the words "critical path" in their description and in the table view. New theme properties `--rag-critical` and `--rag-critical-track`, and a new `critical` UI string in every language.

## 0.2.1

### Patch Changes

- 4b9747a: Faster first render and date edits on large plans: parsed date strings are cached, which roughly halves the work per edit at 100,000 rows.

## 0.2.0

### Minor Changes

- ea0a4fd: Tasks and milestones can now be moved and resized. Pass `onDateChange` (and optionally `canEdit`): drag a bar or its edges, use Alt+arrows and Alt+Shift+arrows, or the step buttons next to the selected bar, which give pointer users a way that needs no dragging (WCAG 2.5.7). Each change is announced to screen readers. The chart reports the new dates and leaves updating `tasks` to you. New strings in `GanttMessages`: `editHelp`, `moveEarlier`, `moveLater`, `shorten`, `lengthen`, `datesChanged`.

### Patch Changes

- Arrow keys now start from the cell that has focus even when the browser sent no focus event (a window in the background), instead of from a stale row.

## 0.1.2

### Patch Changes

- 9895d67: Column headers no longer overlap in Italian and French: data columns are wider, header text wraps, and dates and progress are end-aligned.
- Date ranges in descriptions write days as single dates do: Italian read "05 gen – 19 feb 2026" next to cells showing "5 gen 2026".
- Large plans scroll faster: dependency arrows for the visible rows are found without walking every row (scroll work at 100,000 rows went from about 5 ms to under 3 ms).
- The timeline header renders only the cells in view: a five-year day view went from about 5,900 DOM nodes to under 500.

## 0.1.1

### Patch Changes

- Fix the repository, issues and Storybook links, which pointed to the wrong GitHub account.

## 0.1.0

### Minor Changes

- 34ede59: First release: accessible Gantt chart as an ARIA treegrid with day, week and month zoom, groups, milestones, deadlines, dependency arrows, row virtualization, a table view, light and dark themes and messages in five languages.
