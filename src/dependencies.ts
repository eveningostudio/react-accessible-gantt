import type { Row } from './tree';

export interface Arrow {
  key: string;
  /** SVG path data. */
  d: string;
}

export interface ArrowLayout {
  rangeStart: number;
  pxPerDay: number;
  rowHeight: number;
  /** Half the width of a milestone diamond. */
  milestoneRadius: number;
  /** Only arrows touching rows `first`…`last` are returned (virtualization). */
  first: number;
  last: number;
}

const GAP = 8;

/**
 * Finish-to-start arrows between visible rows, as orthogonal SVG paths: out of the
 * predecessor's right edge, into the successor's left edge.
 */
export function dependencyArrows(
  rows: readonly Row[],
  indexById: ReadonlyMap<string, number>,
  layout: ArrowLayout,
): Arrow[] {
  const { rangeStart, pxPerDay, rowHeight, milestoneRadius, first, last } = layout;
  const arrows: Arrow[] = [];
  rows.forEach((row, to) => {
    const successor = row.node;
    if (!successor.task.dependencies || successor.start === undefined) return;
    for (const id of successor.task.dependencies) {
      const from = indexById.get(id);
      if (from === undefined || from === to) continue;
      if (Math.max(from, to) < first || Math.min(from, to) > last) continue;
      const predecessor = rows[from]?.node;
      if (predecessor?.end === undefined) continue;

      const x1 =
        predecessor.kind === 'milestone'
          ? (predecessor.end - rangeStart + 0.5) * pxPerDay + milestoneRadius
          : (predecessor.end - rangeStart + 1) * pxPerDay;
      const x2 =
        successor.kind === 'milestone'
          ? (successor.start - rangeStart + 0.5) * pxPerDay - milestoneRadius
          : (successor.start - rangeStart) * pxPerDay;
      const y1 = from * rowHeight + rowHeight / 2;
      const y2 = to * rowHeight + rowHeight / 2;

      let d: string;
      if (x2 - x1 >= 2 * GAP) {
        d = `M${x1} ${y1}H${x1 + GAP}V${y2}H${x2}`;
      } else {
        // Not enough room: go around through the gap between the two rows.
        const yMid = to > from ? to * rowHeight : (to + 1) * rowHeight;
        d = `M${x1} ${y1}H${x1 + GAP}V${yMid}H${x2 - GAP}V${y2}H${x2}`;
      }
      arrows.push({ key: `${id}->${successor.task.id}`, d });
    }
  });
  return arrows;
}
