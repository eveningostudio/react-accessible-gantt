import type { DateInput } from './date';

export type { DateInput } from './date';

/** A row of the chart: a task, a milestone or a group (any task with children). */
export interface GanttTask {
  /** Unique id. */
  id: string;
  /** Name shown in the first column and read by screen readers. */
  name: string;
  /** First day (inclusive). Groups without dates span their children. */
  start?: DateInput;
  /** Last day (inclusive). Milestones only need `start`. */
  end?: DateInput;
  /** Completion from 0 to 100. Groups without it show the duration-weighted progress of their children. */
  progress?: number;
  /** `milestone` draws a single-day diamond. Defaults to `task`, or `group` when the task has children. */
  type?: 'task' | 'milestone' | 'group';
  /** Id of the parent group (e.g. the job / commessa this task belongs to). */
  parentId?: string;
  /** Ids of tasks that must finish before this one starts (finish-to-start). */
  dependencies?: readonly string[];
  /** Due date; a task ending after it is marked as late. */
  deadline?: DateInput;
}

export type Zoom = 'day' | 'week' | 'month';

/** 0 = Sunday … 6 = Saturday. */
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;
