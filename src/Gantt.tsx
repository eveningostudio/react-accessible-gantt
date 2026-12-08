import { type ReactElement, useMemo, useState } from 'react';
import { Chart, type CustomProperties, type DataColumn } from './Chart';
import { type DateInput, formatIsoDay, toDay, todayDay } from './date';
import { criticalTasks } from './critical';
import { createFormatters } from './describe';
import { localeWeekend, localeWeekStart } from './locale';
import { type GanttMessages, messagesEn } from './messages';
import { buildScale, timelineRange } from './scale';
import { TableView } from './TableView';
import { buildTree, dateBounds, type TreeNode, visibleRows } from './tree';
import type { GanttTask, Weekday, Zoom } from './types';

export interface GanttColumns {
  /** Show the start date column. Default `true`. */
  start?: boolean;
  /** Show the end date column. Default `true`. */
  end?: boolean;
  /** Show the progress column. Default `true`. */
  progress?: boolean;
  /** Width of the task name column in pixels. Default `240`. */
  nameWidth?: number;
}

/** New dates for a task, as ISO `YYYY-MM-DD` days. For a milestone `end` equals `start`. */
export interface GanttDateChange {
  task: GanttTask;
  start: string;
  end: string;
}

export interface GanttProps {
  /** The rows: tasks, milestones and groups (tasks with children, via `parentId`). */
  tasks: readonly GanttTask[];
  /** Accessible name of the chart, e.g. the project name. Also the table caption. */
  label: string;
  /** Time scale. Default `'week'`. */
  zoom?: Zoom;
  /** `'chart'` (interactive treegrid) or `'table'` (static HTML table). Default `'chart'`. */
  view?: 'chart' | 'table';
  /** BCP 47 locale for dates and numbers. Default: the browser's locale. */
  locale?: string;
  /** First day of the week (0 = Sunday). Default: from the locale, else Monday. */
  weekStartsOn?: Weekday;
  /** Day of the "today" marker. Default: the current date. `null` hides it. */
  today?: DateInput | null;
  /** UI strings. Default English; `messagesIt`, `messagesDe`, `messagesFr`, `messagesEs` are included. */
  messages?: Partial<GanttMessages>;
  /** Which data columns to show next to the timeline. */
  columns?: GanttColumns;
  /** Row height in pixels, at least 32. Default `40`. */
  rowHeight?: number;
  /** Maximum height of the chart (CSS length or pixels). Default `32rem`. */
  height?: number | string;
  /** Color theme. Default `'auto'` (follows `prefers-color-scheme`). */
  theme?: 'auto' | 'light' | 'dark';
  /** Selected task id (controlled). Leave undefined to let the chart manage selection. */
  selectedId?: string | null;
  /** Called when a row is selected with a click or Space. */
  onSelect?: (task: GanttTask) => void;
  /** Called when a row is activated with a double click or Enter, e.g. to open a detail view. */
  onActivate?: (task: GanttTask) => void;
  /** Called when a group is expanded or collapsed. */
  onToggle?: (task: GanttTask, expanded: boolean) => void;
  /**
   * Makes tasks and milestones editable: drag a bar to move it or its edges to resize it,
   * use Alt+arrows, or the step buttons next to the selected bar. The chart does not
   * change `tasks` itself: update them here. Group dates follow their children.
   */
  onDateChange?: (change: GanttDateChange) => void;
  /** Which tasks can be edited when `onDateChange` is set. Default: all dated tasks and milestones. */
  canEdit?: (task: GanttTask) => boolean;
  /**
   * Highlights the critical path: the tasks and milestones that would delay the end of
   * their top-level group if they ended later, and the arrows between them. Default `false`.
   */
  criticalPath?: boolean;
  /** Groups collapsed on first render. */
  defaultCollapsedIds?: readonly string[];
  /** Extra class on the root element. */
  className?: string;
}

