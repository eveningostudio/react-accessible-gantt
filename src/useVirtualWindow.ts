import { type RefObject, useEffect, useLayoutEffect, useState } from 'react';

export const useIsomorphicLayoutEffect =
  typeof window === 'undefined' ? useEffect : useLayoutEffect;

/** Viewport assumed before the scroll container has been measured (and during SSR). */
const INITIAL_HEIGHT = 800;
const INITIAL_WIDTH = 2000;

/**
 * Horizontal scroll is tracked in steps of this many pixels, so scrolling sideways
 * re-renders only when the visible range of the timeline header changes.
 */
const X_STEP = 256;

export interface VirtualWindow {
  /** First and last row that intersect the viewport, plus overscan. */
  first: number;
  last: number;
  /** Horizontal range, in px from the scroller's left edge, to render content for. */
  left: number;
  right: number;
}

interface Viewport {
  top: number;
  height: number;
  /** `scrollLeft` rounded down to a multiple of `X_STEP`. */
  left: number;
  width: number;
}

/**
 * Virtualization for fixed-height rows and the wide timeline: the part of the scroll
 * container's content that is visible, plus some overscan on each side.
 */
export function useVirtualWindow(
  scrollerRef: RefObject<HTMLElement | null>,
  count: number,
  rowHeight: number,
  overscan = 6,
): VirtualWindow {
  const [viewport, setViewport] = useState<Viewport>({ top: 0, height: 0, left: 0, width: 0 });

  useIsomorphicLayoutEffect(() => {
    const element = scrollerRef.current;
    if (!element) return undefined;
    const update = (): void => {
      const next: Viewport = {
        top: element.scrollTop,
        height: element.clientHeight,
        left: Math.floor(element.scrollLeft / X_STEP) * X_STEP,
        width: element.clientWidth,
      };
      setViewport((current) =>
        current.top === next.top &&
        current.height === next.height &&
        current.left === next.left &&
        current.width === next.width
          ? current
          : next,
      );
    };
    update();
    element.addEventListener('scroll', update, { passive: true });
    const observer = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(update);
    observer?.observe(element);
    return () => {
      element.removeEventListener('scroll', update);
      observer?.disconnect();
    };
  }, [scrollerRef]);

  const height = viewport.height || INITIAL_HEIGHT;
  const width = viewport.width || INITIAL_WIDTH;
  return {
    first: Math.max(0, Math.floor(viewport.top / rowHeight) - overscan),
    last: Math.min(count - 1, Math.ceil((viewport.top + height) / rowHeight) + overscan),
    left: viewport.left - X_STEP,
    right: viewport.left + width + 2 * X_STEP,
  };
}
