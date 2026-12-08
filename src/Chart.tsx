import {
  type CSSProperties,
  type FocusEvent,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  type ReactElement,
  type ReactNode,
  memo,
  useId,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { dependencyArrows, dependencyLinks } from './dependencies';
import { describeTimeline, type Formatters, isLate } from './describe';
import {
  applyEdit,
  type EditKind,
  type EditTarget,
  editKeyAction,
  grabbedPart,
  parseEditButton,
} from './edit';
import { gridKeyAction } from './keyboard';
import type { GanttMessages } from './messages';
import { type DayRange, PX_PER_DAY, type Scale, weekendBackground } from './scale';
import type { Row, Tree, TreeNode } from './tree';
import type { Zoom } from './types';
import { useIsomorphicLayoutEffect, useVirtualWindow } from './useVirtualWindow';

export type DataColumn = 'start' | 'end' | 'progress';
type ColumnKey = 'name' | DataColumn | 'timeline';

export interface ColumnLayout {
  nameWidth: number;
  dataColumns: readonly DataColumn[];
}

/** Inline style with CSS custom properties, typed without an assertion. */
export type CustomProperties = CSSProperties & Record<`--${string}`, string>;

// Wide enough for the longest built-in header (Italian "Avanzamento"), checked by a test.
const DATA_COLUMN_WIDTH: Record<DataColumn, number> = { start: 112, end: 112, progress: 112 };
const MILESTONE_RADIUS = 10;
const INDENT = 16;

export interface ChartProps {
  tree: Tree;
  rows: readonly Row[];
  label: string;
  zoom: Zoom;
  range: DayRange;
  scale: Scale;
  weekend: readonly number[];
  today: number | undefined;
  messages: GanttMessages;
  fmt: Formatters;
  columns: ColumnLayout;
  rowHeight: number;
  collapsed: ReadonlySet<string>;
  selectedId: string | null;
  /** Ids of tasks on the critical path, when it is shown. */
  critical?: ReadonlySet<string> | undefined;
  onToggle: (node: TreeNode, expand: boolean) => void;
  onSelect: (node: TreeNode) => void;
  onActivate: (node: TreeNode) => void;
  /** Called with new dates (day numbers) when a task is moved or resized. Enables editing. */
  onEdit?: ((node: TreeNode, start: number, end: number) => void) | undefined;
  /** Whether a dated task or milestone may be edited. */
  canEdit: (node: TreeNode) => boolean;
}

interface Drag {
  id: string;
  start: number;
  end: number;
}

const columnHeader = (key: ColumnKey, messages: GanttMessages): string =>
  ({
    name: messages.taskColumn,
    start: messages.startColumn,
    end: messages.endColumn,
    progress: messages.progressColumn,
    timeline: messages.timelineColumn,
  })[key];

/** Reads the `data-row` / `data-col` position of the cell an event happened in. */
function cellPosition(target: EventTarget): { row: number; col: number } | undefined {
  if (!(target instanceof Element)) return undefined;
  const cell = target.closest<HTMLElement>('[data-row]');
  if (!cell) return undefined;
  return { row: Number(cell.dataset.row), col: Number(cell.dataset.col) };
}

export function Chart(props: ChartProps): ReactElement {
  const { rows, tree, label, zoom, range, scale, messages, columns, rowHeight, collapsed } = props;
  const px = PX_PER_DAY[zoom];
  const helpId = useId();
  const emptyId = useId();
  const markerId = `rag-arrow-${helpId.replace(/[^\w-]/g, '')}`;
  const scrollerRef = useRef<HTMLDivElement>(null);
  const headerRef = useRef<HTMLDivElement>(null);

  const keys: ColumnKey[] = ['name', ...columns.dataColumns, 'timeline'];
  const widths = [columns.nameWidth, ...columns.dataColumns.map((c) => DATA_COLUMN_WIDTH[c])];
  const offsets = widths.map((_, i) => widths.slice(0, i).reduce((sum, w) => sum + w, 0));
  const stickyWidth = widths.reduce((sum, w) => sum + w, 0);
  const timelineWidth = (range.end - range.start + 1) * px;
  const timelineCol = keys.length - 1;

  const indexById = useMemo(() => new Map(rows.map((r, i) => [r.node.task.id, i])), [rows]);

  // Focus: one tab stop (roving tabindex) remembered by task id, so it survives collapsing.
  const [focus, setFocus] = useState<{ id: string | undefined; col: number }>({
    id: undefined,
    col: 0,
  });
  const focusRow = (focus.id === undefined ? undefined : indexById.get(focus.id)) ?? 0;
  const focusCol = Math.min(focus.col, timelineCol);
  const moveFocusPending = useRef(false);

  const rowWindow = useVirtualWindow(scrollerRef, rows.length, rowHeight);

  // Editing: the component never changes tasks itself. It reports new dates through
  // `onEdit`, and announces them once they come back in the tasks prop.
  const editing = props.onEdit !== undefined;
  const editTarget = (node: TreeNode): EditTarget | undefined =>
    editing &&
    node.kind !== 'group' &&
    node.start !== undefined &&
    node.end !== undefined &&
    props.canEdit(node)
      ? { kind: node.kind, start: node.start, end: node.end }
      : undefined;
  const [drag, setDrag] = useState<Drag | undefined>(undefined);
  const stopDrag = useRef<(() => void) | undefined>(undefined);
  useEffect(() => () => stopDrag.current?.(), []);
  const [announcement, setAnnouncement] = useState('');
  const pendingEdit = useRef<{ id: string; tree: Tree; reveal: boolean } | undefined>(undefined);

  const commitEdit = (node: TreeNode, start: number, end: number, reveal: boolean): void => {
    if (start === node.start && end === node.end) return;
    pendingEdit.current = { id: node.task.id, tree, reveal };
    props.onEdit?.(node, start, end);
  };

  const edit = (node: TreeNode, kind: EditKind, days: number, reveal: boolean): void => {
    const target = editTarget(node);
    if (!target) return;
    const [start, end] = applyEdit(target, kind, days);
    commitEdit(node, start, end, reveal);
  };

  // Once the edited task comes back with its new dates: announce them, and after a
  // keyboard edit bring the bar into view (the focus effect below does the scrolling).
  useIsomorphicLayoutEffect(() => {
    const pending = pendingEdit.current;
    if (!pending || pending.tree === tree) return;
    pendingEdit.current = undefined;
    const node = tree.byId.get(pending.id);
    if (node?.start === undefined || node.end === undefined) return;
    const dates =
      node.kind === 'milestone'
        ? props.fmt.formatDay(node.start)
        : props.fmt.formatRange(node.start, node.end);
    setAnnouncement(messages.datesChanged(node.task.name, dates));
    if (pending.reveal) moveFocusPending.current = true;
  });

  const barExtent = (node: TreeNode): [number, number] | undefined => {
    if (node.start === undefined || node.end === undefined) return undefined;
    if (node.kind === 'milestone') {
      const center = (node.start - range.start + 0.5) * px;
      return [center - MILESTONE_RADIUS, center + MILESTONE_RADIUS];
    }
    return [(node.start - range.start) * px, (node.end - range.start + 1) * px];
  };

  // After a keyboard move: scroll the target cell into view (below the sticky header and
  // right of the sticky columns, WCAG 2.4.11), then focus it. A layout effect, so focus
  // moves in the same task as the key press.
  useIsomorphicLayoutEffect(() => {
    if (!moveFocusPending.current) return;
    moveFocusPending.current = false;
    const scroller = scrollerRef.current;
    if (!scroller) return;
    const headerHeight = headerRef.current?.offsetHeight ?? 0;
    const top = focusRow * rowHeight;
    if (top < scroller.scrollTop) {
      scroller.scrollTop = top;
    } else if (headerHeight + top + rowHeight > scroller.scrollTop + scroller.clientHeight) {
      scroller.scrollTop = headerHeight + top + rowHeight - scroller.clientHeight;
    }
    const node = rows[focusRow]?.node;
    const extent = node && focusCol === timelineCol ? barExtent(node) : undefined;
    if (extent) {
      const margin = 16;
      const left = stickyWidth + extent[0];
      const right = stickyWidth + extent[1];
      if (left - margin < scroller.scrollLeft + stickyWidth) {
        scroller.scrollLeft = left - margin - stickyWidth;
      } else if (right + margin > scroller.scrollLeft + scroller.clientWidth) {
        scroller.scrollLeft = Math.min(
          left - margin - stickyWidth,
          right + margin - scroller.clientWidth,
        );
      }
    }
    scroller
      .querySelector<HTMLElement>(`[data-row="${focusRow}"][data-col="${focusCol}"]`)
      ?.focus({ preventScroll: true });
  });

  const nodeAt = (row: number): TreeNode | undefined => rows[row]?.node;

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    const target = cellPosition(event.target);
    if (rows.length === 0 || !target) return;
    // Start from the cell that has the key event: browsers skip focus events while the
    // window is in the background, so the remembered focus can lag behind the DOM.
    const here = { row: target.row, col: Math.min(target.col, timelineCol) };
    const hereId = nodeAt(here.row)?.task.id;
    if (hereId !== focus.id || here.col !== focus.col) setFocus({ id: hereId, col: here.col });
    const editKey = editing ? editKeyAction(event) : undefined;
    if (editKey) {
      // Also on rows that can't be edited, so Alt+Left doesn't navigate the browser back.
      event.preventDefault();
      const node = nodeAt(here.row);
      if (node) edit(node, editKey.kind, editKey.days, true);
      return;
    }
    const scroller = scrollerRef.current;
    const headerHeight = headerRef.current?.offsetHeight ?? 0;
    const visibleRows = scroller
      ? Math.floor((scroller.clientHeight - headerHeight) / rowHeight)
      : 10;
    const action = gridKeyAction(event, here, {
      rowCount: rows.length,
      colCount: keys.length,
      pageSize: Math.max(1, visibleRows - 1),
      isGroup: (row) => (nodeAt(row)?.children.length ?? 0) > 0,
      isExpanded: (row) => !collapsed.has(nodeAt(row)?.task.id ?? ''),
      parentRow: (row) => {
        const parent = nodeAt(row)?.parent;
        return parent ? indexById.get(parent.task.id) : undefined;
      },
    });
    if (!action) return;
    event.preventDefault();
    if (action.type === 'move') {
      moveFocusPending.current = true;
      setFocus({ id: nodeAt(action.to.row)?.task.id, col: action.to.col });
      return;
    }
    const node = nodeAt(action.row);
    if (!node) return;
    if (action.type === 'toggle') props.onToggle(node, action.expand);
    else if (action.type === 'activate') props.onActivate(node);
    else props.onSelect(node);
  };

  const onFocus = (event: FocusEvent<HTMLDivElement>): void => {
    const pos = cellPosition(event.target);
    if (!pos) return;
    const id = nodeAt(pos.row)?.task.id;
    if (id !== focus.id || pos.col !== focus.col) setFocus({ id, col: pos.col });
  };

  const onClick = (event: MouseEvent<HTMLDivElement>): void => {
    const pos = cellPosition(event.target);
    const node = pos ? nodeAt(pos.row) : undefined;
    if (!node) return;
    const button =
      event.target instanceof Element
        ? event.target.closest<HTMLElement>('[data-edit]')?.dataset.edit
        : undefined;
    if (button !== undefined) {
      const step = parseEditButton(button);
      if (step) edit(node, step.kind, step.days, false);
      return;
    }
    if (event.target instanceof Element && event.target.closest('[data-toggle]')) {
      props.onToggle(node, collapsed.has(node.task.id));
    }
    props.onSelect(node);
  };

  const onDoubleClick = (event: MouseEvent<HTMLDivElement>): void => {
    const pos = cellPosition(event.target);
    const node = pos ? nodeAt(pos.row) : undefined;
    if (
      node &&
      !(event.target instanceof Element && event.target.closest('[data-toggle], [data-edit]'))
    ) {
      props.onActivate(node);
    }
  };

  // Drag a bar to move it, or its edges to resize it, in whole days. The preview lives
  // in `drag`; the change is reported on release. Escape cancels.
  const onPointerDown = (event: PointerEvent<HTMLDivElement>): void => {
    if (!editing || event.button !== 0 || !(event.target instanceof Element)) return;
    if (event.target.closest('[data-edit]')) return;
    const shape = event.target.closest('.rag-bar, .rag-milestone');
    const pos = cellPosition(event.target);
    const node = pos ? nodeAt(pos.row) : undefined;
    const target = node ? editTarget(node) : undefined;
    if (!shape || !node || !target) return;
    stopDrag.current?.();
    const rect = shape.getBoundingClientRect();
    const part = grabbedPart(event.clientX - rect.left, rect.width, target.kind);
    const { pointerId, clientX: originX } = event;
    let current: [number, number] | undefined;

    const onMove = (e: globalThis.PointerEvent): void => {
      if (e.pointerId !== pointerId) return;
      const dx = e.clientX - originX;
      if (!current && Math.abs(dx) < 4) return;
      let [start, end] = applyEdit(target, part, Math.round(dx / px));
      // Keep the preview on the timeline.
      const shift =
        start < range.start ? range.start - start : end > range.end ? range.end - end : 0;
      if (part === 'move') {
        start += shift;
        end += shift;
      } else {
        start = Math.max(range.start, start);
        end = Math.min(range.end, end);
      }
      if (current?.[0] === start && current[1] === end) return;
      current = [start, end];
      setDrag({ id: node.task.id, start, end });
    };
    const onUp = (e: globalThis.PointerEvent): void => {
      if (e.pointerId !== pointerId) return;
      stop();
      if (current && e.type === 'pointerup') commitEdit(node, current[0], current[1], false);
    };
    const onKey = (e: globalThis.KeyboardEvent): void => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopPropagation();
      current = undefined;
      stop();
    };
    const stop = (): void => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      window.removeEventListener('keydown', onKey, true);
      stopDrag.current = undefined;
      setDrag(undefined);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    window.addEventListener('keydown', onKey, true);
    stopDrag.current = stop;
  };

  // Rows in the virtual window, plus the focused row so the tab stop always exists.
  const rendered: number[] = [];
  for (let i = rowWindow.first; i <= rowWindow.last; i++) rendered.push(i);
  if (rows.length > 0 && (focusRow < rowWindow.first || focusRow > rowWindow.last)) {
    rendered.push(focusRow);
  }

  const links = useMemo(() => dependencyLinks(rows, indexById), [rows, indexById]);
  const weekendDays = useMemo(() => new Set(props.weekend), [props.weekend]);
  const arrows = useMemo(
    () =>
      dependencyArrows(rows, links, {
        rangeStart: range.start,
        pxPerDay: px,
        rowHeight,
        milestoneRadius: MILESTONE_RADIUS,
        first: rowWindow.first,
        last: rowWindow.last,
        critical: props.critical,
        weekend: weekendDays,
      }),
    [
      rows,
      links,
      range.start,
      px,
      rowHeight,
      rowWindow.first,
      rowWindow.last,
      props.critical,
      weekendDays,
    ],
  );

  const weekendBg = weekendBackground(range, zoom, props.weekend);
  const todayX =
    props.today !== undefined && props.today >= range.start && props.today <= range.end
      ? (props.today - range.start + 0.5) * px
      : undefined;

  const style: CustomProperties = {
    '--rag-columns': `${widths.map((w) => `${w}px`).join(' ')} ${timelineWidth}px`,
    '--rag-sticky-width': `${stickyWidth}px`,
    '--rag-row-height': `${rowHeight}px`,
  };

  const stickyStyle = (col: number): CSSProperties => ({ left: offsets[col] });

  return (
    <>
      <div
        className={`rag-scroller${rows.length === 0 ? ' rag-scroller-empty' : ''}${editing ? ' rag-editable' : ''}${drag ? ' rag-dragging' : ''}`}
        ref={scrollerRef}
        style={style}
      >
        {/* Composite widget: key, focus and click handling is delegated to the grid, and the
            cells are the focus targets (roving tabindex), so the grid itself is not focusable. */}
        {/* oxlint-disable-next-line jsx-a11y/interactive-supports-focus, jsx-a11y/click-events-have-key-events */}
        <div
          role="treegrid"
          className="rag-grid"
          aria-label={label}
          // With no rows there is no cell to focus: the grid takes the Tab stop instead
          // and says why it is empty.
          aria-describedby={rows.length === 0 ? emptyId : helpId}
          aria-rowcount={rows.length + 1}
          tabIndex={rows.length === 0 ? 0 : undefined}
          onKeyDown={onKeyDown}
          onFocus={onFocus}
          onClick={onClick}
          onDoubleClick={onDoubleClick}
          onPointerDown={onPointerDown}
        >
          <div role="rowgroup" className="rag-head" ref={headerRef}>
            <div role="row" className="rag-row rag-head-row" aria-rowindex={1}>
              {keys.slice(0, -1).map((key, col) => (
                <div
                  key={key}
                  role="columnheader"
                  className={`rag-cell rag-sticky rag-col-${key}`}
                  style={stickyStyle(col)}
                >
                  {columnHeader(key, messages)}
                </div>
              ))}
              <div role="columnheader" className="rag-cell rag-timeline-head">
                <span className="rag-sr-only">{messages.timelineColumn}</span>
                <TimelineScale
                  scale={scale}
                  range={range}
                  px={px}
                  visible={[rowWindow.left - stickyWidth, rowWindow.right]}
                  todayX={todayX}
                  messages={messages}
                />
              </div>
            </div>
          </div>
          <div role="rowgroup" className="rag-body" style={{ height: rows.length * rowHeight }}>
            <div
              className="rag-layer"
              aria-hidden="true"
              style={{
                width: timelineWidth,
                ...(weekendBg
                  ? { backgroundImage: weekendBg.image, backgroundSize: weekendBg.size }
                  : {}),
              }}
            >
              {todayX === undefined ? null : (
                <div className="rag-today-line" style={{ left: todayX }} />
              )}
              <svg
                className="rag-arrows"
                width={timelineWidth}
                height={rows.length * rowHeight}
                focusable="false"
              >
                <defs>
                  <marker
                    id={`${markerId}-critical`}
                    className="rag-marker-critical"
                    viewBox="0 0 8 8"
                    refX="7"
                    refY="4"
                    markerWidth="8"
                    markerHeight="8"
                    orient="auto"
                  >
                    <path d="M0 0L8 4L0 8z" />
                  </marker>
                  <marker
                    id={markerId}
                    viewBox="0 0 8 8"
                    refX="7"
                    refY="4"
                    markerWidth="8"
                    markerHeight="8"
                    orient="auto"
                  >
                    <path d="M0 0L8 4L0 8z" fill="currentColor" />
                  </marker>
                </defs>
                {arrows.map((arrow) => (
                  <path
                    key={arrow.key}
                    d={arrow.d}
                    className={arrow.critical ? 'rag-arrow-critical' : undefined}
                    markerEnd={`url(#${markerId}${arrow.critical ? '-critical' : ''})`}
                  />
                ))}
              </svg>
            </div>
            {rendered.map((index) => {
              const row = rows[index];
              if (!row) return null;
              const dragged = drag?.id === row.node.task.id ? drag : undefined;
              const editable = editTarget(row.node) !== undefined;
              const id = row.node.task.id;
              return (
                <GanttRow
                  key={id}
                  row={row}
                  index={index}
                  top={index * rowHeight}
                  keys={keys}
                  offsets={offsets}
                  tabCol={index === focusRow ? focusCol : -1}
                  expanded={!collapsed.has(id)}
                  selected={props.selectedId === id}
                  description={describeTimeline(
                    row.node,
                    tree.byId,
                    messages,
                    props.fmt,
                    props.critical?.has(id) ?? false,
                  )}
                  critical={props.critical?.has(id) ?? false}
                  bar={barExtent(
                    dragged ? { ...row.node, start: dragged.start, end: dragged.end } : row.node,
                  )}
                  editable={editable}
                  controls={editable && !drag && props.selectedId === id}
                  dragLabel={
                    dragged
                      ? row.node.kind === 'milestone'
                        ? props.fmt.formatDay(dragged.start)
                        : props.fmt.formatRange(dragged.start, dragged.end)
                      : undefined
                  }
                  timelineWidth={timelineWidth}
                  rangeStart={range.start}
                  px={px}
                  messages={messages}
                  fmt={props.fmt}
                />
              );
            })}
          </div>
        </div>
      </div>
      <p id={helpId} className="rag-sr-only">
        {editing ? `${messages.keyboardHelp} ${messages.editHelp}` : messages.keyboardHelp}
      </p>
      {editing ? (
        <div className="rag-sr-only" role="status">
          {announcement}
        </div>
      ) : null}
      {rows.length === 0 ? (
        <p id={emptyId} className="rag-empty">
          {messages.noTasks}
        </p>
      ) : null}
    </>
  );
}

