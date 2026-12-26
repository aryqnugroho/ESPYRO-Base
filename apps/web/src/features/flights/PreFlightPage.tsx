import { enumLabel } from '@espyro/shared';
import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { PageHeader, Star } from '../../components/ui/AviationMotifs';
import { Button, buttonClass } from '../../components/ui/Button';
import { Banner, EmptyState } from '../../components/ui/Feedback';
import { DetailSkeleton } from '../../components/ui/Skeletons';
import { Input, Select } from '../../components/ui/Input';
import { PageBreadcrumb } from '../../components/ui/PageBreadcrumb';
import { Tile } from '../../components/ui/Tile';
import { ApiError, apiRequest } from '../../lib/api';
import { enqueueOutbox, isNetworkFailure } from '../../offline/syncEngine';
import { useBootstrap } from '../../offline/useBootstrap';
import { useAuth } from '../auth/AuthContext';

export function PreFlightPage() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const bootQ = useBootstrap();
  const { user } = useAuth();

  const [airframeId, setAirframeId] = useState('');
  const [batteryId, setBatteryId] = useState('');
  const [motorId, setMotorId] = useState('');
  const [propellerId, setPropellerId] = useState('');
  const [missionTitle, setMissionTitle] = useState('');
  // Local date as YYYY-MM-DD; toISOString() gives yesterday before 07:00 WIB
  const [flightDate, setFlightDate] = useState(() => new Date().toLocaleDateString('sv-SE'));
  const [voltagePre, setVoltagePre] = useState('');
  const [flightNotes, setFlightNotes] = useState('');
  const [checkedMap, setCheckedMap] = useState<Record<string, boolean>>({});
  const [clientUuid] = useState(() => crypto.randomUUID());
  const [error, setError] = useState<string | null>(null);
  const [offlineSaved, setOfflineSaved] = useState<string | null>(null);

  const airframes = (bootQ.data?.airframes ?? []).filter((a) => a.status !== 'RETIRED');
  const batteries = (bootQ.data?.batteries ?? []).filter((b) => b.healthStatus !== 'RETIRED');
  const fleetMissing = [airframes.length === 0 && 'airframe', batteries.length === 0 && 'baterai'].filter(Boolean);
  const selectedAirframe = airframes.find((a) => a.id === airframeId);

  useEffect(() => {
    if (!airframeId && airframes[0]) {
      setAirframeId(airframes[0].id);
      setMotorId(airframes[0].defaultMotorId ?? '');
      setPropellerId(airframes[0].defaultPropellerId ?? '');
    }
    if (!batteryId && batteries[0]) {
      setBatteryId(batteries[0].id);
    }
  }, [airframeId, airframes, batteryId, batteries]);

  function handleAirframeChange(nextId: string) {
    setAirframeId(nextId);
    const next = airframes.find((a) => a.id === nextId);
    if (next) {
      setMotorId(next.defaultMotorId ?? '');
      setPropellerId(next.defaultPropellerId ?? '');
    }
  }

  const checklistItems = (bootQ.data?.checklists ?? []).filter(
    (c) => c.isActive && (c.divisionId === null || c.divisionId === selectedAirframe?.divisionId),
  );
  const checkedCount = checklistItems.filter((c) => checkedMap[c.id]).length;

  const submit = useMutation({
    mutationFn: async () => {
      const payload = {
        clientUuid,
        airframeId,
        batteryId,
        motorId: motorId || null,
        propellerId: propellerId || null,
        missionTitle,
        flightDate,
        voltagePreTakeoff: Number(voltagePre),
        preflightChecklist: checklistItems.map((c) => ({ label: c.label, checked: Boolean(checkedMap[c.id]) })),
        flightNotes,
      };
      try {
        return {
          offline: false as const,
          res: await apiRequest<{ flight: { id: string } }>('/flights/preflight', {
            method: 'POST',
            body: JSON.stringify(payload),
          }),
        };
      } catch (err) {
        if (isNetworkFailure(err)) {
          await enqueueOutbox({ id: clientUuid, type: 'pre_flight', endpoint: '/flights/preflight', method: 'POST', payload });
          return { offline: true as const };
        }
        throw err;
      }
    },
    onSuccess: (outcome) => {
      if (outcome.offline) {
        setOfflineSaved('Sedang offline: data disimpan ke antrean lokal dan akan disinkronkan otomatis saat online.');
        return;
      }
      qc.invalidateQueries({ queryKey: ['flights'] });
      qc.invalidateQueries({ queryKey: ['batteries'] });
      navigate(`/flights/${outcome.res.flight.id}`);
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'Gagal memulai sesi Pre-Flight.'),
  });

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    submit.mutate();
  }

  if (bootQ.isLoading) return <DetailSkeleton />;

  return (
    <div className="content-enter space-y-6">
      <PageHeader
        title="Pre-Flight Session"
        description="Isi misi dan komponen, lalu centang checklist sebelum terbang."
        breadcrumb={
          <PageBreadcrumb
            fallbackTo="/flights"
            items={[
              { label: 'Flight Logs', to: '/flights' },
              { label: 'Pre-Flight' },
            ]}
          />
        }
      />

      {fleetMissing.length > 0 ? (
        <EmptyState
          title={`Belum ada ${fleetMissing.join(' dan ')}`}
          description={
            user?.role === 'LEADER'
              ? 'Pre-Flight butuh minimal satu airframe dan satu pack baterai. Daftarkan dulu, lalu kembali ke sini.'
              : 'Pre-Flight butuh minimal satu airframe dan satu pack baterai. Minta Leader mendaftarkannya dulu.'
          }
          action={
            user?.role === 'LEADER' && (
              <div className="flex flex-wrap justify-center gap-2">
                {airframes.length === 0 && (
                  <Link to="/settings" className={buttonClass('secondary')}>
                    Tambah Airframe
                  </Link>
                )}
                {batteries.length === 0 && (
                  <Link to="/batteries" className={buttonClass('secondary')}>
                    Tambah Baterai
                  </Link>
                )}
              </div>
            )
          }
        />
      ) : (
      <form onSubmit={handleSubmit} className="grid grid-cols-1 items-start gap-4 lg:grid-cols-12">
        {/* Left: Mission & Hardware Setup */}
        <section className="panel space-y-5 p-5 sm:p-6 lg:col-span-7">
          {error && (
            <Banner tone="err">{error}</Banner>
          )}
          {offlineSaved && (
            <Banner tone="warn">{offlineSaved}</Banner>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              id="pf-title"
              label="Mission Title & Objective"
              required
              placeholder="cth. Auto-Tune / Range Test"
              value={missionTitle}
              onChange={(e) => setMissionTitle(e.target.value)}
            />
            <Input
              id="pf-date"
              label="Flight Date"
              type="date"
              required
              value={flightDate}
              onChange={(e) => setFlightDate(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Select id="pf-af" label="Airframe" required value={airframeId} onChange={(e) => handleAirframeChange(e.target.value)}>
              {airframes.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.regCode} : {a.name}
                </option>
              ))}
            </Select>
            <Select id="pf-bat" label="Battery Pack" required value={batteryId} onChange={(e) => setBatteryId(e.target.value)}>
              {batteries.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.packCode} ({b.cellConfig} · {enumLabel(b.chargeState)})
                </option>
              ))}
            </Select>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Select id="pf-motor" label="Motor (Auto-fill)" value={motorId} onChange={(e) => setMotorId(e.target.value)}>
              <option value="">Tidak dipilih</option>
              {(bootQ.data?.motors ?? []).filter((m) => m.isActive).map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </Select>
            <Select id="pf-prop" label="Propeller (Auto-fill)" value={propellerId} onChange={(e) => setPropellerId(e.target.value)}>
              <option value="">Tidak dipilih</option>
              {(bootQ.data?.propellers ?? []).filter((p) => p.isActive).map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </Select>
            <Input
              id="pf-volt"
              label="Pre-Takeoff Voltage (V)"
              type="number"
              step="0.01"
              required
              placeholder="24.82"
              value={voltagePre}
              onChange={(e) => setVoltagePre(e.target.value)}
            />
          </div>

          <Input
            id="pf-notes"
            label="Catatan Cuaca / Pre-Flight (Opsional)"
            placeholder="Angin, arah runway, atau catatan setup"
            value={flightNotes}
            onChange={(e) => setFlightNotes(e.target.value)}
          />

          <Button type="submit" variant="primary" loading={submit.isPending} className="w-full sm:w-auto">
            Start Pre-Flight Session
          </Button>
        </section>

        {/* Right: Sticky Dynamic Pre-Flight Checklist */}
        <aside aria-label="Pre-Flight Checklist" className="space-y-3 lg:sticky lg:top-[calc(5.5rem+var(--strip-h,0rem))] lg:col-span-5">
          <Tile
            tone="hangar"
            contours
            label="Pre-Flight Checklist"
            figure={
              <span role="status">
                {checkedCount} / {checklistItems.length}
              </span>
            }
            unit="selesai"
            large
          >
            {/* One segment per item, so the length shows how much is left */}
            <div aria-hidden="true" className="mt-5 flex gap-1.5">
              {checklistItems.map((c, i) => (
                <span key={c.id} className="h-2 flex-1 overflow-hidden rounded-full bg-navy">
                  <span
                    className={`block h-full origin-left rounded-full bg-signal transition-transform duration-300 ease-out ${i < checkedCount ? '' : 'scale-x-0'}`}
                  />
                </span>
              ))}
            </div>
            {checklistItems.length > 0 && checkedCount === checklistItems.length && (
              <Star size={36} className="star-land absolute top-5 right-5 text-signal sm:top-6 sm:right-6" />
            )}
          </Tile>
          <div className="panel divide-y divide-chart/60 overflow-hidden">
            {checklistItems.length === 0 ? (
              <p className="px-5 py-4 text-sm text-muted">Belum ada item checklist aktif untuk divisi ini.</p>
            ) : (
              checklistItems.map((c) => (
                <label
                  key={c.id}
                  className="flex min-h-12 cursor-pointer items-center gap-3.5 px-5 py-3.5 transition-colors duration-150 hover:bg-paper"
                >
                  <input
                    type="checkbox"
                    checked={Boolean(checkedMap[c.id])}
                    onChange={(e) => setCheckedMap((prev) => ({ ...prev, [c.id]: e.target.checked }))}
                  />
                  <span className={`text-sm transition-colors duration-150 ${checkedMap[c.id] ? 'text-muted' : 'text-ink'}`}>{c.label}</span>
                </label>
              ))
            )}
          </div>
        </aside>
      </form>
      )}
    </div>
  );
}
