import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { BRAND_ASSETS } from '../../config/brandAssets';
import { Contours, Feathers, Star } from '../../components/ui/AviationMotifs';
import { Button } from '../../components/ui/Button';
import { Skeleton } from '../../components/ui/Feedback';
import { Input, Select } from '../../components/ui/Input';
import { ApiError, apiRequest } from '../../lib/api';
import { useAuth } from './AuthContext';

interface InviteValidationResponse {
  ok: true;
  valid: true;
  expiresAt: string;
  remainingUses: number | null;
  divisions: { id: string; name: string; code: string }[];
}

export function RegisterPage() {
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
  const { register } = useAuth();
  const navigate = useNavigate();

  const [checking, setChecking] = useState(true);
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [divisions, setDivisions] = useState<{ id: string; name: string; code: string }[]>([]);

  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [nrp, setNrp] = useState('');
  const [className, setClassName] = useState('');
  const [batchYear, setBatchYear] = useState(String(new Date().getFullYear()));
  const [divisionId, setDivisionId] = useState('');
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
      .then((res) => {
        setDivisions(res.divisions);
        if (res.divisions[0]) setDivisionId(res.divisions[0].id);
      })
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
        className,
        batchYear: Number(batchYear),
        divisionId,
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
    <div className="flex min-h-screen flex-col items-center justify-center bg-paper p-4 sm:p-6 lg:p-8">
      <div className="shadow-sheet grid w-full max-w-[940px] grid-cols-1 overflow-hidden border border-chart bg-surface lg:grid-cols-12">
        <section className="relative isolate flex flex-col justify-between overflow-hidden bg-hangar p-8 text-white lg:col-span-5 lg:p-10">
          <Contours className="-z-10 text-[#a5c0df] opacity-[0.14]" />

          <div className="space-y-5">
            <div className="flex items-center gap-3">
              <img
                src={BRAND_ASSETS.navMarkWhite}
                alt=""
                width={52}
                height={36}
                fetchPriority="high"
                className="h-9 w-auto object-contain"
              />
              <img
                src={BRAND_ASSETS.navWordWhite}
                alt="ESPYRO"
                width={105}
                height={26}
                fetchPriority="high"
                className="h-[26px] w-auto object-contain"
              />
            </div>

            <div>
              <div className="flex items-center gap-2 font-mono text-xs font-medium tracking-[0.1em] text-signal uppercase">
                <Star size={11} />
                <span>GCS / CREW ONBOARDING</span>
              </div>
              <h1 className="mt-2 font-display text-2xl leading-tight font-semibold tracking-[-0.03em] text-white sm:text-[28px]">
                Registrasi Anggota
              </h1>
              <Feathers className="mt-3 text-signal" />
              <p className="mt-3 text-sm leading-relaxed text-[#d2deec]">
                Buat akun Member lokal memakai username, tanpa perlu alamat email.
              </p>
            </div>
          </div>

          <div className="mt-8 hidden items-center gap-2.5 border-t border-white/15 pt-4 lg:flex">
            <img src={BRAND_ASSETS.pensCompact} alt="PENS" width={26} height={24} className="h-6 w-auto object-contain" />
            <span className="font-sans text-xs text-[#b9cde0]">Politeknik Elektronika Negeri Surabaya</span>
          </div>
        </section>

        <main className="flex flex-col justify-center bg-surface p-7 sm:p-10 lg:col-span-7">
          <h2 className="font-display text-[22px] font-semibold tracking-[-0.02em] text-hangar">Data Anggota Baru</h2>
          <p className="mt-1 text-sm text-muted">Akun baru otomatis terdaftar sebagai Member.</p>

          {checking ? (
            <div className="mt-6 space-y-3">
              <Skeleton className="h-11 w-full" />
              <Skeleton className="h-11 w-full" />
              <Skeleton className="h-11 w-full" />
            </div>
          ) : inviteError ? (
            <div className="mt-6 space-y-4">
              <div role="alert" className="border border-[#f0bcbc] bg-[#fdecec] px-4 py-3 text-sm text-[#9b1c1c]">
                {inviteError}
              </div>
              <p className="text-sm text-body">Minta link undangan baru kepada Leader aktif.</p>
              <Link
                to="/login"
                className="inline-flex min-h-11 items-center justify-center rounded-[3px] border border-chart bg-surface px-4 font-sans text-sm font-medium whitespace-nowrap text-navy hover:border-navy hover:bg-strip"
              >
                Kembali ke Login
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              {submitError && (
                <div role="alert" className="border border-[#f0bcbc] bg-[#fdecec] px-3.5 py-2.5 text-sm text-[#9b1c1c]">
                  {submitError}
                </div>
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
                  className="font-mono"
                />
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Input
                  id="reg-class"
                  label="Kelas"
                  required
                  placeholder="cth. 2 D4 TE B"
                  value={className}
                  onChange={(e) => setClassName(e.target.value)}
                />
                <Select
                  id="reg-division"
                  label="Divisi"
                  required
                  value={divisionId}
                  onChange={(e) => setDivisionId(e.target.value)}
                >
                  {divisions.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </Select>
              </div>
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
        </main>
      </div>
    </div>
  );
}
