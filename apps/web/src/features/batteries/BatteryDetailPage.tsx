import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { enumLabel, formatIndonesianDate } from '@espyro/shared';
import { Archive, Printer } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { BRAND_ASSETS } from '../../config/brandAssets';
import { PageHeader } from '../../components/ui/AviationMotifs';
import { Button } from '../../components/ui/Button';
import { ConfirmDialog, type ConfirmRequest } from '../../components/ui/ConfirmDialog';
import { DataPlate } from '../../components/ui/DataPlate';
import { Banner } from '../../components/ui/Feedback';
import { DetailSkeleton } from '../../components/ui/Skeletons';
import { Input, Select } from '../../components/ui/Input';
import { Logbook } from '../../components/ui/Logbook';
import { PageBreadcrumb } from '../../components/ui/PageBreadcrumb';
import { EnumChip, StatusChip } from '../../components/ui/StatusChip';
import { Tile } from '../../components/ui/Tile';
import { ApiError, apiRequest } from '../../lib/api';
import { enqueueOutbox, isNetworkFailure } from '../../offline/syncEngine';
import { useAuth } from '../auth/AuthContext';
import type { BatteryItem } from './BatteriesPage';
import { BatteryTrendChart, type TrendPoint } from './BatteryTrendChart';

interface TimelineEntry {
  id: string;
  actionType: string;
  cycleIncrement: number;
  voltageEnd: number | null;
  irMohmJson: number[] | null;
  avgIrMohm: number | null;
  rechargedMah: number | null;
  notes: string;
  createdAt: string;
  loggedByName: string;
  flightLogId: string | null;
  flightCode: string | null;
  missionTitle: string | null;
}

function parseNumberList(raw: string): number[] | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const nums = trimmed
    .split(',')
    .map((s) => Number(s.trim()))
    .filter((n) => Number.isFinite(n) && n >= 0);
  return nums.length > 0 ? nums : null;
}

