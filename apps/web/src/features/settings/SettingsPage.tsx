import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { enumLabel } from '@espyro/shared';
import { Plus, Trash2 } from 'lucide-react';
import { PageHeader, Star } from '../../components/ui/AviationMotifs';
import { Button } from '../../components/ui/Button';
import { Input, Select } from '../../components/ui/Input';
import { Logbook } from '../../components/ui/Logbook';
import { StatusChip } from '../../components/ui/StatusChip';
import { ApiError, apiRequest } from '../../lib/api';

type SettingsTab = 'taxonomy' | 'hangar' | 'checklists' | 'templates';

interface Division { id: string; name: string; code: string; sortOrder: number; isActive: boolean }
interface Subteam { id: string; name: string; sortOrder: number; isActive: boolean }
interface Tag { id: string; name: string; category: 'SEASON' | 'TOPIC'; isActive: boolean }
interface Motor { id: string; name: string; specsJson: Record<string, unknown>; isActive: boolean }
interface Propeller { id: string; name: string; specsJson: Record<string, unknown>; isActive: boolean }
interface Airframe {
  id: string; regCode: string; name: string; divisionId: string; divisionName: string;
  defaultMotorId: string | null; defaultMotorName: string | null;
  defaultPropellerId: string | null; defaultPropellerName: string | null;
  status: 'OPERATIONAL' | 'MAINTENANCE' | 'RETIRED';
}
interface ChecklistItem { id: string; divisionId: string | null; label: string; sortOrder: number; isActive: boolean }
interface NoteTemplate { id: string; name: string; description: string; isActive: boolean }
interface RefCategory { id: string; name: string; description: string; sortOrder: number; isActive: boolean }

const TABS: { id: SettingsTab; label: string }[] = [
  { id: 'taxonomy', label: 'Taxonomy' },
  { id: 'hangar', label: 'Hangar & Propulsion' },
  { id: 'checklists', label: 'Checklists' },
  { id: 'templates', label: 'Templates' },
];

