import { useState, type ReactNode } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { formatDurationMmSs, formatIndonesianDate } from '@espyro/shared';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { List, ListItem } from '@astryxdesign/core/List';
import { Selector } from '@astryxdesign/core/Selector';
import { Link } from 'react-router';
import { ArrowUpRight, PlaneTakeoff, Plus } from 'lucide-react';
import { Star } from '../../components/ui/AviationMotifs';
import { buttonClass } from '../../components/ui/Button';
import { Skeleton } from '../../components/ui/Feedback';
import { Loading, SkeletonRows } from '../../components/ui/Skeletons';
import { EnumChip, StatusChip } from '../../components/ui/StatusChip';
import { Tile } from '../../components/ui/Tile';
import { apiRequest } from '../../lib/api';
import { useBootstrap } from '../../offline/useBootstrap';
import { useAuth } from '../auth/AuthContext';

interface BatteryAlertItem {
  id: string;
  packCode: string;
  chargeState: string;
  healthStatus: string;
  totalCycles: number;
  storageOverdue: boolean;
}

interface DashboardResponse {
  kpis: {
    totalFlights: number;
    cumulativeTimeOnAirSec: number;
    maxRangeM: number;
    verifiedNotesCount: number;
  };
  batteryAlerts: {
    needsCharge: BatteryAlertItem[];
    storageOverdue: BatteryAlertItem[];
    needsCheck: BatteryAlertItem[];
  };
  recentFlights: {
    id: string;
    flightCode: string;
    missionTitle: string;
    flightDate: string;
    status: string;
    timeOnAirSec: number | null;
    maxRangeM: number | null;
    droppingResult: string;
    componentSnapshotJson: { airframeRegCode?: string; airframeName: string };
  }[];
  recentNotes: {
    id: string;
    title: string;
    status: string;
    version: number;
    divisionName: string;
    lastEditorName: string;
    updatedAt: string;
  }[];
  reviewQueue: {
    id: string;
    title: string;
    status: string;
    version: number;
    divisionName: string;
    lastEditorName: string;
    updatedAt: string;
  }[];
}

