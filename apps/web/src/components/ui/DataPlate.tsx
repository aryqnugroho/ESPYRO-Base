import type { ReactNode } from 'react';
import { Card } from '@astryxdesign/core/Card';
import { MetadataList, MetadataListItem } from '@astryxdesign/core/MetadataList';

export interface DataPlateRow {
  label: string;
  value: ReactNode;
}

export function DataPlate({
  rows,
  className = '',
}: {
  rows: DataPlateRow[];
  className?: string;
}) {
  return (
    <Card className={`p-5 sm:p-6 ${className}`}>
      <MetadataList columns="multi" label={{ position: 'top' }}>
        {rows.map((row) => (
          <MetadataListItem key={row.label} label={row.label}>
            <span className="text-base font-semibold text-ink tabular-nums">{row.value}</span>
          </MetadataListItem>
        ))}
      </MetadataList>
    </Card>
  );
}
