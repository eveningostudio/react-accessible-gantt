import { type RefObject, useEffect, useLayoutEffect, useState } from 'react';

export const useIsomorphicLayoutEffect =
  typeof window === 'undefined' ? useEffect : useLayoutEffect;

/** Rows rendered before the scroll container has been measured (and during SSR). */
const INITIAL_VIEWPORT = 800;

export interface RowWindow {
  first: number;
  last: number;
}

/**
 * Fixed-height row virtualization: the range of rows that intersect the scroll
 * container's viewport, plus `overscan` rows on each side.
 */
export function useVirtualRows(
  scrollerRef: RefObject<HTMLElement | null>,
  count: number,
  rowHeight: number,
  overscan = 6,
): RowWindow {
  const [viewport, setViewport] = useState({ top: 0, height: 0 });

  useIsomorphicLayoutEffect(() => {
    const element = scrollerRef.current;
    if (!element) return undefined;
    const update = (): void => {
      setViewport((current) =>
        current.top === element.scrollTop && current.height === element.clientHeight
          ? current
          : { top: element.scrollTop, height: element.clientHeight },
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

  const height = viewport.height || INITIAL_VIEWPORT;
  return {
    first: Math.max(0, Math.floor(viewport.top / rowHeight) - overscan),
    last: Math.min(count - 1, Math.ceil((viewport.top + height) / rowHeight) + overscan),
  };
}
