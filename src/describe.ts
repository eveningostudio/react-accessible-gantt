import { dateFormat } from './locale';
import type { GanttMessages } from './messages';
import type { TreeNode } from './tree';

const toMs = (day: number): number => day * 86_400_000;

export interface Formatters {
  /** Dates in cells and descriptions, e.g. "3 Mar 2026". */
  date: Intl.DateTimeFormat;
  percent: Intl.NumberFormat;
  list: Intl.ListFormat;
  formatDay: (day: number) => string;
  formatPercent: (value: number) => string;
}

export function createFormatters(locale: string | undefined): Formatters {
  const date = dateFormat(locale, { day: 'numeric', month: 'short', year: 'numeric' });
  const percent = new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 0 });
  return {
    date,
    percent,
    list: new Intl.ListFormat(locale, { type: 'conjunction' }),
    formatDay: (day) => date.format(toMs(day)),
    formatPercent: (value) => percent.format(value / 100),
  };
}

/** Whether a task ends after its deadline. */
export function isLate(node: TreeNode): boolean {
  return node.deadline !== undefined && node.end !== undefined && node.end > node.deadline;
}

/** Names of the task's dependencies that exist. */
export function dependencyNames(node: TreeNode, byId: ReadonlyMap<string, TreeNode>): string[] {
  return (node.task.dependencies ?? []).flatMap((id) => {
    const dependency = byId.get(id);
    return dependency && dependency !== node ? [dependency.task.name] : [];
  });
}

/**
 * Everything the timeline cell shows, as one sentence for screen readers, e.g.
 * "Design, 3–14 Mar 2026, 60% complete, after Survey, deadline 20 Mar 2026".
 */
export function describeTimeline(
  node: TreeNode,
  byId: ReadonlyMap<string, TreeNode>,
  messages: GanttMessages,
  fmt: Formatters,
): string {
  const parts = [node.task.name];
  if (node.start === undefined || node.end === undefined) {
    parts.push(messages.noDates);
  } else if (node.kind === 'milestone') {
    parts.push(messages.milestone, fmt.formatDay(node.start));
  } else {
    parts.push(fmt.date.formatRange(toMs(node.start), toMs(node.end)));
  }
  if (node.kind !== 'milestone' && node.progress !== undefined) {
    parts.push(messages.complete(fmt.formatPercent(node.progress)));
  }
  const dependencies = dependencyNames(node, byId);
  if (dependencies.length > 0) parts.push(messages.dependsOn(fmt.list.format(dependencies)));
  if (node.deadline !== undefined) parts.push(messages.deadline(fmt.formatDay(node.deadline)));
  if (isLate(node)) parts.push(messages.late);
  return parts.join(', ');
}
