import { useLayoutEffect, useRef } from 'react';

/**
 * Slides the active mark from the previous item to the current one. The browser places the mark at its
 * destination first, then it plays from the old spot, so scrolling and resizing need no re-measuring.
 */
export function useSlidingMark<E extends HTMLElement>(
  active: string,
  itemSelector: string,
  markSelector: string,
  { panelSelector, arc = 0 }: { panelSelector?: string; /** Height in px of the hop between items */ arc?: number } = {},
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
    const back = Math.sign(dx);
    const width = from.width / to.width;
    const mark = next.querySelector(markSelector);
    mark?.animate(
      [
        { transform: `translate(${dx}px, 0) scale(${width}, 1)`, easing: 'ease-out' },
        // Wind-up: a short pull away from the destination
        { offset: 0.14, transform: `translate(${dx + back * 4}px, 0) scale(${width * 0.94}, 1)`, easing: 'cubic-bezier(0.6, 0, 0.4, 1)' },
        // Stretched at full speed, at the top of the arc
        { offset: 0.46, transform: `translate(${dx * 0.45}px, ${-arc}px) scale(${((1 + width) / 2) * 1.18}, 0.88)`, easing },
        // Squashed against the landing spot
        { offset: 0.78, transform: `translate(${-back * 2}px, 0) scale(0.97, 1.04)`, easing: 'ease-in-out' },
        { transform: 'translate(0, 0) scale(1, 1)' },
      ],
      // Added on top of whatever already positions the mark
      { duration: 360, composite: 'add' },
    );
    // Follow through: the star riding on the mark swings past and settles last
    mark?.firstElementChild?.animate(
      { rotate: [`${back * 70}deg`, `${-back * 16}deg`, '0deg'], offset: [0, 0.75, 1] },
      { duration: 520, easing: 'ease-out' },
    );
    if (panelSelector) {
      root.current?.querySelector(panelSelector)?.animate(
        { opacity: [0, 1], translate: [`${dx < 0 ? 14 : -14}px`, '0px'] },
        { duration: 220, easing },
      );
    }
  }, [active, itemSelector, markSelector, panelSelector, arc]);

  return root;
}
