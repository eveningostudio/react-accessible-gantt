/** Date editing as pure functions: what a drag, key or button does to a task's dates. */

/** `move` shifts both dates; `start` and `end` change one side. */
export type EditKind = 'move' | 'start' | 'end';

export interface EditTarget {
  kind: 'task' | 'milestone' | 'group';
  start: number;
  end: number;
}

/**
 * New `[start, end]` after changing `target` by `days`. A task keeps at least one day;
 * a milestone can only move.
 */
export function applyEdit(target: EditTarget, kind: EditKind, days: number): [number, number] {
  const { start, end } = target;
  if (kind === 'move' || target.kind === 'milestone') return [start + days, end + days];
  if (kind === 'start') return [Math.min(start + days, end), end];
  return [start, Math.max(end + days, start)];
}

export interface EditKeyInput {
  key: string;
  altKey?: boolean;
  shiftKey?: boolean;
  ctrlKey?: boolean;
  metaKey?: boolean;
}

/** Alt+Left/Right moves a task by a day, Alt+Shift+Left/Right changes its end date. */
export function editKeyAction(input: EditKeyInput): { kind: EditKind; days: number } | undefined {
  if (!input.altKey || input.ctrlKey || input.metaKey) return undefined;
  const days = input.key === 'ArrowLeft' ? -1 : input.key === 'ArrowRight' ? 1 : 0;
  if (days === 0) return undefined;
  return { kind: input.shiftKey ? 'end' : 'move', days };
}

/** Which part of a bar a pointer grabbed: the edges resize, the rest moves. */
export function grabbedPart(offsetX: number, width: number, kind: EditTarget['kind']): EditKind {
  if (kind === 'milestone') return 'move';
  const edge = Math.min(8, width / 4);
  if (offsetX <= edge) return 'start';
  if (offsetX >= width - edge) return 'end';
  return 'move';
}

/** The edit encoded in a step button's `data-edit` attribute, e.g. `"move:-1"`. */
export function parseEditButton(
  value: string | undefined,
): { kind: EditKind; days: number } | undefined {
  const [kind, days] = (value ?? '').split(':');
  const n = Number(days);
  if ((kind === 'move' || kind === 'start' || kind === 'end') && Number.isInteger(n) && n !== 0) {
    return { kind, days: n };
  }
  return undefined;
}
