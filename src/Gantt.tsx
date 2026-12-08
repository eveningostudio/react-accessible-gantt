import type { ReactElement } from 'react';

export interface GanttProps {
  /** Accessible name of the chart, e.g. the project name. */
  label: string;
}

/**
 * Placeholder: the real treegrid lands in the implementation phase.
 */
export function Gantt({ label }: GanttProps): ReactElement {
  return (
    <div className="rag-root">
      <div role="treegrid" aria-label={label} aria-rowcount={1}>
        <div role="row" aria-rowindex={1}>
          <span role="columnheader">Task</span>
        </div>
      </div>
      <p className="rag-empty">No tasks</p>
    </div>
  );
}
