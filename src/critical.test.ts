import { describe, expect, it } from 'vitest';
import { criticalTasks } from './critical';
import { buildTree } from './tree';
import type { GanttTask } from './types';

const critical = (tasks: GanttTask[], weekend: number[] = []) =>
  [...criticalTasks(buildTree(tasks), weekend)].toSorted();

describe('criticalTasks', () => {
  it('follows the chain that ends last and skips tasks with float', () => {
    // a → b → c is the long chain; d runs alongside and finishes early.
    expect(
      critical([
        { id: 'job', name: 'Job' },
        { id: 'a', name: 'A', parentId: 'job', start: '2026-03-02', end: '2026-03-04' },
        {
          id: 'b',
          name: 'B',
          parentId: 'job',
          start: '2026-03-05',
          end: '2026-03-10',
          dependencies: ['a'],
        },
        {
          id: 'c',
          name: 'C',
          parentId: 'job',
          start: '2026-03-11',
          end: '2026-03-12',
          dependencies: ['b'],
        },
        { id: 'd', name: 'D', parentId: 'job', start: '2026-03-02', end: '2026-03-05' },
      ]),
    ).toEqual(['a', 'b', 'c']);
  });

  it('leaves out a predecessor with a gap before its successor', () => {
    expect(
      critical([
        { id: 'a', name: 'A', start: '2026-03-02', end: '2026-03-03' },
        { id: 'b', name: 'B', start: '2026-03-06', end: '2026-03-09', dependencies: ['a'] },
      ]),
    ).toEqual(['b']);
  });

  it('takes the tightest successor and includes milestones', () => {
    expect(
      critical([
        { id: 'a', name: 'A', start: '2026-03-02', end: '2026-03-04' },
        { id: 'm', name: 'M', type: 'milestone', start: '2026-03-05', dependencies: ['a'] },
        { id: 'late', name: 'Late', start: '2026-03-06', end: '2026-03-20', dependencies: ['m'] },
        { id: 'slack', name: 'Slack', start: '2026-03-10', end: '2026-03-12', dependencies: ['m'] },
      ]),
    ).toEqual(['a', 'late', 'm']);
  });

  it('marks a violated dependency as critical (negative float)', () => {
    expect(
      critical([
        { id: 'a', name: 'A', start: '2026-03-02', end: '2026-03-10' },
        { id: 'b', name: 'B', start: '2026-03-05', end: '2026-03-12', dependencies: ['a'] },
        { id: 'c', name: 'C', start: '2026-03-02', end: '2026-03-03' },
      ]),
    ).toEqual(['a', 'b']);
  });

  it('treats tasks outside any group as one plan', () => {
    expect(
      critical([
        { id: 'short', name: 'Short', start: '2026-03-02', end: '2026-03-03' },
        { id: 'long', name: 'Long', start: '2026-03-02', end: '2026-03-20' },
      ]),
    ).toEqual(['long']);
  });

  it('works per top-level group, with dependencies inside each', () => {
    expect(
      critical([
        { id: 'j1', name: 'Job 1' },
        { id: 'x', name: 'X', parentId: 'j1', start: '2026-03-02', end: '2026-03-06' },
        { id: 'j2', name: 'Job 2' },
        { id: 'y', name: 'Y', parentId: 'j2', start: '2026-03-02', end: '2026-03-03' },
        {
          id: 'z',
          name: 'Z',
          parentId: 'j2',
          start: '2026-03-04',
          end: '2026-03-04',
          dependencies: ['y'],
        },
      ]),
    ).toEqual(['x', 'y', 'z']);
  });

  it('ignores groups, undated tasks, unknown ids and cycles', () => {
    expect(
      critical([
        { id: 'g', name: 'G' },
        {
          id: 'a',
          name: 'A',
          parentId: 'g',
          start: '2026-03-02',
          end: '2026-03-03',
          dependencies: ['b'],
        },
        {
          id: 'b',
          name: 'B',
          parentId: 'g',
          start: '2026-03-04',
          end: '2026-03-05',
          dependencies: ['a', 'ghost', 'g'],
        },
        { id: 'u', name: 'Undated', parentId: 'g', dependencies: ['b'] },
      ]),
    ).toEqual(['a', 'b']);
  });

  it('handles a chain as long as the plan without overflowing the stack', () => {
    const tasks: GanttTask[] = Array.from({ length: 50_000 }, (_, i) => ({
      id: `t${i}`,
      name: `T${i}`,
      start: '2026-03-02',
      end: '2026-03-02',
      dependencies: i > 0 ? [`t${i - 1}`] : [],
    }));
    // Every task is on the same day, so every dependency is violated: all critical.
    expect(criticalTasks(buildTree(tasks)).size).toBe(50_000);
  });

  it('sees no float in a hand-over across the weekend', () => {
    // A ends on Friday 6 March, B starts on Monday 9 March.
    const tasks: GanttTask[] = [
      { id: 'job', name: 'Job' },
      { id: 'a', name: 'A', parentId: 'job', start: '2026-03-02', end: '2026-03-06' },
      {
        id: 'b',
        name: 'B',
        parentId: 'job',
        start: '2026-03-09',
        end: '2026-03-13',
        dependencies: ['a'],
      },
    ];
    expect(critical(tasks)).toEqual(['b']);
    expect(critical(tasks, [6, 0])).toEqual(['a', 'b']);
    // In a Friday–Saturday weekend, Sunday is a working day: A has a day of float.
    expect(critical(tasks, [5, 6])).toEqual(['b']);
  });

  it('measures tasks outside any group against the end of the whole plan', () => {
    expect(
      critical([
        { id: 'job', name: 'Job' },
        { id: 'a', name: 'A', parentId: 'job', start: '2026-03-02', end: '2026-03-20' },
        { id: 'closure', name: 'Office closed', start: '2026-03-05', end: '2026-03-06' },
      ]),
    ).toEqual(['a']);
  });
});
