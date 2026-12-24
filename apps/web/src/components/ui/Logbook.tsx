import type { ReactNode } from 'react';
import { EmptyState, Skeleton } from './Feedback';
import { Reticle } from './Reticle';

export interface LogbookColumn {
  key: string;
  header: string;
  align?: 'left' | 'right';
}

export interface LogbookRow {
  id: string;
  cells: ReactNode[];
  expanded?: ReactNode;
  mobileCard?: ReactNode;
}

export function Logbook({
  columns,
  loading = false,
  empty,
  rows,
}: {
  columns: LogbookColumn[];
  loading?: boolean;
  empty?: { title: string; description: string; action?: ReactNode };
  rows: LogbookRow[];
}) {
  if (loading) {
    return (
      <div className="space-y-3">
        {[1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-16 w-full border border-chart" />
        ))}
      </div>
    );
  }

  if (rows.length === 0 && empty) {
    return <EmptyState title={empty.title} description={empty.description} action={empty.action} />;
  }

  return (
    <>
      {/* Desktop Table */}
      <div className="hidden overflow-hidden border border-chart bg-surface md:block">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-chart bg-strip">
                {columns.map((col) => (
                  <th
                    key={col.key}
                    className={`px-4 py-3 font-mono text-xs font-medium tracking-[0.08em] whitespace-nowrap text-navy uppercase ${
                      col.align === 'right' ? 'text-right' : 'text-left'
                    }`}
                  >
                    {col.header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <FragmentRow key={row.id} row={row} colSpan={columns.length} columns={columns} />
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Mobile Native Card List (sharp Reticle cards, zero horizontal scroll) */}
      <div className="space-y-3 md:hidden">
        {rows.map((row) =>
          row.mobileCard ? (
            <Reticle key={row.id} className="p-4">
              {row.mobileCard}
            </Reticle>
          ) : (
            <Reticle key={row.id} className="space-y-2.5 p-4">
              {row.cells.map((cell, idx) => (
                <div key={columns[idx]?.key ?? idx} className="flex items-start justify-between gap-3">
                  <span className="shrink-0 font-mono text-xs font-medium text-muted uppercase">
                    {columns[idx]?.header}
                  </span>
                  <div className="min-w-0 text-right text-sm text-ink">{cell}</div>
                </div>
              ))}
            </Reticle>
          ),
        )}
      </div>
    </>
  );
}

function FragmentRow({
  row,
  colSpan,
  columns,
}: {
  row: LogbookRow;
  colSpan: number;
  columns: LogbookColumn[];
}) {
  return (
    <>
      <tr className="border-b border-chart transition-colors duration-150 last:border-b-0 hover:bg-paper">
        {row.cells.map((cell, idx) => (
          <td
            key={columns[idx]?.key ?? idx}
            className={`px-4 py-3 text-sm text-ink ${columns[idx]?.align === 'right' ? 'text-right' : ''}`}
          >
            {cell}
          </td>
        ))}
      </tr>
      {row.expanded && (
        <tr className="border-b border-chart bg-paper last:border-b-0">
          <td colSpan={colSpan} className="px-4 py-3">
            {row.expanded}
          </td>
        </tr>
      )}
    </>
  );
}
