import { act, render, screen, within } from '@testing-library/react';
import { useState } from 'react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Gantt, type GanttDateChange, type GanttProps } from './Gantt';
import { messagesDe, messagesEn, messagesEs, messagesFr, messagesIt } from './messages';
import { generateTasks, projectTasks, TODAY } from './stories/data';
import type { GanttTask } from './types';
import { expectNoAxeViolations } from './test/axe';

function renderGantt(props: Partial<GanttProps> = {}) {
  const user = userEvent.setup();
  const result = render(
    <Gantt label="Agency plan" tasks={projectTasks} today={TODAY} locale="en-GB" {...props} />,
  );
  return { user, ...result };
}

const grid = () => screen.getByRole('treegrid', { name: 'Agency plan' });
const rowOf = (name: string | RegExp) =>
  screen.getByRole('rowheader', { name }).closest('[role="row"]') as HTMLElement;
const timeline = (name: string) => within(rowOf(name)).getAllByRole('gridcell').at(-1);
const expectColumns = (names: string[]) => {
  expect(screen.getAllByRole('columnheader')).toHaveLength(names.length);
  for (const name of names) expect(screen.getByRole('columnheader', { name })).toBeInTheDocument();
};
const focusedRow = () => (document.activeElement as HTMLElement).closest('[role="row"]');

describe('structure', () => {
  it('renders a labelled treegrid with column headers', () => {
    renderGantt();
    expect(grid()).toHaveAttribute('aria-rowcount', String(projectTasks.length + 1));
    expectColumns(['Task', 'Start', 'End', 'Progress', 'Timeline']);
  });

  it('exposes the hierarchy on each row', () => {
    renderGantt();
    const job = rowOf(/Clinic booking portal/);
    expect(job).toHaveAttribute('aria-level', '1');
    expect(job).toHaveAttribute('aria-posinset', '1');
    expect(job).toHaveAttribute('aria-setsize', '3');
    expect(job).toHaveAttribute('aria-expanded', 'true');
    expect(job).toHaveAttribute('aria-rowindex', '2');
    const api = rowOf('Booking API');
    expect(api).toHaveAttribute('aria-level', '3');
    expect(api).not.toHaveAttribute('aria-expanded');
  });

  it('shows dates and progress in the data cells', () => {
    renderGantt();
    const cells = within(rowOf('UX and wireframes')).getAllByRole('gridcell');
    expect(cells.slice(0, 3).map((c) => c.textContent)).toEqual([
      '5 Mar 2026',
      '13 Mar 2026',
      '100%',
    ]);
  });

  it('describes each bar in words', () => {
    renderGantt();
    // Intl.DateTimeFormat#formatRange decides the spacing around the dash.
    expect(timeline('UX and wireframes')).toHaveTextContent(
      /^UX and wireframes, 5\s?–\s?13 Mar 2026, 100% complete, after Discovery workshop$/,
    );
    expect(timeline('Design sign-off')).toHaveTextContent(
      'Design sign-off, Milestone, 16 Mar 2026, after UX and wireframes',
    );
    expect(timeline('Accessibility audit')).toHaveTextContent(
      'deadline 15 Apr 2026, past the deadline',
    );
    expect(timeline('Go live')).toHaveTextContent('after Accessibility audit and Booking API');
  });

  it('marks late tasks visually and draws dependency arrows and the today line', () => {
    const { container } = renderGantt();
    expect(container.querySelectorAll('.rag-bar[data-late]')).toHaveLength(1);
    expect(container.querySelectorAll('.rag-arrows path').length).toBeGreaterThan(5);
    expect(container.querySelector('.rag-today-line')).not.toBeNull();
  });

  it('hides the today marker with today={null}', () => {
    const { container } = renderGantt({ today: null });
    expect(container.querySelector('.rag-today-line')).toBeNull();
  });

  it('can hide data columns', () => {
    renderGantt({ columns: { start: false, progress: false } });
    expectColumns(['Task', 'End', 'Timeline']);
  });

  it('translates labels and formats dates for the locale', () => {
    renderGantt({ locale: 'it-IT', messages: messagesIt });
    expect(screen.getByRole('columnheader', { name: 'Attività' })).toBeVisible();
    expect(within(rowOf('UX and wireframes')).getAllByRole('gridcell')[0]).toHaveTextContent(
      '5 mar 2026',
    );
  });

  it('announces tasks without dates', () => {
    renderGantt({ tasks: [{ id: 'a', name: 'Estimate' }] });
    expect(within(rowOf('Estimate')).getAllByRole('gridcell').at(-1)).toHaveTextContent(
      'Estimate, No dates',
    );
  });

  it('shows an empty state', () => {
    renderGantt({ tasks: [] });
    expect(screen.getByText('No tasks')).toBeVisible();
    expect(grid()).toHaveAttribute('aria-rowcount', '1');
  });

  it('keeps a Tab stop on an empty chart, which says why it is empty', async () => {
    const { user, rerender } = renderGantt({ tasks: [] });
    await user.tab();
    expect(grid()).toHaveFocus();
    expect(grid()).toHaveAccessibleDescription('No tasks');
    await user.keyboard('{ArrowDown}{End}');
    expect(grid()).toHaveFocus();
    rerender(<Gantt label="Agency plan" tasks={projectTasks} today={TODAY} locale="en-GB" />);
    expect(grid()).not.toHaveAttribute('tabindex');
    expect(grid()).toHaveAccessibleDescription(/arrow keys/);
  });

  it('puts words behind the dash in empty Progress cells', () => {
    renderGantt();
    const [milestone, task] = ['Design sign-off', 'Accessibility audit'].map(
      (name) => within(rowOf(name)).getAllByRole('gridcell')[2],
    );
    expect(milestone).toHaveTextContent(/^—Milestone$/);
    expect(task).toHaveTextContent(/^—No progress$/);
  });

  it('describes the keyboard interaction', () => {
    renderGantt();
    expect(grid()).toHaveAccessibleDescription(/arrow keys/);
  });
});

