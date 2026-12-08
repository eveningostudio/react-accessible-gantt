---
'react-accessible-gantt': patch
---

Screen readers no longer meet silent cells: an empty Progress cell reads "Milestone" or "No progress" behind its dash (new `noProgress` string in every language), and a chart with no tasks takes the Tab stop itself and is described as "No tasks", instead of being skipped.
