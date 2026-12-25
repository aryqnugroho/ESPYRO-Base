import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl';
import { lazy, Suspense, useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, QrCode } from 'lucide-react';
import { PageHeader } from '../../components/ui/AviationMotifs';
import { Button, buttonClass } from '../../components/ui/Button';
import { Banner, Skeleton } from '../../components/ui/Feedback';
import { Input, Select } from '../../components/ui/Input';
import { Logbook } from '../../components/ui/Logbook';
import { EnumChip, StatusChip } from '../../components/ui/StatusChip';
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

export function BatteriesPage() {
  const { user } = useAuth();
  const isLeader = user?.role === 'LEADER';
  const qc = useQueryClient();

  const [filter, setFilter] = useState('ALL');
  const [showScanner, setShowScanner] = useState(false);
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

      {(overdueCount > 0 || needsChargeCount > 0 || needsCheckCount > 0) && (
        <Banner tone="warn" className="font-medium tabular-nums shadow-rest">
          {[
            [overdueCount, 'Charged >72 jam'],
            [needsChargeCount, 'Needs Charge'],
            [needsCheckCount, 'Needs Check'],
          ]
            .filter(([count]) => count)
            .map(([count, label]) => `${count} ${label}`)
            .join(' · ')}
        </Banner>
      )}

      {showScanner && (
        <Suspense fallback={<Skeleton className="h-72 w-full border border-chart" />}>
          <QrScannerPanel
            batteries={allPacks.map((b) => ({ id: b.id, packCode: b.packCode }))}
            onClose={() => setShowScanner(false)}
          />
        </Suspense>
      )}

      {showAdd && isLeader && (
        <form onSubmit={handleAdd} className="panel page-enter grid grid-cols-1 items-end gap-4 p-5 sm:grid-cols-3">
          {formError && (
            <Banner tone="err" className="sm:col-span-3">{formError}</Banner>
          )}
          <Input id="bat-code" label="Pack Code" required placeholder="LIION-LELA-02" value={packCode} onChange={(e) => setPackCode(e.target.value)} className="font-mono uppercase" />
          <Select id="bat-chem" label="Chemistry" value={chemistry} onChange={(e) => setChemistry(e.target.value as 'LI_ION' | 'LI_PO')}>
            <option value="LI_ION">LI-ION</option>
            <option value="LI_PO">LI-PO</option>
          </Select>
          <Input id="bat-cfg" label="Cell Config" required placeholder="6S4P" value={cellConfig} onChange={(e) => setCellConfig(e.target.value)} className="font-mono uppercase" />
          <Input id="bat-cap" label="Rated Capacity (mAh)" type="number" required value={capacity} onChange={(e) => setCapacity(e.target.value)} className="font-mono" />
          <Input id="bat-date" label="Build / Purchase Date" type="date" value={purchaseDate} onChange={(e) => setPurchaseDate(e.target.value)} className="font-mono" />
          <Input id="bat-notes" label="Notes" placeholder="Catatan perakitan sel" value={notes} onChange={(e) => setNotes(e.target.value)} />
          <div className="flex gap-2 sm:col-span-3">
            <Button type="submit" variant="primary" loading={createPack.isPending}>Simpan Pack</Button>
            <Button type="button" variant="ghost" onClick={() => setShowAdd(false)}>Batal</Button>
          </div>
        </form>
      )}

      <div className="max-w-full overflow-x-auto [&>*]:min-w-max">
        <SegmentedControl size="lg" label="Filter kondisi pack" value={filter} onChange={setFilter}>
          {Object.entries(PACK_FILTERS).map(([value, label]) => (
            <SegmentedControlItem key={value} value={value} label={label} />
          ))}
        </SegmentedControl>
      </div>

      <Logbook
        loading={listQ.isLoading}
        columns={[
          { key: 'code', header: 'Pack Code' },
          { key: 'spec', header: 'Spec' },
          { key: 'cycles', header: 'Cycles', align: 'right' },
          { key: 'state', header: 'Charge State' },
          { key: 'health', header: 'Health' },
          { key: 'ir', header: 'Avg IR', align: 'right' },
          { key: 'act', header: 'Action', align: 'right' },
        ]}
        empty={
          allPacks.length === 0
            ? {
                title: 'Belum ada pack baterai',
                description: isLeader
                  ? 'Daftarkan pack pertama lewat Add Pack. Setelah itu siklus dan kondisinya tercatat di sini.'
                  : 'Leader belum mendaftarkan pack baterai ke registri.',
              }
            : { title: 'Tidak ada pack di filter ini', description: 'Pilih filter lain di atas untuk melihat pack lainnya.' }
        }
        rows={filtered.map((b) => ({
          id: b.id,
          cells: [
            <Link key="c" to={`/batteries/${b.id}`} className="inline-flex min-h-11 items-center font-mono text-sm font-semibold whitespace-nowrap text-navy hover:underline">
              {b.packCode}
            </Link>,
            <span key="sp" className="font-mono text-xs text-body whitespace-nowrap tabular-nums">
              {b.chemistry.replace('_', '-')} · {b.cellConfig} · {b.ratedCapacityMah} mAh
            </span>,
            <span key="cy" className="font-mono text-sm font-semibold text-ink tabular-nums">{b.totalCycles}</span>,
            <div key="st" className="flex flex-wrap items-center gap-1.5">
              <EnumChip status={b.chargeState} />
              {b.storageOverdue && <StatusChip tone="warn">&gt;72 jam</StatusChip>}
            </div>,
            <EnumChip key="he" status={b.healthStatus} />,
            <span key="ir" className="font-mono text-sm text-body whitespace-nowrap tabular-nums">
              {b.avgIrMohm !== null ? `${b.avgIrMohm.toFixed(2)} mΩ` : '-'}
            </span>,
            <div key="a" className="flex justify-end">
              <Link
                to={`/batteries/${b.id}/quick-log`}
                className={buttonClass('ghost')}
              >
                Quick Log
              </Link>
            </div>,
          ],
          mobileCard: (
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-2">
                <Link to={`/batteries/${b.id}`} className="inline-flex min-h-11 items-center font-mono text-base font-semibold text-navy hover:underline">
                  {b.packCode}
                </Link>
                <div className="flex flex-wrap justify-end gap-1.5">
                  <EnumChip status={b.chargeState} />
                  {b.storageOverdue && <StatusChip tone="warn">&gt;72 jam</StatusChip>}
                </div>
              </div>
              <div className="font-mono text-xs text-muted tabular-nums">
                {b.chemistry.replace('_', '-')} · {b.cellConfig} · {b.ratedCapacityMah} mAh
              </div>
              <div className="grid grid-cols-2 gap-2 rounded-[3px] border border-chart bg-paper p-2.5 text-center">
                <div>
                  <div className="font-sans text-xs font-medium text-muted">Cycles</div>
                  <div className="font-mono text-sm font-semibold text-ink tabular-nums">{b.totalCycles}</div>
                </div>
                <div className="border-l border-chart px-1">
                  <div className="font-sans text-xs font-medium text-muted">IR</div>
                  <div className="font-mono text-sm font-semibold text-ink tabular-nums">
                    {b.avgIrMohm !== null ? `${b.avgIrMohm.toFixed(2)} mΩ` : '-'}
                  </div>
                </div>
                <div className="col-span-2 flex items-center justify-center border-t border-chart pt-2">
                  <EnumChip status={b.healthStatus} />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <Link
                  to={`/batteries/${b.id}`}
                  className={buttonClass('ghost')}
                >
                  Detail
                </Link>
                <Link
                  to={`/batteries/${b.id}/quick-log`}
                  className={buttonClass('secondary')}
                >
                  Quick Log
                </Link>
              </div>
            </div>
          ),
        }))}
      />
    </div>
  );
}
