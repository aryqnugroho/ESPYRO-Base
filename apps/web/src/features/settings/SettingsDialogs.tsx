import { useEffect, useRef, useState, type FormEvent, type MouseEvent } from 'react';
import { X } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Input, Select } from '../../components/ui/Input';

export interface DivisionItem { id: string; name: string; code: string; sortOrder: number; isActive: boolean }
export interface SubteamItem { id: string; name: string; sortOrder: number; isActive: boolean }
export interface TagItem { id: string; name: string; category: 'SEASON' | 'TOPIC'; isActive: boolean }
export interface MotorItem { id: string; name: string; specsJson: Record<string, unknown>; isActive: boolean }
export interface PropellerItem { id: string; name: string; specsJson: Record<string, unknown>; isActive: boolean }
export interface AirframeItem {
  id: string; regCode: string; name: string; divisionId: string; divisionName: string;
  defaultMotorId: string | null; defaultMotorName: string | null;
  defaultPropellerId: string | null; defaultPropellerName: string | null;
  status: 'OPERATIONAL' | 'MAINTENANCE' | 'RETIRED';
}
export interface ChecklistItemRecord { id: string; divisionId: string | null; label: string; sortOrder: number; isActive: boolean }
export interface NoteTemplateItem { id: string; name: string; description: string; contentJson?: unknown[]; isActive: boolean }
export interface RefCategoryItem { id: string; name: string; description: string; sortOrder: number; isActive: boolean }

export type SettingsEditTarget =
  | { kind: 'division'; item: DivisionItem }
  | { kind: 'subteam'; item: SubteamItem }
  | { kind: 'tag'; item: TagItem }
  | { kind: 'airframe'; item: AirframeItem }
  | { kind: 'motor'; item: MotorItem }
  | { kind: 'propeller'; item: PropellerItem }
  | { kind: 'checklist'; item: ChecklistItemRecord }
  | { kind: 'template'; item: NoteTemplateItem }
  | { kind: 'refCategory'; item: RefCategoryItem };

export interface SettingsDeleteTarget {
  path: string;
  name: string;
  kindLabel: string;
  /** Airframes are soft-archived so flight history stays intact. */
  isArchive?: boolean;
}

const EDIT_TITLES: Record<SettingsEditTarget['kind'], string> = {
  division: 'Edit Divisi',
  subteam: 'Edit Sub-tim',
  tag: 'Edit Tag',
  airframe: 'Edit Airframe',
  motor: 'Edit Motor',
  propeller: 'Edit Propeller',
  checklist: 'Edit Item Checklist',
  template: 'Edit Template Catatan',
  refCategory: 'Edit Kategori Referensi',
};

function readNumberSpec(specs: Record<string, unknown>, key: string): string {
  const val = specs[key];
  return typeof val === 'number' && Number.isFinite(val) ? String(val) : '';
}

function extractTemplateHeadings(contentJson?: unknown[]): string {
  if (!Array.isArray(contentJson)) return '';
  return contentJson
    .filter((block): block is { type?: unknown; content?: unknown } => typeof block === 'object' && block !== null)
    .filter((block) => block.type === 'heading' && typeof block.content === 'string')
    .map((block) => block.content as string)
    .filter(Boolean)
    .join(', ');
}

function ModalFrame({
  open,
  title,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const el = dialogRef.current;
    if (!el) return;
    if (open && !el.open) el.showModal();
    if (!open && el.open) el.close();
  }, [open]);

  function handleBackdropClick(e: MouseEvent<HTMLDialogElement>) {
    if (e.target === e.currentTarget) onClose();
  }

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      onClick={handleBackdropClick}
      className="espyro-dialog m-auto max-h-[calc(100dvh-2rem)] w-[min(32rem,calc(100vw-2rem))] flex-col overflow-y-auto rounded-[3px] border border-chart bg-surface p-0 text-body shadow-overlay open:flex"
    >
      <div className="flex items-center justify-between gap-3 border-b border-chart bg-strip px-5 py-3">
        <h3 className="font-display text-base font-semibold text-ink">{title}</h3>
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup dialog"
          className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-[3px] border border-transparent text-navy transition-colors hover:border-chart hover:bg-surface focus-visible:outline-2 focus-visible:outline-navy"
        >
          <X className="h-4 w-4" strokeWidth={1.75} />
        </button>
      </div>
      <div className="p-5">{children}</div>
    </dialog>
  );
}

