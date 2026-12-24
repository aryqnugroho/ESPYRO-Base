import { useState, type ReactNode } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { formatDurationMmSs, formatIndonesianDate } from '@espyro/shared';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { Heading } from '@astryxdesign/core/Heading';
import { Link } from '@astryxdesign/core/Link';
import { List, ListItem } from '@astryxdesign/core/List';
import { Selector } from '@astryxdesign/core/Selector';
import { PlaneTakeoff, Plus } from 'lucide-react';
import { PageHeader } from '../../components/ui/AviationMotifs';
import { Skeleton } from '../../components/ui/Feedback';
import { Loading, SkeletonRows } from '../../components/ui/Skeletons';
import { EnumChip, StatusChip } from '../../components/ui/StatusChip';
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
  const stats = [
    { label: 'Penerbangan selesai', value: String(kpi?.totalFlights ?? 0) },
    { label: 'Total waktu terbang', value: formatDurationMmSs(kpi?.cumulativeTimeOnAirSec ?? 0), unit: 'mm:ss' },
    { label: 'Jarak terjauh', value: ((kpi?.maxRangeM ?? 0) / 1000).toFixed(2), unit: 'km' },
    { label: 'Catatan terverifikasi', value: String(kpi?.verifiedNotesCount ?? 0) },
  ];
  const divisionOptions = [
    { value: 'all', label: 'Semua Divisi' },
    ...(bootQ.data?.divisions ?? []).filter((d) => d.isActive).map((d) => ({ value: d.id, label: d.name })),
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Operations Home"
        description="Prioritas terbang hari ini, status baterai, dan catatan riset terbaru."
        actions={
          <>
            <Selector
              label="Filter divisi"
              isLabelHidden
              width={180}
              options={divisionOptions}
              value={divisionId || 'all'}
              onChange={(v) => setDivisionId(!v || v === 'all' ? '' : v)}
            />
            <Button
              label="New Note"
              href="/knowledge/notes/new"
              icon={<Plus className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />}
            />
            <Button
              label="Start Pre-Flight"
              variant="primary"
              href="/flights/preflight"
              icon={<PlaneTakeoff className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />}
            />
          </>
        }
      />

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
          {/* Dark hangar scorecard: the one signature block of the page (DESIGN.md) */}
          <section
            aria-label="Ringkasan musim"
            className="grid grid-cols-2 gap-px overflow-hidden rounded-[3px] border border-hangar bg-navy shadow-raised lg:grid-cols-4"
          >
            {stats.map((stat) => (
              <div key={stat.label} className="min-w-0 bg-hangar px-4 py-4 sm:px-5">
                <div className="text-sm text-haze">{stat.label}</div>
                <div className="mt-1 font-mono text-[28px] leading-10 font-medium text-white tabular-nums sm:text-[32px]">
                  {dashQ.isLoading ? <Skeleton className="skeleton-dark my-1.5 h-7 w-14" /> : stat.value}
                  {stat.unit && !dashQ.isLoading && <span className="ml-1.5 text-xs text-haze">{stat.unit}</span>}
                </div>
              </div>
            ))}
          </section>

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
                            <span className="font-mono text-sm font-semibold text-ink tabular-nums">{formatDurationMmSs(f.timeOnAirSec)}</span>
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
    <Card padding={2}>
      <div className="flex items-center justify-between gap-3 px-3">
        <Heading level={3} accessibilityLevel={2}>
          {title}
        </Heading>
        <Link href={href} className="inline-flex min-h-11 shrink-0 items-center text-sm font-semibold">
          {linkLabel}
        </Link>
      </div>
      {loading ? (
        <Loading>
          <SkeletonRows />
        </Loading>
      ) : (
        <div className="content-enter">{children}</div>
      )}
    </Card>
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
