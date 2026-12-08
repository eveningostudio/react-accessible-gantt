---
'react-accessible-gantt': minor
---

Tasks and milestones can now be moved and resized. Pass `onDateChange` (and optionally `canEdit`): drag a bar or its edges, use Alt+arrows and Alt+Shift+arrows, or the step buttons next to the selected bar, which give pointer users a way that needs no dragging (WCAG 2.5.7). Each change is announced to screen readers. The chart reports the new dates and leaves updating `tasks` to you. New strings in `GanttMessages`: `editHelp`, `moveEarlier`, `moveLater`, `shorten`, `lengthen`, `datesChanged`.
