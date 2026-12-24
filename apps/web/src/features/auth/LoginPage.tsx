import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { BRAND_ASSETS } from '../../config/brandAssets';
import { Contours, Feathers, Star } from '../../components/ui/AviationMotifs';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { ApiError } from '../../lib/api';
import { useAuth } from './AuthContext';

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await login({ username, password });
      navigate('/', { replace: true });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Gagal terhubung ke server.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-paper p-4 sm:p-6 lg:p-8">
      <div className="shadow-sheet grid w-full max-w-[920px] grid-cols-1 overflow-hidden border border-chart bg-surface lg:grid-cols-12">
        {/* Left Hangar Deep Identity Column (synced from espyro-website-main) */}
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
                <span>GCS / INTERNAL BASE</span>
              </div>
              <h1 className="mt-2 font-display text-2xl leading-tight font-semibold tracking-[-0.03em] text-white sm:text-[28px]">
                ESPYRO Base
              </h1>
              <Feathers className="mt-3 text-signal" />
              <p className="mt-3 text-sm leading-relaxed text-[#d2deec]">
                Ruang kerja internal untuk dokumentasi riset, log penerbangan, dan siklus baterai tim UAV PENS.
              </p>
            </div>
          </div>

          <dl className="mt-8 hidden divide-y divide-white/15 border-t border-white/15 pt-1 lg:block">
            <div className="py-3">
              <dt className="flex items-center gap-2 font-mono text-xs font-medium tracking-[0.08em] text-white uppercase">
                <Star size={9} className="text-signal" />
                <span>Flight Logs</span>
              </dt>
              <dd className="mt-1 pl-4 text-xs leading-relaxed text-[#b9cde0]">
                Checklist pre-flight dinamis dan parsing .bin/.tlog dengan override manual.
              </dd>
            </div>
            <div className="py-3">
              <dt className="flex items-center gap-2 font-mono text-xs font-medium tracking-[0.08em] text-white uppercase">
                <Star size={9} className="text-signal" />
                <span>Battery Registry</span>
              </dt>
              <dd className="mt-1 pl-4 text-xs leading-relaxed text-[#b9cde0]">
                Pelacakan siklus Skema A, pengingat storage 72 jam, dan label QR siap cetak.
              </dd>
            </div>
            <div className="pt-3">
              <dt className="flex items-center gap-2 font-mono text-xs font-medium tracking-[0.08em] text-white uppercase">
                <Star size={9} className="text-signal" />
                <span>Knowledge Base</span>
              </dt>
              <dd className="mt-1 pl-4 text-xs leading-relaxed text-[#b9cde0]">
                Catatan riset bergaya dokumen dengan riwayat revisi otomatis dan mode offline.
              </dd>
            </div>
          </dl>

          <div className="mt-8 hidden items-center gap-2.5 border-t border-white/15 pt-4 lg:flex">
            <img
              src={BRAND_ASSETS.pensCompact}
              alt="Politeknik Elektronika Negeri Surabaya"
              width={26}
              height={24}
              className="h-6 w-auto shrink-0 object-contain"
            />
            <span className="font-sans text-xs text-[#b9cde0]">
              Politeknik Elektronika Negeri Surabaya
            </span>
          </div>
        </section>

        {/* Right Light Sign-In Form */}
        <main className="flex flex-col justify-center bg-surface p-7 sm:p-10 lg:col-span-7">
          <div className="mx-auto w-full max-w-[360px]">
            <div className="mb-6 space-y-1">
              <div className="flex items-center gap-1.5 font-mono text-xs font-medium tracking-[0.1em] text-navy uppercase">
                <Star size={10} />
                <span>Crew Access</span>
              </div>
              <h2 className="font-display text-[22px] font-semibold tracking-[-0.02em] text-hangar">
                Masuk ke Workspace
              </h2>
              <p className="text-sm text-muted">
                Masukkan username lokal dan password akun ESPYRO Anda.
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <div role="alert" className="border border-[#f0bcbc] bg-[#fdecec] px-3.5 py-2.5 text-sm text-[#9b1c1c]">
                  {error}
                </div>
              )}

              <Input
                id="login-username"
                name="username"
                label="Username"
                type="text"
                autoComplete="username"
                autoCapitalize="none"
                autoCorrect="off"
                required
                placeholder="cth. leader"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
              />
              <Input
                id="login-password"
                name="password"
                label="Password"
                type="password"
                autoComplete="current-password"
                required
                placeholder="Masukkan password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />

              <Button type="submit" variant="primary" loading={submitting} className="mt-2 w-full">
                Sign In
              </Button>
            </form>

            <p className="mt-6 border-t border-chart pt-4 text-center text-xs leading-relaxed text-muted">
              Anggota baru dapat mendaftar melalui link undangan dari Leader aktif.
            </p>
          </div>
        </main>
      </div>

      <div className="mt-5 flex items-center gap-2 lg:hidden">
        <img
          src={BRAND_ASSETS.pensCompact}
          alt="Politeknik Elektronika Negeri Surabaya"
          width={22}
          height={20}
          loading="lazy"
          className="h-5 w-auto object-contain"
        />
        <span className="font-mono text-xs text-muted">PENS · UAV Research Team</span>
      </div>
    </div>
  );
}