export function SettingsPage() {
  const qc = useQueryClient();
  const [tab, setTab] = useState<SettingsTab>('taxonomy');
  const [banner, setBanner] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);

  const divisionsQ = useQuery({ queryKey: ['settings', 'divisions'], queryFn: () => apiRequest<{ items: Division[] }>('/settings/divisions') });
  const subteamsQ = useQuery({ queryKey: ['settings', 'subteams'], queryFn: () => apiRequest<{ items: Subteam[] }>('/settings/subteams') });
  const tagsQ = useQuery({ queryKey: ['settings', 'tags'], queryFn: () => apiRequest<{ items: Tag[] }>('/settings/tags') });
  const motorsQ = useQuery({ queryKey: ['settings', 'motors'], queryFn: () => apiRequest<{ items: Motor[] }>('/settings/motors') });
  const propsQ = useQuery({ queryKey: ['settings', 'propellers'], queryFn: () => apiRequest<{ items: Propeller[] }>('/settings/propellers') });
  const airframesQ = useQuery({ queryKey: ['settings', 'airframes'], queryFn: () => apiRequest<{ items: Airframe[] }>('/settings/airframes') });
  const checksQ = useQuery({ queryKey: ['settings', 'checklists'], queryFn: () => apiRequest<{ items: ChecklistItem[] }>('/settings/checklists') });
  const templatesQ = useQuery({ queryKey: ['settings', 'templates'], queryFn: () => apiRequest<{ items: NoteTemplate[] }>('/settings/templates') });
  const refCatsQ = useQuery({ queryKey: ['settings', 'ref-cats'], queryFn: () => apiRequest<{ items: RefCategory[] }>('/settings/reference-categories') });

  function invalidateAll() {
    qc.invalidateQueries({ queryKey: ['settings'] });
    qc.invalidateQueries({ queryKey: ['bootstrap'] });
  }

  const mutate = useMutation({
    mutationFn: ({ path, method, body }: { path: string; method: string; body?: unknown }) =>
      apiRequest(path, { method, ...(body !== undefined ? { body: JSON.stringify(body) } : {}) }),
    onSuccess: () => {
      invalidateAll();
      setBanner({ tone: 'ok', text: 'Perubahan berhasil disimpan.' });
    },
    onError: (err) => setBanner({ tone: 'err', text: err instanceof ApiError ? err.message : 'Gagal menyimpan data.' }),
  });

  const [divName, setDivName] = useState(''); const [divCode, setDivCode] = useState('');
  const [subName, setSubName] = useState('');
  const [tagName, setTagName] = useState(''); const [tagCat, setTagCat] = useState<'SEASON' | 'TOPIC'>('SEASON');
  const [motorName, setMotorName] = useState(''); const [motorKv, setMotorKv] = useState(''); const [motorWatt, setMotorWatt] = useState('');
  const [propName, setPropName] = useState(''); const [propDia, setPropDia] = useState(''); const [propPitch, setPropPitch] = useState('');
  const [afCode, setAfCode] = useState(''); const [afName, setAfName] = useState(''); const [afDiv, setAfDiv] = useState('');
  const [afMotor, setAfMotor] = useState(''); const [afProp, setAfProp] = useState('');
  const [chkLabel, setChkLabel] = useState(''); const [chkDiv, setChkDiv] = useState(''); const [chkOrder, setChkOrder] = useState('1');
  const [tplName, setTplName] = useState(''); const [tplDesc, setTplDesc] = useState(''); const [tplSections, setTplSections] = useState('Tujuan, Konfigurasi, Hasil, Kesimpulan');
  const [catName, setCatName] = useState(''); const [catDesc, setCatDesc] = useState('');

  const divisions = divisionsQ.data?.items ?? [];
  const activeDivs = divisions.filter((d) => d.isActive);
  const motors = motorsQ.data?.items ?? [];
  const props = propsQ.data?.items ?? [];
  const divMap = new Map(divisions.map((d) => [d.id, d.name]));

  function submitDiv(e: FormEvent) {
    e.preventDefault();
    mutate.mutate({ path: '/settings/divisions', method: 'POST', body: { name: divName, code: divCode, sortOrder: divisions.length + 1 } });
    setDivName(''); setDivCode('');
  }
  function submitSub(e: FormEvent) {
    e.preventDefault();
    mutate.mutate({ path: '/settings/subteams', method: 'POST', body: { name: subName, sortOrder: (subteamsQ.data?.items.length ?? 0) + 1 } });
    setSubName('');
  }
  function submitTag(e: FormEvent) {
    e.preventDefault();
    mutate.mutate({ path: '/settings/tags', method: 'POST', body: { name: tagName, category: tagCat } });
    setTagName('');
  }
  function submitMotor(e: FormEvent) {
    e.preventDefault();
    mutate.mutate({
      path: '/settings/motors',
      method: 'POST',
      body: { name: motorName, specsJson: { ...(motorKv ? { kv: Number(motorKv) } : {}), ...(motorWatt ? { maxPowerW: Number(motorWatt) } : {}) } },
    });
    setMotorName(''); setMotorKv(''); setMotorWatt('');
  }
  function submitProp(e: FormEvent) {
    e.preventDefault();
    mutate.mutate({
      path: '/settings/propellers',
      method: 'POST',
      body: { name: propName, specsJson: { ...(propDia ? { diameterIn: Number(propDia) } : {}), ...(propPitch ? { pitchIn: Number(propPitch) } : {}) } },
    });
    setPropName(''); setPropDia(''); setPropPitch('');
  }
  function submitAirframe(e: FormEvent) {
    e.preventDefault();
    const divId = afDiv || activeDivs[0]?.id;
    if (!divId) return;
    mutate.mutate({
      path: '/settings/airframes',
      method: 'POST',
      body: { regCode: afCode, name: afName, divisionId: divId, defaultMotorId: afMotor || null, defaultPropellerId: afProp || null },
    });
    setAfCode(''); setAfName(''); setAfMotor(''); setAfProp('');
  }
  function submitChecklist(e: FormEvent) {
    e.preventDefault();
    mutate.mutate({
      path: '/settings/checklists',
      method: 'POST',
      body: { label: chkLabel, divisionId: chkDiv || null, sortOrder: Number(chkOrder) || 0 },
    });
    setChkLabel('');
  }
  function submitTemplate(e: FormEvent) {
    e.preventDefault();
    const contentJson = tplSections
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .flatMap((heading) => [
        { type: 'heading', content: heading },
        { type: 'paragraph', content: '' },
      ]);
    mutate.mutate({ path: '/settings/templates', method: 'POST', body: { name: tplName, description: tplDesc, contentJson } });
    setTplName(''); setTplDesc('');
  }
  function submitRefCat(e: FormEvent) {
    e.preventDefault();
    mutate.mutate({
      path: '/settings/reference-categories',
      method: 'POST',
      body: { name: catName, description: catDesc, sortOrder: (refCatsQ.data?.items.length ?? 0) + 1 },
    });
    setCatName(''); setCatDesc('');
  }

  return (
    <div className="space-y-6">
      <PageHeader
        code="08 / MODULAR SETTINGS"
        title="Modular Settings"
        description="Kelola divisi, sub-tim, tag, katalog airframe/propulsi, pre-flight checklist, dan template langsung dari UI tanpa ubah kode."
      />

      {banner && (
        <div
          role={banner.tone === 'err' ? 'alert' : 'status'}
          className={`flex items-center justify-between rounded-[2px] border px-4 py-2.5 text-sm ${
            banner.tone === 'err' ? 'border-danger bg-[#fdecec] text-[#9b1c1c]' : 'border-navy bg-strip text-hangar'
          }`}
        >
          <span>{banner.text}</span>
          <button type="button" onClick={() => setBanner(null)} className="font-mono text-xs uppercase underline">
            Tutup
          </button>
        </div>
      )}

      <div role="tablist" className="flex overflow-x-auto border-b border-chart">
        {TABS.map((t) => (
          <button
            key={t.id}
            role="tab"
            type="button"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={`inline-flex min-h-11 shrink-0 items-center gap-2 border-b-2 px-4 font-sans text-sm whitespace-nowrap transition-colors duration-150 ${
              tab === t.id
                ? 'border-navy bg-strip font-semibold text-navy'
                : 'border-transparent font-medium text-muted hover:bg-surface hover:text-ink'
            }`}
          >
            {tab === t.id && <Star size={8} className="text-[#886d00]" />}
            <span>{t.label}</span>
          </button>
        ))}
      </div>

      {tab === 'taxonomy' && (
        <div className="space-y-8">
          <section className="space-y-3">
            <h2 className="font-display text-lg font-semibold text-ink">Divisions</h2>
            <form onSubmit={submitDiv} className="grid grid-cols-1 items-end gap-3 border border-chart bg-surface p-4 sm:grid-cols-4">
              <div className="sm:col-span-2"><Input id="div-name" label="Nama Divisi" required placeholder="cth. VTOL" value={divName} onChange={(e) => setDivName(e.target.value)} /></div>
              <Input id="div-code" label="Kode" required placeholder="VTOL" value={divCode} onChange={(e) => setDivCode(e.target.value)} className="font-mono uppercase" />
              <Button type="submit" variant="primary" icon={<Plus className="h-4 w-4 shrink-0" strokeWidth={1.5} />}>Add Division</Button>
            </form>
            <Logbook
              loading={divisionsQ.isLoading}
              columns={[{ key: 'code', header: 'Code' }, { key: 'name', header: 'Name' }, { key: 'status', header: 'Status' }, { key: 'act', header: 'Action', align: 'right' }]}
              rows={divisions.map((d) => ({
                id: d.id,
                cells: [
                  <span key="c" className="font-mono font-semibold text-ink">{d.code}</span>,
                  d.name,
                  <StatusChip key="s" tone={d.isActive ? 'ready' : 'neutral'}>{d.isActive ? 'Active' : 'Inactive'}</StatusChip>,
                  <Button key="a" variant="ghost" onClick={() => mutate.mutate({ path: `/settings/divisions/${d.id}`, method: 'PATCH', body: { isActive: !d.isActive } })}>
                    {d.isActive ? 'Disable' : 'Enable'}
                  </Button>,
                ],
              }))}
            />
          </section>

          <section className="space-y-3">
            <h2 className="font-display text-lg font-semibold text-ink">Sub-teams</h2>
            <form onSubmit={submitSub} className="grid grid-cols-1 items-end gap-3 border border-chart bg-surface p-4 sm:grid-cols-3">
              <div className="sm:col-span-2"><Input id="sub-name" label="Nama Sub-tim" required placeholder="cth. Avionics" value={subName} onChange={(e) => setSubName(e.target.value)} /></div>
              <Button type="submit" variant="secondary" icon={<Plus className="h-4 w-4 shrink-0" strokeWidth={1.5} />}>Add Sub-team</Button>
            </form>
            <Logbook
              loading={subteamsQ.isLoading}
              columns={[{ key: 'name', header: 'Sub-team' }, { key: 'status', header: 'Status' }, { key: 'act', header: 'Action', align: 'right' }]}
              rows={(subteamsQ.data?.items ?? []).map((s) => ({
                id: s.id,
                cells: [
                  s.name,
                  <StatusChip key="s" tone={s.isActive ? 'ready' : 'neutral'}>{s.isActive ? 'Active' : 'Inactive'}</StatusChip>,
                  <Button key="a" variant="ghost" onClick={() => mutate.mutate({ path: `/settings/subteams/${s.id}`, method: 'PATCH', body: { isActive: !s.isActive } })}>
                    {s.isActive ? 'Disable' : 'Enable'}
                  </Button>,
                ],
              }))}
            />
          </section>

          <section className="space-y-3">
            <h2 className="font-display text-lg font-semibold text-ink">Season & Topic Tags</h2>
            <form onSubmit={submitTag} className="grid grid-cols-1 items-end gap-3 border border-chart bg-surface p-4 sm:grid-cols-4">
              <div className="sm:col-span-2"><Input id="tag-name" label="Nama Tag" required placeholder="cth. KRTI 2027" value={tagName} onChange={(e) => setTagName(e.target.value)} /></div>
              <Select id="tag-cat" label="Kategori" value={tagCat} onChange={(e) => setTagCat(e.target.value as 'SEASON' | 'TOPIC')}>
                <option value="SEASON">SEASON</option>
                <option value="TOPIC">TOPIC</option>
              </Select>
              <Button type="submit" variant="secondary" icon={<Plus className="h-4 w-4 shrink-0" strokeWidth={1.5} />}>Add Tag</Button>
            </form>
            <Logbook
              loading={tagsQ.isLoading}
              columns={[{ key: 'name', header: 'Tag' }, { key: 'cat', header: 'Category' }, { key: 'status', header: 'Status' }, { key: 'act', header: 'Action', align: 'right' }]}
              rows={(tagsQ.data?.items ?? []).map((t) => ({
                id: t.id,
                cells: [
                  t.name,
                  <StatusChip key="c" tone="navy">{enumLabel(t.category)}</StatusChip>,
                  <StatusChip key="s" tone={t.isActive ? 'ready' : 'neutral'}>{t.isActive ? 'Active' : 'Inactive'}</StatusChip>,
                  <Button key="a" variant="ghost" onClick={() => mutate.mutate({ path: `/settings/tags/${t.id}`, method: 'PATCH', body: { isActive: !t.isActive } })}>
                    {t.isActive ? 'Disable' : 'Enable'}
                  </Button>,
                ],
              }))}
            />
          </section>
        </div>
      )}

      {tab === 'hangar' && (
        <div className="space-y-8">
          <section className="space-y-3">
            <h2 className="font-display text-lg font-semibold text-ink">Airframes</h2>
            <form onSubmit={submitAirframe} className="grid grid-cols-1 items-end gap-3 border border-chart bg-surface p-4 sm:grid-cols-3">
              <Input id="af-code" label="Reg Code" required placeholder="ESP-LL-27" value={afCode} onChange={(e) => setAfCode(e.target.value)} className="font-mono uppercase" />
              <Input id="af-name" label="Nama Airframe" required placeholder="LELA Long Range V2" value={afName} onChange={(e) => setAfName(e.target.value)} />
              <Select id="af-div" label="Divisi" value={afDiv || activeDivs[0]?.id || ''} onChange={(e) => setAfDiv(e.target.value)}>
                {activeDivs.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </Select>
              <Select id="af-motor" label="Default Motor" value={afMotor} onChange={(e) => setAfMotor(e.target.value)}>
                <option value="">Tanpa default</option>
                {motors.filter((m) => m.isActive).map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
              </Select>
              <Select id="af-prop" label="Default Propeller" value={afProp} onChange={(e) => setAfProp(e.target.value)}>
                <option value="">Tanpa default</option>
                {props.filter((p) => p.isActive).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </Select>
              <Button type="submit" variant="primary" icon={<Plus className="h-4 w-4 shrink-0" strokeWidth={1.5} />}>Add Airframe</Button>
            </form>
            <Logbook
              loading={airframesQ.isLoading}
              columns={[
                { key: 'code', header: 'Reg Code' },
                { key: 'name', header: 'Airframe' },
                { key: 'div', header: 'Division' },
                { key: 'setup', header: 'Default Motor / Prop' },
                { key: 'status', header: 'Status' },
                { key: 'act', header: 'Action', align: 'right' },
              ]}
              rows={(airframesQ.data?.items ?? []).map((a) => ({
                id: a.id,
                cells: [
                  <span key="c" className="font-mono font-semibold text-ink">{a.regCode}</span>,
                  a.name,
                  a.divisionName,
                  <span key="m" className="text-sm text-body">
                    {a.defaultMotorName ?? '-'} / {a.defaultPropellerName ?? '-'}
                  </span>,
                  <Select
                    aria-label={`Status ${a.regCode}`}
                    value={a.status}
                    onChange={(e) => mutate.mutate({ path: `/settings/airframes/${a.id}`, method: 'PATCH', body: { status: e.target.value } })}
                  >
                    <option value="OPERATIONAL">OPERATIONAL</option>
                    <option value="MAINTENANCE">MAINTENANCE</option>
                    <option value="RETIRED">RETIRED</option>
                  </Select>,
                  <Button
                    key="d"
                    variant="ghost"
                    onClick={() => mutate.mutate({ path: `/settings/airframes/${a.id}`, method: 'DELETE' })}
                    icon={<Trash2 className="h-3.5 w-3.5 shrink-0 text-danger" strokeWidth={1.5} />}
                  >
                    Archive
                  </Button>,
                ],
              }))}
            />
          </section>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <section className="space-y-3">
              <h2 className="font-display text-lg font-semibold text-ink">Motors</h2>
              <form onSubmit={submitMotor} className="grid grid-cols-1 items-end gap-3 border border-chart bg-surface p-4 sm:grid-cols-2">
                <div className="sm:col-span-2"><Input id="m-name" label="Nama Motor" required placeholder="cth. SunnySky X2820 800KV" value={motorName} onChange={(e) => setMotorName(e.target.value)} /></div>
                <Input id="m-kv" label="KV" type="number" placeholder="800" value={motorKv} onChange={(e) => setMotorKv(e.target.value)} className="font-mono" />
                <Input id="m-watt" label="Max Power (W)" type="number" placeholder="900" value={motorWatt} onChange={(e) => setMotorWatt(e.target.value)} className="font-mono" />
                <div className="sm:col-span-2"><Button type="submit" variant="secondary" className="w-full">Add Motor</Button></div>
              </form>
              <Logbook
                loading={motorsQ.isLoading}
                columns={[{ key: 'name', header: 'Motor' }, { key: 'status', header: 'Status' }, { key: 'act', header: 'Action', align: 'right' }]}
                rows={motors.map((m) => ({
                  id: m.id,
                  cells: [
                    m.name,
                    <StatusChip key="s" tone={m.isActive ? 'ready' : 'neutral'}>{m.isActive ? 'Active' : 'Inactive'}</StatusChip>,
                    <Button key="a" variant="ghost" onClick={() => mutate.mutate({ path: `/settings/motors/${m.id}`, method: 'PATCH', body: { isActive: !m.isActive } })}>
                      {m.isActive ? 'Disable' : 'Enable'}
                    </Button>,
                  ],
                }))}
              />
            </section>

            <section className="space-y-3">
              <h2 className="font-display text-lg font-semibold text-ink">Propellers</h2>
              <form onSubmit={submitProp} className="grid grid-cols-1 items-end gap-3 border border-chart bg-surface p-4 sm:grid-cols-2">
                <div className="sm:col-span-2"><Input id="p-name" label="Nama Propeller" required placeholder="cth. APC 15x8E" value={propName} onChange={(e) => setPropName(e.target.value)} /></div>
                <Input id="p-dia" label="Diameter (in)" type="number" step="0.1" placeholder="15" value={propDia} onChange={(e) => setPropDia(e.target.value)} className="font-mono" />
                <Input id="p-pit" label="Pitch (in)" type="number" step="0.1" placeholder="8" value={propPitch} onChange={(e) => setPropPitch(e.target.value)} className="font-mono" />
                <div className="sm:col-span-2"><Button type="submit" variant="secondary" className="w-full">Add Propeller</Button></div>
              </form>
              <Logbook
                loading={propsQ.isLoading}
                columns={[{ key: 'name', header: 'Propeller' }, { key: 'status', header: 'Status' }, { key: 'act', header: 'Action', align: 'right' }]}
                rows={props.map((p) => ({
                  id: p.id,
                  cells: [
                    p.name,
                    <StatusChip key="s" tone={p.isActive ? 'ready' : 'neutral'}>{p.isActive ? 'Active' : 'Inactive'}</StatusChip>,
                    <Button key="a" variant="ghost" onClick={() => mutate.mutate({ path: `/settings/propellers/${p.id}`, method: 'PATCH', body: { isActive: !p.isActive } })}>
                      {p.isActive ? 'Disable' : 'Enable'}
                    </Button>,
                  ],
                }))}
              />
            </section>
          </div>
        </div>
      )}

      {tab === 'checklists' && (
        <section className="space-y-4">
          <h2 className="font-display text-lg font-semibold text-ink">Pre-Flight Checklist Builder</h2>
          <form onSubmit={submitChecklist} className="grid grid-cols-1 items-end gap-3 border border-chart bg-surface p-4 sm:grid-cols-4">
            <div className="sm:col-span-2"><Input id="chk-label" label="Item Checklist" required placeholder="cth. Cek CG pesawat sesuai tanda sayap" value={chkLabel} onChange={(e) => setChkLabel(e.target.value)} /></div>
            <Select id="chk-div" label="Divisi" value={chkDiv} onChange={(e) => setChkDiv(e.target.value)}>
              <option value="">Global (Semua Divisi)</option>
              {activeDivs.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </Select>
            <Input id="chk-order" label="Urutan" type="number" min={0} value={chkOrder} onChange={(e) => setChkOrder(e.target.value)} className="font-mono" />
            <div className="sm:col-span-4"><Button type="submit" variant="primary" icon={<Plus className="h-4 w-4 shrink-0" strokeWidth={1.5} />}>Add Checklist Item</Button></div>
          </form>
          <Logbook
            loading={checksQ.isLoading}
            columns={[{ key: 'ord', header: '#' }, { key: 'scope', header: 'Scope' }, { key: 'label', header: 'Checklist Item' }, { key: 'status', header: 'Status' }, { key: 'act', header: 'Action', align: 'right' }]}
            rows={(checksQ.data?.items ?? []).map((item) => ({
              id: item.id,
              cells: [
                <span key="o" className="font-mono tabular-nums">{item.sortOrder}</span>,
                <StatusChip key="sc" tone={item.divisionId ? 'navy' : 'neutral'}>
                  {item.divisionId ? (divMap.get(item.divisionId) ?? 'Divisi') : 'Semua divisi'}
                </StatusChip>,
                item.label,
                <StatusChip key="st" tone={item.isActive ? 'ready' : 'neutral'}>{item.isActive ? 'Active' : 'Inactive'}</StatusChip>,
                <Button key="a" variant="ghost" onClick={() => mutate.mutate({ path: `/settings/checklists/${item.id}`, method: 'PATCH', body: { isActive: !item.isActive } })}>
                  {item.isActive ? 'Disable' : 'Enable'}
                </Button>,
              ],
            }))}
          />
        </section>
      )}

      {tab === 'templates' && (
        <div className="space-y-8">
          <section className="space-y-3">
            <h2 className="font-display text-lg font-semibold text-ink">Research Note Templates</h2>
            <form onSubmit={submitTemplate} className="grid grid-cols-1 items-end gap-3 border border-chart bg-surface p-4 sm:grid-cols-2">
              <Input id="tpl-name" label="Nama Template" required placeholder="cth. Post-Crash Root Cause" value={tplName} onChange={(e) => setTplName(e.target.value)} />
              <Input id="tpl-desc" label="Deskripsi" placeholder="Ringkasan kapan template ini dipakai" value={tplDesc} onChange={(e) => setTplDesc(e.target.value)} />
              <div className="sm:col-span-2"><Input id="tpl-sec" label="Judul Bagian (pisah koma)" value={tplSections} onChange={(e) => setTplSections(e.target.value)} /></div>
              <div className="sm:col-span-2"><Button type="submit" variant="primary" icon={<Plus className="h-4 w-4 shrink-0" strokeWidth={1.5} />}>Add Note Template</Button></div>
            </form>
            <Logbook
              loading={templatesQ.isLoading}
              columns={[{ key: 'name', header: 'Template' }, { key: 'desc', header: 'Description' }, { key: 'status', header: 'Status' }, { key: 'act', header: 'Action', align: 'right' }]}
              rows={(templatesQ.data?.items ?? []).map((t) => ({
                id: t.id,
                cells: [
                  <span key="n" className="font-semibold text-ink">{t.name}</span>,
                  <span key="d" className="text-sm text-body">{t.description || '-'}</span>,
                  <StatusChip key="s" tone={t.isActive ? 'ready' : 'neutral'}>{t.isActive ? 'Active' : 'Inactive'}</StatusChip>,
                  <Button key="a" variant="ghost" onClick={() => mutate.mutate({ path: `/settings/templates/${t.id}`, method: 'PATCH', body: { isActive: !t.isActive } })}>
                    {t.isActive ? 'Disable' : 'Enable'}
                  </Button>,
                ],
              }))}
            />
          </section>

          <section className="space-y-3">
            <h2 className="font-display text-lg font-semibold text-ink">Reference Categories</h2>
            <form onSubmit={submitRefCat} className="grid grid-cols-1 items-end gap-3 border border-chart bg-surface p-4 sm:grid-cols-3">
              <Input id="cat-name" label="Nama Kategori" required placeholder="cth. Composite Fabrication" value={catName} onChange={(e) => setCatName(e.target.value)} />
              <Input id="cat-desc" label="Deskripsi" placeholder="Panduan singkat kategori" value={catDesc} onChange={(e) => setCatDesc(e.target.value)} />
              <Button type="submit" variant="secondary" icon={<Plus className="h-4 w-4 shrink-0" strokeWidth={1.5} />}>Add Category</Button>
            </form>
            <Logbook
              loading={refCatsQ.isLoading}
              columns={[{ key: 'name', header: 'Category' }, { key: 'desc', header: 'Description' }, { key: 'status', header: 'Status' }, { key: 'act', header: 'Action', align: 'right' }]}
              rows={(refCatsQ.data?.items ?? []).map((c) => ({
                id: c.id,
                cells: [
                  <span key="n" className="font-semibold text-ink">{c.name}</span>,
                  <span key="d" className="text-sm text-body">{c.description || '-'}</span>,
                  <StatusChip key="s" tone={c.isActive ? 'ready' : 'neutral'}>{c.isActive ? 'Active' : 'Inactive'}</StatusChip>,
                  <Button key="a" variant="ghost" onClick={() => mutate.mutate({ path: `/settings/reference-categories/${c.id}`, method: 'PATCH', body: { isActive: !c.isActive } })}>
                    {c.isActive ? 'Disable' : 'Enable'}
                  </Button>,
                ],
              }))}
            />
          </section>
        </div>
      )}
    </div>
  );
}
