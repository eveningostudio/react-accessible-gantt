/** Keyboard model of the treegrid (WAI-ARIA APG grid and treegrid patterns), as a pure function. */

export interface GridPosition {
  row: number;
  col: number;
}

export interface GridContext {
  rowCount: number;
  colCount: number;
  /** Rows per page, for Page Up / Page Down. */
  pageSize: number;
  isGroup: (row: number) => boolean;
  isExpanded: (row: number) => boolean;
  parentRow: (row: number) => number | undefined;
}

export type GridAction =
  | { type: 'move'; to: GridPosition }
  | { type: 'toggle'; row: number; expand: boolean }
  | { type: 'activate'; row: number }
  | { type: 'select'; row: number };

export interface KeyInput {
  key: string;
  ctrlKey?: boolean;
  metaKey?: boolean;
}

/** What a key press does from `pos`, or `undefined` if the grid does not handle the key. */
export function gridKeyAction(
  input: KeyInput,
  pos: GridPosition,
  ctx: GridContext,
): GridAction | undefined {
  const lastRow = ctx.rowCount - 1;
  const lastCol = ctx.colCount - 1;
  const ctrl = Boolean(input.ctrlKey || input.metaKey);
  const move = (row: number, col: number): GridAction => ({
    type: 'move',
    to: { row: Math.min(lastRow, Math.max(0, row)), col: Math.min(lastCol, Math.max(0, col)) },
  });

  switch (input.key) {
    case 'ArrowDown':
      return move(pos.row + 1, pos.col);
    case 'ArrowUp':
      return move(pos.row - 1, pos.col);
    case 'ArrowRight':
      if (pos.col === 0 && ctx.isGroup(pos.row) && !ctx.isExpanded(pos.row)) {
        return { type: 'toggle', row: pos.row, expand: true };
      }
      return move(pos.row, pos.col + 1);
    case 'ArrowLeft': {
      if (pos.col > 0) return move(pos.row, pos.col - 1);
      if (ctx.isGroup(pos.row) && ctx.isExpanded(pos.row)) {
        return { type: 'toggle', row: pos.row, expand: false };
      }
      const parent = ctx.parentRow(pos.row);
      return move(parent ?? pos.row, 0);
    }
    case 'Home':
      return ctrl ? move(0, 0) : move(pos.row, 0);
    case 'End':
      return ctrl ? move(lastRow, lastCol) : move(pos.row, lastCol);
    case 'PageDown':
      return move(pos.row + ctx.pageSize, pos.col);
    case 'PageUp':
      return move(pos.row - ctx.pageSize, pos.col);
    case 'Enter':
      return { type: 'activate', row: pos.row };
    case ' ':
      return { type: 'select', row: pos.row };
    default:
      return undefined;
  }
}
