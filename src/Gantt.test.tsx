import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Gantt } from './Gantt';
import { expectNoAxeViolations } from './test/axe';

describe('Gantt', () => {
  it('renders a labelled treegrid', () => {
    render(<Gantt label="Project Alpha" />);
    expect(screen.getByRole('treegrid', { name: 'Project Alpha' })).toBeTruthy();
  });

  it('has no axe violations', async () => {
    const { container } = render(<Gantt label="Project Alpha" />);
    await expectNoAxeViolations(container);
  });
});
