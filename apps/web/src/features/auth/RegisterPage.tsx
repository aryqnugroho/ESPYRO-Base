import { useEffect, useState, type FormEvent } from 'react';
import type { StudyProgram } from '@espyro/shared';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { Button, buttonClass } from '../../components/ui/Button';
import { Banner, Skeleton } from '../../components/ui/Feedback';
import { Input } from '../../components/ui/Input';
import { StudyProgramSelect } from '../../components/ui/StudyProgramSelect';
import { ApiError, apiRequest } from '../../lib/api';
import { useAuth } from './AuthContext';
import { AuthFrame } from './AuthFrame';

interface InviteValidationResponse {
  ok: true;
  valid: true;
  expiresAt: string;
  remainingUses: number | null;
}

export function RegisterPage() {
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
  const { register } = useAuth();
  const navigate = useNavigate();

  const [checking, setChecking] = useState(true);
  const [inviteError, setInviteError] = useState<string | null>(null);

  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [nrp, setNrp] = useState('');
  const [studyProgram, setStudyProgram] = useState('');
  const [batchYear, setBatchYear] = useState(String(new Date().getFullYear()));
  const [password, setPassword] = useState('');
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!token) {
      setInviteError('Token undangan tidak ditemukan pada URL.');
      setChecking(false);
      return;
    }
    apiRequest<InviteValidationResponse>(`/invites/${encodeURIComponent(token)}/validate`, { skipAuth: true })
      .catch((err) => {
        setInviteError(err instanceof ApiError ? err.message : 'Link undangan tidak valid.');
      })
      .finally(() => setChecking(false));
  }, [token]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitError(null);
    setSubmitting(true);
    try {
      await register({
        token,
        fullName,
        username,
        nrp,
        studyProgram: studyProgram as StudyProgram,
        batchYear: Number(batchYear),
        password,
      });
      navigate('/', { replace: true });
    } catch (err) {
      setSubmitError(err instanceof ApiError ? err.message : 'Registrasi gagal.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthFrame
      title="Registrasi Anggota"
      description="Buat akun Member lokal memakai username, tanpa perlu alamat email."
    >
      <h2 className="font-display text-2xl font-semibold tracking-[-0.03em] text-hangar">Data Anggota Baru</h2>
      <p className="mt-1.5 text-sm text-body">Akun baru otomatis terdaftar sebagai Member.</p>

      {checking ? (
        <div className="mt-6 space-y-3">
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
        </div>
      ) : inviteError ? (
        <div className="mt-6 space-y-4">
          <Banner tone="err">{inviteError}</Banner>
          <p className="text-sm text-body">Minta link undangan baru kepada Leader aktif.</p>
          <Link
            to="/login"
            className={buttonClass('ghost')}
          >
            Kembali ke Login
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {submitError && (
            <Banner tone="err">{submitError}</Banner>
          )}

          <Input
            id="reg-name"
            label="Nama Lengkap"
            required
            placeholder="cth. Budi Santoso"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
          />
          <Input
            id="reg-username"
            label="Username (untuk login)"
            required
            autoComplete="username"
            autoCapitalize="none"
            placeholder="cth. budi.santoso"
            hint="Huruf kecil, angka, titik, garis bawah, atau strip."
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            className="font-mono"
          />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              id="reg-nrp"
              label="NRP"
              required
              placeholder="2123600001"
              value={nrp}
              onChange={(e) => setNrp(e.target.value)}
              className="font-mono"
            />
            <Input
              id="reg-batch"
              label="Angkatan"
              type="number"
              min={2015}
              max={2099}
              required
              value={batchYear}
              onChange={(e) => setBatchYear(e.target.value)}
            />
          </div>
          <StudyProgramSelect id="reg-program" value={studyProgram} onChange={setStudyProgram} />
          <Input
            id="reg-password"
            label="Password"
            type="password"
            autoComplete="new-password"
            minLength={8}
            required
            placeholder="Minimal 8 karakter"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />

          <Button type="submit" variant="primary" loading={submitting} className="w-full">
            Buat Akun Member
          </Button>
        </form>
      )}
    </AuthFrame>
  );
}
