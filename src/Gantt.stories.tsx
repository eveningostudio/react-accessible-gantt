import type { Meta, StoryObj } from '@storybook/react-vite';
import { type CSSProperties, useState } from 'react';
import { expect, userEvent, within } from 'storybook/test';
import { Gantt, type GanttProps } from './Gantt';
import { messagesDe, messagesIt } from './messages';
import { generateTasks, projectTasks, TODAY } from './stories/data';
import type { GanttTask, Zoom } from './types';

const meta = {
  title: 'Gantt',
  component: Gantt,
  args: {
    label: 'Agency plan, spring 2026',
    tasks: projectTasks,
    today: TODAY,
    locale: 'en-GB',
  },
  argTypes: {
    zoom: { control: 'inline-radio', options: ['day', 'week', 'month'] },
    view: { control: 'inline-radio', options: ['chart', 'table'] },
    theme: { control: 'inline-radio', options: ['auto', 'light', 'dark'] },
    tasks: { control: false },
    messages: { control: false },
  },
} satisfies Meta<typeof Gantt>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Two jobs with phases, milestones, dependencies, a late task and the today marker. */
export const Default: Story = {};

export const DayZoom: Story = { args: { zoom: 'day' } };

export const MonthZoom: Story = { args: { zoom: 'month' } };

function ZoomSwitcher(args: GanttProps) {
  const [zoom, setZoom] = useState<Zoom>('week');
  return (
    <div>
      <fieldset style={{ border: 0, padding: 0, marginBottom: '0.75rem' }}>
        <legend style={{ marginBottom: '0.25rem' }}>Zoom</legend>
        {(['day', 'week', 'month'] as const).map((level) => (
          <label key={level} style={{ marginRight: '1rem' }}>
            <input
              type="radio"
              name="zoom"
              value={level}
              checked={zoom === level}
              onChange={() => setZoom(level)}
            />{' '}
            {level[0]?.toUpperCase()}
            {level.slice(1)}
          </label>
        ))}
      </fieldset>
      <Gantt {...args} zoom={zoom} />
    </div>
  );
}

/** Zoom is a controlled prop: the toolbar belongs to the app. */
export const WithZoomControl: Story = { render: (args) => <ZoomSwitcher {...args} /> };

export const CollapsedGroups: Story = { args: { defaultCollapsedIds: ['job-14', 'job-15'] } };

/** The same data as a plain HTML table, for users who prefer it. */
export const TableView: Story = { args: { view: 'table' } };

export const DarkTheme: Story = {
  args: { theme: 'dark' },
  parameters: { backgrounds: { default: 'dark' } },
  decorators: [
    (Story) => (
      <div style={{ background: '#0d1117', padding: '1rem' }}>
        <Story />
      </div>
    ),
  ],
};

export const DarkTable: Story = { ...DarkTheme, args: { theme: 'dark', view: 'table' } };

export const Italian: Story = {
  args: { locale: 'it-IT', messages: messagesIt, label: 'Piano commesse, primavera 2026' },
};

export const German: Story = {
  args: { locale: 'de-DE', messages: messagesDe, label: 'Projektplan Frühjahr 2026', zoom: 'day' },
};

/**
 * The tasks and milestones that would delay the end of their project if they ended a
 * working day later: a double border, a ring on milestones, thicker arrows, and the
 * words "critical path" in each description, so colour is never the only cue.
 */
export const CriticalPath: Story = { args: { criticalPath: true } };

export const CriticalPathDark: Story = {
  ...DarkTheme,
  args: { theme: 'dark', criticalPath: true },
};

export const CriticalPathTable: Story = {
  args: {
    criticalPath: true,
    view: 'table',
    locale: 'it-IT',
    messages: messagesIt,
    label: 'Piano commesse, primavera 2026',
  },
};

/** Weeks start on Sunday in the US locale. */
export const UnitedStates: Story = { args: { locale: 'en-US', zoom: 'day' } };

/** Only the name column, for narrow screens. */
export const Compact: Story = {
  args: { columns: { start: false, end: false, progress: false, nameWidth: 180 } },
};

