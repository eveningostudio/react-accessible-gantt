---
'react-accessible-gantt': patch
---

Faster first render and date edits on large plans: parsed date strings are cached, which roughly halves the work per edit at 100,000 rows.