export function DashboardPage() {
  const { user } = useAuth();
  const bootQ = useBootstrap();
  const canReview = user?.role !== 'MEMBER';
  const fleetMissing = bootQ.data && (bootQ.data.airframes.length === 0 || bootQ.data.batteries.length === 0);
  const [divisionId, setDivisionId] = useState('');

  const dashQ = useQuery({
    queryKey: ['dashboard', divisionId],
    placeholderData: keepPreviousData,
    queryFn: () =>
      apiRequest<DashboardResponse>(`/dashboard${divisionId ? `?divisionId=${encodeURIComponent(divisionId)}` : ''}`),
  });

  const data = dashQ.data;
  const alerts = data?.batteryAlerts;
  const activeFlights = (data?.recentFlights ?? []).filter((f) => f.status === 'IN_FLIGHT');

  const priorityBatteries: { id: string; packCode: string; reason: string; cycles: number }[] = [];
  const seen = new Set<string>();
  for (const b of alerts?.storageOverdue ?? []) {
    if (!seen.has(b.id)) {
      seen.add(b.id);
      priorityBatteries.push({ id: b.id, packCode: b.packCode, reason: 'Charged >72h', cycles: b.totalCycles });
    }
  }
  for (const b of alerts?.needsCharge ?? []) {
    if (!seen.has(b.id)) {
      seen.add(b.id);
      priorityBatteries.push({ id: b.id, packCode: b.packCode, reason: 'Needs Charge', cycles: b.totalCycles });
    }
  }
  for (const b of alerts?.needsCheck ?? []) {
    if (!seen.has(b.id)) {
      seen.add(b.id);
      priorityBatteries.push({ id: b.id, packCode: b.packCode, reason: 'Needs Check', cycles: b.totalCycles });
    }
  }
  const hasPriorityItems = activeFlights.length > 0 || priorityBatteries.length > 0;

  const kpi = data?.kpis;
  // Skips a shortened first word such as "Moh."
  const firstName = user?.fullName.split(/\s+/).find((w) => w && !w.endsWith('.')) ?? user?.username;
  // Oldest first, so the bars read left to right like a calendar
  const flown = (data?.recentFlights ?? []).filter((f) => (f.timeOnAirSec ?? 0) > 0).reverse();
  const summary = [
    activeFlights.length > 0 && `${activeFlights.length} penerbangan menunggu post-flight`,
    priorityBatteries.length > 0 && `${priorityBatteries.length} baterai perlu dicek`,
    canReview && (data?.reviewQueue.length ?? 0) > 0 && `${data!.reviewQueue.length} catatan menunggu review`,
  ].filter(Boolean);
  const bone = <Skeleton className="skeleton-dark h-9 w-24" />;
  const divisionOptions = [
    { value: 'all', label: 'Semua Divisi' },
    ...(bootQ.data?.divisions ?? []).filter((d) => d.isActive).map((d) => ({ value: d.id, label: d.name })),
  ];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 lg:grid-cols-12">
        {/* The one yellow tile of the app's first screen: who, what needs doing, and the main action */}
        <section className="relative isolate flex flex-col justify-between gap-6 overflow-hidden rounded-tile bg-signal p-6 text-ink sm:col-span-3 sm:min-h-[260px] sm:gap-8 sm:p-8 lg:col-span-8">
          <Star size={132} className="absolute -top-8 -right-8 -z-10 text-signal-hover sm:-top-6 sm:right-6 sm:size-40" />
          <div className="max-w-[30rem] pr-10 sm:pr-0">
            <h1 className="font-display text-[32px] leading-[1.05] font-semibold tracking-[-0.04em] text-balance sm:text-[44px]">
              Halo, {firstName}
            </h1>
            <p className="mt-3 text-[15px] leading-relaxed font-medium text-pretty">
              {data
                ? summary.length > 0
                  ? `Hari ini ada ${new Intl.ListFormat('id').format(summary as string[])}.`
                  : 'Semua beres. Tidak ada baterai atau catatan yang menunggu.'
                : 'Prioritas terbang, status baterai, dan catatan riset terbaru.'}
            </p>
          </div>
          {/* Phones: three controls of one width, stacked */}
          <div className="grid gap-2 sm:flex sm:items-center">
            <Link to="/flights/preflight" className={buttonClass('secondary')}>
              <PlaneTakeoff className="h-4 w-4" strokeWidth={1.8} aria-hidden="true" />
              Start Pre-Flight
            </Link>
            <Link to="/knowledge/notes/new" className={buttonClass('ghost')}>
              <Plus className="h-4 w-4" strokeWidth={1.8} aria-hidden="true" />
              New Note
            </Link>
            <span className="sm:ml-auto sm:w-45">
              <Selector
                label="Filter divisi"
                isLabelHidden
                placement="below"
                width="100%"
                options={divisionOptions}
                value={divisionId || 'all'}
                onChange={(v) => setDivisionId(!v || v === 'all' ? '' : v)}
              />
            </span>
          </div>
        </section>

        {dashQ.isError && !data ? null : (
          <>
            <Tile
              tone="hangar"
              contours
              label="Total waktu terbang"
              figure={dashQ.isLoading ? bone : formatDurationMmSs(kpi?.cumulativeTimeOnAirSec ?? 0)}
              unit={dashQ.isLoading ? undefined : 'mm:ss'}
              className="min-h-44 sm:col-span-3 lg:col-span-4 lg:min-h-[260px]"
              large
            >
              {flown.length > 1 && <FlightBars flights={flown} />}
            </Tile>
            <Tile
              tone="surface"
              to="/flights"
              label="Penerbangan selesai"
              figure={dashQ.isLoading ? bone : kpi?.totalFlights ?? 0}
              className="lg:col-span-4 lg:min-h-40"
            />
            <Tile
              tone="surface"
              label="Jarak terjauh"
              figure={dashQ.isLoading ? <Skeleton className="h-9 w-24" /> : ((kpi?.maxRangeM ?? 0) / 1000).toFixed(2)}
              unit={dashQ.isLoading ? undefined : 'km'}
              className="lg:col-span-4 lg:min-h-40"
            />
            <Tile
              tone="surface"
              to="/knowledge"
              label="Catatan terverifikasi"
              figure={dashQ.isLoading ? <Skeleton className="h-9 w-24" /> : kpi?.verifiedNotesCount ?? 0}
              className="lg:col-span-4 lg:min-h-40"
            />
          </>
        )}
      </div>

      {dashQ.isError && !data ? (
        <Card>
          <EmptyState
            title="Dashboard gagal dimuat"
            description="Periksa koneksi ke server, lalu coba lagi."
            actions={<Button label="Coba Lagi" onClick={() => void dashQ.refetch()} />}
          />
        </Card>
      ) : (
        <>
          <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-12">
            <div className="min-w-0 space-y-4 lg:col-span-7">
              <Panel title="Perlu Perhatian" href="/batteries" linkLabel="Kelola Baterai" loading={dashQ.isLoading}>
                {!hasPriorityItems ? (
                  <Empty>Tidak ada sesi terbang aktif atau peringatan baterai hari ini.</Empty>
                ) : (
                  <List hasDividers density="spacious">
                    {activeFlights.map((f) => (
                      <ListItem
                        key={f.id}
                        href={`/flights/${f.id}`}
                        label={<span className="block leading-snug">{f.missionTitle}</span>}
                        description={<span className="block">{`${f.flightCode} · menunggu input post-flight · ${f.componentSnapshotJson.airframeRegCode ?? f.componentSnapshotJson.airframeName}`}</span>}
                        endContent={<EnumChip status="IN_FLIGHT" />}
                      />
                    ))}
                    {priorityBatteries.map((b) => (
                      <ListItem
                        key={b.id}
                        href={`/batteries/${b.id}/quick-log`}
                        label={<span className="font-mono font-semibold">{b.packCode}</span>}
                        description={`${b.cycles} siklus tercatat · buka Quick Log`}
                        endContent={<StatusChip tone="warn">{b.reason}</StatusChip>}
                      />
                    ))}
                  </List>
                )}
              </Panel>

              <Panel title="Penerbangan Terakhir" href="/flights" linkLabel="Semua penerbangan" loading={dashQ.isLoading}>
                {(data?.recentFlights ?? []).length === 0 ? (
                  <Empty>
                    {fleetMissing
                      ? 'Belum ada penerbangan. Leader perlu mendaftarkan airframe di Settings dan pack di Batteries dulu.'
                      : 'Belum ada penerbangan. Mulai dari Start Pre-Flight.'}
                  </Empty>
                ) : (
                  <List hasDividers density="spacious">
                    {data!.recentFlights.map((f) => (
                      <ListItem
                        key={f.id}
                        href={`/flights/${f.id}`}
                        label={<span className="block leading-snug">{f.missionTitle}</span>}
                        description={<span className="block tabular-nums">{`${f.flightCode} · ${f.componentSnapshotJson.airframeRegCode ?? f.componentSnapshotJson.airframeName} · ${formatIndonesianDate(f.flightDate)}${f.maxRangeM !== null ? ` · ${(f.maxRangeM / 1000).toFixed(2)} km` : ''}`}</span>}
                        endContent={
                          f.status === 'IN_FLIGHT' ? (
                            <EnumChip status="IN_FLIGHT" />
                          ) : (
                            <span className="text-base font-semibold text-ink tabular-nums">{formatDurationMmSs(f.timeOnAirSec)}</span>
                          )
                        }
                      />
                    ))}
                  </List>
                )}
              </Panel>
            </div>

            <aside aria-label="Catatan riset" className="min-w-0 space-y-4 lg:col-span-5">
              {canReview && (
                <Panel
                  title={data ? `Menunggu Review (${data.reviewQueue.length})` : 'Menunggu Review'}
                  href="/knowledge"
                  linkLabel="Buka Knowledge"
                  loading={dashQ.isLoading}
                >
                  <NoteList hideStatus notes={(data?.reviewQueue ?? []).slice(0, 4)} empty="Tidak ada catatan menunggu validasi." />
                </Panel>
              )}
              <Panel title="Catatan Terbaru" href="/knowledge" linkLabel="Semua catatan" loading={dashQ.isLoading}>
                <NoteList notes={(data?.recentNotes ?? []).slice(0, 4)} empty="Belum ada catatan riset." />
              </Panel>
            </aside>
          </div>
        </>
      )}
    </div>
  );
}