interface TimelineScaleProps {
  scale: Scale;
  range: DayRange;
  px: number;
  /** Timeline x range (px) to render header cells for. */
  visible: readonly [number, number];
  todayX: number | undefined;
  messages: GanttMessages;
}

/** The visual date header. Hidden from assistive tech: every cell describes its own dates. */
function TimelineScale({
  scale,
  range,
  px,
  visible,
  todayX,
  messages,
}: TimelineScaleProps): ReactElement {
  // Only the cells in the visible part of the timeline: a multi-year day view has thousands.
  const [from, to] = visible;
  const cells = (list: Scale['top']): ReactNode =>
    list
      .filter(
        (cell) =>
          (cell.end - range.start + 1) * px >= from && (cell.start - range.start) * px <= to,
      )
      .map((cell) => (
        <div
          key={cell.key}
          className="rag-scale-cell"
          style={{ left: (cell.start - range.start) * px, width: (cell.end - cell.start + 1) * px }}
        >
          <span className="rag-scale-label">{cell.label}</span>
          {cell.sublabel === undefined ? null : (
            <span className="rag-scale-sublabel">{cell.sublabel}</span>
          )}
        </div>
      ));
  return (
    <div className="rag-scale" aria-hidden="true">
      <div className="rag-scale-row rag-scale-top">{cells(scale.top)}</div>
      <div className="rag-scale-row rag-scale-bottom">{cells(scale.bottom)}</div>
      {todayX === undefined ? null : (
        <div className="rag-today-badge" style={{ left: todayX }}>
          {messages.today}
        </div>
      )}
    </div>
  );
}

