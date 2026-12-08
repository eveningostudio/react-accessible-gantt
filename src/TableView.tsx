import { type ReactElement, useId } from 'react';
import { dependencyNames, type Formatters, isLate } from './describe';
import type { GanttMessages } from './messages';
import type { Row, Tree } from './tree';

export interface TableViewProps {
  tree: Tree;
  /** Every row, groups expanded. */
  rows: readonly Row[];
  label: string;
  messages: GanttMessages;
  fmt: Formatters;
  /** Ids of tasks on the critical path, when it is shown. */
  critical: ReadonlySet<string> | undefined;
}

/** The same data as a plain, static HTML table: the simplest structure for assistive tech. */
export function TableView({
  tree,
  rows,
  label,
  messages,
  fmt,
  critical,
}: TableViewProps): ReactElement {
  const captionId = useId();
  const day = (value: number | undefined): string =>
    value === undefined ? '' : fmt.formatDay(value);
  return (
    // A scrollable region must be focusable so keyboard users can scroll it (WCAG 2.1.1).
    // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex
    <div className="rag-table-wrap" role="region" aria-labelledby={captionId} tabIndex={0}>
      <table className="rag-table">
        <caption id={captionId}>{label}</caption>
        <thead>
          <tr>
            <th scope="col">{messages.taskColumn}</th>
            <th scope="col">{messages.startColumn}</th>
            <th scope="col">{messages.endColumn}</th>
            <th scope="col">{messages.progressColumn}</th>
            <th scope="col">{messages.dependsOnColumn}</th>
            <th scope="col">{messages.deadlineColumn}</th>
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr>
              <td colSpan={6}>{messages.noTasks}</td>
            </tr>
          ) : null}
          {rows.map(({ node, level }) => (
            <tr key={node.task.id} data-kind={node.kind}>
              <th scope="row" style={{ paddingInlineStart: `${0.5 + (level - 1) * 1.25}rem` }}>
                {node.task.name}
                {node.kind === 'milestone' ? (
                  <span className="rag-table-badge">{messages.milestone}</span>
                ) : null}
                {critical?.has(node.task.id) ? (
                  <span className="rag-table-badge rag-table-critical">{messages.critical}</span>
                ) : null}
                {node.parent ? (
                  <span className="rag-sr-only">, {messages.inGroup(node.parent.task.name)}</span>
                ) : null}
              </th>
              <td>{day(node.start)}</td>
              <td>{node.kind === 'milestone' ? '' : day(node.end)}</td>
              <td>
                {node.kind === 'milestone' || node.progress === undefined
                  ? ''
                  : fmt.formatPercent(node.progress)}
              </td>
              <td>{fmt.list.format(dependencyNames(node, tree.byId))}</td>
              <td>
                {day(node.deadline)}
                {isLate(node) ? <span className="rag-table-late"> ({messages.late})</span> : null}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
