import { describe, expect, it } from 'vitest';
import { formatIsoDay, toDay } from './date';
import { buildTree, dateBounds, visibleRows } from './tree';
import type { GanttTask } from './types';

const tasks: GanttTask[] = [
  { id: 'job', name: 'Job 1042' },
  {
    id: 'a',
    name: 'Survey',
    parentId: 'job',
    start: '2026-03-02',
    end: '2026-03-05',
    progress: 100,
  },
  {
    id: 'b',
    name: 'Design',
    parentId: 'job',
    start: '2026-03-06',
    end: '2026-03-15',
    progress: 40,
  },
  { id: 'm', name: 'Approval', parentId: 'job', type: 'milestone', start: '2026-03-16' },
  { id: 'other', name: 'Standalone', start: '2026-04-01', end: '2026-04-02' },
];

const names = (rows: ReturnType<typeof visibleRows>): string[] => rows.map((r) => r.node.task.name);

describe('buildTree', () => {
  it('nests tasks under their parent and keeps the input order', () => {
    const { roots } = buildTree(tasks);
    expect(roots.map((n) => n.task.id)).toEqual(['job', 'other']);
    expect(roots[0]?.children.map((n) => n.task.id)).toEqual(['a', 'b', 'm']);
  });

  it('derives group dates and duration-weighted progress from children', () => {
    const job = buildTree(tasks).byId.get('job');
    expect(job?.kind).toBe('group');
    expect(formatIsoDay(job?.start as number)).toBe('2026-03-02');
    expect(formatIsoDay(job?.end as number)).toBe('2026-03-16');
    // (100 × 4 days + 40 × 10 days) / 14 days
    expect(job?.progress).toBe(57);
  });

  it('keeps explicit group dates and progress', () => {
    const tree = buildTree([
      { ...tasks[0], start: '2026-01-01', progress: 5 } as GanttTask,
      ...tasks.slice(1),
    ]);
    const job = tree.byId.get('job');
    expect(formatIsoDay(job?.start as number)).toBe('2026-01-01');
    expect(job?.progress).toBe(5);
  });

  it('gives milestones a single day', () => {
    const m = buildTree(tasks).byId.get('m');
    expect(m?.kind).toBe('milestone');
    expect(m?.start).toBe(m?.end);
  });

  it('clamps progress and fixes an end before the start', () => {
    const node = buildTree([
      { id: 'x', name: 'X', start: '2026-03-10', end: '2026-03-01', progress: 140 },
    ]).byId.get('x');
    expect(node?.end).toBe(node?.start);
    expect(node?.progress).toBe(100);
  });

  it('treats invalid dates as missing', () => {
    const node = buildTree([{ id: 'x', name: 'X', start: '2026-02-30', end: 'soon' }]).byId.get(
      'x',
    );
    expect(node?.start).toBeUndefined();
    expect(node?.end).toBeUndefined();
  });

  it('turns tasks with a missing parent into roots', () => {
    const { roots } = buildTree([{ id: 'x', name: 'X', parentId: 'ghost' }]);
    expect(roots).toHaveLength(1);
  });

  it('breaks parent cycles and ignores duplicate ids', () => {
    const { roots, byId } = buildTree([
      { id: 'a', name: 'A', parentId: 'b' },
      { id: 'b', name: 'B', parentId: 'a' },
      { id: 'c', name: 'C', parentId: 'c' },
      { id: 'c', name: 'C again' },
    ]);
    expect(byId.size).toBe(3);
    expect(byId.get('c')?.task.name).toBe('C');
    const all = visibleRows(roots, new Set());
    expect(all).toHaveLength(3);
  });

  it('marks an explicit empty group as a group', () => {
    expect(buildTree([{ id: 'g', name: 'G', type: 'group' }]).byId.get('g')?.kind).toBe('group');
  });
});

describe('visibleRows', () => {
  it('lists rows depth first with treegrid metadata', () => {
    const rows = visibleRows(buildTree(tasks).roots, new Set());
    expect(names(rows)).toEqual(['Job 1042', 'Survey', 'Design', 'Approval', 'Standalone']);
    expect(rows.map((r) => [r.level, r.posInSet, r.setSize])).toEqual([
      [1, 1, 2],
      [2, 1, 3],
      [2, 2, 3],
      [2, 3, 3],
      [1, 2, 2],
    ]);
  });

  it('hides the children of collapsed groups', () => {
    const rows = visibleRows(buildTree(tasks).roots, new Set(['job']));
    expect(names(rows)).toEqual(['Job 1042', 'Standalone']);
  });

  it('handles deep trees without recursion limits', () => {
    const deep: GanttTask[] = Array.from({ length: 5000 }, (_, i) => ({
      id: String(i),
      name: `T${i}`,
      ...(i > 0 ? { parentId: String(i - 1) } : {}),
    }));
    const rows = visibleRows(buildTree(deep).roots, new Set());
    expect(rows).toHaveLength(5000);
    expect(rows.at(-1)?.level).toBe(5000);
  });
});

describe('dateBounds', () => {
  it('spans starts, ends and deadlines', () => {
    const { byId } = buildTree([
      { id: 'a', name: 'A', start: '2026-03-02', end: '2026-03-05', deadline: '2026-03-20' },
    ]);
    expect(dateBounds(byId.values())).toEqual({
      min: toDay('2026-03-02'),
      max: toDay('2026-03-20'),
    });
  });

  it('is undefined without dates', () => {
    expect(dateBounds(buildTree([{ id: 'a', name: 'A' }]).byId.values())).toBeUndefined();
  });
});