describe('column headers', () => {
  it.each([
    ['en-GB', messagesEn],
    ['it-IT', messagesIt],
    ['de-DE', messagesDe],
    ['fr-FR', messagesFr],
    ['es-ES', messagesEs],
  ])('fit their columns in %s', (locale, messages) => {
    renderGantt({ locale, messages });
    // The text must stay inside the cell's padding box, or it runs into the next header.
    const overflowing = screen
      .getAllByRole('columnheader')
      .slice(0, -1)
      .filter((header) => {
        const range = document.createRange();
        range.selectNodeContents(header);
        const text = range.getBoundingClientRect();
        const cell = header.getBoundingClientRect();
        const style = getComputedStyle(header);
        return (
          text.left < cell.left + parseFloat(style.paddingLeft) - 0.5 ||
          text.right > cell.right - parseFloat(style.paddingRight) + 0.5
        );
      })
      .map((header) => header.textContent);
    expect(overflowing).toEqual([]);
  });
});

describe('keyboard', () => {
  it('has a single tab stop on the first cell', async () => {
    const { user, container } = renderGantt();
    expect(container.querySelectorAll('[tabindex="0"]')).toHaveLength(1);
    await user.tab();
    expect(screen.getByRole('rowheader', { name: /Clinic booking portal/ })).toHaveFocus();
    await user.tab();
    expect(grid()).not.toContainElement(document.activeElement as HTMLElement);
  });

  it('moves between cells and rows with the arrow keys', async () => {
    const { user } = renderGantt();
    await user.tab();
    await user.keyboard('{ArrowDown}{ArrowDown}');
    expect(screen.getByRole('rowheader', { name: 'UX and wireframes' })).toHaveFocus();
    await user.keyboard('{ArrowRight}');
    expect(document.activeElement).toHaveTextContent('5 Mar 2026');
    await user.keyboard('{ArrowDown}');
    expect(document.activeElement).toHaveTextContent('16 Mar 2026');
    await user.keyboard('{ArrowUp}{ArrowLeft}');
    expect(screen.getByRole('rowheader', { name: 'UX and wireframes' })).toHaveFocus();
  });

  it('jumps with Home, End, Ctrl+Home and Ctrl+End', async () => {
    const { user } = renderGantt();
    await user.tab();
    await user.keyboard('{ArrowDown}{End}');
    expect(document.activeElement).toHaveTextContent(/^Discovery workshop, 2\s?–\s?4 Mar 2026/);
    await user.keyboard('{Home}');
    expect(screen.getByRole('rowheader', { name: 'Discovery workshop' })).toHaveFocus();
    await user.keyboard('{Control>}{End}{/Control}');
    expect(focusedRow()).toBe(rowOf('Easter closure'));
    expect(document.activeElement).toHaveAttribute('role', 'gridcell');
    await user.keyboard('{Control>}{Home}{/Control}');
    expect(screen.getByRole('rowheader', { name: /Clinic booking portal/ })).toHaveFocus();
  });

  it('collapses and expands groups with Left and Right', async () => {
    const onToggle = vi.fn<(task: GanttTask, expanded: boolean) => void>();
    const { user } = renderGantt({ onToggle });
    await user.tab();
    await user.keyboard('{ArrowLeft}');
    expect(rowOf(/Clinic booking portal/)).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('rowheader', { name: 'Discovery workshop' })).toBeNull();
    expect(grid()).toHaveAttribute('aria-rowcount', '7');
    expect(onToggle).toHaveBeenLastCalledWith(expect.objectContaining({ id: 'job-14' }), false);
    await user.keyboard('{ArrowRight}');
    expect(rowOf(/Clinic booking portal/)).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('rowheader', { name: /Clinic booking portal/ })).toHaveFocus();
    expect(onToggle).toHaveBeenLastCalledWith(expect.objectContaining({ id: 'job-14' }), true);
  });

  it('moves from a child to its parent with Left', async () => {
    const { user } = renderGantt();
    await user.tab();
    await user.keyboard('{ArrowDown}{ArrowDown}{ArrowDown}{ArrowDown}{ArrowDown}');
    expect(screen.getByRole('rowheader', { name: 'Booking API' })).toHaveFocus();
    await user.keyboard('{ArrowLeft}');
    expect(screen.getByRole('rowheader', { name: 'Build' })).toHaveFocus();
  });

  it('selects with Space and activates with Enter', async () => {
    const onSelect = vi.fn<(task: GanttTask) => void>();
    const onActivate = vi.fn<(task: GanttTask) => void>();
    const { user } = renderGantt({ onSelect, onActivate });
    await user.tab();
    await user.keyboard('{ArrowDown} ');
    expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ id: 'discovery' }));
    expect(rowOf('Discovery workshop')).toHaveAttribute('aria-selected', 'true');
    expect(rowOf(/Clinic booking portal/)).toHaveAttribute('aria-selected', 'false');
    await user.keyboard('{Enter}');
    expect(onActivate).toHaveBeenCalledWith(expect.objectContaining({ id: 'discovery' }));
  });

  it('pages through rows', async () => {
    const { user } = renderGantt({ height: 300 });
    await user.tab();
    await user.keyboard('{PageDown}');
    const index = Number(focusedRow()?.getAttribute('aria-rowindex'));
    expect(index).toBeGreaterThan(3);
    await user.keyboard('{PageUp}');
    expect(focusedRow()).toBe(rowOf(/Clinic booking portal/));
  });

  it('keeps the focused cell clear of the sticky header (WCAG 2.4.11)', async () => {
    const { user, container } = renderGantt({ height: 240 });
    await user.tab();
    await user.keyboard('{Control>}{End}{/Control}');
    const scroller = container.querySelector('.rag-scroller') as HTMLElement;
    expect(scroller.scrollTop).toBeGreaterThan(0);
    await user.keyboard('{Control>}{Home}{/Control}');
    const header = container.querySelector('.rag-head') as HTMLElement;
    const cell = document.activeElement as HTMLElement;
    expect(cell.getBoundingClientRect().top).toBeGreaterThanOrEqual(
      header.getBoundingClientRect().bottom - 1,
    );
  });

  it('scrolls the focused bar into view horizontally', async () => {
    const { user, container } = renderGantt({ zoom: 'day' });
    container.style.width = '700px';
    await user.tab();
    await user.keyboard('{ArrowUp}');
    const target = rowOf('Go live');
    target.querySelector<HTMLElement>('[role="rowheader"]')?.focus();
    await user.keyboard('{End}');
    const scroller = container.querySelector('.rag-scroller') as HTMLElement;
    expect(scroller.scrollLeft).toBeGreaterThan(0);
    const milestone = target.querySelector('.rag-milestone') as HTMLElement;
    const box = milestone.getBoundingClientRect();
    const view = scroller.getBoundingClientRect();
    expect(box.right).toBeLessThanOrEqual(view.right);
  });
  it('moves from the cell that gets the key, even if no focus event told the chart', async () => {
    // Background windows get no focus events: navigation must not start from a stale row.
    const { user } = renderGantt();
    await user.tab();
    const ux = screen.getByRole('rowheader', { name: 'UX and wireframes' });
    await act(async () => {
      ux.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    });
    expect(screen.getByRole('rowheader', { name: 'Design sign-off' })).toHaveFocus();
  });
});

