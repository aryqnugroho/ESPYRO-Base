import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl';
import { Selector } from '@astryxdesign/core/Selector';
import { TextInput } from '@astryxdesign/core/TextInput';
import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { enumLabel, formatIndonesianDate, NOTE_STATUSES } from '@espyro/shared';
import { Check, ExternalLink, FilePlus2, Plus } from 'lucide-react';
import { FilterScroller } from '../../components/ui/FilterScroller';
import { PageHeader } from '../../components/ui/AviationMotifs';
import { Button, buttonClass } from '../../components/ui/Button';
import { Banner, EmptyState } from '../../components/ui/Feedback';
import { CardSkeletons, Loading, SkeletonRows } from '../../components/ui/Skeletons';
import { Input, Select } from '../../components/ui/Input';
import { EnumChip } from '../../components/ui/StatusChip';
import { Tile } from '../../components/ui/Tile';
import { Tabs } from '../../components/ui/Tabs';
import { ApiError, apiRequest } from '../../lib/api';
import { useBootstrap } from '../../offline/useBootstrap';
import { useAuth } from '../auth/AuthContext';

interface NoteListItem {
  id: string;
  title: string;
  status: 'DRAFT' | 'IN_PROGRESS' | 'VERIFIED' | 'NEEDS_REVIEW';
  version: number;
  divisionName: string;
  subteamName: string | null;
  authorName: string;
  lastEditorName: string;
  tags: { id: string; name: string }[];
  createdAt: string;
  updatedAt: string;
}

const TABS = [
  { id: 'notes', label: 'Research Notes' },
  { id: 'references', label: 'Curated References' },
] as const;

const NOTE_GRID = 'grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3';

const TEMPLATE_KEY =
  'key flex min-h-32 flex-col items-start justify-between gap-4 rounded-panel p-5 text-left';

interface RefItem {
  id: string;
  categoryId: string;
  categoryName: string;
  divisionName: string | null;
  title: string;
  externalUrl: string;
  sourceName: string;
  internalNotes: string;
  isRead: boolean;
}

