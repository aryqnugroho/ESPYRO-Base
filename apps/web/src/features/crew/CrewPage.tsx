import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { enumLabel, formatIndonesianDate, type AuthUserDTO, type UpdateUserRoleInput } from '@espyro/shared';
import { Copy, Link2, Trash2, UserPlus } from 'lucide-react';
import { PageHeader } from '../../components/ui/AviationMotifs';
import { Button } from '../../components/ui/Button';
import { ConfirmDialog, type ConfirmRequest } from '../../components/ui/ConfirmDialog';
import { CrewCard } from '../../components/ui/CrewCard';
import { Banner } from '../../components/ui/Feedback';
import { CardSkeletons } from '../../components/ui/Skeletons';
import { Input, Select } from '../../components/ui/Input';
import { Logbook } from '../../components/ui/Logbook';
import { StatusChip } from '../../components/ui/StatusChip';
import { StudyProgramSelect } from '../../components/ui/StudyProgramSelect';
import { ApiError, apiRequest } from '../../lib/api';
import { useBootstrap } from '../../offline/useBootstrap';
import { useAuth } from '../auth/AuthContext';

interface InviteItem {
  id: string;
  token: string;
  expiresAt: string;
  maxUses: number | null;
  usedCount: number;
  revokedAt: string | null;
  createdAt: string;
  createdByName: string;
}

const EMPTY_LEADER = {
  fullName: '',
  username: '',
  nrp: '',
  studyProgram: '',
  batchYear: String(new Date().getFullYear()),
  divisionId: '',
  password: '',
};

