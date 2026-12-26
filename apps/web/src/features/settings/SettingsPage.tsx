import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { enumLabel } from '@espyro/shared';
import { Archive, Eye, EyeOff, Pencil, Plus, Trash2 } from 'lucide-react';
import { PageHeader } from '../../components/ui/AviationMotifs';
import { Button } from '../../components/ui/Button';
import { Banner } from '../../components/ui/Feedback';
import { ActionIconGroup } from '../../components/ui/IconActions';
import { Input, Select } from '../../components/ui/Input';
import { Logbook } from '../../components/ui/Logbook';
import { ActiveState } from '../../components/ui/StatusChip';
import { Tabs } from '../../components/ui/Tabs';
import { ApiError, apiRequest } from '../../lib/api';
import {
  SettingsDeleteDialog,
  SettingsEditDialog,
  type AirframeItem,
  type ChecklistItemRecord,
  type DivisionItem,
  type MotorItem,
  type NoteTemplateItem,
  type PropellerItem,
  type RefCategoryItem,
  type SettingsDeleteTarget,
  type SettingsEditTarget,
  type SubteamItem,
  type TagItem,
} from './SettingsDialogs';

type SettingsTab = 'taxonomy' | 'hangar' | 'checklists' | 'templates';

const TABS: { id: SettingsTab; label: string }[] = [
  { id: 'taxonomy', label: 'Taxonomy' },
  { id: 'hangar', label: 'Hangar & Propulsion' },
  { id: 'checklists', label: 'Checklists' },
  { id: 'templates', label: 'Templates' },
];

function formatMotorSpecs(specs: Record<string, unknown>): string | null {
  const parts: string[] = [];
  if (typeof specs.kv === 'number' && Number.isFinite(specs.kv)) parts.push(`${specs.kv} KV`);
  if (typeof specs.maxPowerW === 'number' && Number.isFinite(specs.maxPowerW)) parts.push(`${specs.maxPowerW} W`);
  return parts.length > 0 ? parts.join(' · ') : null;
}

function formatPropSpecs(specs: Record<string, unknown>): string | null {
  const dia = typeof specs.diameterIn === 'number' && Number.isFinite(specs.diameterIn) ? specs.diameterIn : null;
  const pitch = typeof specs.pitchIn === 'number' && Number.isFinite(specs.pitchIn) ? specs.pitchIn : null;
  if (dia !== null && pitch !== null) return `${dia}x${pitch} in`;
  if (dia !== null) return `${dia} in`;
  if (pitch !== null) return `Pitch ${pitch} in`;
  return null;
}

interface SettingsMutationVars {
  path: string;
  method: 'POST' | 'PATCH' | 'DELETE';
  body?: unknown;
  successText?: string;
  closeEdit?: boolean;
  closeDelete?: boolean;
}

