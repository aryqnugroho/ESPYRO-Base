import '@blocknote/mantine/style.css';
import { useEffect, useRef, useState, type ChangeEvent, type ComponentProps, type ReactNode, type SelectHTMLAttributes } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { SuggestionMenu } from '@blocknote/core/extensions';
import { SideMenuController, useCreateBlockNote } from '@blocknote/react';
import { BlockNoteView } from '@blocknote/mantine';
import { canManageDivision, enumLabel, formatIndonesianDate } from '@espyro/shared';
import { Archive, ChevronDown, Download, HelpCircle, History, Paperclip, Plus, RotateCcw, Save, X } from 'lucide-react';
import { Star } from '../../components/ui/AviationMotifs';
import { Button, buttonClass } from '../../components/ui/Button';
import { Banner, EmptyState, Skeleton } from '../../components/ui/Feedback';
import { Loading } from '../../components/ui/Skeletons';
import { Input } from '../../components/ui/Input';
import { PageBreadcrumb } from '../../components/ui/PageBreadcrumb';
import { EnumChip } from '../../components/ui/StatusChip';
import { ApiError, apiRequest, downloadFile, resolveFileUrl } from '../../lib/api';
import { uploadFileChunked } from '../../lib/chunkedUpload';
import { enqueueOutbox, isNetworkFailure } from '../../offline/syncEngine';
import { useBootstrap } from '../../offline/useBootstrap';
import { useAuth } from '../auth/AuthContext';

interface NoteDTO {
  id: string;
  title: string;
  contentJson: unknown[];
  divisionId: string;
  subteamId: string | null;
  status: 'DRAFT' | 'IN_PROGRESS' | 'VERIFIED' | 'NEEDS_REVIEW';
  version: number;
  authorName: string;
  lastEditorName: string;
  leaderReviewNote: string | null;
  tags: { id: string; name: string }[];
  createdAt: string;
  updatedAt: string;
}

interface RevisionDTO {
  id: string;
  version: number;
  previousStatus: string;
  title: string;
  editedByName: string;
  createdAt: string;
}

interface AttachmentDTO {
  id: string;
  fileName: string;
  url: string;
  fileSizeBytes: number;
}

// Lines the add/drag buttons (30px tall) up with the first text line. BlockNote's own offsets assume 48px headings.
const SIDE_MENU_OPTIONS: ComponentProps<typeof SideMenuController>['floatingUIOptions'] = {
  useFloatingOptions: {
    middleware: [
      {
        name: 'firstLineOffset',
        fn: ({ x, y, elements }) => {
          const block = 'contextElement' in elements.reference ? elements.reference.contextElement : elements.reference;
          const line = block instanceof Element ? block.querySelector('.bn-inline-content') : null;
          if (!(block instanceof Element) || !line) return {};
          const lineTop = line.getBoundingClientRect().top - block.getBoundingClientRect().top;
          const lineHeight = parseFloat(getComputedStyle(line).lineHeight) || 24;
          return { x: x - 8, y: y + lineTop + lineHeight / 2 - 15 };
        },
      },
    ],
  },
};

// Weakest to strongest. Verifying is the main outcome of a review.
const STATUS_ACTIONS = [
  ['DRAFT', 'subtle'],
  ['IN_PROGRESS', 'subtle'],
  ['NEEDS_REVIEW', 'ghost'],
  ['VERIFIED', 'primary'],
] as const;

const STATUS_RULES = [
  ['DRAFT', 'Langsung terlihat oleh seluruh anggota tim.'],
  ['IN_PROGRESS', 'Riset aktif yang disetujui Leader atau ketua divisi.'],
  ['VERIFIED', 'Acuan resmi tim.'],
  ['NEEDS_REVIEW', 'Otomatis aktif jika catatan Verified diedit selain oleh Leader atau ketua divisinya (versi lama disimpan di Revisions).'],
] as const;

function Property({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-start gap-3">
      <dt className="w-20 shrink-0 py-2.5 text-xs leading-6 font-medium text-muted md:py-1.5">{label}</dt>
      <dd className="m-0 min-w-0 flex-1">{children}</dd>
    </div>
  );
}

