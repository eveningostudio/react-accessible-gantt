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
  /** A date range, e.g. "3–7 Mar 2026", with days written as in `formatDay`. */
  formatRange: (start: number, end: number) => string;
  formatPercent: (value: number) => string;
}

export function createFormatters(locale: string | undefined): Formatters {
  const date = dateFormat(locale, { day: 'numeric', month: 'short', year: 'numeric' });
  const percent = new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 0 });
  // Some locales' range patterns pad the day ("05–09 gen" in Italian) while single dates
  // don't ("5 gen"): drop the padding so cells and descriptions read the same.
  const padsDays = date
    .formatToParts(toMs(4))
    .some((p) => p.type === 'day' && p.value.startsWith('0'));
  return {
    date,
    percent,
    list: new Intl.ListFormat(locale, { type: 'conjunction' }),
    formatDay: (day) => date.format(toMs(day)),
    formatRange: (start, end) =>
      date
        .formatRangeToParts(toMs(start), toMs(end))
        .map((part) =>
          part.type === 'day' && !padsDays ? part.value.replace(/^0(?=\d)/, '') : part.value,
        )
        .join(''),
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
  critical = false,
): string {
  const parts = [node.task.name];
  if (node.start === undefined || node.end === undefined) {
    parts.push(messages.noDates);
  } else if (node.kind === 'milestone') {
    parts.push(messages.milestone, fmt.formatDay(node.start));
  } else {
    parts.push(fmt.formatRange(node.start, node.end));
  }
  if (node.kind !== 'milestone' && node.progress !== undefined) {
    parts.push(messages.complete(fmt.formatPercent(node.progress)));
  }
  const dependencies = dependencyNames(node, byId);
  if (dependencies.length > 0) parts.push(messages.dependsOn(fmt.list.format(dependencies)));
  if (node.deadline !== undefined) parts.push(messages.deadline(fmt.formatDay(node.deadline)));
  if (isLate(node)) parts.push(messages.late);
  if (critical) parts.push(messages.critical);
  return parts.join(', ');
}
