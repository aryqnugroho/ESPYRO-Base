import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type FocusEvent,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';

export type ActionIconTone = 'default' | 'warn' | 'ready' | 'danger';

export interface ActionIconItem {
  id: string;
  label: string;
  icon: ReactNode;
  /** Change this key when the icon swaps (e.g. active <-> inactive) to trigger the swap animation. */
  iconKey?: string;
  tone?: ActionIconTone;
  disabled?: boolean;
  onClick: () => void;
}

const HIGHLIGHT_TONE: Record<ActionIconTone, string> = {
  default: 'border-navy/35 bg-strip',
  warn: 'border-warn/40 bg-warn/12',
  ready: 'border-ready/40 bg-ready/12',
  danger: 'border-danger/40 bg-danger/12',
};

const BUTTON_TONE: Record<ActionIconTone, string> = {
  default: 'text-navy',
  warn: 'text-warn',
  ready: 'text-ready',
  danger: 'text-danger',
};

interface HighlightBox {
  left: number;
  width: number;
}

interface TooltipCoords {
  centerX: number;
  top: number;
  flipped: boolean;
  caretOffset: number;
}

const VIEWPORT_PAD = 12;
const TOOLTIP_GAP = 8;

export function ActionIconGroup({ items, label = 'Aksi baris' }: { items: ActionIconItem[]; label?: string }) {
  const tooltipId = useId();
  const groupRef = useRef<HTMLDivElement>(null);
  const btnRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const tooltipRef = useRef<HTMLDivElement>(null);

  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const [highlight, setHighlight] = useState<HighlightBox | null>(null);
  const [tooltipCoords, setTooltipCoords] = useState<TooltipCoords | null>(null);

  const activeItem = activeIndex !== null ? (items[activeIndex] ?? null) : null;
  const activeTone: ActionIconTone = activeItem?.tone ?? 'default';

  const clearActive = useCallback(() => {
    setActiveIndex(null);
  }, []);

  const measure = useCallback((index: number) => {
    const btn = btnRefs.current[index];
    if (!btn) return;
    setHighlight({ left: btn.offsetLeft, width: btn.offsetWidth });

    const rect = btn.getBoundingClientRect();
    const rawCenter = rect.left + rect.width / 2;
    const tipWidth = tooltipRef.current?.offsetWidth ?? 96;
    const half = tipWidth / 2;
    const minCenter = VIEWPORT_PAD + half;
    const maxCenter = Math.max(minCenter, window.innerWidth - VIEWPORT_PAD - half);
    const clampedCenter = Math.min(Math.max(rawCenter, minCenter), maxCenter);
    const flipped = rect.top < 48;
    const top = flipped ? rect.bottom + TOOLTIP_GAP : rect.top - TOOLTIP_GAP;
    const caretOffset = Math.min(Math.max(rawCenter - clampedCenter, -(half - 10)), half - 10);

    setTooltipCoords({ centerX: clampedCenter, top, flipped, caretOffset });
  }, []);

  useLayoutEffect(() => {
    if (activeIndex === null) return;
    measure(activeIndex);
  }, [activeIndex, activeItem?.label, measure]);

  useEffect(() => {
    if (activeIndex === null) return;
    const onScrollOrResize = () => clearActive();
    window.addEventListener('scroll', onScrollOrResize, { capture: true, passive: true });
    window.addEventListener('resize', onScrollOrResize, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScrollOrResize, { capture: true });
      window.removeEventListener('resize', onScrollOrResize);
    };
  }, [activeIndex, clearActive]);

  function handleBlur(e: FocusEvent<HTMLDivElement>) {
    if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
    clearActive();
  }

  function handleKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key === 'Escape') {
      clearActive();
    }
  }

  return (
    <>
      <div
        ref={groupRef}
        role="group"
        aria-label={label}
        onMouseLeave={clearActive}
        onBlur={handleBlur}
        onKeyDown={handleKeyDown}
        className="relative inline-flex items-center rounded-[3px] border border-chart bg-surface p-0.5 shadow-key"
      >
        <span
          data-action-highlight
          aria-hidden="true"
          className={`pointer-events-none absolute top-0.5 bottom-0.5 left-0 rounded-[2px] border transition-[transform,width,opacity,background-color,border-color] duration-200 ${HIGHLIGHT_TONE[activeTone]} ${
            activeItem ? 'opacity-100' : 'opacity-0'
          }`}
          style={{
            width: highlight ? `${highlight.width}px` : '44px',
            transform: `translateX(${highlight?.left ?? 2}px)`,
            transitionTimingFunction: 'var(--ease-out)',
          }}
        />
        {items.map((item, idx) => {
          const isActive = activeIndex === idx;
          const tone = item.tone ?? 'default';
          return (
            <button
              key={item.id}
              ref={(el) => {
                btnRefs.current[idx] = el;
              }}
              type="button"
              disabled={item.disabled}
              aria-label={item.label}
              aria-describedby={isActive ? tooltipId : undefined}
              onMouseEnter={() => {
                if (!item.disabled) setActiveIndex(idx);
              }}
              onFocus={() => {
                if (!item.disabled) setActiveIndex(idx);
              }}
              onClick={() => {
                clearActive();
                item.onClick();
              }}
              className={`relative z-10 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-[2px] transition-[color,transform] duration-150 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-navy active:scale-95 disabled:opacity-45 ${BUTTON_TONE[tone]}`}
              style={{ transitionTimingFunction: 'var(--ease-out)' }}
            >
              <span
                key={item.iconKey ?? item.id}
                className={`icon-swap transition-transform duration-150 ${isActive ? 'scale-110 -translate-y-px' : ''}`}
                style={{ transitionTimingFunction: 'var(--ease-out)' }}
              >
                {item.icon}
              </span>
            </button>
          );
        })}
      </div>

      {typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={tooltipRef}
            id={tooltipId}
            role="tooltip"
            aria-hidden={!activeItem}
            className={`pointer-events-none fixed top-0 left-0 z-[60] rounded-[3px] border border-navy/60 bg-hangar px-2.5 py-1 font-sans text-xs font-medium whitespace-nowrap text-white shadow-overlay transition-[transform,opacity] duration-150 ${
              activeItem && tooltipCoords ? 'opacity-100' : 'opacity-0'
            }`}
            style={{
              transitionTimingFunction: 'var(--ease-out)',
              transform: tooltipCoords
                ? `translate3d(${tooltipCoords.centerX}px, ${tooltipCoords.top}px, 0) translate(-50%, ${
                    tooltipCoords.flipped ? '0%' : '-100%'
                  })`
                : 'translate3d(-9999px, -9999px, 0)',
            }}
          >
            {activeItem?.label ?? ''}
            <span
              aria-hidden="true"
              className={`absolute left-1/2 h-1.5 w-1.5 rotate-45 border-navy/60 bg-hangar ${
                tooltipCoords?.flipped ? '-top-[4px] border-t border-l' : '-bottom-[4px] border-r border-b'
              }`}
              style={{ transform: `translateX(calc(-50% + ${tooltipCoords?.caretOffset ?? 0}px))` }}
            />
          </div>,
          document.body,
        )}
    </>
  );
}
