import { useState } from 'react';
import { Link } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { formatDurationMmSs, formatIndonesianDate } from '@espyro/shared';
import { CheckCircle2, Clock, PlaneTakeoff, Plus, Radar, ShieldCheck } from 'lucide-react';
import { PageHeader, Star } from '../../components/ui/AviationMotifs';
import { Skeleton } from '../../components/ui/Feedback';
import { Instrument } from '../../components/ui/Instrument';
import { StatusChip } from '../../components/ui/StatusChip';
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

function noteStatusLabel(status: string): string {
  if (status === 'VERIFIED') return 'Verified';
  if (status === 'NEEDS_REVIEW') return 'Needs Review';
  if (status === 'IN_PROGRESS') return 'In Progress';
  return 'Draft';
}

export function DashboardPage() {
  const { user } = useAuth();
  const isLeader = user?.role === 'LEADER';
  const [divisionId, setDivisionId] = useState('');
  const bootQ = useBootstrap();

  const dashQ = useQuery({
    queryKey: ['dashboard', divisionId],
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

  return (
    <div className="space-y-6">
      <PageHeader
        code="GCS / OPERATIONS HOME"
        title="Operations Home"
        description="Prioritas terbang hari ini, status baterai, dan catatan riset terbaru."
        actions={
          <>
            <select
              id="dash-division"
              aria-label="Filter divisi"
              value={divisionId}
              onChange={(e) => setDivisionId(e.target.value)}
              className="min-h-11 rounded-[2px] border border-chart bg-surface px-3 text-sm text-ink transition-colors duration-150 hover:border-navy focus-visible:border-navy"
            >
              <option value="">Semua Divisi</option>
              {(bootQ.data?.divisions ?? []).map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
            <Link
              to="/knowledge/notes/new"
              className="inline-flex min-h-11 items-center gap-1.5 rounded-[3px] border border-chart bg-surface px-3.5 font-sans text-sm font-semibold whitespace-nowrap text-navy transition-colors duration-150 hover:border-navy hover:bg-paper"
            >
              <Plus className="h-4 w-4 shrink-0" strokeWidth={1.6} aria-hidden="true" />
              <span>New Note</span>
            </Link>
            <Link
              to="/flights/preflight"
              className="inline-flex min-h-11 items-center gap-2 rounded-[3px] border border-[#d4b000] bg-signal px-4 font-sans text-sm font-semibold whitespace-nowrap text-ink transition-colors duration-150 hover:border-hangar hover:bg-signal-hover"
            >
              <PlaneTakeoff className="h-4 w-4 shrink-0" strokeWidth={1.6} aria-hidden="true" />
              <span>Start Pre-Flight</span>
            </Link>
          </>
        }
      />

      {/* Dark Hangar 4-Channel Telemetry Strip (synced from espyro-website-main) */}
      <section
        aria-label="Season telemetry summary"
        className="grid grid-cols-2 gap-px border border-[#294666] bg-[#294666] lg:grid-cols-4"
      >
        <Instrument
          dark
          channel="CH 01"
          label="FLIGHTS"
          value={dashQ.isLoading ? '-' : (data?.kpis.totalFlights ?? 0)}
          meta="Total completed"
          fillPct={48}
          icon={<PlaneTakeoff className="h-3.5 w-3.5" strokeWidth={1.6} aria-hidden="true" />}
        />
        <Instrument
          dark
          channel="CH 02"
          label="AIR TIME"
          value={dashQ.isLoading ? '-' : formatDurationMmSs(data?.kpis.cumulativeTimeOnAirSec ?? 0)}
          unit="mm:ss"
          meta="Kumulatif efektif"
          fillPct={59}
          icon={<Clock className="h-3.5 w-3.5" strokeWidth={1.6} aria-hidden="true" />}
        />
        <Instrument
          dark
          channel="CH 03"
          label="MAX RANGE"
          value={dashQ.isLoading ? '-' : ((data?.kpis.maxRangeM ?? 0) / 1000).toFixed(2)}
          unit="km"
          meta="Rekor dari Home"
          fillPct={72}
          icon={<Radar className="h-3.5 w-3.5" strokeWidth={1.6} aria-hidden="true" />}
        />
        <Instrument
          dark
          channel="CH 04"
          label="VERIFIED"
          value={dashQ.isLoading ? '-' : (data?.kpis.verifiedNotesCount ?? 0)}
          meta="Catatan resmi tim"
          fillPct={82}
          icon={<ShieldCheck className="h-3.5 w-3.5" strokeWidth={1.6} aria-hidden="true" />}
        />
      </section>

      {/* Asymmetric 8/4 Operations Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Primary Column (8 cols) */}
        <div className="space-y-6 lg:col-span-8">
          <section className="border border-chart bg-surface">
            <div className="flex items-center justify-between gap-2 border-b border-chart bg-strip px-4 py-2.5">
              <h2 className="flex items-center gap-2 font-mono text-xs font-medium tracking-[0.1em] text-navy uppercase">
                <Star size={10} />
                <span>Perlu Perhatian</span>
              </h2>
              <Link
                to="/batteries"
                className="font-sans text-xs font-semibold whitespace-nowrap text-navy hover:underline"
              >
                Kelola Baterai
              </Link>
            </div>

            {dashQ.isLoading ? (
              <div className="p-4">
                <Skeleton className="h-16 w-full" />
              </div>
            ) : !hasPriorityItems ? (
              <div className="flex items-center gap-2.5 px-4 py-4 text-sm text-body">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#13653f]" strokeWidth={1.6} aria-hidden="true" />
                <span>Tidak ada sesi terbang aktif atau peringatan baterai hari ini.</span>
              </div>
            ) : (
              <div className="divide-y divide-chart">
                {activeFlights.map((f) => (
                  <Link
                    key={f.id}
                    to={`/flights/${f.id}`}
                    className="flex min-h-14 items-center justify-between gap-3 px-4 py-3 transition-colors duration-150 hover:bg-paper"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-sm font-semibold text-ink">
                        <span className="mr-2 font-mono text-xs font-semibold text-navy">{f.flightCode}</span>
                        {f.missionTitle}
                      </div>
                      <div className="truncate text-xs text-muted">
                        Menunggu input post-flight ·{' '}
                        {f.componentSnapshotJson.airframeRegCode ?? f.componentSnapshotJson.airframeName}
                      </div>
                    </div>
                    <StatusChip tone="warn" dot>
                      In Flight
                    </StatusChip>
                  </Link>
                ))}

                {priorityBatteries.map((b) => (
                  <Link
                    key={b.id}
                    to={`/batteries/${b.id}/quick-log`}
                    className="flex min-h-14 items-center justify-between gap-3 px-4 py-3 transition-colors duration-150 hover:bg-paper"
                  >
                    <div className="min-w-0">
                      <div className="truncate font-mono text-sm font-semibold text-ink">{b.packCode}</div>
                      <div className="truncate text-xs text-muted tabular-nums">
                        {b.cycles} siklus tercatat · klik untuk Quick Log
                      </div>
                    </div>
                    <StatusChip tone="warn">{b.reason}</StatusChip>
                  </Link>
                ))}
              </div>
            )}
          </section>

          <section className="border border-chart bg-surface">
            <div className="flex items-center justify-between gap-2 border-b border-chart bg-strip px-4 py-2.5">
              <h2 className="flex items-center gap-2 font-mono text-xs font-medium tracking-[0.1em] text-navy uppercase">
                <Star size={10} />
                <span>Flight Log / Recent</span>
              </h2>
              <Link to="/flights" className="font-sans text-xs font-semibold whitespace-nowrap text-navy hover:underline">
                Lihat Semua
              </Link>
            </div>
            <div className="divide-y divide-chart">
              {dashQ.isLoading ? (
                <div className="p-4">
                  <Skeleton className="h-14 w-full" />
                </div>
              ) : (data?.recentFlights ?? []).length === 0 ? (
                <p className="p-4 text-sm text-muted">Belum ada catatan penerbangan.</p>
              ) : (
                data!.recentFlights.map((f) => (
                  <Link
                    key={f.id}
                    to={`/flights/${f.id}`}
                    className="flex min-h-14 items-center justify-between gap-3 px-4 py-3 transition-colors duration-150 hover:bg-paper"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium text-ink">
                        <span className="mr-2 font-mono text-xs font-semibold text-navy">{f.flightCode}</span>
                        {f.missionTitle}
                      </div>
                      <div className="truncate text-xs text-muted tabular-nums">
                        {f.componentSnapshotJson.airframeRegCode ?? f.componentSnapshotJson.airframeName} ·{' '}
                        {formatIndonesianDate(f.flightDate)}
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      {f.maxRangeM !== null && (
                        <span className="hidden font-mono text-xs text-muted tabular-nums sm:inline">
                          {(f.maxRangeM / 1000).toFixed(2)} km
                        </span>
                      )}
                      <StatusChip tone={f.status === 'IN_FLIGHT' ? 'warn' : 'ready'} dot={f.status === 'IN_FLIGHT'}>
                        {f.status === 'IN_FLIGHT' ? 'In Flight' : formatDurationMmSs(f.timeOnAirSec)}
                      </StatusChip>
                    </div>
                  </Link>
                ))
              )}
            </div>
          </section>
        </div>

        {/* Secondary Column (4 cols) */}
        <div className="space-y-6 lg:col-span-4">
          {isLeader && (
            <section className="border border-chart bg-surface">
              <div className="flex items-center justify-between gap-2 border-b border-chart bg-strip px-4 py-2.5">
                <h2 className="flex items-center gap-2 font-mono text-xs font-medium tracking-[0.1em] text-navy uppercase">
                  <Star size={10} />
                  <span>Review Queue ({data?.reviewQueue.length ?? 0})</span>
                </h2>
              </div>
              {(data?.reviewQueue ?? []).length === 0 ? (
                <div className="px-4 py-4 text-sm text-muted">
                  Tidak ada catatan menunggu validasi.
                </div>
              ) : (
                <div className="divide-y divide-chart">
                  {data!.reviewQueue.map((n) => (
                    <Link
                      key={n.id}
                      to={`/knowledge/notes/${n.id}`}
                      className="block space-y-1.5 px-4 py-3 transition-colors duration-150 hover:bg-paper"
                    >
                      <div className="text-sm font-semibold leading-snug text-ink">{n.title}</div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-xs text-muted">
                          {n.divisionName} · {formatIndonesianDate(n.updatedAt)}
                        </span>
                        <StatusChip tone={n.status === 'NEEDS_REVIEW' ? 'warn' : 'neutral'}>
                          {noteStatusLabel(n.status)}
                        </StatusChip>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </section>
          )}

          <section className="border border-chart bg-surface">
            <div className="flex items-center justify-between gap-2 border-b border-chart bg-strip px-4 py-2.5">
              <h2 className="flex items-center gap-2 font-mono text-xs font-medium tracking-[0.1em] text-navy uppercase">
                <Star size={10} />
                <span>Knowledge / Recent</span>
              </h2>
              <Link to="/knowledge" className="font-sans text-xs font-semibold whitespace-nowrap text-navy hover:underline">
                Lihat Semua
              </Link>
            </div>
            <div className="divide-y divide-chart">
              {dashQ.isLoading ? (
                <div className="p-4">
                  <Skeleton className="h-14 w-full" />
                </div>
              ) : (data?.recentNotes ?? []).length === 0 ? (
                <p className="p-4 text-sm text-muted">Belum ada catatan riset.</p>
              ) : (
                data!.recentNotes.map((n) => (
                  <Link
                    key={n.id}
                    to={`/knowledge/notes/${n.id}`}
                    className="block space-y-1.5 px-4 py-3 transition-colors duration-150 hover:bg-paper"
                  >
                    <div className="text-sm font-medium leading-snug text-ink">{n.title}</div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-xs text-muted tabular-nums">
                        {n.divisionName} · {formatIndonesianDate(n.updatedAt)}
                      </span>
                      <StatusChip
                        tone={n.status === 'VERIFIED' ? 'ready' : n.status === 'NEEDS_REVIEW' ? 'warn' : n.status === 'IN_PROGRESS' ? 'navy' : 'neutral'}
                      >
                        {noteStatusLabel(n.status)}
                      </StatusChip>
                    </div>
                  </Link>
                ))
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