/** An accessible Gantt chart: an ARIA treegrid with a timeline column, or a plain table. */
export function Gantt(props: GanttProps): ReactElement {
  const { tasks, label, zoom = 'week', view = 'chart', locale, columns = {} } = props;
  const rowHeight = Math.max(32, props.rowHeight ?? 40);
  const messages = useMemo(() => ({ ...messagesEn, ...props.messages }), [props.messages]);
  const fmt = useMemo(() => createFormatters(locale), [locale]);
  const tree = useMemo(() => buildTree(tasks), [tasks]);

  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(
    () => new Set(props.defaultCollapsedIds),
  );
  const [ownSelection, setOwnSelection] = useState<string | null>(null);
  const selectedId = props.selectedId === undefined ? ownSelection : props.selectedId;

  const weekStartsOn = props.weekStartsOn ?? localeWeekStart(locale);
  const weekend = useMemo(() => localeWeekend(locale), [locale]);
  const critical = useMemo(
    () => (props.criticalPath ? criticalTasks(tree, weekend) : undefined),
    [tree, props.criticalPath, weekend],
  );
  const today =
    props.today === null ? undefined : props.today === undefined ? todayDay() : toDay(props.today);

  const bounds = useMemo(() => dateBounds(tree.byId.values()), [tree]);
  const fallback = today ?? todayDay();
  const min = bounds?.min ?? fallback;
  const max = bounds?.max ?? fallback;
  const range = useMemo(
    () => timelineRange(min, max, zoom, weekStartsOn),
    [min, max, zoom, weekStartsOn],
  );
  const scale = useMemo(
    () => buildScale(range, zoom, locale, weekStartsOn, messages),
    [range, zoom, locale, weekStartsOn, messages],
  );

  const rows = useMemo(
    () => visibleRows(tree.roots, view === 'table' ? new Set() : collapsed),
    [tree, collapsed, view],
  );

  const dataColumns = (['start', 'end', 'progress'] as const).filter(
    (column: DataColumn) => columns[column] !== false,
  );

  const toggle = (node: TreeNode, expand: boolean): void => {
    setCollapsed((current) => {
      const next = new Set(current);
      if (expand) next.delete(node.task.id);
      else next.add(node.task.id);
      return next;
    });
    props.onToggle?.(node.task, expand);
  };

  const select = (node: TreeNode): void => {
    if (props.selectedId === undefined) setOwnSelection(node.task.id);
    props.onSelect?.(node.task);
  };

  const style: CustomProperties | undefined =
    props.height === undefined
      ? undefined
      : { '--rag-height': typeof props.height === 'number' ? `${props.height}px` : props.height };

  return (
    <div
      className={props.className ? `rag ${props.className}` : 'rag'}
      data-theme={props.theme === 'light' || props.theme === 'dark' ? props.theme : undefined}
      style={style}
    >
      {view === 'table' ? (
        <TableView
          tree={tree}
          rows={rows}
          label={label}
          messages={messages}
          fmt={fmt}
          critical={critical}
        />
      ) : (
        <Chart
          tree={tree}
          rows={rows}
          label={label}
          zoom={zoom}
          range={range}
          scale={scale}
          weekend={weekend}
          today={today}
          messages={messages}
          fmt={fmt}
          columns={{ nameWidth: columns.nameWidth ?? 240, dataColumns }}
          rowHeight={rowHeight}
          collapsed={collapsed}
          selectedId={selectedId}
          critical={critical}
          onToggle={toggle}
          onSelect={select}
          onActivate={(node) => props.onActivate?.(node.task)}
          onEdit={
            props.onDateChange
              ? (node, start, end) =>
                  props.onDateChange?.({
                    task: node.task,
                    start: formatIsoDay(start),
                    end: formatIsoDay(end),
                  })
              : undefined
          }
          canEdit={(node) => props.canEdit?.(node.task) ?? true}
        />
      )}
    </div>
  );
}
