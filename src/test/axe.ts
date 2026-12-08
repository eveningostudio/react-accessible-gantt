import axe from 'axe-core';
import { expect } from 'vitest';

/** Runs axe-core with the WCAG 2.2 AA rule set and fails with a readable list of violations. */
export async function expectNoAxeViolations(context: Element): Promise<void> {
  const { violations } = await axe.run(context, {
    runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] },
  });
  const summary = violations.map(
    (v) => `${v.id}: ${v.help} (${v.nodes.map((n) => n.target.join(' ')).join(', ')})`,
  );
  expect(summary).toEqual([]);
}
