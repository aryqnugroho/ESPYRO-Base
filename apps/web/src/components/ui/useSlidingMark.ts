import { useLayoutEffect, useRef } from 'react';

/**
 * Slides the active mark from the previous item to the current one. The browser places the mark at its
 * destination first, then it plays from the old spot, so scrolling and resizing need no re-measuring.
 */
export function useSlidingMark<E extends HTMLElement>(
  active: string,
  itemSelector: string,
  markSelector: string,
  panelSelector?: string,
) {
  const root = useRef<E>(null);
  const previous = useRef<Element | null>(null);

  useLayoutEffect(() => {
    const items = [...(root.current?.querySelectorAll(itemSelector) ?? [])];
    const next = items.find((el) => el.matches('[aria-selected="true"], [aria-current="page"]')) ?? null;
    const prev = previous.current;
    previous.current = next;
    if (!next || !prev?.isConnected || prev === next) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const from = prev.getBoundingClientRect();
    const to = next.getBoundingClientRect();
    if (!from.width || !to.width) return;
    const dx = from.left + from.width / 2 - (to.left + to.width / 2);
    const easing = 'cubic-bezier(0.22, 1, 0.36, 1)';
    next.querySelector(markSelector)?.animate(
      { transform: [`translateX(${dx}px) scaleX(${from.width / to.width})`, 'none'] },
      // Added on top of whatever already positions the mark
      { duration: 260, easing, composite: 'add' },
    );
    if (panelSelector) {
      root.current?.querySelector(panelSelector)?.animate(
        { opacity: [0, 1], translate: [`${dx < 0 ? 14 : -14}px`, '0px'] },
        { duration: 220, easing },
      );
    }
  }, [active, itemSelector, markSelector, panelSelector]);

  return root;
}
