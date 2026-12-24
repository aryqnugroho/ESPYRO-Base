import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl';
import { Selector } from '@astryxdesign/core/Selector';
import { useState } from 'react';
import { Link } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { formatDurationMmSs, formatIndonesianDate } from '@espyro/shared';
import { PlaneTakeoff } from 'lucide-react';
import { PageHeader, Star } from '../../components/ui/AviationMotifs';
import { Logbook } from '../../components/ui/Logbook';
import { StatusChip } from '../../components/ui/StatusChip';
import { apiRequest } from '../../lib/api';
import { useBootstrap } from '../../offline/useBootstrap';

export interface FlightRecord {
  id: string;
  flightCode: string;
  status: 'IN_FLIGHT' | 'COMPLETED';
  divisionId: string;
  divisionName?: string;
  pilotName?: string;
  missionTitle: string;
  flightDate: string;
  componentSnapshotJson: {
    airframeRegCode?: string;
    airframeName: string;
    batteryCode: string;
    motorName: string;
    propellerName: string;
  };
  preflightChecklistJson: { label: string; checked: boolean }[];
  voltagePreTakeoff: number;
  voltagePostLanding: number | null;
  timeOnAirSec: number | null;
  totalDistanceM: number | null;
  maxRangeM: number | null;
  powerConsumedMah: number | null;
  maxAltitudeM: number | null;
  avgSpeedMs: number | null;
  maxSpeedMs: number | null;
  rssiMin: number | null;
  lqMin: number | null;
  droppingResult: 'NONE' | 'TEPAT' | 'MELESET';
  droppingNotes: string | null;
  dataSource: 'MANUAL' | 'BIN_PARSED' | 'TLOG_PARSED';
  manualOverrideFields: string[];
  rawLogStorageKey: string | null;
  rawLogFilename: string | null;
  rawLogSizeBytes: number | null;
  parserWarningsJson: string[];
  flightNotes: string;
  createdAt: string;
}