describe('pointer', () => {
  it('selects on click and activates on double click', async () => {
    const onSelect = vi.fn<(task: GanttTask) => void>();
    const onActivate = vi.fn<(task: GanttTask) => void>();
    const { user } = renderGantt({ onSelect, onActivate });
    await user.click(screen.getByRole('rowheader', { name: 'Data audit' }));
    expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ id: 'audit' }));
    expect(screen.getByRole('rowheader', { name: 'Data audit' })).toHaveFocus();
    await user.dblClick(screen.getByRole('rowheader', { name: 'Data audit' }));
    expect(onActivate).toHaveBeenCalledWith(expect.objectContaining({ id: 'audit' }));
  });

  it('toggles a group with its chevron', async () => {
    const { user, container } = renderGantt();
    const toggle = rowOf('Build').querySelector('[data-toggle]') as HTMLElement;
    const box = toggle.getBoundingClientRect();
    expect(box.width).toBeGreaterThanOrEqual(24);
    expect(box.height).toBeGreaterThanOrEqual(24);
    await user.click(toggle);
    expect(rowOf('Build')).toHaveAttribute('aria-expanded', 'false');
    expect(container.querySelector('[role="rowheader"][title="Booking API"]')).toBeNull();
  });

  it('respects a controlled selection', async () => {
    const onSelect = vi.fn<(task: GanttTask) => void>();
    const { user, rerender } = renderGantt({ selectedId: 'etl', onSelect });
    expect(rowOf('Data pipeline')).toHaveAttribute('aria-selected', 'true');
    await user.click(screen.getByRole('rowheader', { name: 'Data audit' }));
    expect(rowOf('Data pipeline')).toHaveAttribute('aria-selected', 'true');
    rerender(<Gantt label="Agency plan" tasks={projectTasks} today={TODAY} selectedId={null} />);
    expect(rowOf('Data pipeline')).toHaveAttribute('aria-selected', 'false');
  });

  it('starts with the given groups collapsed', () => {
    renderGantt({ defaultCollapsedIds: ['job-15'] });
    expect(rowOf(/Warehouse dashboard/)).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('rowheader', { name: 'Data audit' })).toBeNull();
  });
});

