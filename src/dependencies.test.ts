import { describe, expect, it } from 'vitest';
import { dependencyArrows, dependencyLinks } from './dependencies';
import { buildTree, visibleRows } from './tree';
import type { GanttTask } from './types';

const layout = {
  rangeStart: 0,
  pxPerDay: 10,
  rowHeight: 40,
  milestoneRadius: 7,
  first: 0,
  last: 100,
};

function arrows(tasks: GanttTask[], overrides: Partial<typeof layout> = {}) {
  const rows = visibleRows(buildTree(tasks).roots, new Set());
  const index = new Map(rows.map((r, i) => [r.node.task.id, i]));
  return dependencyArrows(rows, dependencyLinks(rows, index), { ...layout, ...overrides });
}

describe('dependencyArrows', () => {
  it('draws an elbow from the end of the predecessor to the start of the successor', () => {
    const result = arrows([
      { id: 'a', name: 'A', start: '1970-01-01', end: '1970-01-03' },
      { id: 'b', name: 'B', start: '1970-01-06', end: '1970-01-08', dependencies: ['a'] },
    ]);
    // A ends after day 2 → x = 30; B starts on day 5 → x = 50.
    expect(result).toEqual([{ key: 'a->b', d: 'M30 20H38V60H50', critical: false }]);
  });

  it('routes around when the successor starts right after the predecessor', () => {
    const [arrow] = arrows([
      { id: 'a', name: 'A', start: '1970-01-01', end: '1970-01-03' },
      { id: 'b', name: 'B', start: '1970-01-04', end: '1970-01-08', dependencies: ['a'] },
    ]);
    expect(arrow?.d).toBe('M30 20H38V40H22V60H30');
  });

  it('routes upwards for a successor listed above its predecessor', () => {
    const [arrow] = arrows([
      { id: 'b', name: 'B', start: '1970-01-02', end: '1970-01-08', dependencies: ['a'] },
      { id: 'a', name: 'A', start: '1970-01-01', end: '1970-01-03' },
    ]);
    expect(arrow?.d).toBe('M30 60H38V40H2V20H10');
  });

  it('connects to the tips of milestone diamonds', () => {
    const [arrow] = arrows([
      { id: 'm', name: 'M', type: 'milestone', start: '1970-01-01' },
      { id: 'b', name: 'B', start: '1970-01-06', end: '1970-01-08', dependencies: ['m'] },
    ]);
    expect(arrow?.d.startsWith('M12 20')).toBe(true);
  });

  it('skips unknown, hidden, undated and self dependencies', () => {
    expect(
      arrows([
        { id: 'a', name: 'A' },
        { id: 'b', name: 'B', start: '1970-01-06', dependencies: ['a', 'ghost', 'b'] },
      ]),
    ).toEqual([]);
  });

  it('only returns arrows touching the rendered rows', () => {
    const tasks: GanttTask[] = [
      { id: 'a', name: 'A', start: '1970-01-01', end: '1970-01-02' },
      { id: 'b', name: 'B', start: '1970-01-05', end: '1970-01-06', dependencies: ['a'] },
      { id: 'c', name: 'C', start: '1970-01-01', end: '1970-01-02' },
      { id: 'd', name: 'D', start: '1970-01-05', end: '1970-01-06', dependencies: ['c'] },
    ];
    expect(arrows(tasks, { first: 2, last: 3 }).map((a) => a.key)).toEqual(['c->d']);
    expect(arrows(tasks, { first: 1, last: 2 }).map((a) => a.key)).toEqual(['a->b', 'c->d']);
  });

  it('finds short and long links crossing a window of a large plan', () => {
    const tasks: GanttTask[] = Array.from({ length: 300 }, (_, i) => ({
      id: `t${i}`,
      name: `T${i}`,
      start: '1970-01-10',
      end: '1970-01-10',
      dependencies: i === 299 ? ['t0', 't298'] : i > 0 ? [`t${i - 1}`] : [],
    }));
    const keys = arrows(tasks, { first: 150, last: 160 }).map((a) => a.key);
    // The chain links touching rows 150–160, plus t0->t299, which passes through them.
    expect(keys).toHaveLength(13);
    expect(keys).toContain('t149->t150');
    expect(keys).toContain('t160->t161');
    expect(keys).toContain('t0->t299');
  });
});
