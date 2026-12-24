import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, Plus, QrCode } from 'lucide-react';
import { PageHeader } from '../../components/ui/AviationMotifs';
import { Button } from '../../components/ui/Button';
import { Input, Select } from '../../components/ui/Input';
import { Logbook } from '../../components/ui/Logbook';
import { StatusChip, type ChipTone } from '../../components/ui/StatusChip';
import { ApiError, apiRequest } from '../../lib/api';
import { useAuth } from '../auth/AuthContext';
import { QrScannerPanel } from './QrScannerPanel';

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

const CHARGE_TONE: Record<BatteryItem['chargeState'], ChipTone> = {
  CHARGED: 'ready',
  STORAGE: 'navy',
  NEEDS_CHARGE: 'warn',
  IN_FLIGHT: 'navy',
};

const HEALTH_TONE: Record<BatteryItem['healthStatus'], ChipTone> = {
  HEALTHY: 'ready',
  PRACTICE_ONLY: 'neutral',
  NEEDS_CHECK: 'warn',
  RETIRED: 'danger',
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
        code="05 / BATTERY REGISTRY"
        title="Battery Registry"
        description="Pelacakan siklus baterai Skema A (anti hitung ganda), status tegangan simpan, IR sel, dan QR code."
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
        <div className="flex flex-wrap items-center gap-2.5 bg-[#fef3e6] px-4 py-3 text-xs text-[#9a3d0a] border border-[#f4cfa0]">
          <AlertTriangle className="h-4 w-4 shrink-0" strokeWidth={1.6} aria-hidden="true" />
          <span className="font-sans font-semibold tabular-nums">
            {overdueCount} Charged &gt;72h · {needsChargeCount} Needs Charge · {needsCheckCount} Needs Check
          </span>
        </div>
      )}

      {showScanner && (
        <QrScannerPanel
          batteries={allPacks.map((b) => ({ id: b.id, packCode: b.packCode }))}
          onClose={() => setShowScanner(false)}
        />
      )}

      {showAdd && isLeader && (
        <form onSubmit={handleAdd} className="grid grid-cols-1 items-end gap-4 border border-chart bg-surface p-5 sm:grid-cols-3">
          {formError && (
            <div role="alert" className="rounded-[2px] border border-[#fecaca] bg-[#fef2f2] px-3.5 py-2 text-sm text-[#b91c1c] sm:col-span-3">
              {formError}
            </div>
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

      <div className="flex gap-2 overflow-x-auto pb-1">
        {['ALL', 'OVERDUE_72H', 'CHARGED', 'STORAGE', 'NEEDS_CHARGE', 'IN_FLIGHT'].map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => setFilter(key)}
            className={`min-h-10 shrink-0 rounded-[2px] border px-3.5 font-sans text-xs font-semibold whitespace-nowrap transition-colors duration-150 ${
              filter === key
                ? 'border-navy bg-navy text-surface'
                : 'border-chart bg-surface text-body hover:border-navy/40 hover:bg-strip'
            }`}
          >
            {key.replaceAll('_', ' ')}
          </button>
        ))}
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
        empty={{
          title: 'Tidak ada baterai sesuai filter',
          description: 'Ubah filter di atas atau minta Leader menambahkan pack baterai baru ke registri.',
        }}
        rows={filtered.map((b) => ({
          id: b.id,
          cells: [
            <Link key="c" to={`/batteries/${b.id}`} className="font-mono text-sm font-semibold whitespace-nowrap text-navy hover:underline">
              {b.packCode}
            </Link>,
            <span key="sp" className="font-mono text-xs text-body whitespace-nowrap tabular-nums">
              {b.chemistry.replace('_', '-')} · {b.cellConfig} · {b.ratedCapacityMah} mAh
            </span>,
            <span key="cy" className="font-mono text-sm font-semibold text-ink tabular-nums">{b.totalCycles}</span>,
            <div key="st" className="flex flex-wrap items-center gap-1.5">
              <StatusChip tone={CHARGE_TONE[b.chargeState]}>{b.chargeState.replace('_', ' ')}</StatusChip>
              {b.storageOverdue && <StatusChip tone="warn">&gt;72H</StatusChip>}
            </div>,
            <StatusChip key="he" tone={HEALTH_TONE[b.healthStatus]}>{b.healthStatus.replace('_', ' ')}</StatusChip>,
            <span key="ir" className="font-mono text-sm text-body whitespace-nowrap tabular-nums">
              {b.avgIrMohm !== null ? `${b.avgIrMohm.toFixed(2)} mΩ` : '-'}
            </span>,
            <div key="a" className="flex justify-end">
              <Link
                to={`/batteries/${b.id}/quick-log`}
                className="inline-flex min-h-10 items-center rounded-[2px] border border-chart bg-surface px-3 font-sans text-xs font-semibold whitespace-nowrap text-navy hover:border-navy/40 hover:bg-strip"
              >
                Quick Log
              </Link>
            </div>,
          ],
          mobileCard: (
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-2">
                <Link to={`/batteries/${b.id}`} className="font-mono text-base font-semibold text-navy hover:underline">
                  {b.packCode}
                </Link>
                <div className="flex flex-wrap justify-end gap-1.5">
                  <StatusChip tone={CHARGE_TONE[b.chargeState]}>{b.chargeState.replace('_', ' ')}</StatusChip>
                  {b.storageOverdue && <StatusChip tone="warn">&gt;72H</StatusChip>}
                </div>
              </div>
              <div className="font-mono text-xs text-muted tabular-nums">
                {b.chemistry.replace('_', '-')} · {b.cellConfig} · {b.ratedCapacityMah} mAh
              </div>
              <div className="grid grid-cols-3 gap-2 rounded-[2px] border border-chart bg-paper p-2.5 text-center">
                <div>
                  <div className="font-sans text-xs font-medium text-muted">Cycles</div>
                  <div className="font-mono text-sm font-semibold text-ink tabular-nums">{b.totalCycles}</div>
                </div>
                <div className="border-x border-chart px-1">
                  <div className="font-sans text-xs font-medium text-muted">IR</div>
                  <div className="font-mono text-sm font-semibold text-ink tabular-nums">
                    {b.avgIrMohm !== null ? `${b.avgIrMohm.toFixed(2)} mΩ` : '-'}
                  </div>
                </div>
                <div className="flex items-center justify-center">
                  <StatusChip tone={HEALTH_TONE[b.healthStatus]}>
                    {b.healthStatus === 'NEEDS_CHECK' ? 'Check' : b.healthStatus === 'PRACTICE_ONLY' ? 'Practice' : b.healthStatus}
                  </StatusChip>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <Link
                  to={`/batteries/${b.id}`}
                  className="inline-flex min-h-11 items-center justify-center rounded-[2px] border border-chart bg-surface px-3 font-sans text-sm font-medium whitespace-nowrap text-ink hover:border-navy/40 hover:bg-strip"
                >
                  Detail
                </Link>
                <Link
                  to={`/batteries/${b.id}/quick-log`}
                  className="inline-flex min-h-11 items-center justify-center rounded-[2px] border border-navy bg-navy px-3 font-sans text-sm font-medium whitespace-nowrap text-surface hover:bg-hangar"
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
