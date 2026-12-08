import type { GanttTask } from '../types';

/** Fixed "today" so stories, tests and screenshots are deterministic. */
export const TODAY = '2026-03-18';

/** Two jobs (commesse) of a small agency, with phases, milestones, dependencies and a deadline. */
export const projectTasks: GanttTask[] = [
  { id: 'job-14', name: 'Job 2026-014 · Clinic booking portal' },
  {
    id: 'discovery',
    name: 'Discovery workshop',
    parentId: 'job-14',
    start: '2026-03-02',
    end: '2026-03-04',
    progress: 100,
  },
  {
    id: 'ux',
    name: 'UX and wireframes',
    parentId: 'job-14',
    start: '2026-03-05',
    end: '2026-03-13',
    progress: 100,
    dependencies: ['discovery'],
  },
  {
    id: 'signoff',
    name: 'Design sign-off',
    parentId: 'job-14',
    type: 'milestone',
    start: '2026-03-16',
    dependencies: ['ux'],
  },
  { id: 'build', name: 'Build', parentId: 'job-14' },
  {
    id: 'api',
    name: 'Booking API',
    parentId: 'build',
    start: '2026-03-17',
    end: '2026-04-03',
    progress: 35,
    dependencies: ['signoff'],
  },
  {
    id: 'web',
    name: 'Patient web app',
    parentId: 'build',
    start: '2026-03-23',
    end: '2026-04-10',
    progress: 10,
    dependencies: ['signoff'],
  },
  {
    id: 'a11y',
    name: 'Accessibility audit',
    parentId: 'job-14',
    start: '2026-04-13',
    end: '2026-04-17',
    dependencies: ['web'],
    deadline: '2026-04-15',
  },
  {
    id: 'launch',
    name: 'Go live',
    parentId: 'job-14',
    type: 'milestone',
    start: '2026-04-20',
    dependencies: ['a11y', 'api'],
  },
  { id: 'job-15', name: 'Job 2026-015 · Warehouse dashboard' },
  {
    id: 'audit',
    name: 'Data audit',
    parentId: 'job-15',
    start: '2026-03-09',
    end: '2026-03-20',
    progress: 80,
  },
  {
    id: 'etl',
    name: 'Data pipeline',
    parentId: 'job-15',
    start: '2026-03-23',
    end: '2026-04-08',
    progress: 0,
    dependencies: ['audit'],
  },
  {
    id: 'demo',
    name: 'Client demo',
    parentId: 'job-15',
    type: 'milestone',
    start: '2026-04-09',
    dependencies: ['etl'],
  },
  { id: 'holiday', name: 'Easter closure', start: '2026-04-03', end: '2026-04-06' },
];

/**
 * A large plan for performance checks: `jobs` jobs with `tasksPerJob` chained tasks each.
 * Deterministic (no randomness) so snapshots and tests are stable.
 */
export function generateTasks(jobs: number, tasksPerJob: number): GanttTask[] {
  const tasks: GanttTask[] = [];
  const base = Date.UTC(2026, 0, 5);
  const iso = (offset: number): string =>
    new Date(base + offset * 86_400_000).toISOString().slice(0, 10);
  for (let j = 0; j < jobs; j++) {
    const jobId = `job-${j}`;
    tasks.push({ id: jobId, name: `Job ${String(j + 1).padStart(4, '0')}` });
    let offset = (j * 3) % 120;
    for (let t = 0; t < tasksPerJob; t++) {
      const length = 2 + ((j + t * 7) % 9);
      tasks.push({
        id: `${jobId}-${t}`,
        name: `Task ${t + 1} of job ${j + 1}`,
        parentId: jobId,
        start: iso(offset),
        end: iso(offset + length - 1),
        progress: (j * 13 + t * 29) % 101,
        ...(t > 0 ? { dependencies: [`${jobId}-${t - 1}`] } : {}),
      });
      offset += length + 1;
    }
  }
  return tasks;
}
