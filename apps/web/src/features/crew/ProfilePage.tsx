import { useEffect, useState, type FormEvent } from 'react';
import { enumLabel, type AuthUserDTO } from '@espyro/shared';
import { PageHeader, Star } from '../../components/ui/AviationMotifs';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { PageBreadcrumb } from '../../components/ui/PageBreadcrumb';
import { StudyProgramSelect } from '../../components/ui/StudyProgramSelect';
import { ApiError, apiRequest } from '../../lib/api';
import { useAuth } from '../auth/AuthContext';

function getInitials(name?: string | null): string {
  if (!name) return 'ES';
  const words = name
    .replace(/\([^)]*\)/g, ' ')
    .trim()
    .split(/\s+/)
    .map((w) => w.replace(/[^a-zA-Z0-9]/g, ''))
    .filter(Boolean);
  if (words.length === 0) return 'ES';
  if (words.length === 1) return words[0]!.slice(0, 2).toUpperCase();
  return `${words[0]![0] ?? ''}${words[words.length - 1]![0] ?? ''}`.toUpperCase();
}

export function ProfilePage() {
  const { user, setUser } = useAuth();
  const [fullName, setFullName] = useState(user?.fullName ?? '');
  const [studyProgram, setStudyProgram] = useState(user?.studyProgram ?? '');
  const [batchYear, setBatchYear] = useState(String(user?.batchYear ?? ''));
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [message, setMessage] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!user) return;
    setFullName(user.fullName);
    setStudyProgram(user.studyProgram);
    setBatchYear(String(user.batchYear));
  }, [user]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setMessage(null);
    setSaving(true);
    try {
      const payload: Record<string, unknown> = {
        fullName,
        studyProgram,
        batchYear: Number(batchYear),
      };
      if (newPassword) {
        payload.currentPassword = currentPassword;
        payload.newPassword = newPassword;
      }
      const res = await apiRequest<{ user: AuthUserDTO }>('/users/me', {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });
      setUser(res.user);
      setCurrentPassword('');
      setNewPassword('');
      setMessage({ tone: 'ok', text: 'Profil berhasil diperbarui.' });
    } catch (err) {
      setMessage({ tone: 'err', text: err instanceof ApiError ? err.message : 'Gagal memperbarui profil.' });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Profile"
        description="Perbarui nama, prodi, angkatan, dan password akun Anda."
        breadcrumb={
          <PageBreadcrumb
            fallbackTo="/"
            items={[
              { label: 'Dashboard', to: '/' },
              { label: 'Profile' },
            ]}
          />
        }
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Identity Summary */}
        <aside className="self-start border border-chart bg-surface lg:col-span-4">
          <div className="flex items-center gap-2 border-b border-chart bg-strip px-5 py-2.5 font-mono text-xs font-medium tracking-[0.08em] text-navy uppercase">
            <Star size={9} />
            <span>ESPYRO / CREW ID</span>
          </div>
          <div className="p-5">
            <div className="flex items-center gap-3.5 border-b border-chart pb-4">
              <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center bg-hangar font-mono text-base font-semibold text-signal">
                {getInitials(user?.fullName)}
              </span>
              <div className="min-w-0">
                <div className="truncate font-display text-base font-semibold text-hangar">{user?.fullName}</div>
                <div className="truncate font-mono text-xs text-muted">@{user?.username}</div>
              </div>
            </div>

            <dl className="mt-4 space-y-3 text-sm">
              <div className="flex items-center justify-between gap-2">
                <dt className="text-xs font-medium text-muted">Role</dt>
                <dd className="m-0 text-xs font-semibold text-ink">{user && enumLabel(user.role)}</dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-xs font-medium text-muted">NRP</dt>
                <dd className="m-0 font-mono text-xs font-semibold text-ink tabular-nums">{user?.nrp}</dd>
              </div>
              {user?.divisionName && (
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-xs font-medium text-muted">Memimpin Divisi</dt>
                  <dd className="m-0 text-xs font-medium text-ink">{user.divisionName}</dd>
                </div>
              )}
              <div className="flex items-center justify-between gap-2">
                <dt className="shrink-0 text-xs font-medium text-muted">Prodi</dt>
                <dd className="m-0 text-right text-xs font-medium text-ink">{user?.studyProgram}</dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-xs font-medium text-muted">Angkatan</dt>
                <dd className="m-0 font-mono text-xs text-ink tabular-nums">{user?.batchYear}</dd>
              </div>
            </dl>
          </div>
        </aside>

        {/* Right Edit Form */}
        <form onSubmit={handleSubmit} className="border border-chart bg-surface lg:col-span-8">
          <h2 className="border-b border-chart px-5 py-3 font-display text-base font-semibold text-hangar">Akun</h2>
          <div className="space-y-5 p-5 sm:p-6">
            {message && (
              <div
                role={message.tone === 'err' ? 'alert' : 'status'}
                className={`rounded-[2px] border px-3.5 py-2.5 text-sm ${
                  message.tone === 'err'
                    ? 'border-[#f5c2c2] bg-[#fdecec] text-[#9b1c1c]'
                    : 'border-[#9ad8b8] bg-[#e6f6ee] text-[#13653f]'
                }`}
              >
                {message.text}
              </div>
            )}

          <Input
            id="prof-name"
            label="Nama Lengkap"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
          />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input id="prof-username" label="Username" disabled value={user?.username ?? ''} className="font-mono" />
            <Input id="prof-nrp" label="NRP" disabled value={user?.nrp ?? ''} className="font-mono" />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-[1fr_9rem]">
            <StudyProgramSelect id="prof-program" value={studyProgram} onChange={setStudyProgram} />
            <Input
              id="prof-batch"
              label="Angkatan"
              type="number"
              min={2015}
              max={2099}
              required
              value={batchYear}
              onChange={(e) => setBatchYear(e.target.value)}
              className="font-mono"
            />
          </div>

          <div className="border-t border-chart pt-4">
            <h2 className="font-sans text-sm font-semibold text-ink">
              Ganti Password (Opsional)
            </h2>
            <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Input
                id="prof-cur-pw"
                label="Password Saat Ini"
                type="password"
                autoComplete="current-password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
              />
              <Input
                id="prof-new-pw"
                label="Password Baru"
                type="password"
                autoComplete="new-password"
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
              />
            </div>
          </div>

            <Button type="submit" variant="primary" loading={saving} className="w-full sm:w-auto">
              Simpan Perubahan
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