interface GanttRowProps {
  row: Row;
  index: number;
  top: number;
  keys: readonly ColumnKey[];
  offsets: readonly number[];
  /** Column of the roving tab stop in this row, or -1. */
  tabCol: number;
  expanded: boolean;
  selected: boolean;
  description: string;
  bar: [number, number] | undefined;
  /** The bar can be dragged and resized. */
  editable: boolean;
  /** On the critical path. */
  critical: boolean;
  /** Show the step buttons (selected, editable row). */
  controls: boolean;
  /** Dates shown next to the bar while it is dragged. */
  dragLabel: string | undefined;
  timelineWidth: number;
  rangeStart: number;
  px: number;
  messages: GanttMessages;
  fmt: Formatters;
}

const GanttRow = memo(function GanttRow(props: GanttRowProps): ReactElement {
  const { row, index, keys, tabCol, messages, fmt } = props;
  const { node } = row;
  const isGroup = node.children.length > 0;
  const missing = (
    <>
      <span aria-hidden="true">—</span>
      <span className="rag-sr-only">{messages.noDates}</span>
    </>
  );

  const content = (key: ColumnKey): ReactNode => {
    switch (key) {
      case 'name':
        return (
          <>
            {isGroup ? (
              <span className="rag-toggle" data-toggle="" aria-hidden="true">
                <svg viewBox="0 0 16 16" width="16" height="16" focusable="false">
                  <path d="M6 4l4 4-4 4" fill="none" stroke="currentColor" strokeWidth="2" />
                </svg>
              </span>
            ) : (
              <span className="rag-toggle-spacer" />
            )}
            <span className="rag-name" title={node.task.name}>
              {node.task.name}
            </span>
          </>
        );
      case 'start':
        return node.start === undefined ? missing : fmt.formatDay(node.start);
      case 'end':
        return node.end === undefined ? missing : fmt.formatDay(node.end);
      case 'progress':
        // A dash on screen, and words for screen readers, which may skip a lone dash.
        return node.kind === 'milestone' || node.progress === undefined ? (
          <>
            <span aria-hidden="true">—</span>
            <span className="rag-sr-only">
              {node.kind === 'milestone' ? messages.milestone : messages.noProgress}
            </span>
          </>
        ) : (
          fmt.formatPercent(node.progress)
        );
      case 'timeline':
        return (
          <>
            <span className="rag-sr-only">{props.description}</span>
            <TimelineBar
              node={node}
              bar={props.bar}
              rangeStart={props.rangeStart}
              px={props.px}
              controls={props.controls}
              dragLabel={props.dragLabel}
              timelineWidth={props.timelineWidth}
              messages={messages}
            />
          </>
        );
    }
  };

  return (
    <div
      role="row"
      className="rag-row"
      aria-rowindex={index + 2}
      aria-level={row.level}
      aria-posinset={row.posInSet}
      aria-setsize={row.setSize}
      aria-selected={props.selected}
      {...(isGroup ? { 'aria-expanded': props.expanded } : {})}
      data-kind={node.kind}
      data-editable={props.editable ? '' : undefined}
      data-critical={props.critical ? '' : undefined}
      style={{ top: props.top }}
    >
      {keys.map((key, col) => (
        <div
          key={key}
          role={key === 'name' ? 'rowheader' : 'gridcell'}
          className={`rag-cell rag-col-${key}${key === 'timeline' ? '' : ' rag-sticky'}`}
          style={
            key === 'timeline'
              ? undefined
              : {
                  left: props.offsets[col],
                  ...(key === 'name' ? { paddingInlineStart: 8 + (row.level - 1) * INDENT } : {}),
                }
          }
          tabIndex={col === tabCol ? 0 : -1}
          data-row={index}
          data-col={col}
          {...(key === 'timeline' && !props.bar ? { 'data-empty': '' } : {})}
        >
          {content(key)}
        </div>
      ))}
    </div>
  );
});