export function SettingsPage() {
  const qc = useQueryClient();
  const [tab, setTab] = useState<SettingsTab>('taxonomy');
  const [banner, setBanner] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);
  const [editTarget, setEditTarget] = useState<SettingsEditTarget | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<SettingsDeleteTarget | null>(null);

  const divisionsQ = useQuery({ queryKey: ['settings', 'divisions'], queryFn: () => apiRequest<{ items: DivisionItem[] }>('/settings/divisions') });
  const subteamsQ = useQuery({ queryKey: ['settings', 'subteams'], queryFn: () => apiRequest<{ items: SubteamItem[] }>('/settings/subteams') });
  const tagsQ = useQuery({ queryKey: ['settings', 'tags'], queryFn: () => apiRequest<{ items: TagItem[] }>('/settings/tags') });
  const motorsQ = useQuery({ queryKey: ['settings', 'motors'], queryFn: () => apiRequest<{ items: MotorItem[] }>('/settings/motors') });
  const propsQ = useQuery({ queryKey: ['settings', 'propellers'], queryFn: () => apiRequest<{ items: PropellerItem[] }>('/settings/propellers') });
  const airframesQ = useQuery({ queryKey: ['settings', 'airframes'], queryFn: () => apiRequest<{ items: AirframeItem[] }>('/settings/airframes') });
  const checksQ = useQuery({ queryKey: ['settings', 'checklists'], queryFn: () => apiRequest<{ items: ChecklistItemRecord[] }>('/settings/checklists') });
  const templatesQ = useQuery({ queryKey: ['settings', 'templates'], queryFn: () => apiRequest<{ items: NoteTemplateItem[] }>('/settings/templates') });
  const refCatsQ = useQuery({ queryKey: ['settings', 'ref-cats'], queryFn: () => apiRequest<{ items: RefCategoryItem[] }>('/settings/reference-categories') });

  function invalidateAll() {
    qc.invalidateQueries({ queryKey: ['settings'] });
    qc.invalidateQueries({ queryKey: ['bootstrap'] });
  }

  const mutate = useMutation({
    mutationFn: ({ path, method, body }: SettingsMutationVars) =>
      apiRequest(path, { method, ...(body !== undefined ? { body: JSON.stringify(body) } : {}) }),
    onSuccess: (_data, vars) => {
      invalidateAll();
      if (vars.closeEdit) setEditTarget(null);
      if (vars.closeDelete) setDeleteTarget(null);
      setBanner({ tone: 'ok', text: vars.successText ?? 'Perubahan berhasil disimpan.' });
    },
    onError: (err, vars) => {
      if (vars.closeDelete) setDeleteTarget(null);
      setBanner({ tone: 'err', text: err instanceof ApiError ? err.message : 'Gagal menyimpan data.' });
    },
  });

  const [divName, setDivName] = useState(''); const [divCode, setDivCode] = useState('');
  const [subName, setSubName] = useState('');
  const [tagName, setTagName] = useState(''); const [tagCat, setTagCat] = useState<'SEASON' | 'TOPIC'>('SEASON');
  const [motorName, setMotorName] = useState(''); const [motorKv, setMotorKv] = useState(''); const [motorWatt, setMotorWatt] = useState('');
  const [propName, setPropName] = useState(''); const [propDia, setPropDia] = useState(''); const [propPitch, setPropPitch] = useState('');
  const [afCode, setAfCode] = useState(''); const [afName, setAfName] = useState(''); const [afDiv, setAfDiv] = useState('');
  const [afMotor, setAfMotor] = useState(''); const [afProp, setAfProp] = useState('');
  const [chkLabel, setChkLabel] = useState(''); const [chkDiv, setChkDiv] = useState(''); const [chkOrder, setChkOrder] = useState('');
  const [chkSection, setChkSection] = useState(''); const [chkRequired, setChkRequired] = useState('yes');
  const [tplName, setTplName] = useState(''); const [tplDesc, setTplDesc] = useState(''); const [tplSections, setTplSections] = useState('Tujuan, Konfigurasi, Hasil, Kesimpulan');
  const [catName, setCatName] = useState(''); const [catDesc, setCatDesc] = useState('');

  const divisions = divisionsQ.data?.items ?? [];
  const activeDivs = divisions.filter((d) => d.isActive);
  const motors = motorsQ.data?.items ?? [];
  const props = propsQ.data?.items ?? [];
  const divMap = new Map(divisions.map((d) => [d.id, d.name]));

  function rowActions(
    labelPrefix: string,
    edit: SettingsEditTarget,
    isActive: boolean,
    togglePath: string,
    del: SettingsDeleteTarget,
    toggleBody?: Record<string, unknown>,
    toggleLabel?: { active: string; inactive: string },
  ) {
    const nextActive = !isActive;
    const activeText = toggleLabel?.active ?? 'Nonaktifkan';
    const inactiveText = toggleLabel?.inactive ?? 'Aktifkan';
    return (
      <div className="inline-flex justify-end">
        <ActionIconGroup
          label={`Aksi ${labelPrefix}`}
          items={[
            {
              id: 'edit',
              label: 'Edit',
              iconKey: 'edit',
              tone: 'default',
              icon: <Pencil className="h-4 w-4" strokeWidth={1.65} />,
              onClick: () => setEditTarget(edit),
            },
            {
              id: 'toggle',
              label: isActive ? activeText : inactiveText,
              iconKey: isActive ? 'eye-off' : 'eye',
              tone: isActive ? 'warn' : 'ready',
              icon: isActive
                ? <EyeOff className="h-4 w-4" strokeWidth={1.65} />
                : <Eye className="h-4 w-4" strokeWidth={1.65} />,
              onClick: () =>
                mutate.mutate({
                  path: togglePath,
                  method: 'PATCH',
                  body: toggleBody ?? { isActive: nextActive },
                  successText: `${del.kindLabel} "${del.name}" ${isActive ? 'dinonaktifkan' : 'diaktifkan'}.`,
                }),
            },
            {
              id: 'delete',
              label: del.isArchive ? 'Arsipkan Airframe' : 'Hapus',
              iconKey: 'delete',
              tone: 'danger',
              icon: del.isArchive
                ? <Archive className="h-4 w-4" strokeWidth={1.65} />
                : <Trash2 className="h-4 w-4" strokeWidth={1.65} />,
              onClick: () => setDeleteTarget(del),
            },
          ]}
        />
      </div>
    );
  }

  function submitDiv(e: FormEvent) {
    e.preventDefault();
    const label = divName.trim();
    mutate.mutate({
      path: '/settings/divisions',
      method: 'POST',
      body: { name: divName, code: divCode, sortOrder: divisions.length + 1 },
      successText: `Divisi "${label}" ditambahkan.`,
    });
    setDivName(''); setDivCode('');
  }
  function submitSub(e: FormEvent) {
    e.preventDefault();
    const label = subName.trim();
    mutate.mutate({
      path: '/settings/subteams',
      method: 'POST',
      body: { name: subName, sortOrder: (subteamsQ.data?.items.length ?? 0) + 1 },
      successText: `Sub-tim "${label}" ditambahkan.`,
    });
    setSubName('');
  }
  function submitTag(e: FormEvent) {
    e.preventDefault();
    const label = tagName.trim();
    mutate.mutate({
      path: '/settings/tags',
      method: 'POST',
      body: { name: tagName, category: tagCat },
      successText: `Tag "${label}" ditambahkan.`,
    });
    setTagName('');
  }
  function submitMotor(e: FormEvent) {
    e.preventDefault();
    const label = motorName.trim();
    mutate.mutate({
      path: '/settings/motors',
      method: 'POST',
      body: { name: motorName, specsJson: { ...(motorKv ? { kv: Number(motorKv) } : {}), ...(motorWatt ? { maxPowerW: Number(motorWatt) } : {}) } },
      successText: `Motor "${label}" ditambahkan.`,
    });
    setMotorName(''); setMotorKv(''); setMotorWatt('');
  }
  function submitProp(e: FormEvent) {
    e.preventDefault();
    const label = propName.trim();
    mutate.mutate({
      path: '/settings/propellers',
      method: 'POST',
      body: { name: propName, specsJson: { ...(propDia ? { diameterIn: Number(propDia) } : {}), ...(propPitch ? { pitchIn: Number(propPitch) } : {}) } },
      successText: `Propeller "${label}" ditambahkan.`,
    });
    setPropName(''); setPropDia(''); setPropPitch('');
  }
  function submitAirframe(e: FormEvent) {
    e.preventDefault();
    const divId = afDiv || activeDivs[0]?.id;
    if (!divId) return;
    const label = afCode.trim().toUpperCase();
    mutate.mutate({
      path: '/settings/airframes',
      method: 'POST',
      body: { regCode: afCode, name: afName, divisionId: divId, defaultMotorId: afMotor || null, defaultPropellerId: afProp || null },
      successText: `Airframe "${label}" ditambahkan.`,
    });
    setAfCode(''); setAfName(''); setAfMotor(''); setAfProp('');
  }
  function submitChecklist(e: FormEvent) {
    e.preventDefault();
    mutate.mutate({
      path: '/settings/checklists',
      method: 'POST',
      body: {
        label: chkLabel,
        section: chkSection,
        isRequired: chkRequired === 'yes',
        divisionId: chkDiv || null,
        // Blank means last
        sortOrder: chkOrder ? Number(chkOrder) : Math.max(0, ...(checksQ.data?.items ?? []).map((i) => i.sortOrder)) + 1,
      },
      successText: 'Item checklist ditambahkan.',
    });
    setChkLabel(''); setChkOrder('');
  }
  function submitTemplate(e: FormEvent) {
    e.preventDefault();
    const label = tplName.trim();
    const contentJson = tplSections
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .flatMap((heading) => [
        { type: 'heading', content: heading },
        { type: 'paragraph', content: '' },
      ]);
    mutate.mutate({
      path: '/settings/templates',
      method: 'POST',
      body: { name: tplName, description: tplDesc, contentJson },
      successText: `Template "${label}" ditambahkan.`,
    });
    setTplName(''); setTplDesc('');
  }
  function submitRefCat(e: FormEvent) {
    e.preventDefault();
    const label = catName.trim();
    mutate.mutate({
      path: '/settings/reference-categories',
      method: 'POST',
      body: { name: catName, description: catDesc, sortOrder: (refCatsQ.data?.items.length ?? 0) + 1 },
      successText: `Kategori "${label}" ditambahkan.`,
    });
    setCatName(''); setCatDesc('');
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Modular Settings"
        description="Atur daftar divisi, komponen wahana, checklist, dan template tim."
      />

      {banner && (
        <Banner tone={banner.tone} onClose={() => setBanner(null)}>
          {banner.text}
        </Banner>
      )}

      <Tabs label="Bagian Settings" value={tab} onChange={setTab} items={TABS}>
        {tab === 'taxonomy' && (
          <div className="space-y-8">
            <section className="space-y-3">
              <h2 className="font-display text-xl font-semibold tracking-[-0.02em] text-hangar">Divisions</h2>
              <form onSubmit={submitDiv} className="panel grid grid-cols-1 items-end gap-3 p-5 sm:grid-cols-4">
                <div className="sm:col-span-2"><Input id="div-name" label="Nama Divisi" required placeholder="cth. VTOL" value={divName} onChange={(e) => setDivName(e.target.value)} /></div>
                <Input id="div-code" label="Kode" required placeholder="VTOL" value={divCode} onChange={(e) => setDivCode(e.target.value)} className="font-mono uppercase" />
                <Button type="submit" variant="secondary" icon={<Plus className="h-4 w-4 shrink-0" strokeWidth={1.5} />}>Add Division</Button>
              </form>
              <Logbook
                loading={divisionsQ.isLoading}
                columns={[{ key: 'code', header: 'Code' }, { key: 'name', header: 'Name' }, { key: 'status', header: 'Status' }, { key: 'act', header: 'Action', align: 'right' }]}
                rows={divisions.map((d) => ({
                  id: d.id,
                  cells: [
                    <span key="c" className="font-mono font-semibold text-ink">{d.code}</span>,
                    d.name,
                    <ActiveState key="s" active={d.isActive} />,
                    rowActions(
                      d.name,
                      { kind: 'division', item: d },
                      d.isActive,
                      `/settings/divisions/${d.id}`,
                      { path: `/settings/divisions/${d.id}`, name: d.name, kindLabel: 'Divisi' },
                    ),
                  ],
                }))}
              />
            </section>

            <section className="space-y-3">
              <h2 className="font-display text-xl font-semibold tracking-[-0.02em] text-hangar">Sub-teams</h2>
              <form onSubmit={submitSub} className="panel grid grid-cols-1 items-end gap-3 p-5 sm:grid-cols-3">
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
                    <ActiveState key="s" active={s.isActive} />,
                    rowActions(
                      s.name,
                      { kind: 'subteam', item: s },
                      s.isActive,
                      `/settings/subteams/${s.id}`,
                      { path: `/settings/subteams/${s.id}`, name: s.name, kindLabel: 'Sub-tim' },
                    ),
                  ],
                }))}
              />
            </section>

            <section className="space-y-3">
              <h2 className="font-display text-xl font-semibold tracking-[-0.02em] text-hangar">Season & Topic Tags</h2>
              <form onSubmit={submitTag} className="panel grid grid-cols-1 items-end gap-3 p-5 sm:grid-cols-4">
                <div className="sm:col-span-2"><Input id="tag-name" label="Nama Tag" required placeholder="cth. KRTI 2027" value={tagName} onChange={(e) => setTagName(e.target.value)} /></div>
                <Select id="tag-cat" label="Kategori" value={tagCat} onChange={(e) => setTagCat(e.target.value as 'SEASON' | 'TOPIC')}>
                  <option value="SEASON">Season</option>
                  <option value="TOPIC">Topic</option>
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
                    enumLabel(t.category),
                    <ActiveState key="s" active={t.isActive} />,
                    rowActions(
                      t.name,
                      { kind: 'tag', item: t },
                      t.isActive,
                      `/settings/tags/${t.id}`,
                      { path: `/settings/tags/${t.id}`, name: t.name, kindLabel: 'Tag' },
                    ),
                  ],
                }))}
              />
            </section>
          </div>
        )}

        {tab === 'hangar' && (
          <div className="space-y-8">
            <section className="space-y-3">
              <h2 className="font-display text-xl font-semibold tracking-[-0.02em] text-hangar">Airframes</h2>
              <form onSubmit={submitAirframe} className="panel grid grid-cols-1 items-end gap-3 p-5 sm:grid-cols-3">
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
                <Button type="submit" variant="secondary" icon={<Plus className="h-4 w-4 shrink-0" strokeWidth={1.5} />}>Add Airframe</Button>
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
                rows={(airframesQ.data?.items ?? []).map((a) => {
                  const isOperational = a.status !== 'RETIRED';
                  return {
                    id: a.id,
                    cells: [
                      <span key="c" className="font-mono font-semibold text-ink">{a.regCode}</span>,
                      a.name,
                      a.divisionName,
                      <span key="m" className="text-sm text-body">
                        {a.defaultMotorName ?? '-'} / {a.defaultPropellerName ?? '-'}
                      </span>,
                      <Select
                        key="st"
                        aria-label={`Status ${a.regCode}`}
                        value={a.status}
                        onChange={(e) =>
                          mutate.mutate({
                            path: `/settings/airframes/${a.id}`,
                            method: 'PATCH',
                            body: { status: e.target.value },
                            successText: `Status airframe "${a.regCode}" diperbarui.`,
                          })
                        }
                      >
                        <option value="OPERATIONAL">Operational</option>
                        <option value="MAINTENANCE">Maintenance</option>
                        <option value="RETIRED">Retired</option>
                      </Select>,
                      rowActions(
                        a.regCode,
                        { kind: 'airframe', item: a },
                        isOperational,
                        `/settings/airframes/${a.id}`,
                        { path: `/settings/airframes/${a.id}`, name: `${a.regCode} (${a.name})`, kindLabel: 'Airframe', isArchive: true },
                        { status: isOperational ? 'RETIRED' : 'OPERATIONAL' },
                      ),
                    ],
                  };
                })}
              />
            </section>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <section className="space-y-3">
                <h2 className="font-display text-xl font-semibold tracking-[-0.02em] text-hangar">Motors</h2>
                <form onSubmit={submitMotor} className="panel grid grid-cols-1 items-end gap-3 p-5 sm:grid-cols-2">
                  <div className="sm:col-span-2"><Input id="m-name" label="Nama Motor" required placeholder="cth. SunnySky X2820 800KV" value={motorName} onChange={(e) => setMotorName(e.target.value)} /></div>
                  <Input id="m-kv" label="KV" type="number" placeholder="800" value={motorKv} onChange={(e) => setMotorKv(e.target.value)} />
                  <Input id="m-watt" label="Max Power (W)" type="number" placeholder="900" value={motorWatt} onChange={(e) => setMotorWatt(e.target.value)} />
                  <div className="sm:col-span-2"><Button type="submit" variant="secondary" className="w-full" icon={<Plus className="h-4 w-4 shrink-0" strokeWidth={1.5} />}>Add Motor</Button></div>
                </form>
                <Logbook
                  loading={motorsQ.isLoading}
                  columns={[{ key: 'name', header: 'Motor' }, { key: 'status', header: 'Status' }, { key: 'act', header: 'Action', align: 'right' }]}
                  rows={motors.map((m) => {
                    const spec = formatMotorSpecs(m.specsJson);
                    return {
                      id: m.id,
                      cells: [
                        <div key="n" className="min-w-0">
                          <div className="font-medium text-ink">{m.name}</div>
                          {spec && <div className="text-[13px] tabular-nums text-muted">{spec}</div>}
                        </div>,
                        <ActiveState key="s" active={m.isActive} />,
                        rowActions(
                          m.name,
                          { kind: 'motor', item: m },
                          m.isActive,
                          `/settings/motors/${m.id}`,
                          { path: `/settings/motors/${m.id}`, name: m.name, kindLabel: 'Motor' },
                        ),
                      ],
                    };
                  })}
                />
              </section>

              <section className="space-y-3">
                <h2 className="font-display text-xl font-semibold tracking-[-0.02em] text-hangar">Propellers</h2>
                <form onSubmit={submitProp} className="panel grid grid-cols-1 items-end gap-3 p-5 sm:grid-cols-2">
                  <div className="sm:col-span-2"><Input id="p-name" label="Nama Propeller" required placeholder="cth. APC 15x8E" value={propName} onChange={(e) => setPropName(e.target.value)} /></div>
                  <Input id="p-dia" label="Diameter (in)" type="number" step="0.1" placeholder="15" value={propDia} onChange={(e) => setPropDia(e.target.value)} />
                  <Input id="p-pit" label="Pitch (in)" type="number" step="0.1" placeholder="8" value={propPitch} onChange={(e) => setPropPitch(e.target.value)} />
                  <div className="sm:col-span-2"><Button type="submit" variant="secondary" className="w-full" icon={<Plus className="h-4 w-4 shrink-0" strokeWidth={1.5} />}>Add Propeller</Button></div>
                </form>
                <Logbook
                  loading={propsQ.isLoading}
                  columns={[{ key: 'name', header: 'Propeller' }, { key: 'status', header: 'Status' }, { key: 'act', header: 'Action', align: 'right' }]}
                  rows={props.map((p) => {
                    const spec = formatPropSpecs(p.specsJson);
                    return {
                      id: p.id,
                      cells: [
                        <div key="n" className="min-w-0">
                          <div className="font-medium text-ink">{p.name}</div>
                          {spec && <div className="text-[13px] tabular-nums text-muted">{spec}</div>}
                        </div>,
                        <ActiveState key="s" active={p.isActive} />,
                        rowActions(
                          p.name,
                          { kind: 'propeller', item: p },
                          p.isActive,
                          `/settings/propellers/${p.id}`,
                          { path: `/settings/propellers/${p.id}`, name: p.name, kindLabel: 'Propeller' },
                        ),
                      ],
                    };
                  })}
                />
              </section>
            </div>
          </div>
        )}

        {tab === 'checklists' && (
          <section className="space-y-4">
            <h2 className="font-display text-xl font-semibold tracking-[-0.02em] text-hangar">Pre-Flight Checklist Builder</h2>
            <form onSubmit={submitChecklist} className="panel grid grid-cols-1 items-end gap-3 p-5 sm:grid-cols-4">
              <div className="sm:col-span-2"><Input id="chk-label" label="Item Checklist" required placeholder="cth. Cek CG pesawat sesuai tanda sayap" value={chkLabel} onChange={(e) => setChkLabel(e.target.value)} /></div>
              <div className="sm:col-span-2"><Input id="chk-section" label="Kelompok" list="chk-sections" placeholder="cth. Elektrik" value={chkSection} onChange={(e) => setChkSection(e.target.value)} /></div>
              <div className="sm:col-span-2">
                <Select id="chk-div" label="Divisi" value={chkDiv} onChange={(e) => setChkDiv(e.target.value)}>
                  <option value="">Global (Semua Divisi)</option>
                  {activeDivs.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                </Select>
              </div>
              <Select id="chk-required" label="Sifat" value={chkRequired} onChange={(e) => setChkRequired(e.target.value)}>
                <option value="yes">Wajib</option>
                <option value="no">Opsional</option>
              </Select>
              <Input id="chk-order" label="Urutan" type="number" min={0} placeholder="Paling akhir" value={chkOrder} onChange={(e) => setChkOrder(e.target.value)} />
              <datalist id="chk-sections">
                {[...new Set((checksQ.data?.items ?? []).map((i) => i.section).filter(Boolean))].map((s) => <option key={s} value={s} />)}
              </datalist>
              <div className="sm:col-span-4"><Button type="submit" variant="secondary" icon={<Plus className="h-4 w-4 shrink-0" strokeWidth={1.5} />}>Add Checklist Item</Button></div>
            </form>
            <Logbook
              loading={checksQ.isLoading}
              columns={[{ key: 'ord', header: '#' }, { key: 'scope', header: 'Scope' }, { key: 'label', header: 'Checklist Item' }, { key: 'status', header: 'Status' }, { key: 'act', header: 'Action', align: 'right' }]}
              rows={(checksQ.data?.items ?? []).map((item) => ({
                id: item.id,
                cells: [
                  <span key="o" className="tabular-nums">{item.sortOrder}</span>,
                  item.divisionId ? (divMap.get(item.divisionId) ?? 'Divisi') : 'Semua divisi',
                  <div key="l" className="min-w-0">
                    <div>{item.label}</div>
                    <div className="text-[13px] text-muted">{[item.section, !item.isRequired && 'Opsional'].filter(Boolean).join(', ')}</div>
                  </div>,
                  <ActiveState key="st" active={item.isActive} />,
                  rowActions(
                    item.label,
                    { kind: 'checklist', item },
                    item.isActive,
                    `/settings/checklists/${item.id}`,
                    { path: `/settings/checklists/${item.id}`, name: item.label, kindLabel: 'Checklist' },
                  ),
                ],
              }))}
            />
          </section>
        )}

        {tab === 'templates' && (
          <div className="space-y-8">
            <section className="space-y-3">
              <h2 className="font-display text-xl font-semibold tracking-[-0.02em] text-hangar">Research Note Templates</h2>
              <form onSubmit={submitTemplate} className="panel grid grid-cols-1 items-end gap-3 p-5 sm:grid-cols-2">
                <Input id="tpl-name" label="Nama Template" required placeholder="cth. Post-Crash Root Cause" value={tplName} onChange={(e) => setTplName(e.target.value)} />
                <Input id="tpl-desc" label="Deskripsi" placeholder="Ringkasan kapan template ini dipakai" value={tplDesc} onChange={(e) => setTplDesc(e.target.value)} />
                <div className="sm:col-span-2"><Input id="tpl-sec" label="Judul Bagian (pisah koma)" value={tplSections} onChange={(e) => setTplSections(e.target.value)} /></div>
                <div className="sm:col-span-2"><Button type="submit" variant="secondary" icon={<Plus className="h-4 w-4 shrink-0" strokeWidth={1.5} />}>Add Note Template</Button></div>
              </form>
              <Logbook
                loading={templatesQ.isLoading}
                columns={[{ key: 'name', header: 'Template' }, { key: 'desc', header: 'Description' }, { key: 'status', header: 'Status' }, { key: 'act', header: 'Action', align: 'right' }]}
                rows={(templatesQ.data?.items ?? []).map((t) => ({
                  id: t.id,
                  cells: [
                    <span key="n" className="font-semibold text-ink">{t.name}</span>,
                    <span key="d" className="text-sm text-body">{t.description || '-'}</span>,
                    <ActiveState key="s" active={t.isActive} />,
                    rowActions(
                      t.name,
                      { kind: 'template', item: t },
                      t.isActive,
                      `/settings/templates/${t.id}`,
                      { path: `/settings/templates/${t.id}`, name: t.name, kindLabel: 'Template' },
                    ),
                  ],
                }))}
              />
            </section>

            <section className="space-y-3">
              <h2 className="font-display text-xl font-semibold tracking-[-0.02em] text-hangar">Reference Categories</h2>
              <form onSubmit={submitRefCat} className="panel grid grid-cols-1 items-end gap-3 p-5 sm:grid-cols-3">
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
                    <ActiveState key="s" active={c.isActive} />,
                    rowActions(
                      c.name,
                      { kind: 'refCategory', item: c },
                      c.isActive,
                      `/settings/reference-categories/${c.id}`,
                      { path: `/settings/reference-categories/${c.id}`, name: c.name, kindLabel: 'Kategori referensi' },
                    ),
                  ],
                }))}
              />
            </section>
          </div>
        )}
      </Tabs>

      <SettingsEditDialog
        target={editTarget}
        divisions={divisions}
        motors={motors}
        propellers={props}
        pending={mutate.isPending}
        onClose={() => setEditTarget(null)}
        onSave={(path, body, successText) =>
          mutate.mutate({ path, method: 'PATCH', body, successText, closeEdit: true })
        }
      />

      <SettingsDeleteDialog
        target={deleteTarget}
        pending={mutate.isPending}
        onClose={() => setDeleteTarget(null)}
        onConfirm={(target) =>
          mutate.mutate({
            path: target.path,
            method: 'DELETE',
            successText: target.isArchive
              ? `${target.kindLabel} "${target.name}" diarsipkan.`
              : `${target.kindLabel} "${target.name}" dihapus.`,
            closeDelete: true,
          })
        }
      />
    </div>
  );
}