function EditableGantt(props: Partial<GanttProps> & { onChange: (c: GanttDateChange) => void }) {
  const [tasks, setTasks] = useState(projectTasks);
  return (
    <Gantt
      label="Agency plan"
      tasks={tasks}
      today={TODAY}
      locale="en-GB"
      {...props}
      onDateChange={(change) => {
        props.onChange(change);
        setTasks((current) =>
          current.map((t) =>
            t.id === change.task.id ? { ...t, start: change.start, end: change.end } : t,
          ),
        );
      }}
    />
  );
}

function renderEditable(props: Partial<GanttProps> = {}) {
  const onChange = vi.fn<(change: GanttDateChange) => void>();
  const user = userEvent.setup();
  const result = render(<EditableGantt {...props} onChange={onChange} />);
  const changes = () => onChange.mock.calls.map(([c]) => [c.task.id, c.start, c.end]);
  return { user, onChange, changes, ...result };
}

const barOf = (name: string) =>
  rowOf(name).querySelector<HTMLElement>('.rag-bar, .rag-milestone') as HTMLElement;

function pointer(type: string, target: EventTarget, clientX: number, clientY: number) {
  target.dispatchEvent(
    new PointerEvent(type, { bubbles: true, clientX, clientY, pointerId: 1, button: 0 }),
  );
}