interface TimelineBarProps {
  node: TreeNode;
  bar: [number, number] | undefined;
  rangeStart: number;
  px: number;
  controls: boolean;
  dragLabel: string | undefined;
  timelineWidth: number;
  messages: GanttMessages;
}

const EDIT_BUTTON_SIZE = 24;

/**
 * Step buttons next to the selected bar: a way to move and resize without dragging
 * (WCAG 2.5.7). Hidden from assistive tech and not focusable, because keyboard users
 * have Alt+arrows; clicks reach the grid's click handler through `data-edit`.
 */
function EditButtons(props: {
  node: TreeNode;
  bar: [number, number];
  timelineWidth: number;
  messages: GanttMessages;
}): ReactElement {
  const { node, bar, messages } = props;
  const buttons: [string, string, string][] = [
    ['move:-1', messages.moveEarlier, '‹'],
    ['move:1', messages.moveLater, '›'],
  ];
  if (node.kind !== 'milestone') {
    buttons.push(['end:-1', messages.shorten, '−'], ['end:1', messages.lengthen, '+']);
  }
  const width = buttons.length * (EDIT_BUTTON_SIZE + 2);
  // After the bar, or before it when there is no room left on the timeline.
  const left = bar[1] + 6 + width <= props.timelineWidth ? bar[1] + 6 : bar[0] - 6 - width;
  return (
    <span className="rag-edit" aria-hidden="true" style={{ left: Math.max(0, left) }}>
      {buttons.map(([edit, title, symbol]) => (
        <span key={edit} className="rag-edit-button" data-edit={edit} title={title}>
          {symbol}
        </span>
      ))}
    </span>
  );
}

