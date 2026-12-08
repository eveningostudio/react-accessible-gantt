import { dayOfWeek } from './date';
import type { Tree, TreeNode } from './tree';

/** Working days in `from + 1 … to`, skipping `weekend` days (0 = Sunday). */
function workingDaysAfter(from: number, to: number, weekend: ReadonlySet<number>): number {
  if (to <= from) return to - from;
  let count = 0;
  // Whole weeks first, so long gaps stay cheap.
  const weeks = Math.floor((to - from) / 7);
  count += weeks * (7 - weekend.size);
  for (let day = from + 1 + weeks * 7; day <= to; day++) {
    if (!weekend.has(dayOfWeek(day))) count++;
  }
  return count;
}

/**
 * The critical path on the plan as it is (no rescheduling): the tasks and milestones
 * that would delay the end of their top-level group if they ended a working day later.
 *
 * Classic critical path method, backward pass only, in whole days. A task's latest
 * finish is the day before its most constraining successor must start, or, without
 * successors, the last day of its top-level group; tasks outside any group are measured
 * against the end of the whole plan. Its float is the number of working days between its
 * end and its latest finish, so a Friday-to-Monday hand-over has none. A float of zero or
 * less is critical (less means a dependency is already violated). Groups are derived
 * from their children and never critical themselves.
 */
export function criticalTasks(tree: Tree, weekend: readonly number[] = []): Set<string> {
  const weekendDays = new Set(weekend);
  // Schedulable nodes: dated tasks and milestones.
  const nodes: TreeNode[] = [];
  for (const node of tree.byId.values()) {
    if (node.kind !== 'group' && node.start !== undefined && node.end !== undefined) {
      nodes.push(node);
    }
  }

  // Last day of each top-level group; `undefined` stands for the whole plan, which is
  // what tasks outside any group are measured against.
  const schedulable = new Set(nodes);
  const rootEnd = new Map<TreeNode | undefined, number>();
  const roots = new Map<TreeNode, TreeNode | undefined>();
  for (const node of nodes) {
    let root = node.parent;
    while (root?.parent) root = root.parent;
    roots.set(node, root);
    const end = node.end ?? -Infinity;
    if (end > (rootEnd.get(root) ?? -Infinity)) rootEnd.set(root, end);
    if (end > (rootEnd.get(undefined) ?? -Infinity)) rootEnd.set(undefined, end);
  }

  const successors = new Map<TreeNode, TreeNode[]>();
  for (const node of nodes) {
    for (const id of node.task.dependencies ?? []) {
      const predecessor = tree.byId.get(id);
      if (!predecessor || predecessor === node || !schedulable.has(predecessor)) continue;
      const list = successors.get(predecessor);
      if (list) list.push(node);
      else successors.set(predecessor, [node]);
    }
  }

  // Latest finish, computed successors first with an explicit stack: dependency chains
  // can be as long as the plan. An edge back into a node still being visited is a
  // cycle and is ignored.
  const latestFinish = new Map<TreeNode, number>();
  const visiting = new Set<TreeNode>();
  const latestStart = (node: TreeNode): number =>
    (latestFinish.get(node) ?? Infinity) - ((node.end ?? 0) - (node.start ?? 0));

  for (const start of nodes) {
    if (latestFinish.has(start)) continue;
    const stack: TreeNode[] = [start];
    while (stack.length > 0) {
      const node = stack.at(-1);
      if (!node || latestFinish.has(node)) {
        stack.pop();
        continue;
      }
      if (!visiting.has(node)) {
        visiting.add(node);
        for (const next of successors.get(node) ?? []) {
          if (!latestFinish.has(next) && !visiting.has(next)) stack.push(next);
        }
        continue;
      }
      stack.pop();
      let finish = Infinity;
      for (const next of successors.get(node) ?? []) {
        if (latestFinish.has(next)) finish = Math.min(finish, latestStart(next) - 1);
      }
      if (finish === Infinity) finish = rootEnd.get(roots.get(node)) ?? node.end ?? 0;
      latestFinish.set(node, finish);
      visiting.delete(node);
    }
  }

  const critical = new Set<string>();
  for (const node of nodes) {
    const finish = latestFinish.get(node);
    if (finish !== undefined && workingDaysAfter(node.end ?? 0, finish, weekendDays) <= 0) {
      critical.add(node.task.id);
    }
  }
  return critical;
}

/** Whether the arrow from `predecessor` to `successor` is part of the critical path. */
export function isCriticalLink(
  critical: ReadonlySet<string>,
  predecessor: TreeNode,
  successor: TreeNode,
  weekend: ReadonlySet<number> = new Set(),
): boolean {
  return (
    critical.has(predecessor.task.id) &&
    critical.has(successor.task.id) &&
    predecessor.end !== undefined &&
    successor.start !== undefined &&
    // No working day between the predecessor's end and the successor's start.
    workingDaysAfter(predecessor.end, successor.start - 1, weekend) <= 0
  );
}
