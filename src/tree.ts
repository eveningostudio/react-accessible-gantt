import { toDay } from './date';
import type { GanttTask } from './types';

export type RowKind = 'task' | 'milestone' | 'group';

/** A task resolved into numbers: dates as day numbers, group dates and progress derived from children. */
export interface TreeNode {
  task: GanttTask;
  kind: RowKind;
  children: TreeNode[];
  parent: TreeNode | undefined;
  start: number | undefined;
  end: number | undefined;
  progress: number | undefined;
  deadline: number | undefined;
}

/** A visible row in display order, with the data the treegrid needs. */
export interface Row {
  node: TreeNode;
  /** 1-based depth (`aria-level`). */
  level: number;
  /** 1-based position among siblings (`aria-posinset`). */
  posInSet: number;
  /** Number of siblings (`aria-setsize`). */
  setSize: number;
}

export interface Tree {
  roots: TreeNode[];
  byId: Map<string, TreeNode>;
}

const clampProgress = (value: number | undefined): number | undefined =>
  value === undefined || Number.isNaN(value) ? undefined : Math.min(100, Math.max(0, value));

/** Builds the task tree. Missing parents become roots, cycles are broken, duplicate ids are ignored. */
export function buildTree(tasks: readonly GanttTask[]): Tree {
  const byId = new Map<string, TreeNode>();
  for (const task of tasks) {
    if (byId.has(task.id)) continue;
    const start = task.start === undefined ? undefined : toDay(task.start);
    let end = task.end === undefined ? undefined : toDay(task.end);
    if (task.type === 'milestone') end = start;
    else if (start !== undefined && end !== undefined && end < start) end = start;
    byId.set(task.id, {
      task,
      kind: task.type === 'milestone' ? 'milestone' : 'task',
      children: [],
      parent: undefined,
      start,
      end,
      progress: clampProgress(task.progress),
      deadline: task.deadline === undefined ? undefined : toDay(task.deadline),
    });
  }

  const roots: TreeNode[] = [];
  for (const node of byId.values()) {
    const parent = node.task.parentId === undefined ? undefined : byId.get(node.task.parentId);
    if (parent && parent !== node && !isAncestor(node, parent)) {
      node.parent = parent;
      parent.children.push(node);
    } else {
      roots.push(node);
    }
  }

  // Resolve children before parents, iteratively so deep trees cannot overflow the stack.
  const order: TreeNode[] = [];
  const stack = [...roots];
  for (let node = stack.pop(); node; node = stack.pop()) {
    order.push(node);
    for (const child of node.children) stack.push(child);
  }
  for (let i = order.length - 1; i >= 0; i--) {
    const node = order[i];
    if (node) resolveGroup(node);
  }
  return { roots, byId };
}

function isAncestor(candidate: TreeNode, node: TreeNode): boolean {
  for (let current = node.parent; current; current = current.parent) {
    if (current === candidate) return true;
  }
  return false;
}

/** Derives a group's missing dates and progress from its (already resolved) children. */
function resolveGroup(node: TreeNode): void {
  if (node.children.length === 0) {
    if (node.task.type === 'group') node.kind = 'group';
    return;
  }
  node.kind = node.task.type === 'milestone' ? 'milestone' : 'group';
  let min: number | undefined;
  let max: number | undefined;
  let weighted = 0;
  let weight = 0;
  for (const child of node.children) {
    if (child.start !== undefined && (min === undefined || child.start < min)) min = child.start;
    if (child.end !== undefined && (max === undefined || child.end > max)) max = child.end;
    if (child.progress !== undefined && child.start !== undefined && child.end !== undefined) {
      const duration = child.end - child.start + 1;
      weighted += child.progress * duration;
      weight += duration;
    }
  }
  node.start ??= min;
  node.end ??= max;
  if (node.start !== undefined && node.end !== undefined && node.end < node.start) {
    node.end = node.start;
  }
  if (node.progress === undefined && weight > 0) node.progress = Math.round(weighted / weight);
}

/** The rows to display, depth first, skipping the children of collapsed groups. */
export function visibleRows(roots: readonly TreeNode[], collapsed: ReadonlySet<string>): Row[] {
  const rows: Row[] = [];
  const stack: Row[] = [];
  const push = (siblings: readonly TreeNode[], level: number): void => {
    // Pushed in reverse so the first sibling is popped first. No spread: lists can be huge.
    for (let i = siblings.length - 1; i >= 0; i--) {
      const node = siblings[i];
      if (node) stack.push({ node, level, posInSet: i + 1, setSize: siblings.length });
    }
  };
  push(roots, 1);
  for (let row = stack.pop(); row; row = stack.pop()) {
    rows.push(row);
    if (row.node.children.length > 0 && !collapsed.has(row.node.task.id)) {
      push(row.node.children, row.level + 1);
    }
  }
  return rows;
}

/** First and last day of all dated nodes, or `undefined` when nothing has a date. */
export function dateBounds(nodes: Iterable<TreeNode>): { min: number; max: number } | undefined {
  let min = Infinity;
  let max = -Infinity;
  for (const node of nodes) {
    for (const day of [node.start, node.end, node.deadline]) {
      if (day === undefined) continue;
      if (day < min) min = day;
      if (day > max) max = day;
    }
  }
  return min === Infinity ? undefined : { min, max };
}