export function SettingsEditDialog({
  target,
  divisions,
  motors,
  propellers,
  pending,
  onClose,
  onSave,
}: {
  target: SettingsEditTarget | null;
  divisions: DivisionItem[];
  motors: MotorItem[];
  propellers: PropellerItem[];
  pending: boolean;
  onClose: () => void;
  onSave: (path: string, body: Record<string, unknown>, successText: string) => void;
}) {
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [sortOrder, setSortOrder] = useState('0');
  const [tagCategory, setTagCategory] = useState<'SEASON' | 'TOPIC'>('SEASON');
  const [divisionId, setDivisionId] = useState('');
  const [defaultMotorId, setDefaultMotorId] = useState('');
  const [defaultPropellerId, setDefaultPropellerId] = useState('');
  const [airframeStatus, setAirframeStatus] = useState<'OPERATIONAL' | 'MAINTENANCE' | 'RETIRED'>('OPERATIONAL');
  const [specA, setSpecA] = useState('');
  const [specB, setSpecB] = useState('');
  const [description, setDescription] = useState('');
  const [sections, setSections] = useState('');

  useEffect(() => {
    if (!target) return;
    setName('');
    setCode('');
    setSortOrder('0');
    setDescription('');
    setSections('');
    setSpecA('');
    setSpecB('');
    setDivisionId('');
    setDefaultMotorId('');
    setDefaultPropellerId('');

    switch (target.kind) {
      case 'division':
        setName(target.item.name);
        setCode(target.item.code);
        setSortOrder(String(target.item.sortOrder));
        break;
      case 'subteam':
        setName(target.item.name);
        setSortOrder(String(target.item.sortOrder));
        break;
      case 'tag':
        setName(target.item.name);
        setTagCategory(target.item.category);
        break;
      case 'airframe':
        setCode(target.item.regCode);
        setName(target.item.name);
        setDivisionId(target.item.divisionId);
        setDefaultMotorId(target.item.defaultMotorId ?? '');
        setDefaultPropellerId(target.item.defaultPropellerId ?? '');
        setAirframeStatus(target.item.status);
        break;
      case 'motor':
        setName(target.item.name);
        setSpecA(readNumberSpec(target.item.specsJson, 'kv'));
        setSpecB(readNumberSpec(target.item.specsJson, 'maxPowerW'));
        break;
      case 'propeller':
        setName(target.item.name);
        setSpecA(readNumberSpec(target.item.specsJson, 'diameterIn'));
        setSpecB(readNumberSpec(target.item.specsJson, 'pitchIn'));
        break;
      case 'checklist':
        setName(target.item.label);
        setDivisionId(target.item.divisionId ?? '');
        setSortOrder(String(target.item.sortOrder));
        break;
      case 'template':
        setName(target.item.name);
        setDescription(target.item.description);
        setSections(extractTemplateHeadings(target.item.contentJson));
        break;
      case 'refCategory':
        setName(target.item.name);
        setDescription(target.item.description);
        setSortOrder(String(target.item.sortOrder));
        break;
    }
  }, [target]);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!target) return;

    switch (target.kind) {
      case 'division':
        onSave(
          `/settings/divisions/${target.item.id}`,
          { name, code, sortOrder: Number(sortOrder) || 0 },
          `Divisi "${name.trim()}" diperbarui.`,
        );
        break;
      case 'subteam':
        onSave(
          `/settings/subteams/${target.item.id}`,
          { name, sortOrder: Number(sortOrder) || 0 },
          `Sub-tim "${name.trim()}" diperbarui.`,
        );
        break;
      case 'tag':
        onSave(
          `/settings/tags/${target.item.id}`,
          { name, category: tagCategory },
          `Tag "${name.trim()}" diperbarui.`,
        );
        break;
      case 'airframe':
        onSave(
          `/settings/airframes/${target.item.id}`,
          {
            regCode: code,
            name,
            divisionId,
            defaultMotorId: defaultMotorId || null,
            defaultPropellerId: defaultPropellerId || null,
            status: airframeStatus,
          },
          `Airframe "${code.trim().toUpperCase()}" diperbarui.`,
        );
        break;
      case 'motor': {
        const specsJson: Record<string, unknown> = { ...target.item.specsJson };
        if (specA) specsJson.kv = Number(specA);
        else delete specsJson.kv;
        if (specB) specsJson.maxPowerW = Number(specB);
        else delete specsJson.maxPowerW;
        onSave(`/settings/motors/${target.item.id}`, { name, specsJson }, `Motor "${name.trim()}" diperbarui.`);
        break;
      }
      case 'propeller': {
        const specsJson: Record<string, unknown> = { ...target.item.specsJson };
        if (specA) specsJson.diameterIn = Number(specA);
        else delete specsJson.diameterIn;
        if (specB) specsJson.pitchIn = Number(specB);
        else delete specsJson.pitchIn;
        onSave(`/settings/propellers/${target.item.id}`, { name, specsJson }, `Propeller "${name.trim()}" diperbarui.`);
        break;
      }
      case 'checklist':
        onSave(
          `/settings/checklists/${target.item.id}`,
          { label: name, divisionId: divisionId || null, sortOrder: Number(sortOrder) || 0 },
          'Item checklist diperbarui.',
        );
        break;
      case 'template': {
        const parsedSections = sections
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);
        const body: Record<string, unknown> = { name, description };
        // Preserve untouched structured blocks when headings were not originally extractable or left blank.
        if (parsedSections.length > 0 || extractTemplateHeadings(target.item.contentJson) !== '') {
          body.contentJson = parsedSections.flatMap((heading) => [
            { type: 'heading', content: heading },
            { type: 'paragraph', content: '' },
          ]);
        }
        onSave(`/settings/templates/${target.item.id}`, body, `Template "${name.trim()}" diperbarui.`);
        break;
      }
      case 'refCategory':
        onSave(
          `/settings/reference-categories/${target.item.id}`,
          { name, description, sortOrder: Number(sortOrder) || 0 },
          `Kategori "${name.trim()}" diperbarui.`,
        );
        break;
    }
  }

  return (
    <ModalFrame open={target !== null} title={target ? EDIT_TITLES[target.kind] : ''} onClose={onClose}>
      {target && (
        <form onSubmit={handleSubmit} className="space-y-4">
          {target.kind === 'division' && (
            <>
              <Input id="edit-div-name" label="Nama Divisi" required value={name} onChange={(e) => setName(e.target.value)} />
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Input id="edit-div-code" label="Kode" required value={code} onChange={(e) => setCode(e.target.value)} className="font-mono uppercase" />
                <Input id="edit-div-order" label="Urutan" type="number" min={0} value={sortOrder} onChange={(e) => setSortOrder(e.target.value)} className="font-mono" />
              </div>
            </>
          )}

          {target.kind === 'subteam' && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <Input id="edit-sub-name" label="Nama Sub-tim" required value={name} onChange={(e) => setName(e.target.value)} />
              </div>
              <Input id="edit-sub-order" label="Urutan" type="number" min={0} value={sortOrder} onChange={(e) => setSortOrder(e.target.value)} className="font-mono" />
            </div>
          )}

          {target.kind === 'tag' && (
            <>
              <Input id="edit-tag-name" label="Nama Tag" required value={name} onChange={(e) => setName(e.target.value)} />
              <Select id="edit-tag-cat" label="Kategori" value={tagCategory} onChange={(e) => setTagCategory(e.target.value as 'SEASON' | 'TOPIC')}>
                <option value="SEASON">Season</option>
                <option value="TOPIC">Topic</option>
              </Select>
            </>
          )}

          {target.kind === 'airframe' && (
            <>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Input id="edit-af-code" label="Reg Code" required value={code} onChange={(e) => setCode(e.target.value)} className="font-mono uppercase" />
                <Input id="edit-af-name" label="Nama Airframe" required value={name} onChange={(e) => setName(e.target.value)} />
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Select id="edit-af-div" label="Divisi" value={divisionId} onChange={(e) => setDivisionId(e.target.value)}>
                  {divisions.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}{d.isActive ? '' : ' (Nonaktif)'}
                    </option>
                  ))}
                </Select>
                <Select id="edit-af-status" label="Status" value={airframeStatus} onChange={(e) => setAirframeStatus(e.target.value as 'OPERATIONAL' | 'MAINTENANCE' | 'RETIRED')}>
                  <option value="OPERATIONAL">Operational</option>
                  <option value="MAINTENANCE">Maintenance</option>
                  <option value="RETIRED">Retired</option>
                </Select>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Select id="edit-af-motor" label="Default Motor" value={defaultMotorId} onChange={(e) => setDefaultMotorId(e.target.value)}>
                  <option value="">Tanpa default</option>
                  {motors.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}{m.isActive ? '' : ' (Nonaktif)'}
                    </option>
                  ))}
                </Select>
                <Select id="edit-af-prop" label="Default Propeller" value={defaultPropellerId} onChange={(e) => setDefaultPropellerId(e.target.value)}>
                  <option value="">Tanpa default</option>
                  {propellers.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}{p.isActive ? '' : ' (Nonaktif)'}
                    </option>
                  ))}
                </Select>
              </div>
            </>
          )}

          {target.kind === 'motor' && (
            <>
              <Input id="edit-m-name" label="Nama Motor" required value={name} onChange={(e) => setName(e.target.value)} />
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Input id="edit-m-kv" label="KV" type="number" placeholder="800" value={specA} onChange={(e) => setSpecA(e.target.value)} className="font-mono" />
                <Input id="edit-m-watt" label="Max Power (W)" type="number" placeholder="900" value={specB} onChange={(e) => setSpecB(e.target.value)} className="font-mono" />
              </div>
            </>
          )}

          {target.kind === 'propeller' && (
            <>
              <Input id="edit-p-name" label="Nama Propeller" required value={name} onChange={(e) => setName(e.target.value)} />
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Input id="edit-p-dia" label="Diameter (in)" type="number" step="0.1" placeholder="15" value={specA} onChange={(e) => setSpecA(e.target.value)} className="font-mono" />
                <Input id="edit-p-pit" label="Pitch (in)" type="number" step="0.1" placeholder="8" value={specB} onChange={(e) => setSpecB(e.target.value)} className="font-mono" />
              </div>
            </>
          )}

          {target.kind === 'checklist' && (
            <>
              <Input id="edit-chk-label" label="Item Checklist" required value={name} onChange={(e) => setName(e.target.value)} />
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <Select id="edit-chk-div" label="Divisi" value={divisionId} onChange={(e) => setDivisionId(e.target.value)}>
                    <option value="">Global (Semua Divisi)</option>
                    {divisions.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}{d.isActive ? '' : ' (Nonaktif)'}
                      </option>
                    ))}
                  </Select>
                </div>
                <Input id="edit-chk-order" label="Urutan" type="number" min={0} value={sortOrder} onChange={(e) => setSortOrder(e.target.value)} className="font-mono" />
              </div>
            </>
          )}

          {target.kind === 'template' && (
            <>
              <Input id="edit-tpl-name" label="Nama Template" required value={name} onChange={(e) => setName(e.target.value)} />
              <Input id="edit-tpl-desc" label="Deskripsi" value={description} onChange={(e) => setDescription(e.target.value)} />
              <Input id="edit-tpl-sec" label="Judul Bagian (pisah koma)" value={sections} onChange={(e) => setSections(e.target.value)} />
            </>
          )}

          {target.kind === 'refCategory' && (
            <>
              <Input id="edit-cat-name" label="Nama Kategori" required value={name} onChange={(e) => setName(e.target.value)} />
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <Input id="edit-cat-desc" label="Deskripsi" value={description} onChange={(e) => setDescription(e.target.value)} />
                </div>
                <Input id="edit-cat-order" label="Urutan" type="number" min={0} value={sortOrder} onChange={(e) => setSortOrder(e.target.value)} className="font-mono" />
              </div>
            </>
          )}

          <div className="flex flex-wrap justify-end gap-2 border-t border-chart pt-4">
            <Button variant="ghost" onClick={onClose} disabled={pending}>
              Batal
            </Button>
            <Button type="submit" variant="secondary" loading={pending}>
              Simpan Perubahan
            </Button>
          </div>
        </form>
      )}
    </ModalFrame>
  );
}