export function CrewPage() {
  const { user, refreshMe } = useAuth();
  const qc = useQueryClient();
  const isLeader = user?.role === 'LEADER';

  const [expiresInHours, setExpiresInHours] = useState('168');
  const [maxUses, setMaxUses] = useState('1');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);
  const [confirm, setConfirm] = useState<ConfirmRequest | null>(null);
  const [showLeaderForm, setShowLeaderForm] = useState(false);
  const [leaderForm, setLeaderForm] = useState(EMPTY_LEADER);
  const setField = (key: keyof typeof EMPTY_LEADER, value: string) => setLeaderForm((prev) => ({ ...prev, [key]: value }));

  const bootQ = useBootstrap();
  const divisions = (bootQ.data?.divisions ?? []).filter((d) => d.isActive);
  const fail = (fallback: string) => (err: unknown) =>
    setFeedback({ tone: 'err', text: err instanceof ApiError ? err.message : fallback });

  const usersQuery = useQuery({
    queryKey: ['users'],
    queryFn: () => apiRequest<{ items: AuthUserDTO[] }>('/users'),
  });

  const invitesQuery = useQuery({
    queryKey: ['invites'],
    queryFn: () => apiRequest<{ items: InviteItem[] }>('/invites'),
    enabled: isLeader,
  });

  const createInvite = useMutation({
    mutationFn: (payload: { expiresInHours: number; maxUses: number | null }) =>
      apiRequest<{ invite: InviteItem }>('/invites', { method: 'POST', body: JSON.stringify(payload) }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['invites'] });
      setFeedback({ tone: 'ok', text: 'Link undangan baru berhasil dibuat.' });
    },
    onError: fail('Gagal membuat undangan.'),
  });

  const revokeInvite = useMutation({
    mutationFn: (id: string) => apiRequest(`/invites/${id}`, { method: 'DELETE' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['invites'] }),
    onError: fail('Gagal mencabut undangan.'),
  });

  const createLeader = useMutation({
    mutationFn: () =>
      apiRequest<{ user: AuthUserDTO }>('/users', {
        method: 'POST',
        body: JSON.stringify({ ...leaderForm, batchYear: Number(leaderForm.batchYear) }),
      }),
    onSuccess: ({ user: created }) => {
      qc.invalidateQueries({ queryKey: ['users'] });
      setLeaderForm(EMPTY_LEADER);
      setShowLeaderForm(false);
      setFeedback({ tone: 'ok', text: `Akun ${created.fullName} dibuat sebagai Division Leader ${created.divisionName}.` });
    },
    onError: fail('Gagal membuat akun Division Leader.'),
  });

  const changeRole = useMutation({
    mutationFn: ({ id, next }: { id: string; next: UpdateUserRoleInput }) =>
      apiRequest<{ user: AuthUserDTO }>(`/users/${id}/role`, { method: 'PATCH', body: JSON.stringify(next) }),
    onSuccess: async ({ user: updated }) => {
      if (updated.role === 'LEADER') await refreshMe();
      qc.invalidateQueries({ queryKey: ['users'] });
      setFeedback({
        tone: 'ok',
        text: `${updated.fullName} sekarang ${enumLabel(updated.role)}${updated.divisionName ? ` ${updated.divisionName}` : ''}.`,
      });
    },
    onError: fail('Gagal mengubah jabatan.'),
  });

  const toggleActive = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      apiRequest(`/users/${id}/active`, { method: 'PATCH', body: JSON.stringify({ isActive }) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['users'] }),
    onError: fail('Gagal mengubah status akun.'),
  });

  function handleCreateInvite(e: FormEvent) {
    e.preventDefault();
    setFeedback(null);
    createInvite.mutate({
      expiresInHours: Number(expiresInHours),
      maxUses: maxUses.trim() === '' ? null : Number(maxUses),
    });
  }

  async function copyInviteUrl(invite: InviteItem) {
    const url = `${window.location.origin}/register?token=${invite.token}`;
    await navigator.clipboard.writeText(url);
    setCopiedId(invite.id);
    setTimeout(() => setCopiedId(null), 2000);
  }

  const members = usersQuery.data?.items ?? [];
  const leaderOf = (divisionId: string) => members.find((m) => m.role === 'DIVISION_LEADER' && m.divisionId === divisionId);

  function handleCreateLeader(e: FormEvent) {
    e.preventDefault();
    setFeedback(null);
    const former = leaderOf(leaderForm.divisionId);
    if (!former) {
      createLeader.mutate();
      return;
    }
    askFirst(
      'Ganti Division Leader',
      `${former.fullName} masih memimpin divisi ini dan akan turun menjadi Member. Lanjutkan?`,
      'Buat Akun',
      () => createLeader.mutate(),
    );
  }

  function askFirst(title: string, body: string, confirmLabel: string, run: () => void, danger = false) {
    setConfirm({
      title,
      body,
      confirmLabel,
      danger,
      onConfirm: () => {
        setConfirm(null);
        run();
      },
    });
  }

  function handleToggleActive(member: AuthUserDTO) {
    setFeedback(null);
    if (!member.isActive) {
      toggleActive.mutate({ id: member.id, isActive: true });
      return;
    }
    const post =
      member.role === 'DIVISION_LEADER'
        ? ` Jabatan ketua divisi ${member.divisionName} juga dilepas dan tidak kembali otomatis.`
        : '';
    askFirst(
      'Arsipkan Anggota',
      `Arsipkan ${member.fullName}? Akun ini tidak bisa masuk lagi sampai Anda menekan Restore.${post}`,
      'Arsipkan',
      () => toggleActive.mutate({ id: member.id, isActive: false }),
      true,
    );
  }

  /** `choice` is MEMBER, LEADER, or the id of the division to lead. */
  function handleRoleChange(member: AuthUserDTO, choice: string) {
    setFeedback(null);
    if (choice === 'LEADER') {
      askFirst(
        'Serahkan Jabatan Leader',
        `Serahkan jabatan Leader ke ${member.fullName}? Akun Anda akan turun menjadi Member.`,
        'Serahkan',
        () => changeRole.mutate({ id: member.id, next: { role: 'LEADER' } }),
      );
      return;
    }
    if (choice === 'MEMBER') {
      askFirst(
        'Turunkan Menjadi Member',
        `Turunkan ${member.fullName} menjadi Member? Divisi ${member.divisionName} tidak punya ketua sampai Anda menunjuk yang baru.`,
        'Turunkan',
        () => changeRole.mutate({ id: member.id, next: { role: 'MEMBER' } }),
      );
      return;
    }
    const former = leaderOf(choice);
    const name = divisions.find((d) => d.id === choice)?.name;
    const note = former ? ` ${former.fullName} akan turun menjadi Member.` : '';
    askFirst('Tunjuk Division Leader', `Tunjuk ${member.fullName} sebagai Division Leader ${name}?${note}`, 'Tunjuk', () =>
      changeRole.mutate({ id: member.id, next: { role: 'DIVISION_LEADER', divisionId: choice } }),
    );
  }

  return (
    <div className="space-y-8">
      <PageHeader
        title="Crew & Invites"
        description="Direktori anggota ESPYRO, ketua divisi, dan link undangan."
      />

      {feedback && (
        <Banner tone={feedback.tone}>
          {feedback.text}
        </Banner>
      )}

      <section className="space-y-4">
        <h2 className="font-display text-xl font-semibold tracking-[-0.02em] text-hangar">
          Crew Roster {!usersQuery.isLoading && <span className="ml-1 font-sans text-base font-medium tracking-normal text-body tabular-nums">{members.length}</span>}
        </h2>

        {usersQuery.isLoading ? (
          <CardSkeletons count={3} className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3" />
        ) : (
          <div className="stagger grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {members.map((m) => (
              <CrewCard
                key={m.id}
                member={m}
                actions={
                  isLeader && m.id !== user?.id ? (
                    <>
                      {m.isActive && (
                        <div className="min-w-0 flex-1">
                          <Select
                            label="Jabatan"
                            aria-label={`Jabatan ${m.fullName}`}
                            value={m.divisionId ?? m.role}
                            disabled={changeRole.isPending}
                            onChange={(e) => handleRoleChange(m, e.target.value)}
                          >
                            <option value="MEMBER">Member</option>
                            {divisions.map((d) => (
                              <option key={d.id} value={d.id}>
                                Division Leader {d.name}
                              </option>
                            ))}
                            <option value="LEADER">Leader (handover)</option>
                          </Select>
                        </div>
                      )}
                      <Button
                        variant={m.isActive ? 'ghost' : 'secondary'}
                        aria-haspopup={m.isActive ? 'dialog' : undefined}
                        disabled={toggleActive.isPending}
                        onClick={() => handleToggleActive(m)}
                      >
                        {m.isActive ? 'Archive' : 'Restore'}
                      </Button>
                    </>
                  ) : undefined
                }
              />
            ))}
          </div>
        )}
      </section>

      {isLeader && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-xl font-semibold tracking-[-0.02em] text-hangar">Akun Division Leader</h2>
              <p className="mt-1 max-w-[64ch] text-sm text-body">Link undangan hanya membuat akun Member. Akun ketua divisi dibuat di sini.</p>
            </div>
            <Button
              variant="ghost"
              aria-expanded={showLeaderForm}
              onClick={() => setShowLeaderForm((v) => !v)}
              icon={<UserPlus className="h-4 w-4 shrink-0" strokeWidth={1.6} aria-hidden="true" />}
            >
              {showLeaderForm ? 'Tutup Form' : 'Buat Akun Division Leader'}
            </Button>
          </div>
          {showLeaderForm && (
            <form onSubmit={handleCreateLeader} className="panel page-enter space-y-4 p-5">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <Input id="dl-name" label="Nama Lengkap" required minLength={2} value={leaderForm.fullName} onChange={(e) => setField('fullName', e.target.value)} />
                <Input id="dl-username" label="Username (untuk login)" required minLength={3} autoComplete="off" autoCapitalize="none" value={leaderForm.username} onChange={(e) => setField('username', e.target.value)} className="font-mono" />
                <Input id="dl-nrp" label="NRP" required minLength={3} value={leaderForm.nrp} onChange={(e) => setField('nrp', e.target.value)} className="font-mono" />
                <StudyProgramSelect id="dl-program" value={leaderForm.studyProgram} onChange={(v) => setField('studyProgram', v)} />
                <Input id="dl-batch" label="Angkatan" type="number" min={2015} max={2099} required value={leaderForm.batchYear} onChange={(e) => setField('batchYear', e.target.value)} />
                <Select id="dl-division" label="Memimpin Divisi" required value={leaderForm.divisionId} onChange={(e) => setField('divisionId', e.target.value)}>
                  <option value="" disabled>
                    Pilih divisi
                  </option>
                  {divisions.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </Select>
                <Input
                  id="dl-password"
                  label="Password Awal"
                  required
                  minLength={8}
                  autoComplete="off"
                  hint="Minimal 8 karakter. Berikan ke ketua divisi, lalu minta diganti di Profile."
                  value={leaderForm.password}
                  onChange={(e) => setField('password', e.target.value)}
                  className="font-mono"
                />
              </div>
              <Button type="submit" variant="primary" loading={createLeader.isPending} className="w-full sm:w-auto">
                Buat Akun
              </Button>
            </form>
          )}
        </section>
      )}

      {isLeader && (
        <section className="space-y-4">
            <h2 className="font-display text-xl font-semibold tracking-[-0.02em] text-hangar">Link Undangan</h2>
            <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
              <form
                onSubmit={handleCreateInvite}
                className="panel lg:col-span-4"
              >
                <div className="space-y-4 p-5">
                  <h3 className="font-display text-base font-semibold text-hangar">Buat Link Undangan</h3>
                  <Select
                    id="inv-expiry"
                    label="Masa Berlaku"
                    value={expiresInHours}
                    onChange={(e) => setExpiresInHours(e.target.value)}
                  >
                    <option value="24">24 Jam</option>
                    <option value="168">7 Hari</option>
                    <option value="720">30 Hari</option>
                  </Select>
                  <Input
                    id="inv-max"
                    label="Batas Pakai (kosong = bebas)"
                    type="number"
                    min={1}
                    max={500}
                    value={maxUses}
                    onChange={(e) => setMaxUses(e.target.value)}
                  />
                  <Button
                    type="submit"
                    variant="primary"
                    loading={createInvite.isPending}
                    className="w-full"
                    icon={<Link2 className="h-4 w-4 shrink-0" strokeWidth={1.6} aria-hidden="true" />}
                  >
                    Generate Link
                  </Button>
                </div>
              </form>

              <div className="lg:col-span-8">
                <Logbook
                  loading={invitesQuery.isLoading}
                  columns={[
                    { key: 'status', header: 'Status' },
                    { key: 'usage', header: 'Usage' },
                    { key: 'expiry', header: 'Expires' },
                    { key: 'actions', header: 'Actions', align: 'right' },
                  ]}
                  empty={{
                    title: 'Belum ada link undangan',
                    description: 'Buat link undangan baru di samping agar anggota baru dapat mendaftar.',
                  }}
                  rows={(invitesQuery.data?.items ?? []).map((inv) => {
                    const expired = new Date(inv.expiresAt).getTime() <= Date.now();
                    const exhausted = inv.maxUses !== null && inv.usedCount >= inv.maxUses;
                    const statusTone = inv.revokedAt || expired || exhausted ? 'neutral' : 'ready';
                    const statusLabel = inv.revokedAt ? 'Revoked' : expired ? 'Expired' : exhausted ? 'Used Up' : 'Active';
                    const actionBtns = (
                      <div className="flex flex-wrap justify-end gap-2">
                        {!inv.revokedAt && !expired && !exhausted && (
                          <Button
                            variant="ghost"
                            onClick={() => copyInviteUrl(inv)}
                            icon={<Copy className="h-3.5 w-3.5 shrink-0" strokeWidth={1.6} aria-hidden="true" />}
                          >
                            {copiedId === inv.id ? 'Copied' : 'Copy'}
                          </Button>
                        )}
                        {!inv.revokedAt && (
                          <Button
                            variant="ghost"
                            onClick={() => revokeInvite.mutate(inv.id)}
                            icon={<Trash2 className="h-3.5 w-3.5 shrink-0 text-danger" strokeWidth={1.6} aria-hidden="true" />}
                          >
                            Revoke
                          </Button>
                        )}
                      </div>
                    );
                    return {
                      id: inv.id,
                      cells: [
                        <StatusChip key="s" tone={statusTone}>{statusLabel}</StatusChip>,
                        <span key="u" className="tabular-nums">
                          {inv.usedCount} / {inv.maxUses ?? '∞'}
                        </span>,
                        <span key="e" className="text-body tabular-nums">
                          {formatIndonesianDate(inv.expiresAt)}
                        </span>,
                        actionBtns,
                      ],
                      mobileCard: (
                        <div className="space-y-3">
                          <div className="flex items-center justify-between gap-2">
                            <StatusChip tone={statusTone}>{statusLabel}</StatusChip>
                            <span className="text-sm font-semibold tabular-nums">
                              {inv.usedCount} / {inv.maxUses ?? '∞'}
                            </span>
                          </div>
                          <div className="text-[13px] text-muted">
                            Berlaku hingga {formatIndonesianDate(inv.expiresAt)}
                          </div>
                          {actionBtns}
                        </div>
                      ),
                    };
                  })}
                />
              </div>
            </div>
          </section>
      )}

      <ConfirmDialog request={confirm} onClose={() => setConfirm(null)} />
    </div>
  );
}
