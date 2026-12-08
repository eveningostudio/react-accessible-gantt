# react-accessible-gantt

[![CI](https://github.com/eveningostudio/react-accessible-gantt/actions/workflows/ci.yml/badge.svg)](https://github.com/eveningostudio/react-accessible-gantt/actions/workflows/ci.yml)
[![npm](https://img.shields.io/npm/v/react-accessible-gantt)](https://www.npmjs.com/package/react-accessible-gantt)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

A small Gantt chart for React that keyboard and screen reader users can actually use.
It shows jobs, tasks, milestones, deadlines, dependencies and progress on a timeline,
as the visual part of a project or job management app.

**[Live Storybook](https://eveningostudio.github.io/react-accessible-gantt/)** · 9.5 kB JS + 3.7 kB CSS (min+gzip) · zero dependencies · MIT

![Gantt chart with two jobs, their phases, milestones, dependency arrows and a today marker](docs/images/chart-light.png)

## Why

Most Gantt components for React are large, draw on a canvas that assistive technology
cannot read, or need a paid licence. This one renders plain DOM with ARIA roles, so the
whole chart is a navigable grid: every bar can be reached with the keyboard and is read
out as a sentence. It is built to meet WCAG 2.2 AA, which matters for products sold in
the EU under the European Accessibility Act.

## Features

- Groups (for example jobs or projects) with collapsible tasks, any depth
- Progress bars, milestones, deadlines with a late marker, finish-to-start dependency arrows
- Day, week and month zoom, today marker, shaded weekends
- ARIA treegrid with full keyboard support, plus an optional plain table view
- Optional critical path: the tasks that would delay their project, counted in working days
- Optional date editing: drag to move or resize, Alt+arrows, or step buttons, with
  every change announced to screen readers
- Virtualized rows and timeline header: under 800 DOM nodes at 100,000 rows (checked by a test)
- Locale-aware dates and numbers with `Intl`, week start and weekend from the locale
- UI strings in English, Italian, German, French and Spanish, or your own
- Light, dark and automatic themes; colors, fonts and sizes through CSS custom properties
- Windows High Contrast (forced colors) support
- React 18.3 and 19, ESM, fully typed

| Keyboard navigation                                                     | Dark theme                                | Table view                                |
| ----------------------------------------------------------------------- | ----------------------------------------- | ----------------------------------------- |
| ![Moving through the chart with the keyboard](docs/images/keyboard.gif) | ![Dark theme](docs/images/chart-dark.png) | ![Table view](docs/images/table-view.png) |

## Install

```bash
npm install react-accessible-gantt
```

## Quick start

```tsx
import { Gantt, type GanttTask } from 'react-accessible-gantt';
import 'react-accessible-gantt/styles.css';

const tasks: GanttTask[] = [
  { id: 'job', name: 'Job 2026-014 · Clinic booking portal' },
  {
    id: 'ux',
    name: 'UX and wireframes',
    parentId: 'job',
    start: '2026-03-05',
    end: '2026-03-13',
    progress: 100,
  },
  {
    id: 'signoff',
    name: 'Design sign-off',
    parentId: 'job',
    type: 'milestone',
    start: '2026-03-16',
    dependencies: ['ux'],
  },
  {
    id: 'api',
    name: 'Booking API',
    parentId: 'job',
    start: '2026-03-17',
    end: '2026-04-03',
    progress: 35,
    dependencies: ['signoff'],
    deadline: '2026-04-01',
  },
];

export function ProjectPlan() {
  return (
    <Gantt
      label="Clinic booking portal plan"
      tasks={tasks}
      zoom="week"
      onActivate={(task) => console.log('open', task.id)}
    />
  );
}
```

`label` is required: it is the accessible name of the chart (and the caption of the table view).

## Data model

Tasks are a flat array. Hierarchy comes from `parentId`, so rows from a database map directly.

| Field          | Type                               | Description                                                                               |
| -------------- | ---------------------------------- | ----------------------------------------------------------------------------------------- |
| `id`           | `string`                           | Unique id.                                                                                |
| `name`         | `string`                           | Shown in the first column and read by screen readers.                                     |
| `start`        | `string \| Date`                   | First day, inclusive. `YYYY-MM-DD` (a time part is ignored) or a `Date` (its local date). |
| `end`          | `string \| Date`                   | Last day, inclusive. Not needed for milestones.                                           |
| `progress`     | `number`                           | 0 to 100.                                                                                 |
| `type`         | `'task' \| 'milestone' \| 'group'` | Default `task`; a task with children is a group.                                          |
| `parentId`     | `string`                           | Id of the parent group.                                                                   |
| `dependencies` | `string[]`                         | Ids of tasks that must finish before this one starts.                                     |
| `deadline`     | `string \| Date`                   | Due date. A task ending after it gets a dashed border and is announced as late.           |

Groups without dates span their children; groups without `progress` show the
duration-weighted progress of their children. Invalid dates are treated as missing
(the row says "No dates"), a missing parent makes the task a top-level row, and parent
cycles are broken, so bad data never crashes the chart.

Dates are whole calendar days: there are no times and no time zones, so a task never
shifts by a day around daylight saving changes.

## Props

| Prop                  | Type                          | Default         | Description                                                              |
| --------------------- | ----------------------------- | --------------- | ------------------------------------------------------------------------ |
| `tasks`               | `GanttTask[]`                 | required        | The rows.                                                                |
| `label`               | `string`                      | required        | Accessible name of the chart, caption of the table.                      |
| `zoom`                | `'day' \| 'week' \| 'month'`  | `'week'`        | Time scale. Controlled: put the zoom buttons in your own toolbar.        |
| `view`                | `'chart' \| 'table'`          | `'chart'`       | Interactive treegrid or static HTML table.                               |
| `locale`              | `string`                      | browser locale  | BCP 47 locale for dates and numbers.                                     |
| `weekStartsOn`        | `0`–`6`                       | from the locale | First day of the week, 0 = Sunday.                                       |
| `today`               | `string \| Date \| null`      | current date    | Day of the today marker; `null` hides it.                                |
| `messages`            | `Partial<GanttMessages>`      | English         | UI strings, see [Translations](#translations).                           |
| `columns`             | `GanttColumns`                | all shown       | `{ start?, end?, progress?: boolean, nameWidth?: number }`.              |
| `rowHeight`           | `number`                      | `40`            | Row height in pixels, minimum 32.                                        |
| `height`              | `number \| string`            | `32rem`         | Maximum height before the chart scrolls.                                 |
| `theme`               | `'auto' \| 'light' \| 'dark'` | `'auto'`        | `auto` follows `prefers-color-scheme`.                                   |
| `selectedId`          | `string \| null`              | uncontrolled    | Selected row (controlled). Leave undefined to let the chart manage it.   |
| `onSelect`            | `(task) => void`              |                 | Row selected with a click or Space.                                      |
| `onActivate`          | `(task) => void`              |                 | Row activated with a double click or Enter, e.g. to open a detail panel. |
| `onToggle`            | `(task, expanded) => void`    |                 | Group expanded or collapsed.                                             |
| `onDateChange`        | `(change) => void`            |                 | Turns on editing, see [Editing dates](#editing-dates).                   |
| `canEdit`             | `(task) => boolean`           | all dated tasks | Which tasks can be edited when `onDateChange` is set.                    |
| `criticalPath`        | `boolean`                     | `false`         | Highlights the critical path, see [Critical path](#critical-path).       |
| `defaultCollapsedIds` | `string[]`                    |                 | Groups collapsed on first render.                                        |
| `className`           | `string`                      |                 | Extra class on the root element.                                         |

## Keyboard

The chart is one Tab stop. Inside it:

| Key                         | Action                                                                         |
| --------------------------- | ------------------------------------------------------------------------------ |
| ↑ ↓                         | Previous / next row                                                            |
| ← →                         | Previous / next cell                                                           |
| → on a collapsed group name | Expand                                                                         |
| ← on an expanded group name | Collapse; on a child row, go to its parent                                     |
| Home / End                  | First / last cell of the row                                                   |
| Ctrl+Home / Ctrl+End        | First cell of the first row / last cell of the last row (⌘ on macOS works too) |
| Page Up / Page Down         | Up / down one screen                                                           |
| Space                       | Select the row (`onSelect`)                                                    |
| Enter                       | Activate the row (`onActivate`)                                                |
| Alt+← / Alt+→               | Move the task a day earlier / later (with `onDateChange`)                      |
| Alt+Shift+← / Alt+Shift+→   | End the task a day earlier / later (with `onDateChange`)                       |

The focused cell is always scrolled into view, below the sticky header and to the right
of the sticky columns. In the timeline column the chart scrolls horizontally to the bar.

![Keyboard focus on a late task in the day zoom](docs/images/day-zoom-focus.png)

## Editing dates

Pass `onDateChange` and tasks and milestones become editable. The chart never changes
`tasks` itself: it reports the new dates and you decide what to store, so validation,
undo and moving dependent tasks stay in your code.

```tsx
const [tasks, setTasks] = useState(initialTasks);

<Gantt
  label="Agency plan"
  tasks={tasks}
  onDateChange={({ task, start, end }) =>
    setTasks((all) => all.map((t) => (t.id === task.id ? { ...t, start, end } : t)))
  }
  canEdit={(task) => task.progress !== 100}
/>;
```

`start` and `end` are ISO days (`YYYY-MM-DD`); for a milestone `end` equals `start`.
There are three ways to edit, each in whole days:

- **Pointer:** drag a bar to move it, or its first or last 8 pixels to change the start
  or end. The new dates show next to the bar while dragging; Escape cancels.
- **Keyboard:** Alt+←/→ moves the focused task, Alt+Shift+←/→ changes its end date.
  The keys are added to the chart's description for screen readers.
- **Step buttons:** the selected bar gets 24 × 24 px buttons to move it and to shorten
  or lengthen it, so pointer users who can't drag have a way too (WCAG 2.5.7).

After each change the new dates are announced through a polite live region, once they
come back in `tasks`. Groups take their dates from their children, so they are not
editable themselves. See [ADR 6](docs/adr/0006-date-editing.md) for the reasoning.

## Critical path

`criticalPath` highlights the tasks and milestones that would delay the end of their
project if they ended one working day later, and the dependency arrows between them.

```tsx
<Gantt label="Agency plan" tasks={tasks} criticalPath />
```

It works on the plan as it is, without rescheduling anything:

- A task's latest finish is the day before its most constraining successor must start,
  or, if nothing depends on it, the last day of its top-level group (the project).
  Tasks outside any group are measured against the end of the whole plan, so an office
  closure on its own row is not critical.
- Float counts working days only, with the weekend of the `locale`: a task ending on
  Friday followed by one starting on Monday is a tight hand-over. Public holidays are
  not known to the chart.
- A float of zero or less is critical, so a violated dependency (a successor starting
  before its predecessor ends) is highlighted too.
- Groups are never critical themselves; their dates come from their children.

Critical bars get a double border on an orange track, milestones a ring, arrows a
thicker orange line, and each description and table row says "critical path", so the
highlight never depends on color alone. It updates as dates are edited. See
[ADR 7](docs/adr/0007-critical-path.md) for the reasoning.

## Accessibility

**Structure.** The chart follows the [WAI-ARIA treegrid pattern](https://www.w3.org/WAI/ARIA/apg/patterns/treegrid/).
Rows carry `aria-level`, `aria-posinset`, `aria-setsize`, `aria-expanded` and
`aria-selected`; the grid has `aria-rowcount` and every row `aria-rowindex`, so screen
readers report the real position even though only visible rows are rendered. The task
name is a row header. A short usage hint is linked with `aria-describedby`.

**The timeline in words.** The bars, arrows and header scale are hidden from assistive
technology. Instead each timeline cell contains one sentence with everything the bar
shows, for example:

> Booking API, 17 Mar – 3 Apr 2026, 35% complete, after Design sign-off, deadline 1 Apr 2026, past the deadline

**Table view.** `view="table"` renders the same data as a static `<table>` with a
caption, column and row headers and a dependencies column: the simplest structure for
any assistive technology.

**WCAG 2.2 AA details**

- 1.4.1 Use of color: late tasks have a dashed border and a deadline flag, milestones are diamonds, critical tasks a double border or ring and the words "critical path", not just colors.
- 1.4.3 / 1.4.11 Contrast, in both themes: text ≥ 4.5:1; bar outlines, milestones, markers and arrows ≥ 3:1 against the background and the weekend shading; progress fill ≥ 3:1 against the unfilled part of the bar. A unit test computes these ratios from `styles.css`.
- 1.4.10 Reflow: the `columns` prop hides the date columns on narrow screens.
- 2.1.1 Keyboard: everything works without a mouse; the table view's scroll region is focusable.
- 2.4.7 Focus visible: a 2px focus ring, drawn around the bar for timeline cells.
- 2.4.11 Focus not obscured: the focused cell is scrolled clear of the sticky header and columns.
- 2.5.7 Dragging movements: with editing on, every drag has a single-click alternative (the step buttons) and a keyboard one (Alt+arrows).
- 2.5.8 Target size: the expand/collapse control and the step buttons are 24 × 24 px.
- 4.1.3 Status messages: date changes are announced through a polite live region, without moving focus.
- Forced colors: bars, milestones and markers use system colors in Windows High Contrast.

**How it is tested.** axe-core runs on every Storybook story and on the component in
thirteen configurations (light, dark, each zoom, table, empty, Italian, critical path
in light, dark and table, after keyboard interaction, with the editing buttons showing). Keyboard, pointer dragging, focus and
scroll position are tested in a real Chromium browser, and a test keeps the DOM under
800 nodes at 100,000 rows. Manual testing with NVDA, JAWS and VoiceOver follows the
[screen reader test plan](docs/screen-reader-testing.md); results will be listed here.

## Theming

All styles live in the `react-accessible-gantt` cascade layer, so any CSS of yours
overrides them without specificity tricks. Set custom properties on `.rag` or any ancestor:

```css
.rag {
  --rag-font: 'Inter', sans-serif;
  --rag-bar: #1a7f37; /* bar border and progress */
  --rag-bar-track: #d2f4dc; /* remaining part of the bar */
  --rag-milestone: #9a6700;
  --rag-focus: #1a7f37;
}
```

| Property                                            | Used for                                     |
| --------------------------------------------------- | -------------------------------------------- |
| `--rag-font`, `--rag-font-size`                     | Typography                                   |
| `--rag-bg`, `--rag-fg`, `--rag-muted`               | Background, text, secondary text             |
| `--rag-border`, `--rag-header-bg`                   | Grid lines, header                           |
| `--rag-weekend`, `--rag-hover`, `--rag-selected`    | Weekend columns, row hover, selected row     |
| `--rag-focus`                                       | Focus ring and selection marker              |
| `--rag-bar`, `--rag-bar-track`                      | Task bars                                    |
| `--rag-group`, `--rag-group-track`                  | Group bars                                   |
| `--rag-milestone`, `--rag-late`, `--rag-dependency` | Milestones, deadlines and late tasks, arrows |
| `--rag-critical`, `--rag-critical-track`            | Critical path border and arrows, its track   |
| `--rag-today`, `--rag-today-fg`                     | Today line and badge                         |
| `--rag-height`, `--rag-radius`                      | Maximum height, corner radius                |

If you change colors, keep the contrast ratios listed above.

## Translations

```tsx
import { Gantt, messagesIt } from 'react-accessible-gantt';

<Gantt label="Piano commesse" tasks={tasks} locale="it-IT" messages={messagesIt} />;
```

`messagesEn`, `messagesIt`, `messagesDe`, `messagesFr` and `messagesEs` are included and
tree-shaken when unused. For another language spread one of them and replace what you
need, or override single strings: `messages={{ taskColumn: 'Commessa' }}`. Missing
strings fall back to English, so new strings added in later versions never break your
translation. Dates, percentages
and lists ("A and B") are formatted by `Intl` in the given locale.

## Bundle size

| File         | min + gzip |
| ------------ | ---------- |
| JavaScript   | 9.5 kB     |
| `styles.css` | 3.7 kB     |

Measured with [size-limit](https://github.com/ai/size-limit) in CI, which fails above
15 kB of JS or 4 kB of CSS. React is a peer dependency; there are no other dependencies.

## Performance

Measured on a production build in Chromium on an Apple Silicon laptop, with plans of
jobs that have six chained tasks, a milestone and an undated row each:

| Rows    | First render | DOM nodes | Scroll step | Keyboard move | Date edit |
| ------- | ------------ | --------- | ----------- | ------------- | --------- |
| 1,000   | 8 ms         | ~390      | 2 ms        | 1 ms          | 3 ms      |
| 10,000  | 19 ms        | ~390      | 4 ms        | 1 ms          | 8 ms      |
| 100,000 | 82 ms        | ~390      | 4 ms        | 1 ms          | 34 ms     |

Rows and the timeline header are virtualized, so the DOM stays the same size. Dragging
only redraws the dragged bar; a committed edit rebuilds the task tree from the new
`tasks`, which is what grows with the plan. Browsers limit an element's height to about
33 million pixels, so one chart holds up to about 800,000 rows at the default row height.

## Browser support

Current versions of Chrome, Edge, Firefox and Safari. The chart uses CSS cascade layers,
`position: sticky`, `Intl.DateTimeFormat#formatRange` and `Intl.ListFormat`. The locale's
first day of the week comes from `Intl.Locale#getWeekInfo` where the browser has it, and
falls back to Monday (or `weekStartsOn`).

## Development

Requires Node 26 (see `.nvmrc`).

```bash
npm install
npx playwright install chromium --only-shell
npm run storybook
```

| Script                  | What it does                                                        |
| ----------------------- | ------------------------------------------------------------------- |
| `npm test`              | Unit tests (Node), component tests (Chromium), every story with axe |
| `npm run lint`          | oxlint, type-aware, with jsx-a11y and React hooks rules             |
| `npm run typecheck`     | TypeScript, strict                                                  |
| `npm run build`         | Library build with tsdown (ESM + types)                             |
| `npm run size`          | Bundle size budget                                                  |
| `npm run check:package` | publint + Are The Types Wrong                                       |
| `npm run media`         | Regenerates the README screenshots and GIF (needs ffmpeg)           |

Source layout: pure logic in `src/date.ts`, `tree.ts`, `scale.ts`, `dependencies.ts`,
`keyboard.ts`, `edit.ts`, `describe.ts` and `locale.ts` (unit tested in Node); rendering
in `Chart.tsx`, `TableView.tsx` and the `useVirtualWindow` hook; the public component in
`Gantt.tsx`.

### Releasing

Versions and the changelog are managed with [Changesets](https://github.com/changesets/changesets):

1. `npm run changeset` in the pull request that changes something.
2. `npm run release:version` to bump the version (in `package-lock.json` too) and write
   `CHANGELOG.md`, then commit.
3. Create a GitHub release with the tag `vX.Y.Z`. The publish workflow checks the tag,
   runs every check and publishes with npm trusted publishing (no npm token stored).

The very first version has to be published by hand, because npm only shows a
package's trusted publishing settings once the package exists:

```bash
npm login
npm publish --access public
```

`prepublishOnly` builds and checks the package first. Then, on npmjs.com, open the package →
Settings → Trusted publishing → GitHub Actions, and enter user `eveningostudio`, repository
`react-accessible-gantt`, workflow `publish.yml`, environment `npm`, with `npm publish`
allowed. From then on, releases go through the workflow.

Storybook is deployed to GitHub Pages on every push to `main`.

## Technical decisions

Recorded in [`docs/adr`](docs/adr):

1. [DOM treegrid instead of canvas or SVG](docs/adr/0001-dom-treegrid-rendering.md)
2. [Whole calendar days instead of timestamps](docs/adr/0002-calendar-day-numbers.md)
3. [Component tests in a real browser](docs/adr/0003-browser-tests.md)
4. [Theming with CSS custom properties in a cascade layer](docs/adr/0004-css-theming.md)
5. [oxlint instead of ESLint](docs/adr/0005-oxlint.md)
6. [Date editing: reported, not applied](docs/adr/0006-date-editing.md)
7. [Critical path on the plan as it is](docs/adr/0007-critical-path.md)

## Roadmap

- Manual screen reader testing (NVDA, JAWS, VoiceOver) and fixes
- Planned versus actual dates (baselines)
- Start-to-start and finish-to-finish dependencies
- Quarter zoom, custom non-working days (also for the critical path)
- Auto-scroll while dragging a bar near the edge of the chart

## License

[MIT](LICENSE) © Marian Totolici