/** The drawn bar, milestone and deadline. Hidden from assistive tech: the cell text describes it. */
function TimelineBar(props: TimelineBarProps): ReactElement | null {
  const { node, bar, rangeStart, px } = props;
  if (!bar) return null;
  const extras = (
    <>
      {props.dragLabel === undefined ? null : (
        <span className="rag-drag-label" aria-hidden="true" style={{ left: bar[0] }}>
          {props.dragLabel}
        </span>
      )}
      {props.controls ? (
        <EditButtons
          node={node}
          bar={bar}
          timelineWidth={props.timelineWidth}
          messages={props.messages}
        />
      ) : null}
    </>
  );
  const deadline =
    node.deadline === undefined ? null : (
      <span
        className="rag-deadline"
        aria-hidden="true"
        style={{ left: (node.deadline - rangeStart + 1) * px }}
      />
    );
  if (node.kind === 'milestone') {
    return (
      <>
        <span className="rag-milestone" aria-hidden="true" style={{ left: bar[0] }} />
        {deadline}
        {extras}
      </>
    );
  }
  return (
    <>
      <span
        className={`rag-bar rag-bar-${node.kind}`}
        aria-hidden="true"
        data-late={isLate(node) ? '' : undefined}
        style={{ left: bar[0], width: bar[1] - bar[0] }}
      >
        {node.progress === undefined ? null : (
          <span className="rag-bar-progress" style={{ width: `${node.progress}%` }} />
        )}
      </span>
      {deadline}
      {extras}
    </>
  );
}
