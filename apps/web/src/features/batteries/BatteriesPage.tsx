import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl';
import { lazy, Suspense, useEffect, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, QrCode } from 'lucide-react';
import { FilterScroller } from '../../components/ui/FilterScroller';
import { PageHeader } from '../../components/ui/AviationMotifs';
import { Button, buttonClass } from '../../components/ui/Button';
import { Banner, EmptyState, Skeleton } from '../../components/ui/Feedback';
import { Input, Select } from '../../components/ui/Input';
import { CardSkeletons } from '../../components/ui/Skeletons';
import { EnumChip, StatusChip } from '../../components/ui/StatusChip';
import { Tile } from '../../components/ui/Tile';
import { ApiError, apiRequest } from '../../lib/api';
import { useAuth } from '../auth/AuthContext';

const QrScannerPanel = lazy(() => import('./QrScannerPanel').then((m) => ({ default: m.QrScannerPanel })));

export interface BatteryItem {
  id: string;
  packCode: string;
  chemistry: 'LI_ION' | 'LI_PO';
  cellConfig: string;
  ratedCapacityMah: number;
  purchaseDate: string | null;
  totalCycles: number;
  chargeState: 'CHARGED' | 'STORAGE' | 'NEEDS_CHARGE' | 'IN_FLIGHT';
  healthStatus: 'HEALTHY' | 'PRACTICE_ONLY' | 'NEEDS_CHECK' | 'RETIRED';
  avgIrMohm: number | null;
  storageOverdue: boolean;
  lastStateChangedAt: string;
  notes: string;
}

const PACK_FILTERS = {
  ALL: 'Semua',
  OVERDUE_72H: 'Lewat 72 jam',
  CHARGED: 'Charged',
  STORAGE: 'Storage',
  NEEDS_CHARGE: 'Needs Charge',
  IN_FLIGHT: 'In Flight',
};

const PACK_GRID = 'grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3';

