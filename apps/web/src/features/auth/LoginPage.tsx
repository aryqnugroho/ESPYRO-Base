import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { Button } from '../../components/ui/Button';
import { Banner } from '../../components/ui/Feedback';
import { Input } from '../../components/ui/Input';
import { ApiError } from '../../lib/api';
import { useAuth } from './AuthContext';
import { AuthFrame } from './AuthFrame';

const FEATURES = [
  ['Flight Logs', 'Checklist pre-flight dinamis dan parsing .bin/.tlog dengan override manual.'],
  ['Battery Registry', 'Pelacakan siklus Skema A, pengingat storage 72 jam, dan label QR siap cetak.'],
  ['Knowledge Base', 'Catatan riset bergaya dokumen dengan riwayat revisi otomatis dan mode offline.'],
] as const;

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
    <AuthFrame
      title="ESPYRO Base"
      description="Ruang kerja internal untuk dokumentasi riset, log penerbangan, dan siklus baterai tim UAV PENS."
      aside={
        <dl className="space-y-3 text-sm leading-relaxed">
          {FEATURES.map(([name, text]) => (
            <div key={name}>
              <dt className="font-semibold text-surface">{name}</dt>
              <dd className="m-0 text-haze">{text}</dd>
            </div>
          ))}
        </dl>
      }
    >
      <div className="mx-auto w-full max-w-[380px]">
        <h2 className="font-display text-2xl font-semibold tracking-[-0.03em] text-hangar">Masuk ke Workspace</h2>
        <p className="mt-1.5 mb-6 text-sm text-body">Masukkan username lokal dan password akun ESPYRO Anda.</p>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <Banner tone="err">{error}</Banner>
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
            placeholder="Masukkan username"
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

        <p className="mt-6 text-center text-[13px] leading-relaxed text-muted">
          Anggota baru dapat mendaftar melalui link undangan dari Leader aktif.
        </p>
      </div>
    </AuthFrame>
  );
}
