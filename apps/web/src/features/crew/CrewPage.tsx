import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { formatIndonesianDate, type AuthUserDTO } from '@espyro/shared';
import { Copy, Link2, ShieldAlert, Trash2 } from 'lucide-react';
import { PageHeader, Star } from '../../components/ui/AviationMotifs';
import { Button } from '../../components/ui/Button';
import { CrewCard } from '../../components/ui/CrewCard';
import { Skeleton } from '../../components/ui/Feedback';
import { Input, Select } from '../../components/ui/Input';
import { Logbook } from '../../components/ui/Logbook';
import { StatusChip } from '../../components/ui/StatusChip';
import { ApiError, apiRequest } from '../../lib/api';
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

export function CrewPage() {
  const { user, refreshMe } = useAuth();
  const qc = useQueryClient();
  const isLeader = user?.role === 'LEADER';

  const [expiresInHours, setExpiresInHours] = useState('168');
  const [maxUses, setMaxUses] = useState('1');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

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
      setFeedback('Link undangan baru berhasil dibuat.');
    },
    onError: (err) => setFeedback(err instanceof ApiError ? err.message : 'Gagal membuat undangan.'),
  });

  const revokeInvite = useMutation({
    mutationFn: (id: string) => apiRequest(`/invites/${id}`, { method: 'DELETE' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['invites'] }),
  });

  const handoverRole = useMutation({
    mutationFn: (id: string) =>
      apiRequest(`/users/${id}/role`, { method: 'PATCH', body: JSON.stringify({ role: 'LEADER' }) }),
    onSuccess: async () => {
      await refreshMe();
      qc.invalidateQueries({ queryKey: ['users'] });
      qc.invalidateQueries({ queryKey: ['invites'] });
      setFeedback('Handover role Leader berhasil.');
    },
  });

  const toggleActive = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      apiRequest(`/users/${id}/active`, { method: 'PATCH', body: JSON.stringify({ isActive }) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['users'] }),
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

  return (
    <div className="space-y-8">
      <PageHeader
        code="07 / CREW & INVITES"
        title="Crew & Invites"
        description="Direktori anggota aktif ESPYRO, manajemen link undangan, dan handover kepemimpinan tahunan."
      />

      {feedback && (
        <div className="rounded-[2px] border border-[#b8cce0] bg-[#e8f0f8] px-4 py-3 text-sm text-hangar">{feedback}</div>
      )}

      {isLeader && (
        <section className="space-y-4">
          <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-hangar">
            <Star size={10} className="text-navy" />
            <span>Invite Links (Leader Only)</span>
          </h2>
          <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
            <form
              onSubmit={handleCreateInvite}
              className="border border-chart bg-surface lg:col-span-4"
            >
              <div className="flex items-center gap-2 border-b border-chart bg-strip px-5 py-2.5 font-mono text-xs font-medium tracking-[0.08em] text-navy uppercase">
                <Star size={9} />
                <span>Invite Generator</span>
              </div>
              <div className="space-y-4 p-5">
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
                  className="font-mono"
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
                  const statusTone = inv.revokedAt ? 'danger' : expired || exhausted ? 'warn' : 'ready';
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
                          icon={<Trash2 className="h-3.5 w-3.5 shrink-0 text-[#9b1c1c]" strokeWidth={1.6} aria-hidden="true" />}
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
                      <span key="u" className="font-mono text-sm tabular-nums">
                        {inv.usedCount} / {inv.maxUses ?? '∞'}
                      </span>,
                      <span key="e" className="font-mono text-xs text-body tabular-nums">
                        {formatIndonesianDate(inv.expiresAt)}
                      </span>,
                      actionBtns,
                    ],
                    mobileCard: (
                      <div className="space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <StatusChip tone={statusTone}>{statusLabel}</StatusChip>
                          <span className="font-mono text-sm font-semibold tabular-nums">
                            {inv.usedCount} / {inv.maxUses ?? '∞'}
                          </span>
                        </div>
                        <div className="font-mono text-xs text-muted">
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

      <section className="space-y-4">
        <h2 className="font-display text-lg font-semibold text-ink">
          Crew Roster <span className="font-mono text-sm font-medium text-muted tabular-nums">({members.length})</span>
        </h2>

        {usersQuery.isLoading ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-48 w-full border border-chart" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {members.map((m) => (
              <CrewCard
                key={m.id}
                member={m}
                actions={
                  isLeader && m.id !== user?.id ? (
                    <>
                      {m.isActive && m.role !== 'LEADER' && (
                        <Button
                          variant="ghost"
                          onClick={() => {
                            if (window.confirm(`Serahkan jabatan LEADER ke ${m.fullName}? Akun Anda akan turun menjadi MEMBER.`)) {
                              handoverRole.mutate(m.id);
                            }
                          }}
                          icon={<ShieldAlert className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} />}
                        >
                          Handover
                        </Button>
                      )}
                      <Button
                        variant={m.isActive ? 'ghost' : 'secondary'}
                        onClick={() => toggleActive.mutate({ id: m.id, isActive: !m.isActive })}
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
    </div>
  );
}
