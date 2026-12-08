# Screen reader test plan

Automated tests (axe, keyboard and focus tests in Chromium) check the markup. They can't
tell what a screen reader actually says, or whether it lets the keys through. This plan
covers that part, by hand, in about an hour per screen reader.

## Setup

| ID  | Screen reader | Browser | Platform                     |
| --- | ------------- | ------- | ---------------------------- |
| NF  | NVDA (latest) | Firefox | Windows                      |
| NC  | NVDA (latest) | Chrome  | Windows                      |
| JC  | JAWS (latest) | Chrome  | Windows                      |
| VS  | VoiceOver     | Safari  | macOS                        |
| VI  | VoiceOver     | Safari  | iOS (touch, smoke test only) |

Write down the exact versions of the screen reader, browser and OS in the results.

Open the stories on their own, without the Storybook sidebar, so nothing else is on
the page. Each story ID below opens at
`https://eveningostudio.github.io/react-accessible-gantt/iframe.html?id=<story>&viewMode=story`:

- `gantt--default`: the agency plan, week zoom
- `gantt--selection`: same, with a status line showing what was selected or opened
- `gantt--critical-path`, `gantt--critical-path-table`: critical path, chart and table (Italian)
- `gantt--table-view`: the plain table
- `gantt--editing`: date editing on
- `gantt--italian`: Italian strings and dates
- `gantt--without-dates`, `gantt--empty`: edge cases
- `gantt--large-plan`: 12,000 rows

Before starting:

- NVDA and JAWS: default settings. The treegrid should switch them to focus mode
  automatically; test 2 checks that.
- VoiceOver on macOS: turn Quick Nav off (Left + Right arrow together), so the arrow
  keys reach the page. Use Tab to enter the chart, not VO+arrows.
- Turn speech viewer (NVDA) or caption panel (VoiceOver) on, to copy what was said.

## Sample data

The default story is a plan with two jobs. The rows that matter for the tests:

| Row                                  | What it is                                                        |
| ------------------------------------ | ----------------------------------------------------------------- |
| Job 2026-014 · Clinic booking portal | Group, level 1, expanded                                          |
| UX and wireframes                    | Task, 5–13 Mar 2026, 100%, after Discovery workshop               |
| Design sign-off                      | Milestone, 16 Mar 2026                                            |
| Build                                | Group, level 2, inside job 14                                     |
| Accessibility audit                  | Task, 13–17 Apr 2026, deadline 15 Apr, late                       |
| Go live                              | Milestone, 20 Apr 2026, after Accessibility audit and Booking API |
| Easter closure                       | Task outside any job, level 1                                     |

## Tests

"Hears" means the speech output contains the information, in any order and wording the
screen reader chooses. Extra words are fine; missing or wrong information is a fail.

### Entering and leaving

1. **Tab into the chart** (`gantt--default`). Focus lands on the first cell, "Job
   2026-014 · Clinic booking portal". Hears: the chart name "Agency plan, spring 2026",
   that it is a tree grid (or grid/table), the row is expanded, level 1, 1 of 3, and the
   keyboard hint ("Use the arrow keys to move…"), now or after a pause.
2. **Focus mode.** Press ↓. Focus moves to "Discovery workshop" (the screen reader does
   not read the next line of the page instead). NVDA/JAWS: no manual switch to focus
   mode was needed.
3. **Tab out.** Press Tab. Focus leaves the chart in one step (one Tab stop). Shift+Tab
   comes back to the cell that was last focused.

### Moving around

4. **Rows.** ↓ through job 14. Each row announces its name, and when the level changes,
   the level ("level 2" on "Discovery workshop", "level 3" on "Booking API").
5. **Cells.** On "UX and wireframes", → through the cells. Hears: "Start, 5 Mar 2026",
   "End, 13 Mar 2026", "Progress, 100%", then the timeline sentence (test 7). Column
   names are announced when the column changes.
6. **Row header on vertical moves.** In the Start column, ↓ to the next row. Hears the
   new date and the task name of the new row (the row header), so it is clear whose date
   it is.
7. **Timeline in words.** On the timeline cell of "UX and wireframes", hears "UX and
   wireframes, 5–13 Mar 2026, 100% complete, after Discovery workshop". On "Accessibility
   audit", hears "deadline 15 Apr 2026, past the deadline".
