import type { ReactNode } from 'react';
import { EmptyState } from './Feedback';
import { Loading, SkeletonRows } from './Skeletons';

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
      <Loading className="panel overflow-hidden">
        <div className="hidden h-12 border-b border-chart md:block" />
        <div className="p-2">
          <SkeletonRows rows={4} />
        </div>
      </Loading>
    );
  }

  if (rows.length === 0 && empty) {
    return <EmptyState title={empty.title} description={empty.description} action={empty.action} />;
  }

  return (
    <>
      {/* Desktop Table */}
      <div className="panel content-enter hidden overflow-hidden md:block">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-chart">
                {columns.map((col) => (
                  <th
                    key={col.key}
                    className={`px-4 pt-5 pb-3 text-[13px] font-medium whitespace-nowrap text-muted first:pl-6 last:pr-6 ${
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

      {/* Mobile Native Card List (one panel per row, zero horizontal scroll) */}
      <div className="content-enter space-y-3 md:hidden">
        {rows.map((row) =>
          row.mobileCard ? (
            <div key={row.id} className="panel p-5">
              {row.mobileCard}
            </div>
          ) : (
            <div key={row.id} className="panel space-y-2.5 p-5">
              {row.cells.map((cell, idx) => (
                <div key={columns[idx]?.key ?? idx} className="flex items-start justify-between gap-3">
                  <span className="shrink-0 text-[13px] text-muted">
                    {columns[idx]?.header}
                  </span>
                  <div className="min-w-0 text-right text-sm text-ink">{cell}</div>
                </div>
              ))}
            </div>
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
      <tr className="border-b border-chart/60 transition-colors duration-150 last:border-b-0 hover:bg-paper">
        {row.cells.map((cell, idx) => (
          <td
            key={columns[idx]?.key ?? idx}
            className={`px-4 py-3.5 text-sm text-ink first:pl-6 last:pr-6 ${columns[idx]?.align === 'right' ? 'text-right' : ''}`}
          >
            {cell}
          </td>
        ))}
      </tr>
      {row.expanded && (
        <tr className="border-b border-chart bg-paper last:border-b-0">
          <td colSpan={colSpan} className="px-6 py-4">
            {row.expanded}
          </td>
        </tr>
      )}
    </>
  );
}