export function BatteryDetailPage() {
  const { id = '' } = useParams();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { user } = useAuth();
  const isLeader = user?.role === 'LEADER';
  const qc = useQueryClient();
  const quickLogRef = useRef<HTMLElement | null>(null);

  const [actionType, setActionType] = useState<'CHARGE_FULL' | 'STORAGE_CHARGE' | 'DISCHARGE_BENCH' | 'INSPECTION'>('CHARGE_FULL');
  const [voltageEnd, setVoltageEnd] = useState('');
  const [rechargedMah, setRechargedMah] = useState('');
  const [cellVoltagesRaw, setCellVoltagesRaw] = useState('');
  const [irRaw, setIrRaw] = useState('');
  const [notes, setNotes] = useState('');
  const [manualCycle, setManualCycle] = useState(false);
  const [clientUuid, setClientUuid] = useState(() => crypto.randomUUID());
  const [confirm, setConfirm] = useState<ConfirmRequest | null>(null);
  const [feedback, setFeedback] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);

  const detailQ = useQuery({
    queryKey: ['battery', id],
    queryFn: () =>
      apiRequest<{ battery: BatteryItem; timeline: TimelineEntry[]; irTrend: TrendPoint[] }>(`/batteries/${id}`),
    enabled: Boolean(id),
  });

  useEffect(() => {
    if (pathname.endsWith('/quick-log')) {
      quickLogRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [pathname, detailQ.data]);

  const submitLog = useMutation({
    mutationFn: async () => {
      const payload = {
        clientUuid,
        actionType,
        manualCycle,
        voltageEnd: voltageEnd ? Number(voltageEnd) : null,
        rechargedMah: rechargedMah ? Number(rechargedMah) : null,
        cellVoltages: parseNumberList(cellVoltagesRaw),
        irMohm: parseNumberList(irRaw),
        notes,
      };
      try {
        await apiRequest(`/batteries/${id}/logs`, { method: 'POST', body: JSON.stringify(payload) });
        return { offline: false as const };
      } catch (err) {
        if (isNetworkFailure(err)) {
          await enqueueOutbox({ id: clientUuid, type: 'battery_log', endpoint: `/batteries/${id}/logs`, method: 'POST', payload });
          return { offline: true as const };
        }
        throw err;
      }
    },
    onSuccess: (outcome) => {
      if (outcome.offline) {
        setFeedback({ tone: 'ok', text: 'Sedang offline: data disimpan ke antrean lokal dan akan disinkronkan otomatis saat online.' });
      } else {
        qc.invalidateQueries({ queryKey: ['battery', id] });
        qc.invalidateQueries({ queryKey: ['batteries'] });
        qc.invalidateQueries({ queryKey: ['bootstrap'] });
        setFeedback({
          tone: 'ok',
          text: manualCycle ? 'Log tersimpan (+1 cycle manual).' : 'Log tersimpan (0 cycle sesuai Skema A).',
        });
      }
      setVoltageEnd('');
      setRechargedMah('');
      setCellVoltagesRaw('');
      setIrRaw('');
      setNotes('');
      setManualCycle(false);
      setClientUuid(crypto.randomUUID());
    },
    onError: (err) => setFeedback({ tone: 'err', text: err instanceof ApiError ? err.message : 'Gagal menyimpan log baterai.' }),
  });

  const updateHealth = useMutation({
    mutationFn: (healthStatus: BatteryItem['healthStatus']) =>
      apiRequest(`/batteries/${id}`, { method: 'PATCH', body: JSON.stringify({ healthStatus }) }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['battery', id] });
      qc.invalidateQueries({ queryKey: ['batteries'] });
    },
  });

  const archivePack = useMutation({
    mutationFn: () => apiRequest(`/batteries/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['batteries'] });
      navigate('/batteries');
    },
    onError: (err) => setFeedback({ tone: 'err', text: err instanceof ApiError ? err.message : 'Gagal mengarsipkan baterai.' }),
  });

  if (detailQ.isLoading) return <DetailSkeleton />;

  const battery = detailQ.data?.battery;
  if (!battery) {
    return (
      <Banner tone="err">Baterai tidak ditemukan atau telah diarsipkan.</Banner>
    );
  }

  const qrUrl = `${window.location.origin}/batteries/${battery.id}/quick-log`;

  function handleLogSubmit(e: FormEvent) {
    e.preventDefault();
    setFeedback(null);
    submitLog.mutate();
  }

  return (
    <div className="content-enter space-y-6">
      <PageHeader
        title={battery.packCode}
        breadcrumb={
          <PageBreadcrumb
            fallbackTo="/batteries"
            items={[
              { label: 'Batteries', to: '/batteries' },
              { label: battery.packCode },
            ]}
          />
        }
        actions={
          <div className="grid w-full gap-3 sm:flex sm:w-auto sm:items-center">
            <div className="flex flex-wrap items-center gap-2">
              <EnumChip status={battery.chargeState} />
              {battery.storageOverdue && (
                <StatusChip tone="warn">
                  &gt;72 jam
                </StatusChip>
              )}
            </div>
            <div className="flex items-center gap-2">
              <div className="min-w-0 flex-1 sm:w-44">
                <Select
                  id="bat-health-select"
                  aria-label="Health status"
                  value={battery.healthStatus}
                  onChange={(e) => updateHealth.mutate(e.target.value as BatteryItem['healthStatus'])}
                >
                  <option value="HEALTHY">Healthy</option>
                  <option value="PRACTICE_ONLY">Practice Only</option>
                  <option value="NEEDS_CHECK">Needs Check</option>
                  <option value="RETIRED">Retired</option>
                </Select>
              </div>
              {isLeader && (
                <Button
                  variant="ghost"
                  loading={archivePack.isPending}
                  aria-haspopup="dialog"
                  onClick={() =>
                    setConfirm({
                      title: 'Arsipkan Baterai',
                      body: (
                        <>
                          Arsipkan baterai <strong className="font-semibold text-ink">{battery.packCode}</strong>?
                        </>
                      ),
                      confirmLabel: 'Arsipkan',
                      danger: true,
                      onConfirm: () => {
                        setConfirm(null);
                        archivePack.mutate();
                      },
                    })
                  }
                  icon={<Archive className="h-4 w-4 shrink-0" strokeWidth={1.6} aria-hidden="true" />}
                >
                  Archive
                </Button>
              )}
            </div>
          </div>
        }
      />

      {/* DataPlate + Printable Monochrome QR Sticker (self-start avoids empty stretch) */}
      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-3">
        <div className="grid grid-cols-2 gap-4 lg:col-span-2">
          <Tile
            tone="hangar"
            contours
            label="Total Cycles"
            figure={battery.totalCycles}
            unit="cycles"
            large
            className="min-h-44"
          />
          <Tile
            tone="surface"
            label="Avg IR (Latest)"
            figure={battery.avgIrMohm !== null ? battery.avgIrMohm.toFixed(2) : '-'}
            unit={battery.avgIrMohm !== null ? 'mΩ / cell' : undefined}
            className="min-h-44"
          />
          <DataPlate
            className="col-span-2"
            rows={[
              { label: 'Chemistry / Config', value: `${battery.chemistry.replace('_', '-')} · ${battery.cellConfig}` },
              { label: 'Rated Capacity', value: `${battery.ratedCapacityMah} mAh` },
              { label: 'Purchase / Build', value: battery.purchaseDate ?? '-' },
              { label: 'Last State Change', value: formatIndonesianDate(battery.lastStateChangedAt) },
            ]}
          />
        </div>

        <div className="panel flex flex-col gap-4 self-start p-5">
          <div className="print-qr-label flex items-center gap-4 rounded-[3px] border border-chart bg-surface p-3">
            <QRCodeSVG value={qrUrl} size={96} level="M" className="shrink-0" />
            <div className="min-w-0 space-y-1.5">
              <img
                src={BRAND_ASSETS.fullOriginalBlack}
                alt="ESPYRO"
                width={42}
                height={44}
                className="h-10 w-auto object-contain"
              />
              <div className="font-mono text-sm font-bold text-ink">{battery.packCode}</div>
              <div className="font-mono text-xs text-body tabular-nums">
                {battery.cellConfig} · {battery.ratedCapacityMah} mAh
              </div>
            </div>
          </div>
          <Button variant="ghost" onClick={() => window.print()} icon={<Printer className="h-4 w-4 shrink-0" strokeWidth={1.5} />}>
            Print QR Label
          </Button>
        </div>
      </div>

      {/* Quick Charge / Storage / IR Log (Scheme A) */}
      <section ref={quickLogRef} className="scroll-mt-24 space-y-3 pt-4">
        <h2 className="font-display text-xl font-semibold tracking-[-0.02em] text-hangar">Quick Log (Charge / Storage / IR)</h2>
        <form onSubmit={handleLogSubmit} className="panel space-y-4 p-5 sm:p-6">
          {feedback && (
            <Banner tone={feedback.tone}>{feedback.text}</Banner>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Select
              id="ql-action"
              label="Action"
              value={actionType}
              onChange={(e) => setActionType(e.target.value as typeof actionType)}
            >
              <option value="CHARGE_FULL">Charge Full, menjadi Charged</option>
              <option value="STORAGE_CHARGE">Storage Charge, menjadi Storage</option>
              <option value="DISCHARGE_BENCH">Discharge Bench, menjadi Needs Charge</option>
              <option value="INSPECTION">Inspection / IR Check</option>
            </Select>
            <Input
              id="ql-volt"
              label="Final Voltage (V)"
              type="number"
              step="0.01"
              placeholder="25.20"
              value={voltageEnd}
              onChange={(e) => setVoltageEnd(e.target.value)}
            />
            <Input
              id="ql-mah"
              label="Recharged (mAh)"
              type="number"
              placeholder="8200"
              value={rechargedMah}
              onChange={(e) => setRechargedMah(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              id="ql-cells"
              label="Cell Voltages (V, pisah koma)"
              placeholder="4.19, 4.19, 4.20, 4.19"
              value={cellVoltagesRaw}
              onChange={(e) => setCellVoltagesRaw(e.target.value)}
            />
            <Input
              id="ql-ir"
              label="Internal Resistance (mΩ, pisah koma)"
              placeholder="4.2, 4.5, 4.3, 4.4"
              value={irRaw}
              onChange={(e) => setIrRaw(e.target.value)}
            />
          </div>

          <Input
            id="ql-notes"
            label="Catatan"
            placeholder="Suhu pack, balance delta, atau anomali konektor"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />

          <label className="flex min-h-11 cursor-pointer items-center gap-3.5 rounded-field bg-paper px-4 py-3.5">
            <input
              type="checkbox"
              checked={manualCycle}
              onChange={(e) => setManualCycle(e.target.checked)}
            />
            <div>
              <div className="font-sans text-sm font-semibold text-ink">
                Bench Test / Manual Cycle (+1)
              </div>
              <div className="text-xs text-muted">
                Skema A: Charge/Storage/IR normal menambah 0 cycle. Centang hanya untuk discharge non-terbang.
              </div>
            </div>
          </label>

          <Button type="submit" variant="primary" loading={submitLog.isPending} className="w-full sm:w-auto">
            Simpan Log Baterai
          </Button>
        </form>
      </section>

      <section className="space-y-3 pt-4">
        <h2 className="font-display text-xl font-semibold tracking-[-0.02em] text-hangar">Voltage & IR Trend</h2>
        <BatteryTrendChart points={detailQ.data?.irTrend ?? []} />
      </section>

      <section className="space-y-3 pt-4">
        <h2 className="font-display text-xl font-semibold tracking-[-0.02em] text-hangar">Unified Timeline</h2>
        <Logbook
          columns={[
            { key: 'date', header: 'Date' },
            { key: 'action', header: 'Event' },
            { key: 'cycle', header: 'Cycle', align: 'right' },
            { key: 'volt', header: 'Volt / mAh', align: 'right' },
            { key: 'ir', header: 'Avg IR', align: 'right' },
            { key: 'by', header: 'Logged By' },
          ]}
          empty={{
            title: 'Belum ada riwayat baterai',
            description: 'Catat charge/storage pertama di atas atau selesaikan Flight Log menggunakan pack ini.',
          }}
          rows={(detailQ.data?.timeline ?? []).map((t) => {
            const isFlight = t.actionType === 'FLIGHT_USAGE';
            const showNote = !isFlight && Boolean(t.notes);
            return {
              id: t.id,
              cells: [
                <span key="d" className="whitespace-nowrap text-body tabular-nums">
                  {formatIndonesianDate(t.createdAt)}
                </span>,
                <div key="a" className="space-y-1">
                  <div className="font-semibold">{enumLabel(t.actionType)}</div>
                  {t.flightCode && (
                    <div className="text-[13px] text-body">
                      <span className="font-mono font-semibold text-navy">{t.flightCode}</span> · {t.missionTitle}
                    </div>
                  )}
                  {showNote && <div className="text-[13px] text-muted">{t.notes}</div>}
                </div>,
                <span
                  key="cy"
                  className={`font-semibold tabular-nums ${t.cycleIncrement > 0 ? 'text-navy' : 'text-muted'}`}
                >
                  +{t.cycleIncrement}
                </span>,
                <span key="v" className="whitespace-nowrap tabular-nums">
                  {t.voltageEnd !== null ? `${t.voltageEnd.toFixed(2)} V` : '-'}
                  {t.rechargedMah !== null ? ` · ${t.rechargedMah} mAh` : ''}
                </span>,
                <span key="ir" className="whitespace-nowrap tabular-nums">
                  {t.avgIrMohm !== null ? `${t.avgIrMohm.toFixed(2)} mΩ` : '-'}
                </span>,
                <span key="by" className="text-sm text-body">{t.loggedByName}</span>,
              ],
              mobileCard: (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold">{enumLabel(t.actionType)}</span>
                    <span className={`font-semibold tabular-nums ${t.cycleIncrement > 0 ? 'text-navy' : 'text-muted'}`}>
                      +{t.cycleIncrement} cyc
                    </span>
                  </div>
                  {t.flightCode && (
                    <div className="text-sm text-ink">
                      <span className="font-mono font-semibold text-navy">{t.flightCode}</span> · {t.missionTitle}
                    </div>
                  )}
                  {showNote && <div className="text-[13px] text-muted">{t.notes}</div>}
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-chart/60 pt-2.5 text-[13px] text-body tabular-nums">
                    <span>
                      {t.voltageEnd !== null ? `${t.voltageEnd.toFixed(2)} V` : '-'}
                      {t.avgIrMohm !== null ? ` · ${t.avgIrMohm.toFixed(2)} mΩ` : ''}
                    </span>
                    <span className="text-muted">{formatIndonesianDate(t.createdAt)}</span>
                  </div>
                </div>
              ),
            };
          })}
        />
      </section>

      <ConfirmDialog request={confirm} onClose={() => setConfirm(null)} />
    </div>
  );
}