function PropertySelect(props: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <span className="group relative -ml-2 block">
      <select
        {...props}
        className="min-h-11 w-full appearance-none rounded-[3px] border border-transparent bg-transparent pr-8 pl-2 text-sm font-medium text-ink transition-colors duration-150 hover:border-chart hover:bg-paper focus-visible:border-navy md:min-h-9"
      />
      <ChevronDown
        className="pointer-events-none absolute top-1/2 right-2 h-4 w-4 -translate-y-1/2 text-muted group-hover:text-navy"
        strokeWidth={1.6}
        aria-hidden="true"
      />
    </span>
  );
}

export function NoteEditorPage() {
  const { id } = useParams();
  const isNew = !id;
  const [params] = useSearchParams();
  const templateId = params.get('templateId');
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { user } = useAuth();

  const [title, setTitle] = useState('');
  const [divisionId, setDivisionId] = useState('');
  const [subteamId, setSubteamId] = useState('');
  const [version, setVersion] = useState(1);
  const [status, setStatus] = useState<NoteDTO['status']>('DRAFT');
  const [reviewNote, setReviewNote] = useState('');
  const guideRef = useRef<HTMLDialogElement>(null);
  // Its content stays rendered after closing, so the box does not collapse while it fades out
  const conflictRef = useRef<HTMLDialogElement>(null);
  const [showRevisions, setShowRevisions] = useState(false);
  const [conflictNote, setConflictNote] = useState<NoteDTO | null>(null);
  const [feedback, setFeedback] = useState<{ tone: 'ok' | 'err' | 'warn'; text: string } | null>(null);
  const [uploadingAttach, setUploadingAttach] = useState(false);

  const bootQ = useBootstrap();
  const noteQ = useQuery({
    queryKey: ['note', id],
    queryFn: () => apiRequest<{ note: NoteDTO; attachments: AttachmentDTO[] }>(`/notes/${id}`),
    enabled: !isNew,
  });
  const revsQ = useQuery({
    queryKey: ['note-revs', id],
    queryFn: () => apiRequest<{ items: RevisionDTO[] }>(`/notes/${id}/revisions`),
    enabled: !isNew && showRevisions,
  });

  const editor = useCreateBlockNote({
    uploadFile: async (file: File) => {
      const res = await uploadFileChunked(file, 'NOTE_IMAGE');
      return res.url;
    },
    resolveFileUrl,
  });

  function addBlock() {
    // Never touched: append at the end. Otherwise insert below the block being edited.
    const current = editor.isFocused() ? editor.getTextCursorPosition().block : editor.document[editor.document.length - 1]!;
    const isEmpty = Array.isArray(current.content) && current.content.length === 0;
    const target = isEmpty ? current : editor.insertBlocks([{ type: 'paragraph' }], current, 'after')[0]!;
    editor.setTextCursorPosition(target);
    editor.focus();
    editor.getExtension(SuggestionMenu)?.openSuggestionMenu('/');
  }

  useEffect(() => {
    if (conflictNote && !conflictRef.current?.open) conflictRef.current?.showModal();
  }, [conflictNote]);

  useEffect(() => {
    if (isNew && bootQ.data) {
      if (!divisionId && bootQ.data.divisions[0]) {
        setDivisionId(bootQ.data.divisions[0].id);
      }
      if (templateId) {
        const tpl = bootQ.data.noteTemplates.find((t) => t.id === templateId);
        if (tpl && Array.isArray(tpl.contentJson) && tpl.contentJson.length > 0) {
          editor.replaceBlocks(editor.document, tpl.contentJson as never[]);
        }
      }
    }
  }, [bootQ.data, divisionId, editor, isNew, templateId]);

  useEffect(() => {
    const n = noteQ.data?.note;
    if (!n) return;
    setTitle(n.title);
    setDivisionId(n.divisionId);
    setSubteamId(n.subteamId ?? '');
    setVersion(n.version);
    setStatus(n.status);
    setReviewNote(n.leaderReviewNote ?? '');
    if (Array.isArray(n.contentJson) && n.contentJson.length > 0) {
      editor.replaceBlocks(editor.document, n.contentJson as never[]);
    }
  }, [editor, noteQ.data]);

  const saveMut = useMutation({
    mutationFn: async (overrideVersion?: number) => {
      const contentJson = editor.document;
      if (isNew) {
        const draftUuid = crypto.randomUUID();
        const payload = {
          clientUuid: draftUuid,
          title: title.trim() || 'Catatan Tanpa Judul',
          contentJson,
          divisionId: divisionId || bootQ.data?.divisions[0]?.id,
          subteamId: subteamId || null,
        };
        try {
          return {
            offline: false as const,
            res: await apiRequest<{ note: NoteDTO }>('/notes', { method: 'POST', body: JSON.stringify(payload) }),
          };
        } catch (err) {
          if (isNetworkFailure(err)) {
            await enqueueOutbox({ id: draftUuid, type: 'note_draft', endpoint: '/notes', method: 'POST', payload });
            return { offline: true as const };
          }
          throw err;
        }
      }
      return {
        offline: false as const,
        res: await apiRequest<{ note: NoteDTO; downgraded?: boolean }>(`/notes/${id}`, {
          method: 'PATCH',
          body: JSON.stringify({
            version: overrideVersion ?? version,
            title,
            contentJson,
            divisionId,
            subteamId: subteamId || null,
          }),
        }),
      };
    },
    onSuccess: (outcome) => {
      if (outcome.offline) {
        setFeedback({ tone: 'warn', text: 'Sedang offline: draf catatan disimpan ke antrean lokal dan akan disinkronkan otomatis saat online.' });
        return;
      }
      const res = outcome.res;
      qc.invalidateQueries({ queryKey: ['notes'] });
      if (isNew) {
        navigate(`/knowledge/notes/${res.note.id}`, { replace: true });
        return;
      }
      qc.invalidateQueries({ queryKey: ['note', id] });
      qc.invalidateQueries({ queryKey: ['note-revs', id] });
      setVersion(res.note.version);
      setStatus(res.note.status);
      conflictRef.current?.close();
      if ('downgraded' in res && res.downgraded) {
        setFeedback({
          tone: 'warn',
          text: 'Revisi tersimpan. Versi Verified sebelumnya disimpan ke riwayat dan status otomatis turun menjadi Needs Review.',
        });
      } else {
        setFeedback({ tone: 'ok', text: `Catatan tersimpan (v${res.note.version}).` });
      }
    },
    onError: (err) => {
      if (err instanceof ApiError && err.status === 409) {
        apiRequest<{ note: NoteDTO }>(`/notes/${id}`).then((latest) => setConflictNote(latest.note));
        return;
      }
      setFeedback({ tone: 'err', text: err instanceof ApiError ? err.message : 'Gagal menyimpan catatan.' });
    },
  });

  const statusMut = useMutation({
    mutationFn: (nextStatus: NoteDTO['status']) =>
      apiRequest<{ note: NoteDTO }>(`/notes/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus, leaderReviewNote: reviewNote || null }),
      }),
    onSuccess: (res) => {
      setStatus(res.note.status);
      qc.invalidateQueries({ queryKey: ['note', id] });
      qc.invalidateQueries({ queryKey: ['notes'] });
      setFeedback({ tone: 'ok', text: `Status diperbarui menjadi ${enumLabel(res.note.status)}.` });
    },
    onError: (err) => setFeedback({ tone: 'err', text: err instanceof ApiError ? err.message : 'Gagal mengubah status.' }),
  });

  const restoreMut = useMutation({
    mutationFn: (revId: string) =>
      apiRequest<{ note: NoteDTO }>(`/notes/${id}/revisions/${revId}/restore`, { method: 'POST' }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['note', id] });
      qc.invalidateQueries({ queryKey: ['note-revs', id] });
      setShowRevisions(false);
      setFeedback({ tone: 'ok', text: 'Revisi berhasil dipulihkan.' });
    },
  });

  const archiveMut = useMutation({
    mutationFn: () => apiRequest(`/notes/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['notes'] });
      navigate('/knowledge', { replace: true });
    },
    onError: (err) => setFeedback({ tone: 'err', text: err instanceof ApiError ? err.message : 'Gagal mengarsipkan catatan.' }),
  });

  async function handleAttachment(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !id) return;
    setUploadingAttach(true);
    try {
      const up = await uploadFileChunked(file, 'NOTE_ATTACHMENT');
      await apiRequest(`/notes/${id}/attachments`, {
        method: 'POST',
        body: JSON.stringify({
          fileName: up.fileName,
          mimeType: up.mimeType,
          fileSizeBytes: up.fileSizeBytes,
          storageKey: up.storageKey,
        }),
      });
      qc.invalidateQueries({ queryKey: ['note', id] });
      setFeedback({ tone: 'ok', text: `Lampiran ${file.name} berhasil diunggah.` });
    } catch (err) {
      setFeedback({ tone: 'err', text: err instanceof ApiError ? err.message : 'Gagal mengunggah lampiran.' });
    } finally {
      setUploadingAttach(false);
      e.target.value = '';
    }
  }

  if (!isNew && noteQ.isLoading) {
    return (
      <Loading className="mx-auto max-w-[880px] space-y-4">
        <Skeleton className="h-9 w-56" />
        <div className="panel overflow-hidden">
          <div className="h-9 border-b border-chart bg-strip" />
          <div className="space-y-4 px-4 py-8 md:px-[72px]">
            <Skeleton className="h-8 w-4/5" />
            <Skeleton className="h-4 w-1/2" />
            <Skeleton className="h-4 w-2/5" />
            <div className="space-y-3 border-t border-chart pt-6">
              {['w-full', 'w-11/12', 'w-full', 'w-3/5', 'w-full', 'w-4/5'].map((w, i) => (
                <Skeleton key={i} className={`h-4 ${w}`} />
              ))}
            </div>
          </div>
        </div>
      </Loading>
    );
  }

  if (!isNew && !noteQ.data) {
    return (
      <EmptyState
        title="Catatan tidak bisa dibuka"
        description={noteQ.error instanceof ApiError ? noteQ.error.message : 'Periksa koneksi ke server, lalu coba lagi.'}
        action={
          <div className="flex flex-wrap justify-center gap-2">
            <Button onClick={() => void noteQ.refetch()}>Coba Lagi</Button>
            <Button variant="ghost" onClick={() => navigate('/knowledge')}>
              Kembali ke Knowledge
            </Button>
          </div>
        }
      />
    );
  }

  const note = noteQ.data?.note;
  // The saved division decides, not the one picked in the form but not saved yet.
  const canReview = Boolean(note && canManageDivision(user, note.divisionId));
  const pageCrumbTitle = isNew ? 'Catatan Baru' : title.trim() || 'Tanpa Judul';

  return (
    <div className="content-enter mx-auto max-w-[880px] space-y-4 pb-16 md:pb-0">
      {/* Breadcrumb and actions. Sticks below the navbar on desktop so Save stays in reach in long notes. */}
      <header className="flex flex-col gap-3 md:sticky md:top-[calc(4rem+var(--strip-h,0rem))] md:z-20 md:-mt-3 md:mb-3 md:flex-row md:items-center md:justify-between md:rounded-[3px] md:border md:border-chart md:bg-surface md:px-3 md:py-2 md:shadow-rest">
        <PageBreadcrumb
          fallbackTo="/knowledge"
          items={[
            { label: 'Knowledge Base', to: '/knowledge' },
            { label: pageCrumbTitle },
          ]}
        />
        <div className="flex shrink-0 items-center gap-2">
          <Button
            variant="ghost"
            aria-haspopup="dialog"
            onClick={() => guideRef.current?.showModal()}
            className="flex-1 md:min-h-9 md:flex-none md:px-3 md:text-xs"
            icon={<HelpCircle className="h-3.5 w-3.5 shrink-0" strokeWidth={1.6} aria-hidden="true" />}
          >
            Panduan Menulis
          </Button>
          {!isNew && (
            <Button
              variant="ghost"
              onClick={() => setShowRevisions((v) => !v)}
              className="flex-1 md:min-h-9 md:flex-none md:px-3 md:text-xs"
              icon={<History className="h-3.5 w-3.5 shrink-0" strokeWidth={1.6} aria-hidden="true" />}
            >
              Revisions
            </Button>
          )}
          <Button
            variant="primary"
            loading={saveMut.isPending}
            onClick={() => saveMut.mutate(undefined)}
            className="max-md:hidden md:min-h-9 md:px-3.5 md:text-xs"
            icon={<Save className="h-3.5 w-3.5 shrink-0" strokeWidth={1.6} aria-hidden="true" />}
          >
            {isNew ? 'Create Draft' : 'Save Note'}
          </Button>
        </div>
      </header>

      {feedback && (
        <Banner tone={feedback.tone} className="shadow-rest">
          {feedback.text}
        </Banner>
      )}

      {/* Unified Notion-Style Document Sheet with ESPYRO strip header */}
      <article className="panel">
        <div className="flex items-center justify-between gap-2 border-b border-chart bg-strip px-4 py-2 font-mono text-xs font-medium tracking-[0.1em] text-navy md:px-[72px]">
          <span className="inline-flex items-center gap-1.5 uppercase">
            <Star size={10} />
            <span>Knowledge / Research Note</span>
          </span>
          {!isNew && <span className="tabular-nums">v{version}</span>}
        </div>

        {/* Document Header & Inline Properties (aligned 72px desktop / 16px mobile with BlockNote gutter) */}
        <div className="space-y-4 border-b border-chart px-4 pt-6 pb-4 md:px-[72px] md:pt-8">
          {/* The hidden copy sizes the grid cell, so the textarea grows with the title at any width */}
          <div className="grid font-display text-2xl leading-tight font-bold tracking-[-0.02em] text-ink md:text-[28px]">
            <span aria-hidden="true" className="invisible col-start-1 row-start-1 min-w-0 break-words whitespace-pre-wrap">
              {`${title || 'Judul catatan...'} `}
            </span>
            <textarea
              id="note-title"
              name="note-title"
              aria-label="Judul Catatan"
              placeholder="Judul catatan..."
              rows={1}
              value={title}
              onChange={(e) => setTitle(e.target.value.replace(/\s*\n\s*/g, ' '))}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  editor.focus();
                }
              }}
              className="col-start-1 row-start-1 min-w-0 resize-none overflow-hidden border-0 bg-transparent p-0 break-words outline-offset-4 placeholder:text-muted"
            />
          </div>

          <dl className="grid grid-cols-1 gap-x-8 text-sm md:grid-cols-2">
            <Property label="Status">
              <span className="flex min-h-11 items-center md:min-h-9">
                <EnumChip status={status} />
              </span>
            </Property>
            <Property label="Divisi">
              <PropertySelect id="note-div" aria-label="Divisi catatan" value={divisionId} onChange={(e) => setDivisionId(e.target.value)}>
                {(bootQ.data?.divisions ?? [])
                  .filter((d) => d.isActive || d.id === divisionId)
                  .map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
              </PropertySelect>
            </Property>
            <Property label="Sub-tim">
              <PropertySelect id="note-sub" aria-label="Sub-tim catatan" value={subteamId} onChange={(e) => setSubteamId(e.target.value)}>
                <option value="">Tanpa sub-tim</option>
                {(bootQ.data?.subteams ?? [])
                  .filter((s) => s.isActive || s.id === subteamId)
                  .map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
              </PropertySelect>
            </Property>
            {note && (
              <>
                <Property label="Penulis awal">
                  <p className="py-2.5 leading-6 text-body md:py-1.5">
                    {note.authorName}, <span className="whitespace-nowrap">{formatIndonesianDate(note.createdAt)}</span>
                  </p>
                </Property>
                <Property label="Diperbarui">
                  <p className="py-2.5 leading-6 text-body md:py-1.5">
                    {note.lastEditorName}, <span className="whitespace-nowrap">{formatIndonesianDate(note.updatedAt)}</span>
                  </p>
                </Property>
              </>
            )}
          </dl>

          {status === 'NEEDS_REVIEW' && note?.leaderReviewNote && (
            <Banner tone="warn">
              <strong className="font-semibold">Perlu ditinjau:</strong> {note.leaderReviewNote}
            </Banner>
          )}
        </div>

        {/* Integrated BlockNote Canvas */}
        <div className="espyro-blocknote py-2">
          <BlockNoteView editor={editor} theme="light" sideMenu={false}>
            <SideMenuController floatingUIOptions={SIDE_MENU_OPTIONS} />
          </BlockNoteView>
        </div>

        {/* Document Attachments Footer */}
        {!isNew && (
          <section className="space-y-3 border-t border-chart px-4 py-5 md:px-[72px]">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-semibold text-hangar">Lampiran</h2>
                <p className="text-xs text-muted">PDF, CAD/STL, atau .param</p>
              </div>
              <label className={`${buttonClass('ghost')} cursor-pointer focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-navy`}>
                <Paperclip className="h-4 w-4 shrink-0" strokeWidth={1.6} aria-hidden="true" />
                <span>{uploadingAttach ? 'Uploading...' : 'Attach File'}</span>
                <input type="file" className="sr-only" onChange={handleAttachment} disabled={uploadingAttach} />
              </label>
            </div>
            {(noteQ.data?.attachments ?? []).length > 0 ? (
              <ul className="divide-y divide-chart overflow-hidden rounded-[3px] border border-chart bg-paper">
                {noteQ.data!.attachments.map((a) => (
                  <li key={a.id}>
                    <button
                      type="button"
                      onClick={() =>
                        downloadFile(a.url, a.fileName).catch(() =>
                          setFeedback({ tone: 'err', text: `Gagal mengunduh ${a.fileName}. Periksa koneksi lalu coba lagi.` }),
                        )
                      }
                      className="flex min-h-11 w-full items-center gap-2.5 px-3 text-left text-sm text-navy transition-colors duration-150 hover:bg-strip"
                    >
                      <Download className="h-4 w-4 shrink-0" strokeWidth={1.6} aria-hidden="true" />
                      <span className="min-w-0 flex-1 font-medium break-words">{a.fileName}</span>
                      <span className="shrink-0 font-mono text-xs text-muted tabular-nums">
                        {(a.fileSizeBytes / 1024).toFixed(1)} KB
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-muted">
                Belum ada lampiran. Gambar juga bisa ditempel langsung dengan Ctrl+V di dalam editor.
              </p>
            )}
          </section>
        )}

        {/* Review workflow inside Document Footer */}
        {canReview && (
          <section className="space-y-4 border-t border-chart bg-paper/50 px-4 py-6 md:px-[72px]">
            <h2 className="font-display text-base font-semibold text-hangar">Review dan Status</h2>
            <Input
              id="review-note"
              label="Catatan Review (wajib jika Needs Review)"
              placeholder="Jelaskan revisi yang dibutuhkan..."
              value={reviewNote}
              onChange={(e) => setReviewNote(e.target.value)}
            />
            <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
              {STATUS_ACTIONS.map(([st, variant]) => (
                <Button
                  key={st}
                  variant={variant}
                  onClick={() => statusMut.mutate(st)}
                  loading={statusMut.isPending && statusMut.variables === st}
                  disabled={st === status || statusMut.isPending}
                  className={st === 'NEEDS_REVIEW' ? 'sm:ml-auto' : ''}
                >
                  Set {enumLabel(st)}
                </Button>
              ))}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-chart pt-4">
              <p className="text-xs text-muted">Catatan yang diarsipkan hilang dari daftar tim, tetapi datanya tetap tersimpan.</p>
              <Button
                variant="ghost"
                loading={archiveMut.isPending}
                onClick={() => window.confirm(`Arsipkan catatan "${note!.title}"?`) && archiveMut.mutate()}
                icon={<Archive className="h-4 w-4 shrink-0" strokeWidth={1.6} aria-hidden="true" />}
              >
                Archive Note
              </Button>
            </div>
          </section>
        )}
      </article>

      {/* Revision History Panel */}
      {!isNew && showRevisions && (
        <section className="panel page-enter space-y-3 p-5">
          <h2 className="font-display text-base font-semibold text-ink">Revision History</h2>
          {(revsQ.data?.items ?? []).length === 0 ? (
            <p className="text-sm text-muted">Belum ada snapshot revisi. Snapshot dibuat otomatis saat catatan Verified diedit.</p>
          ) : (
            <div className="divide-y divide-chart overflow-hidden rounded-[3px] border border-chart">
              {revsQ.data!.items.map((rev) => (
                <div key={rev.id} className="flex flex-wrap items-center justify-between gap-3 p-3">
                  <div>
                    <div className="text-sm font-medium text-ink">
                      <span className="mr-2 font-mono text-xs text-navy">v{rev.version}</span>
                      {rev.title}
                    </div>
                    <div className="font-mono text-xs text-muted">
                      {enumLabel(rev.previousStatus)} · {rev.editedByName} · {formatIndonesianDate(rev.createdAt)}
                    </div>
                  </div>
                  {canReview && (
                    <Button
                      variant="ghost"
                      onClick={() => restoreMut.mutate(rev.id)}
                      icon={<RotateCcw className="h-3.5 w-3.5 shrink-0" strokeWidth={1.6} aria-hidden="true" />}
                    >
                      Restore
                    </Button>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Mobile toolbar, sits right above the bottom navigation */}
      <div className="fixed inset-x-0 bottom-[calc(3.5rem+1px+env(safe-area-inset-bottom))] z-20 mb-0 grid grid-cols-2 gap-2 border-t border-chart bg-surface px-4 py-2 md:hidden">
        <Button
          variant="ghost"
          // Keeps focus, and with it the cursor position, inside the editor
          onMouseDown={(e) => e.preventDefault()}
          onClick={addBlock}
          icon={<Plus className="h-4 w-4 shrink-0" strokeWidth={1.6} aria-hidden="true" />}
        >
          Tambah Blok
        </Button>
        <Button
          variant="primary"
          loading={saveMut.isPending}
          onClick={() => saveMut.mutate(undefined)}
          icon={<Save className="h-4 w-4 shrink-0" strokeWidth={1.6} aria-hidden="true" />}
        >
          {isNew ? 'Create Draft' : 'Save Note'}
        </Button>
      </div>

      {/* showModal() brings the focus trap, Escape and focus return; a click on the backdrop also closes */}
      <dialog
        ref={guideRef}
        aria-labelledby="guide-title"
        onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}
        className="espyro-dialog m-auto max-h-[calc(100dvh-2rem)] w-[min(34rem,calc(100vw-2rem))] flex-col rounded-[3px] border border-chart bg-surface p-0 text-body shadow-overlay open:flex"
      >
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-chart bg-strip py-2 pr-2 pl-5">
          <h2 id="guide-title" className="flex items-center gap-2 font-display text-base font-semibold text-hangar">
            <Star size={10} className="text-navy" />
            <span>Panduan Menulis</span>
          </h2>
          <button
            type="button"
            onClick={() => guideRef.current?.close()}
            aria-label="Tutup panduan"
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center key rounded-[3px] border border-chart bg-surface text-navy hover:border-navy hover:bg-paper"
          >
            <X className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />
          </button>
        </div>
        <div className="space-y-5 overflow-y-auto p-5 text-sm leading-relaxed">
          <div className="space-y-2">
            <p>Ketik <code className="rounded-[3px] bg-strip px-1.5 py-0.5 font-mono text-navy">/</code> di baris kosong untuk membuka menu blok (Heading, Daftar, Tabel, Kode, Checklist).</p>
            <p>Tekan <code className="rounded-[3px] bg-strip px-1.5 py-0.5 font-mono text-navy">Ctrl+V</code> untuk menempel screenshot diagram wiring atau grafik log langsung ke penyimpanan.</p>
          </div>
          <div className="space-y-2">
            <h3 className="font-display text-sm font-semibold text-hangar">Aturan Status Catatan</h3>
            <dl className="divide-y divide-chart border border-chart">
              {STATUS_RULES.map(([st, text]) => (
                <div key={st} className="flex flex-col gap-2 p-3 sm:flex-row sm:items-start sm:gap-3">
                  <dt className="sm:w-32 sm:shrink-0">
                    <EnumChip status={st} />
                  </dt>
                  <dd className="m-0">{text}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </dialog>

      {/* 409 Optimistic-Locking Conflict Modal */}
      <dialog
        ref={conflictRef}
        aria-label="Konflik Versi Terdeteksi"
        className="espyro-dialog m-auto max-h-[calc(100dvh-2rem)] w-[min(42rem,calc(100vw-2rem))] overflow-y-auto rounded-[3px] border border-chart bg-surface p-6 text-body shadow-overlay"
      >
        {conflictNote && (
          <>
            <h2 className="font-display text-lg font-semibold text-ink">Konflik Versi Terdeteksi (409)</h2>
            <p className="mt-1 text-sm text-body">
              Catatan ini telah diperbarui oleh <strong>{conflictNote.lastEditorName}</strong> ke versi <strong>v{conflictNote.version}</strong>.
            </p>
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-[3px] border border-chart bg-paper p-3">
                <div className="font-sans text-xs font-semibold text-muted">Perubahan Lokal Anda</div>
                <div className="mt-1 text-sm font-semibold text-ink">{title}</div>
              </div>
              <div className="rounded-[3px] border border-navy/35 bg-paper p-3">
                <div className="font-sans text-xs font-semibold text-navy">Versi Server (v{conflictNote.version})</div>
                <div className="mt-1 text-sm font-semibold text-ink">{conflictNote.title}</div>
              </div>
            </div>
            <div className="mt-5 flex flex-wrap justify-end gap-2">
              <Button variant="ghost" onClick={() => { conflictRef.current?.close(); noteQ.refetch(); }}>
                Muat Versi Server
              </Button>
              <Button variant="primary" onClick={() => saveMut.mutate(conflictNote.version)}>
                Timpa dengan Versi Lokal
              </Button>
            </div>
          </>
        )}
      </dialog>
    </div>
  );
}
