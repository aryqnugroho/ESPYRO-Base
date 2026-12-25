import { useEffect, useState, type FormEvent } from 'react';
import { enumLabel, type AuthUserDTO } from '@espyro/shared';
import { PageHeader } from '../../components/ui/AviationMotifs';
import { Button } from '../../components/ui/Button';
import { Banner } from '../../components/ui/Feedback';
import { Input } from '../../components/ui/Input';
import { PageBreadcrumb } from '../../components/ui/PageBreadcrumb';
import { StudyProgramSelect } from '../../components/ui/StudyProgramSelect';
import { Tile } from '../../components/ui/Tile';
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
        <aside className="lg:col-span-4">
          <Tile tone="hangar" contours>
            <span
              aria-hidden="true"
              className="grid size-20 place-items-center rounded-full bg-signal font-display text-2xl font-semibold text-ink"
            >
              {getInitials(user?.fullName)}
            </span>
            <p className="mt-5 font-display text-xl leading-snug font-semibold tracking-[-0.02em] break-words">{user?.fullName}</p>
            <p className="mt-0.5 truncate font-mono text-sm text-haze">@{user?.username}</p>

            <dl className="mt-6 space-y-3 text-sm">
              {[
                ['Role', user && enumLabel(user.role)],
                ['NRP', <span key="nrp" className="font-mono">{user?.nrp}</span>],
                ...(user?.divisionName ? [['Memimpin Divisi', user.divisionName]] : []),
                ['Prodi', user?.studyProgram],
                ['Angkatan', user?.batchYear],
              ].map(([label, value]) => (
                <div key={String(label)} className="flex items-baseline justify-between gap-4">
                  <dt className="shrink-0 text-[13px] text-haze">{label}</dt>
                  <dd className="m-0 min-w-0 text-right font-medium">{value}</dd>
                </div>
              ))}
            </dl>
          </Tile>
        </aside>

        <form onSubmit={handleSubmit} className="panel lg:col-span-8">
          <div className="space-y-5 p-5 sm:p-6">
            <h2 className="font-display text-xl font-semibold tracking-[-0.02em] text-hangar">Akun</h2>
            {message && (
              <Banner tone={message.tone}>{message.text}</Banner>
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
            />
          </div>

          <div className="border-t border-chart pt-4">
            <h2 className="font-display text-base font-semibold text-hangar">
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
