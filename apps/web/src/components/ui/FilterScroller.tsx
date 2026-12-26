import type { ReactNode } from 'react';

/**
 * Sideways scroller for a segmented filter. Astryx cancels `touchmove` so a finger can drag its highlight,
 * which pins a filter wider than the phone. Stopping the move here lets the browser scroll; a tap, and a drag
 * on a filter that fits, keep the animation. Needs the `touch-action` rule in styles/index.css.
 */
export function FilterScroller({ children }: { children: ReactNode }) {
  return (
    <div
      className="w-full overflow-x-auto rounded-full sm:w-auto sm:max-w-full [&>*]:min-w-max"
      onTouchMoveCapture={(e) => {
        const box = e.currentTarget;
        if (box.scrollWidth > box.clientWidth) e.stopPropagation();
      }}
    >
      {children}
    </div>
  );
}
