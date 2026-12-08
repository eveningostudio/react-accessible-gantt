import { describe, expect, it } from 'vitest';
import * as api from './index';

describe('public API', () => {
  it('exports the Gantt component', () => {
    expect(typeof api.Gantt).toBe('function');
  });
});
