import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl';
import { Selector } from '@astryxdesign/core/Selector';
import { Tab, TabList } from '@astryxdesign/core/TabList';
import { TextInput } from '@astryxdesign/core/TextInput';
import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { enumLabel, formatIndonesianDate, NOTE_STATUSES } from '@espyro/shared';
import { Check, ExternalLink, FilePlus2, Plus } from 'lucide-react';
import { PageHeader, Star } from '../../components/ui/AviationMotifs';
import { Button } from '../../components/ui/Button';
import { EmptyState, Skeleton } from '../../components/ui/Feedback';
import { Input, Select } from '../../components/ui/Input';
import { Reticle } from '../../components/ui/Reticle';
import { NoteStatusChip, StatusChip } from '../../components/ui/StatusChip';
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

const NOTE_GRID = 'grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3';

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

      <TabList value={tab} onChange={(v) => setTab(v as typeof tab)} hasDivider>
        <Tab value="notes" label="Research Notes" />
        <Tab value="references" label="Curated References" />
      </TabList>

      {tab === 'notes' && (
        <div className="space-y-5">
          {showTemplates && (
            <section className="border border-navy/40 bg-surface">
              <div className="flex items-center gap-2 border-b border-chart bg-strip px-5 py-2.5 font-mono text-xs font-medium tracking-[0.08em] text-navy uppercase">
                <Star size={9} />
                <span>Pilih Template Catatan Baru</span>
              </div>
              <div className="grid grid-cols-1 gap-3 p-5 sm:grid-cols-2 lg:grid-cols-4">
                <button
                  type="button"
                  onClick={() => navigate('/knowledge/notes/new')}
                  className="flex min-h-20 flex-col items-start justify-between border border-chart bg-paper p-3.5 text-left transition-colors duration-150 hover:border-navy/50 hover:bg-strip"
                >
                  <span className="text-sm font-semibold text-ink">Mulai Kosong</span>
                  <span className="text-xs text-muted">Kanvas BlockNote kosong</span>
                </button>
                {(bootQ.data?.noteTemplates ?? [])
                  .filter((t) => t.isActive)
                  .map((tpl) => (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => navigate(`/knowledge/notes/new?templateId=${tpl.id}`)}
                      className="flex min-h-20 flex-col items-start justify-between border border-chart bg-surface p-3.5 text-left transition-colors duration-150 hover:border-navy/50 hover:bg-strip"
                    >
                      <span className="text-sm font-semibold text-ink">{tpl.name}</span>
                      <span className="text-xs text-muted">{tpl.description}</span>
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
              <div className="max-w-full overflow-x-auto [&>*]:min-w-max">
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
              </div>
              <div className="flex flex-wrap gap-2">
                <Selector
                  label="Filter sub-tim"
                  isLabelHidden
                  width={170}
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
                  width={170}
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
            <div className={NOTE_GRID}>
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <Skeleton key={i} className="h-44 border border-chart" />
              ))}
            </div>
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
            <div className="space-y-8">
              {[...noteGroups].map(([division, items]) => (
                <section key={division} className="space-y-4">
                  <div className="flex items-baseline justify-between gap-3 border-b border-chart pb-2">
                    <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-hangar">
                      <Star size={10} className="text-navy" />
                      <span>{division}</span>
                    </h2>
                    <span className="text-xs text-muted tabular-nums">{items.length} catatan</span>
                  </div>
                  <ul className={NOTE_GRID}>
                    {items.map((n) => (
                      <li key={n.id} className="transition-transform duration-200 ease-out hover:-translate-y-0.5">
                        <Reticle className="h-full">
                          <Link to={`/knowledge/notes/${n.id}`} className="flex h-full flex-col gap-4 p-5">
                            <span className="flex flex-wrap items-center justify-between gap-2">
                              <StatusChip>{n.subteamName ?? 'Tanpa sub-tim'}</StatusChip>
                              <NoteStatusChip status={n.status} />
                            </span>
                            <h3 className="font-display text-base leading-snug font-semibold text-balance text-hangar group-hover:text-navy">
                              {n.title}
                            </h3>
                            <span className="mt-auto block border-t border-chart pt-3 text-xs leading-5 text-muted">
                              <span className="block tabular-nums">
                                Dibuat {formatIndonesianDate(n.createdAt)} · {n.authorName}
                              </span>
                              <span className="block tabular-nums">
                                Diperbarui {formatIndonesianDate(n.updatedAt)} · {n.lastEditorName} · v{n.version}
                              </span>
                            </span>
                          </Link>
                        </Reticle>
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
            <form onSubmit={submitRef} className="grid grid-cols-1 gap-4 border border-chart bg-surface p-5 sm:grid-cols-2">
              {refErr && (
                <div role="alert" className="rounded-[2px] border border-[#f5c2c2] bg-[#fdecec] px-3.5 py-2 text-sm text-[#9b1c1c] sm:col-span-2">
                  {refErr}
                </div>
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

          {categories.map((cat) => {
            const catRefs = refs.filter((r) => r.categoryId === cat.id);
            if (catRefs.length === 0) return null;
            return (
              <section key={cat.id} className="border border-chart bg-surface">
                <div className="border-b border-chart bg-strip px-4 py-2.5">
                  <h2 className="flex items-center gap-2 font-display text-base font-semibold text-hangar">
                    <Star size={9} className="text-navy" />
                    <span>{cat.name}</span>
                  </h2>
                  {cat.description && <p className="mt-0.5 text-xs text-[#29496b]">{cat.description}</p>}
                </div>
                <div className="divide-y divide-chart">
                  {catRefs.map((ref) => (
                    <div key={ref.id} className="flex flex-col justify-between gap-4 p-4 sm:flex-row sm:items-start">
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
                          <p className="border-l-2 border-navy bg-paper px-3 py-2 text-sm leading-relaxed text-body">
                            {ref.internalNotes}
                          </p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => toggleRead.mutate(ref.id)}
                        className={`inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-[3px] border px-4 font-sans text-sm font-medium whitespace-nowrap transition-colors duration-150 ${
                          ref.isRead
                            ? 'border-[#9ad8b8] bg-[#e6f6ee] text-[#13653f]'
                            : 'border-chart bg-surface text-body hover:border-navy/40 hover:bg-strip'
                        }`}
                      >
                        <Check className={`h-4 w-4 shrink-0 ${ref.isRead ? 'text-[#13653f]' : 'text-muted'}`} strokeWidth={1.6} />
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
    </div>
  );
}