/** Brand colors through CSS custom properties. */
export const CustomTheme: Story = {
  decorators: [
    (Story) => (
      <div
        style={
          {
            '--rag-bar': '#1a7f37',
            '--rag-bar-track': '#d2f4dc',
            '--rag-milestone': '#9a6700',
            '--rag-focus': '#1a7f37',
            '--rag-font': 'Georgia, serif',
          } as CSSProperties
        }
      >
        <Story />
      </div>
    ),
  ],
};

export const Empty: Story = { args: { tasks: [], label: 'New project' } };

export const EmptyTable: Story = { args: { tasks: [], label: 'New project', view: 'table' } };

const undated: GanttTask[] = [
  { id: 'g', name: 'Unscheduled job' },
  { id: 'a', name: 'Estimate', parentId: 'g' },
  { id: 'b', name: 'Kick-off', parentId: 'g', type: 'milestone' },
];

/** Tasks without dates still appear, announced as "No dates". */
export const WithoutDates: Story = { args: { tasks: undated } };

export const WithoutToday: Story = { args: { today: null } };

/** 2,000 jobs × 5 tasks = 12,000 rows. Only the visible rows are rendered. */
export const LargePlan: Story = {
  args: {
    tasks: generateTasks(2000, 5),
    label: 'Large plan',
    defaultCollapsedIds: [],
    today: '2026-02-10',
  },
};

function ControlledSelection(args: GanttProps) {
  const [selected, setSelected] = useState<GanttTask | null>(null);
  const [opened, setOpened] = useState<GanttTask | null>(null);
  return (
    <div>
      <Gantt
        {...args}
        selectedId={selected?.id ?? null}
        onSelect={setSelected}
        onActivate={setOpened}
      />
      <p role="status">
        Selected: {selected?.name ?? 'none'} · Opened: {opened?.name ?? 'none'}
      </p>
    </div>
  );
}

/** Space or click selects, Enter or double click opens. */
export const Selection: Story = { render: (args) => <ControlledSelection {...args} /> };

/** Keyboard walkthrough, run as a test: Tab in, move, collapse, select. */
export const KeyboardInteraction: Story = {
  render: (args) => <ControlledSelection {...args} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.tab();
    const first = canvas.getByRole('rowheader', { name: /Clinic booking portal/ });
    await expect(first).toHaveFocus();
    await userEvent.keyboard('{ArrowLeft}');
    await expect(first.closest('[role="row"]')).toHaveAttribute('aria-expanded', 'false');
    await userEvent.keyboard('{ArrowDown}');
    await expect(canvas.getByRole('rowheader', { name: /Warehouse dashboard/ })).toHaveFocus();
    await userEvent.keyboard(' ');
    await expect(canvas.getByRole('status')).toHaveTextContent('Selected: Job 2026-015');
  },
};

function EditableDates(args: GanttProps) {
  const [tasks, setTasks] = useState(args.tasks);
  return (
    <Gantt
      {...args}
      tasks={tasks}
      onDateChange={({ task, start, end }) =>
        setTasks((current) => current.map((t) => (t.id === task.id ? { ...t, start, end } : t)))
      }
    />
  );
}

/**
 * Drag a bar to move it, or its edges to resize it. With the keyboard, Alt+Left/Right
 * moves the focused task by a day and Alt+Shift+Left/Right changes its end date. A
 * selected bar also gets step buttons, for pointers that can't drag (WCAG 2.5.7).
 * Groups follow their children. Run as a test: select, move with the keyboard, then
 * shorten with a step button.
 */
export const Editing: Story = {
  render: (args) => <EditableDates {...args} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const ux = canvas.getByRole('rowheader', { name: 'UX and wireframes' });
    await userEvent.click(ux);
    await userEvent.keyboard('{Alt>}{ArrowRight}{/Alt}');
    await expect(canvas.getByRole('status')).toHaveTextContent(/6\s*–\s*14 Mar 2026/);
    const row = ux.closest('[role="row"]') as HTMLElement;
    const shorten = row.querySelector('[data-edit="end:-1"]') as HTMLElement;
    await userEvent.click(shorten);
    await expect(canvas.getByRole('status')).toHaveTextContent(/6\s*–\s*13 Mar 2026/);
  },
};
