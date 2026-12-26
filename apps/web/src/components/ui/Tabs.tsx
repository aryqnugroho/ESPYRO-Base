import { useId, type ReactNode } from 'react';
import { Tab, TabList } from '@astryxdesign/core/TabList';
import { useGroundTabShift } from './chartGround';
import { useSlidingMark } from './useSlidingMark';

export function Tabs<T extends string>({
  label,
  value,
  onChange,
  items,
  children,
}: {
  label: string;
  value: T;
  onChange: (value: T) => void;
  items: readonly { id: T; label: string }[];
  children: ReactNode;
}) {
  const panelId = useId();
  const root = useSlidingMark<HTMLDivElement>(value, '[data-tab-value]', '.astryx-tab-indicator', {
    panelSelector: `[id="${panelId}"]`,
  });
  const activeIndex = items.findIndex((t) => t.id === value);
  useGroundTabShift(activeIndex);

  return (
    <div ref={root} className="space-y-6">
      <TabList role="tablist" aria-label={label} value={value} onChange={(v) => onChange(v as T)}>
        {items.map((t) => (
          <Tab key={t.id} value={t.id} label={t.label} panelId={panelId} />
        ))}
      </TabList>
      <div id={panelId} role="tabpanel" aria-label={items.find((t) => t.id === value)?.label}>
        {children}
      </div>
    </div>
  );
}