async function dragBar(name: string, fromX: (rect: DOMRect) => number, dx: number) {
  const bar = barOf(name);
  const rect = bar.getBoundingClientRect();
  const x = fromX(rect);
  const y = rect.top + rect.height / 2;
  await act(async () => {
    pointer('pointerdown', bar, x, y);
    pointer('pointermove', window, x + dx / 2, y);
    pointer('pointermove', window, x + dx, y);
  });
  return { x: x + dx, y };
}

const stepButton = (edit: string) =>
  rowOf('UX and wireframes').querySelector(`[data-edit="${edit}"]`) as HTMLElement;

describe('editing dates', () => {
  it('moves a task with Alt+arrows and announces the new dates', async () => {
    const { user, changes } = renderEditable();
    await user.click(screen.getByRole('rowheader', { name: 'UX and wireframes' }));
    await user.keyboard('{Alt>}{ArrowRight}{/Alt}');
    expect(changes()).toEqual([['ux', '2026-03-06', '2026-03-14']]);
    expect(screen.getByRole('status')).toHaveTextContent(
      /^UX and wireframes: 6\s*–\s*14 Mar 2026$/,
    );
    expect(timeline('UX and wireframes')).toHaveTextContent(/6\s*–\s*14 Mar 2026/);
    expect(screen.getByRole('rowheader', { name: 'UX and wireframes' })).toHaveFocus();
  });

  it('changes the end date with Alt+Shift+arrows, keeping at least one day', async () => {
    const { user, changes } = renderEditable();
    await user.click(screen.getByRole('rowheader', { name: 'Discovery workshop' }));
    await user.keyboard('{Alt>}{Shift>}{ArrowLeft}{ArrowLeft}{ArrowLeft}{/Shift}{/Alt}');
    expect(changes()).toEqual([
      ['discovery', '2026-03-02', '2026-03-03'],
      ['discovery', '2026-03-02', '2026-03-02'],
    ]);
  });

  it('moves milestones and leaves groups alone', async () => {
    const { user, changes } = renderEditable();
    await user.click(screen.getByRole('rowheader', { name: 'Design sign-off' }));
    await user.keyboard('{Alt>}{Shift>}{ArrowRight}{/Shift}{/Alt}');
    await user.click(screen.getByRole('rowheader', { name: /Clinic booking portal/ }));
    await user.keyboard('{Alt>}{ArrowRight}{/Alt}');
    expect(changes()).toEqual([['signoff', '2026-03-17', '2026-03-17']]);
  });

  it('acts on the cell that gets the key, even if no focus event told the chart', async () => {
    // Background windows get no focus events: the chart must not act on a stale row.
    const { user, changes } = renderEditable();
    await user.tab();
    const ux = screen.getByRole('rowheader', { name: 'UX and wireframes' });
    await act(async () => {
      ux.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'ArrowRight', altKey: true, bubbles: true }),
      );
    });
    expect(changes()).toEqual([['ux', '2026-03-06', '2026-03-14']]);
    expect(ux).toHaveFocus();
  });

  it('respects canEdit', async () => {
    const { user, changes } = renderEditable({ canEdit: (task) => task.id !== 'ux' });
    expect(rowOf('UX and wireframes')).not.toHaveAttribute('data-editable');
    expect(rowOf('Discovery workshop')).toHaveAttribute('data-editable');
    await user.click(screen.getByRole('rowheader', { name: 'UX and wireframes' }));
    await user.keyboard('{Alt>}{ArrowRight}{/Alt}');
    expect(changes()).toEqual([]);
  });

  it('describes the editing keys only when editing is on', () => {
    const { unmount } = renderGantt();
    expect(grid()).not.toHaveAccessibleDescription(/Alt/);
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    unmount();
    renderEditable();
    expect(grid()).toHaveAccessibleDescription(/Alt\+Left and Alt\+Right move a task/);
  });

  it('moves a bar by dragging it, in whole days', async () => {
    const { changes } = renderEditable();
    const end = await dragBar('UX and wireframes', (r) => r.left + r.width / 2, 16 * 3 + 5);
    expect(document.querySelector('.rag-drag-label')).toHaveTextContent(/8\s*–\s*16 Mar 2026/);
    expect(changes()).toEqual([]);
    await act(async () => pointer('pointerup', window, end.x, end.y));
    expect(changes()).toEqual([['ux', '2026-03-08', '2026-03-16']]);
    expect(document.querySelector('.rag-drag-label')).not.toBeInTheDocument();
  });

  it('resizes a bar from either edge', async () => {
    const { changes } = renderEditable();
    let end = await dragBar('UX and wireframes', (r) => r.right - 2, 32);
    await act(async () => pointer('pointerup', window, end.x, end.y));
    end = await dragBar('UX and wireframes', (r) => r.left + 2, -16);
    await act(async () => pointer('pointerup', window, end.x, end.y));
    expect(changes()).toEqual([
      ['ux', '2026-03-05', '2026-03-15'],
      ['ux', '2026-03-04', '2026-03-15'],
    ]);
  });

  it('cancels a drag with Escape and ignores tiny movements', async () => {
    const { changes } = renderEditable();
    const end = await dragBar('UX and wireframes', (r) => r.left + r.width / 2, 48);
    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      pointer('pointerup', window, end.x, end.y);
    });
    const still = await dragBar('UX and wireframes', (r) => r.left + r.width / 2, 2);
    await act(async () => pointer('pointerup', window, still.x, still.y));
    expect(changes()).toEqual([]);
  });

  it('offers step buttons next to the selected bar, for pointers without dragging', async () => {
    const { user, changes, container } = renderEditable();
    expect(container.querySelector('[data-edit]')).not.toBeInTheDocument();
    await user.click(screen.getByRole('rowheader', { name: 'UX and wireframes' }));
    expect(stepButton('move:1')).toHaveAttribute('title', 'Move later');
    await user.click(stepButton('move:1'));
    await user.click(stepButton('end:-1'));
    expect(changes()).toEqual([
      ['ux', '2026-03-06', '2026-03-14'],
      ['ux', '2026-03-06', '2026-03-13'],
    ]);
    const box = stepButton('move:1').getBoundingClientRect();
    expect(box.width).toBeGreaterThanOrEqual(24);
    expect(box.height).toBeGreaterThanOrEqual(24);
  });

  it('has no axe violations with the step buttons showing', async () => {
    const { user, container } = renderEditable();
    await user.click(screen.getByRole('rowheader', { name: 'UX and wireframes' }));
    await expectNoAxeViolations(container);
  });
});