function Panel({
  title,
  href,
  linkLabel,
  loading,
  children,
}: {
  title: string;
  href: string;
  linkLabel: string;
  loading: boolean;
  children: ReactNode;
}) {
  return (
    <section className="panel p-3">
      <div className="flex items-center justify-between gap-3 pl-3">
        <h2 className="font-display text-lg font-semibold tracking-[-0.02em] text-hangar">{title}</h2>
        <Link
          to={href}
          aria-label={linkLabel}
          title={linkLabel}
          className="key grid size-11 shrink-0 place-items-center rounded-full bg-strip text-navy hover:bg-hangar hover:text-surface"
        >
          <ArrowUpRight className="h-5 w-5" strokeWidth={1.8} aria-hidden="true" />
        </Link>
      </div>
      {loading ? (
        <Loading>
          <SkeletonRows />
        </Loading>
      ) : (
        <div className="content-enter mt-1">{children}</div>
      )}
    </section>
  );
}

// Answers "how long were the last flights?". Each bar is a trail climbing from the runway line. The star and
// the time mark the longest one, and move to any bar under the pointer or focus.
function FlightBars({ flights }: { flights: DashboardResponse['recentFlights'] }) {
  const longest = flights.reduce((a, b) => ((b.timeOnAirSec ?? 0) > (a.timeOnAirSec ?? 0) ? b : a));
  return (
    <figure className="m-0 mt-2">
      <ul className="flight-bars flex h-32 items-end border-b border-haze/40 pt-11">
        {flights.map((f) => (
          <li key={f.id} className="h-full flex-1">
            <Link
              to={`/flights/${f.id}`}
              title={`${f.flightCode}: ${formatDurationMmSs(f.timeOnAirSec)}`}
              aria-label={`${f.flightCode}, ${formatDurationMmSs(f.timeOnAirSec)}`}
              data-longest={f === longest || undefined}
              className="group flex h-full items-end justify-center rounded-mark focus-visible:outline-signal"
            >
              <span
                className="relative w-3/5 max-w-10"
                style={{ height: `${Math.max(12, ((f.timeOnAirSec ?? 0) / (longest.timeOnAirSec ?? 1)) * 100)}%` }}
              >
                <span className="flight-trail block h-full rounded-t-mark bg-linear-to-t from-navy to-haze transition-colors duration-150 group-hover:to-signal group-focus-visible:to-signal" />
                <span className="flight-mark absolute bottom-full left-1/2 flex -translate-x-1/2 flex-col items-center gap-1 pb-1.5 text-[13px] leading-none font-semibold tabular-nums">
                  {formatDurationMmSs(f.timeOnAirSec)}
                  <Star size={16} className="text-signal" />
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <figcaption className="mt-3 text-[13px] text-haze">Lama terbang, {flights.length} penerbangan terakhir</figcaption>
    </figure>
  );
}

function Empty({ children }: { children: ReactNode }) {
  return <p className="px-3 py-3 text-sm text-muted">{children}</p>;
}

function NoteList({
  notes,
  empty,
  hideStatus = false,
}: {
  notes: DashboardResponse['recentNotes'];
  empty: string;
  hideStatus?: boolean;
}) {
  if (notes.length === 0) return <Empty>{empty}</Empty>;
  return (
    <List hasDividers density="spacious">
      {notes.map((n) => (
        <ListItem
          key={n.id}
          href={`/knowledge/notes/${n.id}`}
          label={<span className="block leading-snug">{n.title}</span>}
          description={
            <span className="mt-1.5 flex flex-wrap items-center justify-between gap-2">
              <span className="tabular-nums">
                {n.divisionName} · {formatIndonesianDate(n.updatedAt)}
              </span>
              {!hideStatus && <EnumChip status={n.status} />}
            </span>
          }
        />
      ))}
    </List>
  );
}