export function BatteriesPage() {
  const { user } = useAuth();
  const isLeader = user?.role === 'LEADER';
  const qc = useQueryClient();

  const [filter, setFilter] = useState('ALL');
  const [showScanner, setShowScanner] = useState(false);
  const [searchParams, setSearchParams] = useSearchParams();
  // The phone shortcut opens this page with ?scan=1. Clearing it lets the same shortcut work twice.
  useEffect(() => {
    if (searchParams.get('scan') !== '1') return;
    setShowScanner(true);
    setSearchParams({}, { replace: true });
  }, [searchParams, setSearchParams]);
  const [showAdd, setShowAdd] = useState(false);
  const [packCode, setPackCode] = useState('');
  const [chemistry, setChemistry] = useState<'LI_ION' | 'LI_PO'>('LI_ION');
  const [cellConfig, setCellConfig] = useState('6S4P');
  const [capacity, setCapacity] = useState('16000');
  const [purchaseDate, setPurchaseDate] = useState('');
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const listQ = useQuery({
    queryKey: ['batteries'],
    queryFn: () => apiRequest<{ items: BatteryItem[] }>('/batteries'),
  });

  const createPack = useMutation({
    mutationFn: () =>
      apiRequest('/batteries', {
        method: 'POST',
        body: JSON.stringify({
          packCode,
          chemistry,
          cellConfig,
          ratedCapacityMah: Number(capacity),
          purchaseDate: purchaseDate || null,
          notes,
        }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['batteries'] });
      qc.invalidateQueries({ queryKey: ['bootstrap'] });
      setPackCode('');
      setNotes('');
      setShowAdd(false);
      setFormError(null);
    },
    onError: (err) => setFormError(err instanceof ApiError ? err.message : 'Gagal menambah baterai.'),
  });

  const allPacks = listQ.data?.items ?? [];
  const overdueCount = allPacks.filter((b) => b.storageOverdue).length;
  const needsChargeCount = allPacks.filter((b) => b.chargeState === 'NEEDS_CHARGE').length;
  const needsCheckCount = allPacks.filter((b) => b.healthStatus === 'NEEDS_CHECK').length;

  const attentionCount = allPacks.filter(
    (b) => b.storageOverdue || b.chargeState === 'NEEDS_CHARGE' || b.healthStatus === 'NEEDS_CHECK',
  ).length;

  const filtered = allPacks.filter((b) => {
    if (filter === 'ALL') return true;
    if (filter === 'OVERDUE_72H') return b.storageOverdue;
    return b.chargeState === filter;
  });

  function handleAdd(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    createPack.mutate();
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Battery Registry"
        description="Siklus, kondisi, dan status pengisian setiap pack baterai."
        actions={
          <div className="grid grid-cols-2 gap-2 sm:flex">
            <Button
              variant="primary"
              onClick={() => setShowScanner((v) => !v)}
              icon={<QrCode className="h-4 w-4 shrink-0" strokeWidth={1.6} aria-hidden="true" />}
            >
              {showScanner ? 'Close' : 'Scan QR'}
            </Button>
            {isLeader && (
              <Button
                variant="secondary"
                onClick={() => setShowAdd((v) => !v)}
                icon={<Plus className="h-4 w-4 shrink-0" strokeWidth={1.6} aria-hidden="true" />}
              >
                Add Pack
              </Button>
            )}
          </div>
        }
      />

      {showScanner && (
        <Suspense fallback={<Skeleton className="h-72 w-full rounded-panel" />}>
          <QrScannerPanel
            batteries={allPacks.map((b) => ({ id: b.id, packCode: b.packCode }))}
            onClose={() => setShowScanner(false)}
          />
        </Suspense>
      )}

      {allPacks.length > 0 && (
        <section aria-label="Ringkasan pack" className="content-enter grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Tile
            tone={attentionCount > 0 ? 'signal' : 'haze'}
            contours
            label="Perlu ditangani"
            figure={attentionCount}
            unit="pack"
            large
            className="min-h-44 sm:col-span-2"
          >
            <p className="mt-3 text-sm font-medium tabular-nums">
              {[
                [overdueCount, 'Charged >72 jam'],
                [needsChargeCount, 'Needs Charge'],
                [needsCheckCount, 'Needs Check'],
              ]
                .filter(([count]) => count)
                .map(([count, label]) => `${count} ${label}`)
                .join(' · ') || 'Tidak ada pack yang menunggu charge atau pengecekan.'}
            </p>
          </Tile>
          <Tile tone="hangar" label="Pack terdaftar" figure={allPacks.length} unit="pack" className="min-h-32" />
        </section>
      )}

      {showAdd && isLeader && (
        <form onSubmit={handleAdd} className="panel page-enter grid grid-cols-1 items-end gap-4 p-5 sm:grid-cols-3 sm:p-6">
          {formError && (
            <Banner tone="err" className="sm:col-span-3">{formError}</Banner>
          )}
          <Input id="bat-code" label="Pack Code" required placeholder="LIION-LELA-02" value={packCode} onChange={(e) => setPackCode(e.target.value)} className="font-mono uppercase" />
          <Select id="bat-chem" label="Chemistry" value={chemistry} onChange={(e) => setChemistry(e.target.value as 'LI_ION' | 'LI_PO')}>
            <option value="LI_ION">LI-ION</option>
            <option value="LI_PO">LI-PO</option>
          </Select>
          <Input id="bat-cfg" label="Cell Config" required placeholder="6S4P" value={cellConfig} onChange={(e) => setCellConfig(e.target.value)} className="font-mono uppercase" />
          <Input id="bat-cap" label="Rated Capacity (mAh)" type="number" required value={capacity} onChange={(e) => setCapacity(e.target.value)} />
          <Input id="bat-date" label="Build / Purchase Date" type="date" value={purchaseDate} onChange={(e) => setPurchaseDate(e.target.value)} />
          <Input id="bat-notes" label="Notes" placeholder="Catatan perakitan sel" value={notes} onChange={(e) => setNotes(e.target.value)} />
          <div className="flex gap-2 sm:col-span-3">
            <Button type="submit" variant="primary" loading={createPack.isPending}>Simpan Pack</Button>
            <Button type="button" variant="ghost" onClick={() => setShowAdd(false)}>Batal</Button>
          </div>
        </form>
      )}

      <FilterScroller>
        <SegmentedControl size="lg" label="Filter kondisi pack" value={filter} onChange={setFilter}>
          {Object.entries(PACK_FILTERS).map(([value, label]) => (
            <SegmentedControlItem key={value} value={value} label={label} />
          ))}
        </SegmentedControl>
      </FilterScroller>

      {listQ.isLoading ? (
        <CardSkeletons count={3} className={PACK_GRID} />
      ) : listQ.isError && !listQ.data ? (
        <EmptyState
          title="Daftar baterai gagal dimuat"
          description="Periksa koneksi ke server, lalu coba lagi."
          action={
            <Button variant="ghost" onClick={() => void listQ.refetch()}>
              Coba Lagi
            </Button>
          }
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          title={allPacks.length === 0 ? 'Belum ada pack baterai' : 'Tidak ada pack di filter ini'}
          description={
            allPacks.length > 0
              ? 'Pilih filter lain di atas untuk melihat pack lainnya.'
              : isLeader
                ? 'Daftarkan pack pertama lewat Add Pack. Setelah itu siklus dan kondisinya tercatat di sini.'
                : 'Leader belum mendaftarkan pack baterai ke registri.'
          }
        />
      ) : (
        <ul className={`content-enter ${PACK_GRID}`}>
          {filtered.map((b) => (
            <li key={b.id} className="panel flex flex-col p-5">
              <div className="flex items-start justify-between gap-3">
                <h2 className="min-w-0">
                  <Link
                    to={`/batteries/${b.id}`}
                    className="inline-flex min-h-11 items-center font-mono text-[15px] font-semibold break-all text-hangar underline-offset-4 hover:underline"
                  >
                    {b.packCode}
                  </Link>
                </h2>
                <div className="flex flex-wrap justify-end gap-1.5 pt-2">
                  <EnumChip status={b.chargeState} />
                  {b.storageOverdue && <StatusChip tone="warn">&gt;72 jam</StatusChip>}
                </div>
              </div>
              <p className="mt-3 flex items-baseline gap-1.5 font-display text-[40px] leading-none font-semibold tracking-[-0.035em] text-hangar tabular-nums">
                {b.totalCycles}
                <span className="font-sans text-base font-medium tracking-normal text-muted">cycles</span>
              </p>
              <dl className="mt-5 grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-2.5 text-sm">
                <dt className="text-muted">Spec</dt>
                <dd className="m-0 text-right font-medium text-ink tabular-nums">
                  {b.chemistry.replace('_', '-')} · {b.cellConfig} · {b.ratedCapacityMah} mAh
                </dd>
                <dt className="text-muted">Avg IR</dt>
                <dd className="m-0 text-right font-medium text-ink tabular-nums">
                  {b.avgIrMohm !== null ? `${b.avgIrMohm.toFixed(2)} mΩ` : '-'}
                </dd>
                <dt className="text-muted">Health</dt>
                <dd className="m-0 flex justify-end">
                  <EnumChip status={b.healthStatus} />
                </dd>
              </dl>
              <div className="mt-auto grid grid-cols-2 gap-2 pt-5">
                <Link to={`/batteries/${b.id}`} className={buttonClass('ghost')}>
                  Detail
                </Link>
                <Link to={`/batteries/${b.id}/quick-log`} className={buttonClass('secondary')}>
                  Quick Log
                </Link>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