describe('virtualization', () => {
  const tasks = generateTasks(2000, 5); // 12,000 rows

  it('renders only the rows in view', () => {
    const { container } = renderGantt({ tasks, label: 'Agency plan' });
    expect(grid()).toHaveAttribute('aria-rowcount', '12001');
    const rendered = container.querySelectorAll('.rag-body > [role="row"]').length;
    expect(rendered).toBeGreaterThan(5);
    expect(rendered).toBeLessThan(60);
  });

  it('renders new rows on scroll and keeps the focused row', async () => {
    const { user, container } = renderGantt({ tasks });
    await user.tab();
    const focused = document.activeElement;
    const scroller = container.querySelector('.rag-scroller') as HTMLElement;
    await act(async () => {
      scroller.scrollTop = 40 * 6000;
      scroller.dispatchEvent(new Event('scroll'));
    });
    expect(screen.getByRole('rowheader', { name: 'Task 1 of job 1001' })).toBeInTheDocument();
    expect(focused).toBeInTheDocument();
    expect(focused).toHaveFocus();
  });

  it('reaches the last row with Ctrl+End', async () => {
    const { user } = renderGantt({ tasks });
    await user.tab();
    await user.keyboard('{Control>}{End}{/Control}');
    expect(focusedRow()).toHaveAttribute('aria-rowindex', '12001');
    expect(document.activeElement).toHaveTextContent(/^Task 5 of job 2000/);
  });

  // A guard on what keeps large plans fast, counted rather than timed so CI stays stable.
  it('keeps the DOM small at 100,000 rows, wherever it is scrolled', async () => {
    const { container } = renderGantt({ tasks: generateTasks(20_000, 4), zoom: 'day' });
    expect(grid()).toHaveAttribute('aria-rowcount', '100001');
    const scroller = container.querySelector('.rag-scroller') as HTMLElement;
    const nodes = () => container.querySelectorAll('*').length;
    expect(nodes()).toBeLessThan(800);
    await act(async () => {
      scroller.scrollTop = scroller.scrollHeight / 2;
      scroller.scrollLeft = scroller.scrollWidth / 2;
      scroller.dispatchEvent(new Event('scroll'));
    });
    expect(nodes()).toBeLessThan(800);
    expect(container.querySelectorAll('.rag-arrows path').length).toBeLessThan(80);
  });

  it('renders only the timeline header cells in view', async () => {
    const { container } = renderGantt({
      zoom: 'day',
      tasks: [
        { id: 'a', name: 'Kick-off', start: '2026-01-05', end: '2026-01-09' },
        { id: 'b', name: 'Wrap-up', start: '2028-12-01', end: '2028-12-29' },
      ],
    });
    const scroller = container.querySelector('.rag-scroller') as HTMLElement;
    const headerCells = () => [...container.querySelectorAll('.rag-scale-cell')];
    // About three years of days, but only a screenful of them in the DOM.
    expect(scroller.scrollWidth).toBeGreaterThan(36 * 1000);
    expect(headerCells().length).toBeLessThan(150);
    expect(headerCells().some((cell) => cell.textContent?.includes('2028'))).toBe(false);
    await act(async () => {
      scroller.scrollLeft = scroller.scrollWidth;
      scroller.dispatchEvent(new Event('scroll'));
    });
    expect(headerCells().length).toBeLessThan(150);
    expect(headerCells().some((cell) => cell.textContent?.includes('2028'))).toBe(true);
  });
});