export function SettingsDeleteDialog({
  target,
  pending,
  onClose,
  onConfirm,
}: {
  target: SettingsDeleteTarget | null;
  pending: boolean;
  onClose: () => void;
  onConfirm: (target: SettingsDeleteTarget) => void;
}) {
  const isArchive = Boolean(target?.isArchive);
  return (
    <ModalFrame
      open={target !== null}
      title={target ? (isArchive ? `Arsipkan ${target.kindLabel}` : `Hapus ${target.kindLabel}`) : ''}
      onClose={onClose}
    >
      {target && (
        <div className="space-y-4">
          <p className="text-sm leading-relaxed text-body">
            {isArchive ? (
              <>
                Airframe <strong className="font-semibold text-ink">{target.name}</strong> akan diarsipkan dan
                disembunyikan dari pilihan aktif. Riwayat flight log yang sudah tercatat tetap aman.
              </>
            ) : (
              <>
                Hapus permanen {target.kindLabel.toLowerCase()}{' '}
                <strong className="font-semibold text-ink">{target.name}</strong>? Tindakan ini tidak dapat dibatalkan.
                Jika data masih dipakai di catatan, penerbangan, atau airframe lain, sistem akan menolak penghapusan dan
                Anda bisa menonaktifkannya saja.
              </>
            )}
          </p>
          <div className="flex flex-wrap justify-end gap-2 border-t border-chart pt-4">
            <Button variant="ghost" onClick={onClose} disabled={pending}>
              Batal
            </Button>
            <Button variant="danger" loading={pending} onClick={() => onConfirm(target)}>
              {isArchive ? 'Arsipkan' : 'Hapus'}
            </Button>
          </div>
        </div>
      )}
    </ModalFrame>
  );
}
