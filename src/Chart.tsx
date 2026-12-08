import {
  type CSSProperties,
  type FocusEvent,
  type KeyboardEvent,
  type MouseEvent,
  type ReactElement,
  type ReactNode,
  memo,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react';
import { dependencyArrows, dependencyLinks } from './dependencies';
import { describeTimeline, type Formatters, isLate } from './describe';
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
  onToggle: (node: TreeNode, expand: boolean) => void;
  onSelect: (node: TreeNode) => void;
  onActivate: (node: TreeNode) => void;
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
    if (event.target instanceof Element && event.target.closest('[data-toggle]')) {
      props.onToggle(node, collapsed.has(node.task.id));
    }
    props.onSelect(node);
  };

  const onDoubleClick = (event: MouseEvent<HTMLDivElement>): void => {
    const pos = cellPosition(event.target);
    const node = pos ? nodeAt(pos.row) : undefined;
    if (node && !(event.target instanceof Element && event.target.closest('[data-toggle]'))) {
      props.onActivate(node);
    }
  };

  // Rows in the virtual window, plus the focused row so the tab stop always exists.
  const rendered: number[] = [];
  for (let i = rowWindow.first; i <= rowWindow.last; i++) rendered.push(i);
  if (rows.length > 0 && (focusRow < rowWindow.first || focusRow > rowWindow.last)) {
    rendered.push(focusRow);
  }

  const links = useMemo(() => dependencyLinks(rows, indexById), [rows, indexById]);
  const arrows = useMemo(
    () =>
      dependencyArrows(rows, links, {
        rangeStart: range.start,
        pxPerDay: px,
        rowHeight,
        milestoneRadius: MILESTONE_RADIUS,
        first: rowWindow.first,
        last: rowWindow.last,
      }),
    [rows, links, range.start, px, rowHeight, rowWindow.first, rowWindow.last],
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
        className={rows.length === 0 ? 'rag-scroller rag-scroller-empty' : 'rag-scroller'}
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
          aria-describedby={helpId}
          aria-rowcount={rows.length + 1}
          onKeyDown={onKeyDown}
          onFocus={onFocus}
          onClick={onClick}
          onDoubleClick={onDoubleClick}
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
                  <path key={arrow.key} d={arrow.d} markerEnd={`url(#${markerId})`} />
                ))}
              </svg>
            </div>
            {rendered.map((index) => {
              const row = rows[index];
              if (!row) return null;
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
                  description={describeTimeline(row.node, tree.byId, messages, props.fmt)}
                  bar={barExtent(row.node)}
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
        {messages.keyboardHelp}
      </p>
      {rows.length === 0 ? <p className="rag-empty">{messages.noTasks}</p> : null}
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
        return node.kind === 'milestone' || node.progress === undefined ? (
          <span aria-hidden="true">—</span>
        ) : (
          fmt.formatPercent(node.progress)
        );
      case 'timeline':
        return (
          <>
            <span className="rag-sr-only">{props.description}</span>
            <TimelineBar node={node} bar={props.bar} rangeStart={props.rangeStart} px={props.px} />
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
}

/** The drawn bar, milestone and deadline. Hidden from assistive tech: the cell text describes it. */
function TimelineBar({ node, bar, rangeStart, px }: TimelineBarProps): ReactElement | null {
  if (!bar) return null;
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
    </>
  );
}
