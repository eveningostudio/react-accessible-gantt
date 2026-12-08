import { isCriticalLink } from './critical';
import type { Row } from './tree';

export interface Arrow {
  key: string;
  /** SVG path data. */
  d: string;
  /** Both ends are on the critical path, with no gap between them. */
  critical: boolean;
}

/** A finish-to-start dependency between two visible rows. */
export interface Link {
  key: string;
  from: number;
  to: number;
}

/**
 * The dependencies of a list of rows, indexed so that the ones crossing a window of
 * rows are found without walking every row on each scroll.
 */
export interface LinkIndex {
  /** Links spanning at most `SHORT_SPAN` rows, sorted by their upper row. */
  short: Link[];
  /** The rest, checked one by one: few in real plans. */
  long: Link[];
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
  /** Ids of critical tasks, to mark the arrows between them. */
  critical?: ReadonlySet<string> | undefined;
  /** Non-working weekdays (0 = Sunday): a gap of only these days is no gap. */
  weekend?: ReadonlySet<number> | undefined;
}

const GAP = 8;
const SHORT_SPAN = 64;

const upper = (link: Link): number => Math.min(link.from, link.to);
const lower = (link: Link): number => Math.max(link.from, link.to);

/** Collects the drawable dependencies of `rows`: both ends visible and dated. */
export function dependencyLinks(
  rows: readonly Row[],
  indexById: ReadonlyMap<string, number>,
): LinkIndex {
  const short: Link[] = [];
  const long: Link[] = [];
  rows.forEach((row, to) => {
    const successor = row.node;
    if (!successor.task.dependencies || successor.start === undefined) return;
    for (const id of successor.task.dependencies) {
      const from = indexById.get(id);
      if (from === undefined || from === to || rows[from]?.node.end === undefined) continue;
      const link = { key: `${id}->${successor.task.id}`, from, to };
      (Math.abs(to - from) <= SHORT_SPAN ? short : long).push(link);
    }
  });
  short.sort((a, b) => upper(a) - upper(b));
  return { short, long };
}

/** Index of the first short link whose upper row is at least `row`. */
function firstFrom(short: readonly Link[], row: number): number {
  let lo = 0;
  let hi = short.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    const link = short[mid];
    if (link !== undefined && upper(link) < row) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

/**
 * Finish-to-start arrows for the links that touch rows `first`…`last`, as orthogonal
 * SVG paths: out of the predecessor's right edge, into the successor's left edge.
 */
export function dependencyArrows(
  rows: readonly Row[],
  links: LinkIndex,
  layout: ArrowLayout,
): Arrow[] {
  const { rangeStart, pxPerDay, rowHeight, milestoneRadius, first, last, critical, weekend } =
    layout;
  const arrows: Arrow[] = [];
  const draw = (link: Link): void => {
    if (lower(link) < first || upper(link) > last) return;
    const predecessor = rows[link.from]?.node;
    const successor = rows[link.to]?.node;
    if (predecessor?.end === undefined || successor?.start === undefined) return;
    const { from, to } = link;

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
    arrows.push({
      key: link.key,
      d,
      critical: critical ? isCriticalLink(critical, predecessor, successor, weekend) : false,
    });
  };

  for (let i = firstFrom(links.short, first - SHORT_SPAN); i < links.short.length; i++) {
    const link = links.short[i];
    if (link === undefined || upper(link) > last) break;
    draw(link);
  }
  links.long.forEach(draw);
  return arrows;
}
