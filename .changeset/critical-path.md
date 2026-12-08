---
'react-accessible-gantt': minor
---

Add `criticalPath`: highlights the tasks and milestones that would delay the end of their project if they ended a working day later, and the arrows between them. Float counts working days with the locale's weekend. Critical tasks get a double border or ring, thicker arrows and the words "critical path" in their description and in the table view. New theme properties `--rag-critical` and `--rag-critical-track`, and a new `critical` UI string in every language.