describe('table view', () => {
  it('renders a static table with every row', () => {
    renderGantt({ view: 'table', defaultCollapsedIds: ['job-14'] });
    const table = screen.getByRole('table', { name: 'Agency plan' });
    expect(within(table).getAllByRole('row')).toHaveLength(projectTasks.length + 1);
    expect(screen.getByRole('region', { name: 'Agency plan' })).toHaveAttribute('tabindex', '0');
    const row = screen.getByRole('rowheader', { name: /^Booking API/ });
    expect(row).toHaveTextContent('Booking API, in Build');
    expect(screen.getByRole('rowheader', { name: /^Go live/ })).toHaveTextContent('Milestone');
  });
});

const criticalRows = (container: HTMLElement) =>
  [...container.querySelectorAll('.rag-row[data-critical] [role="rowheader"]')].map(
    (cell) => cell.textContent,
  );

describe('critical path', () => {
  it('is off by default', () => {
    const { container } = renderGantt();
    expect(container.querySelector('[data-critical]')).toBeNull();
    expect(container.querySelector('.rag-arrow-critical')).toBeNull();
    expect(timeline('Go live')).not.toHaveTextContent('critical path');
  });

  it('marks the tasks that would delay the end of their project, counting working days', () => {
    const { container } = renderGantt({ criticalPath: true });
    // Accessibility audit ends on a Friday and Go live is on the Monday after: no float.
    expect(criticalRows(container)).toEqual([
      expect.stringContaining('Accessibility audit'),
      expect.stringContaining('Go live'),
      expect.stringContaining('Data audit'),
      expect.stringContaining('Data pipeline'),
      expect.stringContaining('Client demo'),
    ]);
    // Groups and a closure outside any project are never critical.
    expect(rowOf(/^Build/)).not.toHaveAttribute('data-critical');
    expect(rowOf(/^Easter closure/)).not.toHaveAttribute('data-critical');
  });

  it('says so in the bar description, not with colour alone', () => {
    renderGantt({ criticalPath: true });
    expect(timeline('Go live')).toHaveTextContent(/, critical path$/);
    expect(timeline('UX and wireframes')).not.toHaveTextContent('critical path');
  });

  it('highlights the arrows between critical tasks', () => {
    const { container } = renderGantt({ criticalPath: true });
    const critical = container.querySelectorAll('.rag-arrows path.rag-arrow-critical');
    expect(critical.length).toBeGreaterThanOrEqual(3);
    for (const path of critical) {
      expect(path.getAttribute('marker-end')).toMatch(/-critical\)$/);
    }
    expect(
      container.querySelectorAll('.rag-arrows path:not(.rag-arrow-critical)').length,
    ).toBeGreaterThan(0);
  });

  it('shows a badge in the table view, in the given language', () => {
    renderGantt({ criticalPath: true, view: 'table', locale: 'it-IT', messages: messagesIt });
    expect(screen.getAllByText('percorso critico')).toHaveLength(5);
  });
});

describe('accessibility (axe, WCAG 2.2 AA)', () => {
  it.each([
    ['default', {}],
    ['dark theme', { theme: 'dark' as const }],
    ['day zoom', { zoom: 'day' as const }],
    ['month zoom', { zoom: 'month' as const }],
    ['table view', { view: 'table' as const }],
    ['dark table view', { view: 'table' as const, theme: 'dark' as const }],
    ['empty', { tasks: [] }],
    ['Italian', { locale: 'it-IT', messages: messagesIt }],
    ['critical path', { criticalPath: true }],
    ['dark critical path', { criticalPath: true, theme: 'dark' as const }],
    ['critical path table', { criticalPath: true, view: 'table' as const }],
  ])('has no violations: %s', async (_, props) => {
    const { container } = renderGantt(props);
    await expectNoAxeViolations(container);
  });

  it('has no violations after interaction', async () => {
    const { user, container } = renderGantt();
    await user.tab();
    await user.keyboard('{ArrowLeft}{ArrowDown} {End}');
    await expectNoAxeViolations(container);
  });
});