8. **Milestones and missing progress.** Timeline of "Design sign-off" says "Milestone,
   16 Mar 2026"; its End cell says "16 Mar 2026" and its Progress cell "Milestone". The
   Progress cell of "Accessibility audit" says "No progress". A dash read aloud before
   these words is acceptable; silence or "blank" is a fail.
9. **Home, End, Ctrl+Home, Ctrl+End, Page Up, Page Down** move as the README's keyboard
   table says, and the new cell is announced each time. On macOS try ⌘ instead of Ctrl.
10. **Position in large plans** (`gantt--large-plan`). Ctrl+End, then query the
    position (NVDA: Ctrl+Alt+NumPad5 or Insert+Up; JAWS: Insert+Up; VoiceOver: VO+F3
    on the cell). The row number is near 12,000, not near 20: the chart renders only
    visible rows but reports the real position.

### Groups

11. **Collapse.** On "Job 2026-014" (name cell), press ←. Hears "collapsed". ↓ goes to
    "Job 2026-015", skipping the hidden rows.
12. **Expand.** → on the collapsed group. Hears "expanded".
13. **To the parent.** On "Booking API" (name cell), press ←. Focus moves to "Build" and
    its name is announced.

### Selecting and opening (`gantt--selection`)

14. **Space** on "Data audit". Hears "selected" (from `aria-selected`). The status line
    below the chart changes to "Selected: Data audit"; note whether it is announced.
15. **Enter** on the same row. The status line says "Opened: Data audit"; the chart keeps
    focus.

### Critical path (`gantt--critical-path`)

16. Timeline cell of "Go live" ends with "critical path". "UX and wireframes" does not.
17. Table version (`gantt--critical-path-table`, Italian): "Go live" row includes
    "Milestone" and "percorso critico".

### Table view (`gantt--table-view`)

18. **Reach the table.** Tab focuses the scroll region, named "Agency plan, spring 2026".
19. **Table navigation** (NVDA/JAWS: Ctrl+Alt+arrows; VoiceOver: VO+arrows). Column
    headers are announced when moving across, row headers ("Booking API, in Build")
    when moving down. The Deadline cell of "Accessibility audit" says "15 Apr 2026, past
    the deadline".
20. **Quick navigation.** T (NVDA/JAWS) or the rotor tables list (VoiceOver) finds the
    table with its caption.

### Editing (`gantt--editing`)

21. **Help.** On entering, the keyboard hint now also says "Alt+Left and Alt+Right move a
    task by one day…".
22. **Move.** On "UX and wireframes", press Alt+→. Hears "UX and wireframes: 6–14 Mar
    2026" once, without losing focus. Check that the screen reader did not take Alt+→
    for itself (JAWS and NVDA may have their own Alt combinations).
23. **Change the end.** Alt+Shift+← announces "6–13 Mar 2026".
24. **Step buttons are silent.** Select the row with Space, then in browse mode (NVDA Insert+Space, JAWS virtual cursor) or
    VO+arrows over the selected row: the step buttons next to the bar are not read.
25. **Groups.** Alt+→ on "Build" does nothing and announces nothing.

### Language and edge cases

26. **Italian** (`gantt--italian`). Dates and the hint are read with Italian
    pronunciation if an Italian voice is installed ("5 mar 2026", "Usa le frecce…").
27. **No dates** (`gantt--without-dates`). The timeline of an undated task says "No
    dates".
28. **Empty** (`gantt--empty`). Tab focuses the whole chart (a focus ring around it).
    Hears the grid "New project" and "No tasks". Arrow keys do nothing and Tab leaves.

### iOS VoiceOver (smoke test)

29. Swipe right through `gantt--default`: rows and cells are read in order, the timeline
    sentence included. Double tap on a row selects it.
30. Swipe through `gantt--table-view`: the rotor offers table navigation, headers read.

## Recording results

Copy this table into an issue titled "Screen reader test: <ID>, <date>", one issue per
screen reader. Use ✓ (pass), ✗ (fail, with what was heard), ~ (works, but awkward) and
– (not applicable).

| Test | Result | What was heard / notes |
| ---- | ------ | ---------------------- |
| 1    |        |                        |
| 2    |        |                        |
| 3    |        |                        |
| …    |        |                        |
| 30   |        |                        |

Versions: screen reader \_\_\_, browser \_\_\_, OS \_\_\_.

For every ✗ or ~, the speech viewer text is the most useful thing to include.
