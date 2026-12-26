import { useEffect, useState, type FormEvent } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Button } from '../../components/ui/Button';
import { ModalFrame } from '../../components/ui/ConfirmDialog';
import { Banner } from '../../components/ui/Feedback';
import { Input, Select } from '../../components/ui/Input';
import { ApiError, apiRequest } from '../../lib/api';
import { useBootstrap } from '../../offline/useBootstrap';
import type { FlightRecord } from './FlightsPage';

// The snapshot holds part names only, so an untouched part stays exactly as it was recorded.
const KEEP = 'keep';

export function FlightEditDialog({
  flight,
  open,
  onClose,
  onSaved,
}: {
  flight: FlightRecord;
  open: boolean;
  onClose: () => void;
  onSaved: (flight: FlightRecord) => void;
}) {
  const bootQ = useBootstrap();
  const snap = flight.componentSnapshotJson;
  const [title, setTitle] = useState('');
  const [date, setDate] = useState('');
  const [volt, setVolt] = useState('');
  const [airframeId, setAirframeId] = useState('');
  const [batteryId, setBatteryId] = useState('');
  const [motorId, setMotorId] = useState(KEEP);
  const [propellerId, setPropellerId] = useState(KEEP);

  const save = useMutation({
    mutationFn: () =>
      apiRequest<{ flight: FlightRecord }>(`/flights/${flight.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          missionTitle: title.trim(),
          flightDate: date,
          voltagePreTakeoff: Number(volt),
          airframeId,
          batteryId,
          ...(motorId !== KEEP && { motorId: motorId || null }),
          ...(propellerId !== KEEP && { propellerId: propellerId || null }),
        }),
      }),
    onSuccess: (res) => onSaved(res.flight),
  });
  const { reset } = save;

  useEffect(() => {
    if (!open) return;
    setTitle(flight.missionTitle);
    setDate(flight.flightDate);
    setVolt(String(flight.voltagePreTakeoff));
    setAirframeId(flight.airframeId);
    setBatteryId(flight.batteryId);
    setMotorId(KEEP);
    setPropellerId(KEEP);
    reset();
  }, [open, flight, reset]);

  // A retired airframe or pack is no longer in the catalog, but the flight may still point to it
  const airframes = bootQ.data?.airframes ?? [];
  const batteries = bootQ.data?.batteries ?? [];
  const airframeKnown = airframes.some((a) => a.id === flight.airframeId);
  const batteryKnown = batteries.some((b) => b.id === flight.batteryId);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    save.mutate();
  }

  return (
    <ModalFrame open={open} title={`Edit ${flight.flightCode}`} onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        {save.isError && (
          <Banner tone="err">
            {save.error instanceof ApiError ? save.error.message : 'Perubahan gagal disimpan. Periksa koneksi lalu coba lagi.'}
          </Banner>
        )}
        <Input id="fe-title" label="Judul Misi" required maxLength={160} value={title} onChange={(e) => setTitle(e.target.value)} />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input id="fe-date" label="Tanggal Terbang" type="date" required value={date} onChange={(e) => setDate(e.target.value)} />
          <Input
            id="fe-volt"
            label="Pre-Takeoff Voltage (V)"
            type="number"
            step="0.01"
            min="0"
            max="120"
            required
            value={volt}
            onChange={(e) => setVolt(e.target.value)}
          />
          <Select id="fe-airframe" label="Airframe" value={airframeId} onChange={(e) => setAirframeId(e.target.value)}>
            {!airframeKnown && <option value={flight.airframeId}>{snap.airframeName}</option>}
            {airframes.map((a) => (
              <option key={a.id} value={a.id}>
                {a.regCode} · {a.name}
              </option>
            ))}
          </Select>
          <Select id="fe-battery" label="Battery Pack" value={batteryId} onChange={(e) => setBatteryId(e.target.value)}>
            {!batteryKnown && <option value={flight.batteryId}>{snap.batteryCode}</option>}
            {batteries.map((b) => (
              <option key={b.id} value={b.id}>
                {b.packCode}
              </option>
            ))}
          </Select>
          <PartSelect id="fe-motor" label="Motor" recorded={snap.motorName} parts={bootQ.data?.motors} value={motorId} onChange={setMotorId} />
          <PartSelect id="fe-prop" label="Propeller" recorded={snap.propellerName} parts={bootQ.data?.propellers} value={propellerId} onChange={setPropellerId} />
        </div>
        <p className="text-[13px] leading-relaxed text-muted">
          {flight.status === 'COMPLETED'
            ? 'Jika baterai atau airframe diganti, siklus dan jam terbangnya ikut pindah. Status isi baterai tidak berubah.'
            : 'Jika baterai diganti, pack lama kembali berstatus Charged.'}
        </p>
        <div className="flex flex-wrap justify-end gap-2 pt-2">
          <Button type="button" variant="ghost" onClick={onClose} disabled={save.isPending}>
            Batal
          </Button>
          <Button type="submit" variant="secondary" loading={save.isPending}>
            Simpan
          </Button>
        </div>
      </form>
    </ModalFrame>
  );
}

function PartSelect({
  id,
  label,
  recorded,
  parts,
  value,
  onChange,
}: {
  id: string;
  label: string;
  recorded: string;
  parts: { id: string; name: string; isActive: boolean }[] | undefined;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <Select id={id} label={label} value={value} onChange={(e) => onChange(e.target.value)}>
      <option value={KEEP}>{recorded === '-' ? 'Tidak dicatat' : recorded}</option>
      {parts
        ?.filter((p) => p.isActive && p.name !== recorded)
        .map((p) => (
          <option key={p.id} value={p.id}>
            {p.name}
          </option>
        ))}
      {recorded !== '-' && <option value="">Tidak dicatat</option>}
    </Select>
  );
}