export function KnowledgePage() {
  const { user } = useAuth();
  const isLeader = user?.role === 'LEADER';
  const navigate = useNavigate();
  const qc = useQueryClient();

  const [tab, setTab] = useState<'notes' | 'references'>('notes');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [divisionFilter, setDivisionFilter] = useState('');
  const [subteamFilter, setSubteamFilter] = useState('');
  const [showTemplates, setShowTemplates] = useState(false);

  const [showAddRef, setShowAddRef] = useState(false);
  const [refTitle, setRefTitle] = useState('');
  const [refUrl, setRefUrl] = useState('');
  const [refSource, setRefSource] = useState('ArduPilot Docs');
  const [refCatId, setRefCatId] = useState('');
  const [refNotes, setRefNotes] = useState('');
  const [refErr, setRefErr] = useState<string | null>(null);

  const bootQ = useBootstrap();

  const qs = new URLSearchParams();
  if (search) qs.set('search', search);
  if (statusFilter) qs.set('status', statusFilter);
  if (divisionFilter) qs.set('divisionId', divisionFilter);
  if (subteamFilter) qs.set('subteamId', subteamFilter);

  const notesQ = useQuery({
    queryKey: ['notes', search, statusFilter, divisionFilter, subteamFilter],
    placeholderData: keepPreviousData,
    queryFn: () => apiRequest<{ items: NoteListItem[] }>(`/notes${qs.toString() ? `?${qs}` : ''}`),
  });

  const refsQ = useQuery({
    queryKey: ['references'],
    queryFn: () => apiRequest<{ items: RefItem[] }>('/references'),
  });

  const toggleRead = useMutation({
    mutationFn: (id: string) => apiRequest<{ isRead: boolean }>(`/references/${id}/toggle-read`, { method: 'POST' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['references'] }),
  });

  const createRef = useMutation({
    mutationFn: () =>
      apiRequest('/references', {
        method: 'POST',
        body: JSON.stringify({
          categoryId: refCatId || bootQ.data?.referenceCategories[0]?.id,
          title: refTitle,
          externalUrl: refUrl,
          sourceName: refSource,
          internalNotes: refNotes,
        }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['references'] });
      setRefTitle('');
      setRefUrl('');
      setRefNotes('');
      setShowAddRef(false);
      setRefErr(null);
    },
    onError: (err) => setRefErr(err instanceof ApiError ? err.message : 'Gagal menambah referensi.'),
  });

  const notes = notesQ.data?.items ?? [];
  // Grouped by division, in the order the API first returns each one
  const noteGroups = new Map<string, NoteListItem[]>();
  for (const n of notes) noteGroups.set(n.divisionName, [...(noteGroups.get(n.divisionName) ?? []), n]);

  const refs = refsQ.data?.items ?? [];
  const categories = bootQ.data?.referenceCategories ?? [];

  function submitRef(e: FormEvent) {
    e.preventDefault();
    setRefErr(null);
    createRef.mutate();
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Knowledge Base"
        description="Catatan riset tim dan referensi pilihan."
        actions={
          tab === 'notes' ? (
            <Button
              variant="primary"
              onClick={() => setShowTemplates((v) => !v)}
              icon={<FilePlus2 className="h-4 w-4 shrink-0" strokeWidth={1.5} />}
            >
              New Research Note
            </Button>
          ) : (
            isLeader && (
              <Button
                variant="primary"
                onClick={() => setShowAddRef((v) => !v)}
                icon={<Plus className="h-4 w-4 shrink-0" strokeWidth={1.5} />}
              >
                Add Reference
              </Button>
            )
          )
        }
      />

      <Tabs label="Bagian Knowledge" value={tab} onChange={setTab} items={TABS}>
      {tab === 'notes' && (
        <div className="space-y-5">
          {showTemplates && (
            <section aria-labelledby="template-title" className="page-enter">
              <h2 id="template-title" className="font-display text-xl font-semibold tracking-[-0.02em] text-hangar">
                Pilih template catatan baru
              </h2>
              <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <button
                  type="button"
                  onClick={() => navigate('/knowledge/notes/new')}
                  className={`${TEMPLATE_KEY} bg-hangar text-surface hover:bg-navy`}
                >
                  <span className="font-semibold">Mulai Kosong</span>
                  <span className="text-[13px] leading-snug text-haze">Kanvas BlockNote kosong</span>
                </button>
                {(bootQ.data?.noteTemplates ?? [])
                  .filter((t) => t.isActive)
                  .map((tpl) => (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => navigate(`/knowledge/notes/new?templateId=${tpl.id}`)}
                      className={`${TEMPLATE_KEY} bg-haze text-ink hover:bg-chart`}
                    >
                      <span className="font-semibold">{tpl.name}</span>
                      <span className="text-[13px] leading-snug text-body">{tpl.description}</span>
                    </button>
                  ))}
              </div>
            </section>
          )}

          {/* Astryx library template: search, then category toggles and secondary filters */}
          <div className="space-y-3">
            <TextInput
              type="search"
              label="Cari Catatan"
              isLabelHidden
              placeholder="Cari judul catatan..."
              startIcon="search"
              hasClear
              width="100%"
              value={search}
              onChange={setSearch}
            />
            <div className="flex flex-wrap items-center justify-between gap-3">
              <FilterScroller>
                <SegmentedControl
                  size="lg"
                  label="Filter divisi"
                  value={divisionFilter || 'all'}
                  onChange={(v) => setDivisionFilter(v === 'all' ? '' : v)}
                >
                  <SegmentedControlItem value="all" label="Semua Divisi" />
                  {(bootQ.data?.divisions ?? []).filter((d) => d.isActive).map((d) => (
                    <SegmentedControlItem key={d.id} value={d.id} label={d.name} />
                  ))}
                </SegmentedControl>
              </FilterScroller>
              <div className="grid w-full grid-cols-2 gap-3 sm:w-88">
                <Selector
                  label="Filter sub-tim"
                  isLabelHidden
                  placement="below"
                  width="100%"
                  options={[
                    { value: 'all', label: 'Semua Sub-tim' },
                    ...(bootQ.data?.subteams ?? []).filter((t) => t.isActive).map((t) => ({ value: t.id, label: t.name })),
                  ]}
                  value={subteamFilter || 'all'}
                  onChange={(v) => setSubteamFilter(!v || v === 'all' ? '' : v)}
                />
                <Selector
                  label="Filter status"
                  isLabelHidden
                  placement="below"
                  width="100%"
                  options={[
                    { value: 'all', label: 'Semua Status' },
                    ...NOTE_STATUSES.map((st) => ({ value: st, label: enumLabel(st) })),
                  ]}
                  value={statusFilter || 'all'}
                  onChange={(v) => setStatusFilter(!v || v === 'all' ? '' : v)}
                />
              </div>
            </div>
          </div>

          {notesQ.isLoading ? (
            <CardSkeletons count={6} className={NOTE_GRID} />
          ) : notesQ.isError && !notesQ.data ? (
            <EmptyState
              title="Catatan gagal dimuat"
              description="Periksa koneksi ke server, lalu coba lagi."
              action={
                <Button variant="ghost" onClick={() => void notesQ.refetch()}>
                  Coba Lagi
                </Button>
              }
            />
          ) : notes.length === 0 ? (
            <EmptyState
              title="Belum ada catatan riset"
              description='Klik "New Research Note" untuk membuat dokumentasi eksperimen atau tuning baru.'
            />
          ) : (
            <div className="content-enter space-y-8">
              {[...noteGroups].map(([division, items]) => (
                <section key={division} className="space-y-4">
                  <div className="flex items-baseline gap-3">
                    <h2 className="font-display text-2xl font-semibold tracking-[-0.025em] text-hangar">{division}</h2>
                    <span className="text-sm text-body tabular-nums">{items.length} catatan</span>
                  </div>
                  <ul className={`stagger ${NOTE_GRID}`}>
                    {items.map((n) => (
                      <li key={n.id}>
                        <Tile
                          tone="surface"
                          to={`/knowledge/notes/${n.id}`}
                          label={n.subteamName ?? 'Tanpa sub-tim'}
                          className="h-full"
                        >
                          <h3 className="mt-3 pr-8 font-display text-lg leading-snug font-semibold tracking-[-0.015em] text-balance text-hangar">
                            {n.title}
                          </h3>
                          <div className="mt-auto pt-6">
                            <EnumChip status={n.status} />
                            <p className="mt-3 text-[13px] leading-5 text-muted tabular-nums">
                              Dibuat {formatIndonesianDate(n.createdAt)} · {n.authorName}
                              <br />
                              Diperbarui {formatIndonesianDate(n.updatedAt)} · {n.lastEditorName} · v{n.version}
                            </p>
                          </div>
                        </Tile>
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'references' && (
        <div className="space-y-6">
          {showAddRef && isLeader && (
            <form onSubmit={submitRef} className="panel page-enter grid grid-cols-1 gap-4 p-5 sm:grid-cols-2 sm:p-6">
              {refErr && (
                <Banner tone="err" className="sm:col-span-2">{refErr}</Banner>
              )}
              <Input id="ref-title" label="Judul Referensi" required value={refTitle} onChange={(e) => setRefTitle(e.target.value)} />
              <Select id="ref-cat" label="Kategori" value={refCatId || categories[0]?.id || ''} onChange={(e) => setRefCatId(e.target.value)}>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
              <Input id="ref-url" label="URL Eksternal" type="url" required placeholder="https://ardupilot.org/..." value={refUrl} onChange={(e) => setRefUrl(e.target.value)} />
              <Input id="ref-src" label="Sumber" value={refSource} onChange={(e) => setRefSource(e.target.value)} />
              <div className="sm:col-span-2">
                <Input id="ref-note" label="ESPYRO Internal Note" placeholder="Catatan kalibrasi atau batasan khusus airframe tim" value={refNotes} onChange={(e) => setRefNotes(e.target.value)} />
              </div>
              <div className="sm:col-span-2">
                <Button type="submit" variant="primary" loading={createRef.isPending}>
                  Simpan Referensi
                </Button>
              </div>
            </form>
          )}

          {refsQ.isLoading && (
            <Loading className="panel p-2">
              <SkeletonRows />
            </Loading>
          )}
          {categories.map((cat) => {
            const catRefs = refs.filter((r) => r.categoryId === cat.id);
            if (catRefs.length === 0) return null;
            return (
              <section key={cat.id} className="content-enter">
                <h2 className="font-display text-xl font-semibold tracking-[-0.02em] text-hangar">{cat.name}</h2>
                {cat.description && <p className="mt-1 text-sm text-body">{cat.description}</p>}
                <div className="panel mt-3 divide-y divide-chart/60 px-5">
                  {catRefs.map((ref) => (
                    <div key={ref.id} className="flex flex-col justify-between gap-4 py-5 sm:flex-row sm:items-start">
                      <div className="max-w-[70ch] space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <a
                            href={ref.externalUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1.5 font-display text-base font-semibold text-navy hover:underline"
                          >
                            <span>{ref.title}</span>
                            <ExternalLink className="h-3.5 w-3.5 shrink-0" strokeWidth={1.6} />
                          </a>
                          {ref.sourceName && <span className="text-xs text-muted">{ref.sourceName}</span>}
                        </div>
                        {ref.internalNotes && (
                          <p className="rounded-field bg-paper px-4 py-3 text-sm leading-relaxed text-body">
                            {ref.internalNotes}
                          </p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => toggleRead.mutate(ref.id)}
                        aria-pressed={ref.isRead}
                        className={buttonClass('ghost')}
                      >
                        <span
                          aria-hidden="true"
                          className={`grid size-5 place-items-center rounded-[6px] border-[1.5px] transition-colors duration-200 ${
                            ref.isRead ? 'border-ready bg-ready text-surface' : 'border-muted text-transparent'
                          }`}
                        >
                          <Check className="h-3.5 w-3.5" strokeWidth={2.4} />
                        </span>
                        <span>Sudah Dibaca</span>
                      </button>
                    </div>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      )}
      </Tabs>
    </div>
  );
}
