import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl';
import { Selector } from '@astryxdesign/core/Selector';
import { useState } from 'react';
import { Link } from 'react-router';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { formatDurationMmSs, formatIndonesianDate } from '@espyro/shared';
import { PlaneTakeoff } from 'lucide-react';
import { FilterScroller } from '../../components/ui/FilterScroller';
import { PageHeader } from '../../components/ui/AviationMotifs';
import { Button, buttonClass } from '../../components/ui/Button';
import { Logbook } from '../../components/ui/Logbook';
import { EnumChip } from '../../components/ui/StatusChip';
import { Tile } from '../../components/ui/Tile';
import { apiRequest } from '../../lib/api';
import { useBootstrap } from '../../offline/useBootstrap';

export interface FlightRecord {
  id: string;
  flightCode: string;
  status: 'IN_FLIGHT' | 'COMPLETED';
  divisionId: string;
  airframeId: string;
  batteryId: string;
  pilotOrLoggerId: string;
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
    placeholderData: keepPreviousData,
    queryFn: () => apiRequest<{ items: FlightRecord[] }>(`/flights${qs.toString() ? `?${qs}` : ''}`),
  });

  const items = flightsQ.data?.items ?? [];
  const activeFlights = items.filter((f) => f.status === 'IN_FLIGHT');

  return (
    <div className="space-y-6">
      <PageHeader
        title="Flight Logs"
        description="Catatan penerbangan tim, dari persiapan sampai hasil setelah mendarat."
        actions={
          <Link
            to="/flights/preflight"
            className={buttonClass('primary')}
          >
            <PlaneTakeoff className="h-4 w-4 shrink-0" strokeWidth={1.6} aria-hidden="true" />
            <span>Start Pre-Flight</span>
          </Link>
        }
      />

      {activeFlights.length > 0 && (
        <section aria-labelledby="in-flight-title">
          <h2 id="in-flight-title" className="font-display text-xl font-semibold tracking-[-0.02em] text-hangar">
            Sedang Terbang
          </h2>
          <div className={`mt-3 grid grid-cols-1 gap-4 ${activeFlights.length > 1 ? 'md:grid-cols-2' : ''}`}>
            {activeFlights.map((f) => (
              <Tile key={f.id} tone="navy" contours>
                <div className="flex items-center justify-between gap-3">
                  <span className="font-mono text-[13px] font-medium text-haze">{f.flightCode}</span>
                  <EnumChip status="IN_FLIGHT" />
                </div>
                <h3 className="mt-4 font-display text-xl leading-snug font-semibold tracking-[-0.02em] text-balance text-surface">
                  {f.missionTitle}
                </h3>
                <div className="mt-auto flex flex-wrap items-end justify-between gap-4 pt-6">
                  <p className="text-sm leading-relaxed text-haze tabular-nums">
                    <span className="font-mono text-[13px]">
                      {f.componentSnapshotJson.airframeRegCode ?? f.componentSnapshotJson.airframeName}
                    </span>
                    {' · '}
                    <span className="font-mono text-[13px]">{f.componentSnapshotJson.batteryCode}</span>
                    {` · ${f.voltagePreTakeoff.toFixed(2)} V`}
                  </p>
                  <Link to={`/flights/${f.id}`} className={buttonClass('primary')}>
                    Complete
                  </Link>
                </div>
              </Tile>
            ))}
          </div>
        </section>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <FilterScroller>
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
        </FilterScroller>
        <div className="w-full sm:w-45">
          <Selector
            label="Filter divisi"
            isLabelHidden
            placement="below"
            width="100%"
            options={[
              { value: 'all', label: 'Semua Divisi' },
              ...(bootQ.data?.divisions ?? []).filter((d) => d.isActive).map((d) => ({ value: d.id, label: d.name })),
            ]}
            value={divisionFilter || 'all'}
            onChange={(v) => setDivisionFilter(!v || v === 'all' ? '' : v)}
          />
        </div>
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
        empty={
          flightsQ.isError
            ? {
                title: 'Flight log gagal dimuat',
                description: 'Periksa koneksi ke server, lalu coba lagi.',
                action: (
                  <Button variant="ghost" onClick={() => void flightsQ.refetch()}>
                    Coba Lagi
                  </Button>
                ),
              }
            : {
                title: 'Belum ada flight log',
                description: 'Mulai sesi Pre-Flight pertama untuk mencatat checklist, baterai, dan hasil terbang.',
                action: (
                  <Link
                    to="/flights/preflight"
                    className={buttonClass('primary')}
                  >
                    Start Pre-Flight
                  </Link>
                ),
              }
        }
        rows={items.map((f) => {
          const sourceEl =
            f.status === 'IN_FLIGHT' ? (
              <EnumChip status="IN_FLIGHT" />
            ) : (
              <span className="text-sm whitespace-nowrap text-body">
                {f.dataSource === 'MANUAL' ? 'Manual' : `Log ${f.dataSource.replace('_PARSED', '')}`}
                {f.manualOverrideFields.length > 0 && ', dikoreksi'}
              </span>
            );
          const droppingEl =
            f.droppingResult === 'NONE' ? (
              <span className="text-muted">-</span>
            ) : (
              <EnumChip status={f.droppingResult} />
            );

          return {
            id: f.id,
            cells: [
              <Link key="c" to={`/flights/${f.id}`} className="inline-flex min-h-11 items-center font-mono text-sm font-semibold whitespace-nowrap text-navy hover:underline">
                {f.flightCode}
              </Link>,
              <div key="m" className="min-w-0">
                <div className="font-medium text-ink">{f.missionTitle}</div>
                <div className="text-[13px] text-muted tabular-nums">{formatIndonesianDate(f.flightDate)}</div>
              </div>,
              <div key="h" className="font-mono text-xs text-body">
                <div>{f.componentSnapshotJson.airframeRegCode ?? f.componentSnapshotJson.airframeName}</div>
                <div className="text-muted">{f.componentSnapshotJson.batteryCode}</div>
              </div>,
              <span key="a" className="font-medium whitespace-nowrap tabular-nums">{formatDurationMmSs(f.timeOnAirSec)}</span>,
              <span key="r" className="font-medium whitespace-nowrap tabular-nums">
                {f.maxRangeM !== null ? `${(f.maxRangeM / 1000).toFixed(2)} km` : '-'}
              </span>,
              <span key="mah" className="font-medium whitespace-nowrap tabular-nums">{f.powerConsumedMah ?? '-'}</span>,
              sourceEl,
              droppingEl,
            ],
            mobileCard: (
              <Link to={`/flights/${f.id}`} className="block space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-sm font-semibold text-navy">{f.flightCode}</span>
                  <div className="flex items-center gap-2">
                    {sourceEl}
                    {f.droppingResult !== 'NONE' && <EnumChip status={f.droppingResult} />}
                  </div>
                </div>
                <div>
                  <div className="font-display text-base leading-snug font-semibold text-hangar">{f.missionTitle}</div>
                  <div className="mt-0.5 text-[13px] leading-5 text-muted tabular-nums">
                    {formatIndonesianDate(f.flightDate)} ·{' '}
                    {f.componentSnapshotJson.airframeRegCode ?? f.componentSnapshotJson.airframeName} ·{' '}
                    {f.componentSnapshotJson.batteryCode}
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-2 rounded-field bg-paper px-4 py-3">
                  <div>
                    <div className="text-[13px] text-muted">Air</div>
                    <div className="font-semibold text-ink tabular-nums">
                      {formatDurationMmSs(f.timeOnAirSec)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[13px] text-muted">Range</div>
                    <div className="font-semibold text-ink tabular-nums">
                      {f.maxRangeM !== null ? `${(f.maxRangeM / 1000).toFixed(2)} km` : '-'}
                    </div>
                  </div>
                  <div>
                    <div className="text-[13px] text-muted">mAh</div>
                    <div className="font-semibold text-ink tabular-nums">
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
