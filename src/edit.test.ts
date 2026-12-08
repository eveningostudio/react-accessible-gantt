import { describe, expect, it } from 'vitest';
import { applyEdit, editKeyAction, grabbedPart, parseEditButton } from './edit';

const task = { kind: 'task' as const, start: 10, end: 14 };
const milestone = { kind: 'milestone' as const, start: 10, end: 10 };

describe('applyEdit', () => {
  it('moves both dates', () => {
    expect(applyEdit(task, 'move', 3)).toEqual([13, 17]);
    expect(applyEdit(task, 'move', -2)).toEqual([8, 12]);
  });

  it('changes one side and keeps at least one day', () => {
    expect(applyEdit(task, 'start', -1)).toEqual([9, 14]);
    expect(applyEdit(task, 'start', 10)).toEqual([14, 14]);
    expect(applyEdit(task, 'end', 2)).toEqual([10, 16]);
    expect(applyEdit(task, 'end', -10)).toEqual([10, 10]);
  });

  it('only moves milestones', () => {
    expect(applyEdit(milestone, 'end', 2)).toEqual([12, 12]);
    expect(applyEdit(milestone, 'start', -1)).toEqual([9, 9]);
  });
});

describe('editKeyAction', () => {
  it('maps Alt and Alt+Shift with Left and Right', () => {
    expect(editKeyAction({ key: 'ArrowRight', altKey: true })).toEqual({ kind: 'move', days: 1 });
    expect(editKeyAction({ key: 'ArrowLeft', altKey: true })).toEqual({ kind: 'move', days: -1 });
    expect(editKeyAction({ key: 'ArrowRight', altKey: true, shiftKey: true })).toEqual({
      kind: 'end',
      days: 1,
    });
  });

  it('ignores other keys and modifiers', () => {
    expect(editKeyAction({ key: 'ArrowRight' })).toBeUndefined();
    expect(editKeyAction({ key: 'ArrowUp', altKey: true })).toBeUndefined();
    expect(editKeyAction({ key: 'ArrowRight', altKey: true, ctrlKey: true })).toBeUndefined();
  });
});

describe('grabbedPart', () => {
  it('resizes from the edges and moves from the middle', () => {
    expect(grabbedPart(2, 100, 'task')).toBe('start');
    expect(grabbedPart(50, 100, 'task')).toBe('move');
    expect(grabbedPart(97, 100, 'task')).toBe('end');
  });

  it('keeps room to move short bars', () => {
    expect(grabbedPart(8, 16, 'task')).toBe('move');
    expect(grabbedPart(4, 16, 'task')).toBe('start');
  });

  it('only moves milestones', () => {
    expect(grabbedPart(0, 20, 'milestone')).toBe('move');
  });
});

describe('parseEditButton', () => {
  it('reads kind and days', () => {
    expect(parseEditButton('move:-1')).toEqual({ kind: 'move', days: -1 });
    expect(parseEditButton('end:1')).toEqual({ kind: 'end', days: 1 });
  });

  it('rejects anything else', () => {
    expect(parseEditButton(undefined)).toBeUndefined();
    expect(parseEditButton('jump:1')).toBeUndefined();
    expect(parseEditButton('move:0')).toBeUndefined();
    expect(parseEditButton('move:x')).toBeUndefined();
  });
});
