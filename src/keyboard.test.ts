import { describe, expect, it } from 'vitest';
import { gridKeyAction, type GridContext } from './keyboard';

// Rows: 0 group (expanded), 1 child, 2 child, 3 group (collapsed), 4 task
const ctx: GridContext = {
  rowCount: 5,
  colCount: 5,
  pageSize: 2,
  isGroup: (row) => row === 0 || row === 3,
  isExpanded: (row) => row === 0,
  parentRow: (row) => (row === 1 || row === 2 ? 0 : undefined),
};

const press = (key: string, row: number, col: number, mods: { ctrlKey?: boolean } = {}) =>
  gridKeyAction({ key, ...mods }, { row, col }, ctx);

describe('gridKeyAction', () => {
  it('moves between rows and clamps at the edges', () => {
    expect(press('ArrowDown', 1, 2)).toEqual({ type: 'move', to: { row: 2, col: 2 } });
    expect(press('ArrowUp', 1, 2)).toEqual({ type: 'move', to: { row: 0, col: 2 } });
    expect(press('ArrowUp', 0, 2)).toEqual({ type: 'move', to: { row: 0, col: 2 } });
    expect(press('ArrowDown', 4, 2)).toEqual({ type: 'move', to: { row: 4, col: 2 } });
  });

  it('moves between cells', () => {
    expect(press('ArrowRight', 1, 0)).toEqual({ type: 'move', to: { row: 1, col: 1 } });
    expect(press('ArrowLeft', 1, 3)).toEqual({ type: 'move', to: { row: 1, col: 2 } });
    expect(press('ArrowRight', 1, 4)).toEqual({ type: 'move', to: { row: 1, col: 4 } });
  });

  it('expands a collapsed group with Right on the first cell', () => {
    expect(press('ArrowRight', 3, 0)).toEqual({ type: 'toggle', row: 3, expand: true });
    expect(press('ArrowRight', 0, 0)).toEqual({ type: 'move', to: { row: 0, col: 1 } });
  });

  it('collapses an expanded group, then goes to the parent with Left', () => {
    expect(press('ArrowLeft', 0, 0)).toEqual({ type: 'toggle', row: 0, expand: false });
    expect(press('ArrowLeft', 2, 0)).toEqual({ type: 'move', to: { row: 0, col: 0 } });
    expect(press('ArrowLeft', 4, 0)).toEqual({ type: 'move', to: { row: 4, col: 0 } });
  });

  it('jumps with Home, End and their Ctrl variants', () => {
    expect(press('Home', 2, 3)).toEqual({ type: 'move', to: { row: 2, col: 0 } });
    expect(press('End', 2, 1)).toEqual({ type: 'move', to: { row: 2, col: 4 } });
    expect(press('Home', 2, 3, { ctrlKey: true })).toEqual({
      type: 'move',
      to: { row: 0, col: 0 },
    });
    expect(press('End', 2, 1, { ctrlKey: true })).toEqual({ type: 'move', to: { row: 4, col: 4 } });
    expect(gridKeyAction({ key: 'End', metaKey: true }, { row: 0, col: 0 }, ctx)).toEqual({
      type: 'move',
      to: { row: 4, col: 4 },
    });
  });

  it('pages up and down', () => {
    expect(press('PageDown', 1, 1)).toEqual({ type: 'move', to: { row: 3, col: 1 } });
    expect(press('PageDown', 4, 1)).toEqual({ type: 'move', to: { row: 4, col: 1 } });
    expect(press('PageUp', 1, 1)).toEqual({ type: 'move', to: { row: 0, col: 1 } });
  });

  it('activates with Enter and selects with Space', () => {
    expect(press('Enter', 2, 4)).toEqual({ type: 'activate', row: 2 });
    expect(press(' ', 2, 4)).toEqual({ type: 'select', row: 2 });
  });

  it('ignores other keys', () => {
    expect(press('a', 0, 0)).toBeUndefined();
    expect(press('Tab', 0, 0)).toBeUndefined();
  });
});