export function FlightsPage() {
  const [statusFilter, setStatusFilter] = useState('');
  const [divisionFilter, setDivisionFilter] = useState('');
  const bootQ = useBootstrap();

  const qs = new URLSearchParams();
  if (statusFilter) qs.set('status', statusFilter);
  if (divisionFilter) qs.set('divisionId', divisionFilter);

  const flightsQ = useQuery({
    queryKey: ['flights', statusFilter, divisionFilter],
    queryFn: () => apiRequest<{ items: FlightRecord[] }>(`/flights${qs.toString() ? `?${qs}` : ''}`),
  });

  const items = flightsQ.data?.items ?? [];
  const activeFlights = items.filter((f) => f.status === 'IN_FLIGHT');

  return (
    <div className="space-y-6">
      <PageHeader
        title="Flight Logs"
        description="Alur 2-tahap Pre-Flight ke Post-Flight dengan chunked upload .bin/.tlog, override manual, dan sinkronisasi siklus baterai atomik."
        actions={
          <Link
            to="/flights/preflight"
            className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-[3px] border border-[#d4b000] bg-signal px-4 font-sans text-sm font-semibold whitespace-nowrap text-ink transition-colors duration-150 hover:border-hangar hover:bg-signal-hover"
          >
            <PlaneTakeoff className="h-4 w-4 shrink-0" strokeWidth={1.6} aria-hidden="true" />
            <span>Start Pre-Flight</span>
          </Link>
        }
      />

      {activeFlights.length > 0 && (
        <section className="space-y-2.5">
          <h2 className="flex items-center gap-2 font-mono text-xs font-medium tracking-[0.1em] text-navy uppercase">
            <Star size={10} />
            <span>Active Sessions (In Flight)</span>
          </h2>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {activeFlights.map((f) => (
              <div
                key={f.id}
                className="flex items-center justify-between gap-3 border-2 border-signal bg-surface p-4"
              >
                <div className="min-w-0">
                  <div className="font-mono text-xs font-semibold text-navy">{f.flightCode}</div>
                  <div className="truncate font-display text-base font-semibold text-ink">{f.missionTitle}</div>
                  <div className="truncate font-mono text-xs text-muted tabular-nums">
                    {f.componentSnapshotJson.airframeRegCode ?? f.componentSnapshotJson.airframeName} ·{' '}
                    {f.componentSnapshotJson.batteryCode} · {f.voltagePreTakeoff.toFixed(2)} V
                  </div>
                </div>
                <Link
                  to={`/flights/${f.id}`}
                  className="inline-flex min-h-11 shrink-0 items-center rounded-[3px] border border-[#d4b000] bg-signal px-4 font-sans text-sm font-semibold whitespace-nowrap text-ink hover:bg-signal-hover"
                >
                  Complete
                </Link>
              </div>
            ))}
          </div>
        </section>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="max-w-full overflow-x-auto [&>*]:min-w-max">
          <SegmentedControl
            size="lg"
            label="Filter status"
            value={statusFilter || 'all'}
            onChange={(v) => setStatusFilter(v === 'all' ? '' : v)}
          >
            <SegmentedControlItem value="all" label="Semua Status" />
            <SegmentedControlItem value="IN_FLIGHT" label="In Flight" />
            <SegmentedControlItem value="COMPLETED" label="Completed" />
          </SegmentedControl>
        </div>
        <Selector
          label="Filter divisi"
          isLabelHidden
          width={180}
          options={[
            { value: 'all', label: 'Semua Divisi' },
            ...(bootQ.data?.divisions ?? []).filter((d) => d.isActive).map((d) => ({ value: d.id, label: d.name })),
          ]}
          value={divisionFilter || 'all'}
          onChange={(v) => setDivisionFilter(!v || v === 'all' ? '' : v)}
        />
      </div>

      <Logbook
        loading={flightsQ.isLoading}
        columns={[
          { key: 'code', header: 'Code' },
          { key: 'mission', header: 'Mission' },
          { key: 'hardware', header: 'Snapshot' },
          { key: 'air', header: 'Air Time', align: 'right' },
          { key: 'range', header: 'Max Range', align: 'right' },
          { key: 'mah', header: 'mAh', align: 'right' },
          { key: 'src', header: 'Source' },
          { key: 'drop', header: 'Dropping' },
        ]}
        empty={{
          title: 'Belum ada flight log',
          description: 'Mulai sesi Pre-Flight pertama untuk mencatat checklist, baterai, dan hasil terbang.',
          action: (
            <Link
              to="/flights/preflight"
              className="inline-flex min-h-11 items-center rounded-[3px] border border-[#d4b000] bg-signal px-4 font-sans text-sm font-semibold whitespace-nowrap text-ink"
            >
              Start Pre-Flight
            </Link>
          ),
        }}
        rows={items.map((f) => {
          const sourceTone = f.status === 'IN_FLIGHT' ? 'warn' : f.dataSource === 'MANUAL' ? 'neutral' : 'navy';
          const sourceLabel = f.status === 'IN_FLIGHT' ? 'In Flight' : f.dataSource === 'MANUAL' ? 'Manual' : `Log ${f.dataSource.replace('_PARSED', '')}`;
          const droppingEl =
            f.droppingResult === 'NONE' ? (
              <span className="font-mono text-sm text-muted">-</span>
            ) : (
              <StatusChip tone={f.droppingResult === 'TEPAT' ? 'ready' : 'danger'}>{f.droppingResult}</StatusChip>
            );

          return {
            id: f.id,
            cells: [
              <Link key="c" to={`/flights/${f.id}`} className="font-mono text-sm font-semibold whitespace-nowrap text-navy hover:underline">
                {f.flightCode}
              </Link>,
              <div key="m" className="min-w-0">
                <div className="font-medium text-ink">{f.missionTitle}</div>
                <div className="font-mono text-xs text-muted tabular-nums">{formatIndonesianDate(f.flightDate)}</div>
              </div>,
              <div key="h" className="font-mono text-xs text-body">
                <div>{f.componentSnapshotJson.airframeRegCode ?? f.componentSnapshotJson.airframeName}</div>
                <div className="text-muted">{f.componentSnapshotJson.batteryCode}</div>
              </div>,
              <span key="a" className="font-mono text-sm whitespace-nowrap tabular-nums">{formatDurationMmSs(f.timeOnAirSec)}</span>,
              <span key="r" className="font-mono text-sm whitespace-nowrap tabular-nums">
                {f.maxRangeM !== null ? `${(f.maxRangeM / 1000).toFixed(2)} km` : '-'}
              </span>,
              <span key="mah" className="font-mono text-sm whitespace-nowrap tabular-nums">{f.powerConsumedMah ?? '-'}</span>,
              <div key="s" className="flex flex-wrap gap-1.5">
                <StatusChip tone={sourceTone}>{sourceLabel}</StatusChip>
                {f.manualOverrideFields.length > 0 && <StatusChip tone="warn">Override</StatusChip>}
              </div>,
              droppingEl,
            ],
            mobileCard: (
              <Link to={`/flights/${f.id}`} className="block space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-sm font-semibold text-navy">{f.flightCode}</span>
                  <div className="flex items-center gap-1.5">
                    <StatusChip tone={sourceTone}>{sourceLabel}</StatusChip>
                    {f.droppingResult !== 'NONE' && (
                      <StatusChip tone={f.droppingResult === 'TEPAT' ? 'ready' : 'danger'}>
                        {f.droppingResult}
                      </StatusChip>
                    )}
                  </div>
                </div>
                <div>
                  <div className="text-base font-semibold text-ink">{f.missionTitle}</div>
                  <div className="mt-0.5 font-mono text-xs text-muted tabular-nums">
                    {formatIndonesianDate(f.flightDate)} ·{' '}
                    {f.componentSnapshotJson.airframeRegCode ?? f.componentSnapshotJson.airframeName} ·{' '}
                    {f.componentSnapshotJson.batteryCode}
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-2 border border-chart bg-paper p-2.5 text-center">
                  <div>
                    <div className="font-sans text-xs font-medium text-muted">Air</div>
                    <div className="font-mono text-sm font-semibold text-ink tabular-nums">
                      {formatDurationMmSs(f.timeOnAirSec)}
                    </div>
                  </div>
                  <div className="border-x border-chart px-1">
                    <div className="font-sans text-xs font-medium text-muted">Range</div>
                    <div className="font-mono text-sm font-semibold text-ink tabular-nums">
                      {f.maxRangeM !== null ? `${(f.maxRangeM / 1000).toFixed(1)}k` : '-'}
                    </div>
                  </div>
                  <div>
                    <div className="font-sans text-xs font-medium text-muted">mAh</div>
                    <div className="font-mono text-sm font-semibold text-ink tabular-nums">
                      {f.powerConsumedMah ?? '-'}
                    </div>
                  </div>
                </div>
              </Link>
            ),
          };
        })}
      />
    </div>
  );
}
