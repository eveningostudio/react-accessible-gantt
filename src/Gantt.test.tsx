import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Gantt, type GanttProps } from './Gantt';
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
