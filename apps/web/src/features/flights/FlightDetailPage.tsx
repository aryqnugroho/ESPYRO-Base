import { useEffect, useRef, useState, type ChangeEvent, type FormEvent, type ReactNode } from 'react';
import { useNavigate, useParams } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { canManageDivision, formatDurationMmSs, formatIndonesianDate } from '@espyro/shared';
import { Download, Pencil, Trash2, Upload } from 'lucide-react';
import { PageHeader } from '../../components/ui/AviationMotifs';
import { Button, buttonClass } from '../../components/ui/Button';
import { ConfirmDialog, type ConfirmRequest } from '../../components/ui/ConfirmDialog';
import { DataPlate } from '../../components/ui/DataPlate';
import { Banner } from '../../components/ui/Feedback';
import { DetailSkeleton } from '../../components/ui/Skeletons';
import { Input, Select } from '../../components/ui/Input';
import { PageBreadcrumb } from '../../components/ui/PageBreadcrumb';
import { EnumChip } from '../../components/ui/StatusChip';
import { Tile } from '../../components/ui/Tile';
import { ApiError, apiRequest, downloadFile } from '../../lib/api';
import { uploadFileChunked } from '../../lib/chunkedUpload';
import { useAuth } from '../auth/AuthContext';
import { FlightEditDialog } from './FlightEditDialog';
import type { FlightRecord } from './FlightsPage';

type FieldState = 'AUTO_PARSED' | 'MANUAL_OVERRIDE' | 'MANUAL';

function fmtNum(val: number | null | undefined, digits = 2): string {
  if (val === null || val === undefined || !Number.isFinite(val)) return '';
  return String(Number(val.toFixed(digits)));
}

export function FlightDetailPage() {
  const { id = '' } = useParams();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const { user } = useAuth();

  const flightQ = useQuery({
    queryKey: ['flight', id],
    queryFn: () => apiRequest<{ flight: FlightRecord }>(`/flights/${id}`),
    enabled: Boolean(id),
  });

  const [confirm, setConfirm] = useState<ConfirmRequest | null>(null);
  const [voltPost, setVoltPost] = useState('');
  const [airSec, setAirSec] = useState('');
  const [distM, setDistM] = useState('');
  const [maxRangeM, setMaxRangeM] = useState('');
  const [mah, setMah] = useState('');
  const [maxAlt, setMaxAlt] = useState('');
  const [avgSpd, setAvgSpd] = useState('');
  const [maxSpd, setMaxSpd] = useState('');
  const [rssiMin, setRssiMin] = useState('');
  const [lqMin, setLqMin] = useState('');
  const [droppingResult, setDroppingResult] = useState<'NONE' | 'TEPAT' | 'MELESET'>('NONE');
  const [droppingNotes, setDroppingNotes] = useState('');
  const [flightNotes, setFlightNotes] = useState('');
  const [dataSource, setDataSource] = useState<'MANUAL' | 'BIN_PARSED' | 'TLOG_PARSED'>('MANUAL');
  const [overrideFields, setOverrideFields] = useState<Set<string>>(new Set());
  const [warnings, setWarnings] = useState<string[]>([]);
  const [rawLogKey, setRawLogKey] = useState<string | null>(null);
  const [rawLogName, setRawLogName] = useState<string | null>(null);
  const [rawLogSize, setRawLogSize] = useState<number | null>(null);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);

  const [editing, setEditing] = useState(false);
  const undoUsage = useRef(false);
  // Set by the edit dialog, whose save must not wipe unsaved results in the form below
  const keepForm = useRef(false);

  useEffect(() => {
    const f = flightQ.data?.flight;
    if (!f) return;
    if (keepForm.current) {
      keepForm.current = false;
      return;
    }
    setVoltPost(fmtNum(f.voltagePostLanding, 2));
    setAirSec(fmtNum(f.timeOnAirSec, 0));
    setDistM(fmtNum(f.totalDistanceM, 1));
    setMaxRangeM(fmtNum(f.maxRangeM, 1));
    setMah(fmtNum(f.powerConsumedMah, 0));
    setMaxAlt(fmtNum(f.maxAltitudeM, 1));
    setAvgSpd(fmtNum(f.avgSpeedMs, 1));
    setMaxSpd(fmtNum(f.maxSpeedMs, 1));
    setRssiMin(fmtNum(f.rssiMin, 0));
    setLqMin(fmtNum(f.lqMin, 0));
    setDroppingResult(f.droppingResult);
    setDroppingNotes(f.droppingNotes ?? '');
    setFlightNotes(f.flightNotes ?? '');
    setDataSource(f.dataSource);
    setOverrideFields(new Set(f.manualOverrideFields));
    setWarnings(f.parserWarningsJson ?? []);
    setRawLogKey(f.rawLogStorageKey);
    setRawLogName(f.rawLogFilename);
    setRawLogSize(f.rawLogSizeBytes);
  }, [flightQ.data]);

  function fieldTag(key: string, value: string): FieldState {
    if (overrideFields.has(key)) return 'MANUAL_OVERRIDE';
    // A blank field means the log had no such data, so nothing was filled in.
    return dataSource !== 'MANUAL' && value !== '' ? 'AUTO_PARSED' : 'MANUAL';
  }

  function trackEdit(key: string, setter: (v: string) => void, val: string) {
    setter(val);
    if (dataSource !== 'MANUAL') {
      setOverrideFields((prev) => new Set(prev).add(key));
    }
  }

  async function handleLogUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    const flight = flightQ.data?.flight;
    if (!file || !flight) return;
    setFeedback(null);
    setUploadProgress(0);
    try {
      const res = await uploadFileChunked(file, 'FLIGHT_LOG', {
        airframeCode: flight.componentSnapshotJson.airframeRegCode ?? 'AIRFRAME',
        flightCode: flight.flightCode,
        flightDate: flight.flightDate,
        onProgress: setUploadProgress,
      });
      setRawLogKey(res.storageKey);
      setRawLogName(res.fileName);
      setRawLogSize(res.fileSizeBytes);
      setWarnings(res.warnings);

      const m = res.parsedMetrics;
      if (!m || res.dataSource === 'MANUAL') {
        setFeedback({
          tone: 'err',
          text: `File ${res.fileName} tersimpan, tapi isinya tidak terbaca. Lihat keterangan di bagian upload, atau isi angkanya manual.`,
        });
        return;
      }

      const typed = new Set<string>();
      const fill = (key: keyof typeof m, digits: number, current: string, setter: (v: string) => void) => {
        if (m[key] !== null) setter(fmtNum(m[key], digits));
        // No reading in this log: keep what a person typed, drop what an earlier log filled in.
        else if (current !== '' && fieldTag(key, current) !== 'AUTO_PARSED') typed.add(key);
        else setter('');
      };
      fill('voltage_post_landing', 2, voltPost, setVoltPost);
      fill('time_on_air_sec', 0, airSec, setAirSec);
      fill('total_distance_m', 1, distM, setDistM);
      fill('max_range_m', 1, maxRangeM, setMaxRangeM);
      fill('power_consumed_mah', 0, mah, setMah);
      fill('max_altitude_m', 1, maxAlt, setMaxAlt);
      fill('avg_speed_ms', 1, avgSpd, setAvgSpd);
      fill('max_speed_ms', 1, maxSpd, setMaxSpd);
      fill('rssi_min', 0, rssiMin, setRssiMin);
      fill('lq_min', 0, lqMin, setLqMin);
      setDataSource(res.dataSource);
      setOverrideFields(typed);
      setFeedback({ tone: 'ok', text: `Log ${res.fileName} terbaca dan form sudah terisi. Periksa angkanya, lalu simpan.` });
    } catch (err) {
      setFeedback({ tone: 'err', text: err instanceof ApiError ? err.message : 'Upload log gagal.' });
    } finally {
      setUploadProgress(null);
      e.target.value = '';
    }
  }

  function buildPayload() {
    const n = (v: string) => (v.trim() === '' ? null : Number(v));
    return {
      voltagePostLanding: n(voltPost),
      timeOnAirSec: n(airSec),
      totalDistanceM: n(distM),
      maxRangeM: n(maxRangeM),
      powerConsumedMah: n(mah),
      maxAltitudeM: n(maxAlt),
      avgSpeedMs: n(avgSpd),
      maxSpeedMs: n(maxSpd),
      rssiMin: n(rssiMin),
      lqMin: n(lqMin),
      droppingResult,
      droppingNotes: droppingNotes.trim() || null,
      dataSource,
      manualOverrideFields: Array.from(overrideFields),
      rawLogStorageKey: rawLogKey,
      rawLogFilename: rawLogName,
      rawLogSizeBytes: rawLogSize,
      parserWarnings: warnings,
      flightNotes,
    };
  }

  const saveFlight = useMutation({
    mutationFn: (complete: boolean) =>
      apiRequest(complete ? `/flights/${id}/complete` : `/flights/${id}`, {
        method: complete ? 'POST' : 'PATCH',
        body: JSON.stringify(buildPayload()),
      }),
    onSuccess: (_res, complete) => {
      qc.invalidateQueries({ queryKey: ['flight', id] });
      qc.invalidateQueries({ queryKey: ['flights'] });
      qc.invalidateQueries({ queryKey: ['batteries'] });
      setFeedback({
        tone: 'ok',
        text: complete
          ? 'Flight selesai! Siklus baterai atomik +1 dan status baterai menjadi Needs Charge.'
          : 'Perubahan Flight Log berhasil disimpan.',
      });
    },
    onError: (err) => setFeedback({ tone: 'err', text: err instanceof ApiError ? err.message : 'Gagal menyimpan flight log.' }),
  });

  const refreshLists = () => {
    for (const key of ['flights', 'batteries', 'dashboard', 'bootstrap']) qc.invalidateQueries({ queryKey: [key] });
  };

  const deleteMut = useMutation({
    mutationFn: () => apiRequest(`/flights/${id}?undoUsage=${undoUsage.current}`, { method: 'DELETE' }),
    onSuccess: () => {
      refreshLists();
      navigate('/flights', { replace: true });
    },
    onError: (err) => setFeedback({ tone: 'err', text: err instanceof ApiError ? err.message : 'Gagal menghapus flight log. Periksa koneksi lalu coba lagi.' }),
  });

  function handleEdited(saved: FlightRecord) {
    keepForm.current = true;
    qc.setQueryData<{ flight: FlightRecord }>(['flight', id], (old) => ({ flight: { ...old?.flight, ...saved } }));
    refreshLists();
    setEditing(false);
    setFeedback({ tone: 'ok', text: 'Data dasar flight berhasil diubah.' });
  }

  if (flightQ.isLoading) return <DetailSkeleton />;

  const flight = flightQ.data?.flight;
  if (!flight) {
    return <Banner tone="err">Flight log tidak ditemukan.</Banner>;
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setFeedback(null);
    saveFlight.mutate(flight!.status === 'IN_FLIGHT');
  }

  const canManage = canManageDivision(user, flight.divisionId);

  function askDelete() {
    const { flightCode, missionTitle, status, timeOnAirSec, componentSnapshotJson: snap } = flight!;
    undoUsage.current = false;
    setConfirm({
      title: 'Hapus Flight Log',
      body: (
        <>
          Hapus <strong className="font-semibold text-ink">{flightCode}</strong> ({missionTitle})? Log ini hilang dari daftar dan
          statistik tim.
          {status === 'IN_FLIGHT' ? (
            ` Baterai ${snap.batteryCode} kembali berstatus Charged.`
          ) : (
            <label className="mt-4 flex min-h-11 cursor-pointer items-center gap-3.5 rounded-field bg-paper px-4 py-3.5">
              <input type="checkbox" onChange={(e) => (undoUsage.current = e.target.checked)} />
              <span className="min-w-0">
                <span className="block font-semibold text-ink">Batalkan juga hitungannya</span>
                <span className="block text-[13px] text-muted">
                  Siklus {snap.batteryCode} berkurang 1
                  {timeOnAirSec ? ` dan jam terbang airframe berkurang ${formatDurationMmSs(timeOnAirSec)}` : ''}. Centang hanya untuk
                  flight uji atau salah input.
                </span>
              </span>
            </label>
          )}
        </>
      ),
      confirmLabel: 'Hapus',
      danger: true,
      onConfirm: () => {
        setConfirm(null);
        deleteMut.mutate();
      },
    });
  }

  return (
    <div className="content-enter space-y-6">
      <PageHeader
        title={flight.flightCode}
        description={`${flight.missionTitle} · ${formatIndonesianDate(flight.flightDate)} · ${flight.pilotName ?? '-'}`}
        breadcrumb={
          <PageBreadcrumb
            fallbackTo="/flights"
            items={[
              { label: 'Flight Logs', to: '/flights' },
              { label: flight.flightCode },
            ]}
          />
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <EnumChip status={flight.status} />
            {rawLogKey && (
              <Button
                variant="ghost"
                onClick={() =>
                  downloadFile(`/api/v1/flights/${flight.id}/download-log`, rawLogName ?? `${flight.flightCode}.bin`).catch(() =>
                    setFeedback({ tone: 'err', text: 'Gagal mengunduh log. Periksa koneksi lalu coba lagi.' }),
                  )
                }
                icon={<Download className="h-4 w-4 shrink-0" strokeWidth={1.6} aria-hidden="true" />}
              >
                Download Raw Log
              </Button>
            )}
            {(canManage || flight.pilotOrLoggerId === user?.id) && (
              <Button
                variant="ghost"
                aria-haspopup="dialog"
                onClick={() => setEditing(true)}
                icon={<Pencil className="h-4 w-4 shrink-0" strokeWidth={1.6} aria-hidden="true" />}
              >
                Edit
              </Button>
            )}
            {canManage && (
              <Button
                variant="ghost"
                loading={deleteMut.isPending}
                aria-haspopup="dialog"
                onClick={askDelete}
                icon={<Trash2 className="h-4 w-4 shrink-0 text-danger" strokeWidth={1.6} aria-hidden="true" />}
              >
                Hapus
              </Button>
            )}
          </div>
        }
      />

      <ConfirmDialog request={confirm} onClose={() => setConfirm(null)} />
      <FlightEditDialog flight={flight} open={editing} onClose={() => setEditing(false)} onSaved={handleEdited} />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-12">
        <Tile
          tone="hangar"
          contours
          label="Time on Air"
          figure={formatDurationMmSs(airSec ? Number(airSec) : null)}
          className="min-h-40 lg:col-span-3"
        />
        <Tile
          tone="surface"
          label="Pre-Takeoff Voltage"
          figure={flight.voltagePreTakeoff.toFixed(2)}
          unit="V"
          className="min-h-40 lg:col-span-3"
        />
        <DataPlate
          className="col-span-2 lg:col-span-6"
          rows={[
            { label: 'Airframe (Snapshot)', value: `${flight.componentSnapshotJson.airframeRegCode ?? ''} ${flight.componentSnapshotJson.airframeName}`.trim() },
            { label: 'Battery (Snapshot)', value: flight.componentSnapshotJson.batteryCode },
            { label: 'Motor (Snapshot)', value: flight.componentSnapshotJson.motorName },
            { label: 'Propeller (Snapshot)', value: flight.componentSnapshotJson.propellerName },
            { label: 'Sumber Data', value: dataSource === 'MANUAL' ? 'Manual' : `Log ${dataSource.replace('_PARSED', '')}` },
          ]}
        />
      </div>

      {/* Chunked .bin / .tlog Upload */}
      <section className="panel space-y-4 p-5 sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-display text-lg font-semibold tracking-[-0.015em] text-hangar">Upload DataFlash .bin / Telemetry .tlog</h2>
            <p className="mt-1 text-sm text-muted">
              Otomatis dipecah per 15 MB (aman di bawah batas 100 MB Cloudflare Free Tier).
            </p>
          </div>
          <label className={`${buttonClass('secondary')} cursor-pointer self-start sm:self-auto focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-navy`}>
            <Upload className="h-4 w-4 shrink-0" strokeWidth={1.6} />
            <span>{uploadProgress === null ? 'Upload Log' : uploadProgress === 100 ? 'Membaca log...' : `Mengunggah ${uploadProgress}%`}</span>
            <input type="file" accept=".bin,.tlog" className="sr-only" onChange={handleLogUpload} disabled={uploadProgress !== null} />
          </label>
        </div>

        {warnings.length > 0 && (
          <Banner tone="warn">
            <ul className="space-y-1">
              {warnings.map((w, idx) => (
                <li key={idx}>{w}</li>
              ))}
            </ul>
          </Banner>
        )}
      </section>

      <form onSubmit={handleSubmit} className="panel space-y-5 p-5 sm:p-6">
        {feedback && (
          <Banner tone={feedback.tone}>{feedback.text}</Banner>
        )}

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <FieldGroup title="Waktu dan jarak">
            <MetricField id="fl-air" label="Time on Air (s)" state={fieldTag('time_on_air_sec', airSec)} value={airSec} onChange={(v) => trackEdit('time_on_air_sec', setAirSec, v)} />
            <MetricField id="fl-dist" label="Distance (m)" state={fieldTag('total_distance_m', distM)} value={distM} onChange={(v) => trackEdit('total_distance_m', setDistM, v)} step="0.1" />
            <MetricField id="fl-rng" label="Max Range (m)" state={fieldTag('max_range_m', maxRangeM)} value={maxRangeM} onChange={(v) => trackEdit('max_range_m', setMaxRangeM, v)} step="0.1" />
            <MetricField id="fl-alt" label="Max Altitude (m)" state={fieldTag('max_altitude_m', maxAlt)} value={maxAlt} onChange={(v) => trackEdit('max_altitude_m', setMaxAlt, v)} step="0.1" hint="Dihitung dari home, bukan dari permukaan laut." />
          </FieldGroup>
          <div className="grid content-start gap-4">
            <FieldGroup title="Baterai">
              <MetricField id="fl-vpost" label="Post-Landing (V)" state={fieldTag('voltage_post_landing', voltPost)} value={voltPost} onChange={(v) => trackEdit('voltage_post_landing', setVoltPost, v)} step="0.01" />
              <MetricField id="fl-mah" label="Power (mAh)" state={fieldTag('power_consumed_mah', mah)} value={mah} onChange={(v) => trackEdit('power_consumed_mah', setMah, v)} hint="Koreksi manual jika power module meleset." />
            </FieldGroup>
            <FieldGroup title="Kecepatan">
              <MetricField id="fl-avgspd" label="Avg Speed (m/s)" state={fieldTag('avg_speed_ms', avgSpd)} value={avgSpd} onChange={(v) => trackEdit('avg_speed_ms', setAvgSpd, v)} step="0.1" />
              <MetricField id="fl-maxspd" label="Max Speed (m/s)" state={fieldTag('max_speed_ms', maxSpd)} value={maxSpd} onChange={(v) => trackEdit('max_speed_ms', setMaxSpd, v)} step="0.1" />
            </FieldGroup>
          </div>
          <FieldGroup title="Kualitas link">
            <MetricField id="fl-rssi" label="RSSI Min (dBm)" state={fieldTag('rssi_min', rssiMin)} value={rssiMin} onChange={(v) => trackEdit('rssi_min', setRssiMin, v)} />
            <MetricField id="fl-lq" label="LQ Min (%)" state={fieldTag('lq_min', lqMin)} value={lqMin} onChange={(v) => trackEdit('lq_min', setLqMin, v)} hint="0 berarti link sempat putus saat terbang." />
          </FieldGroup>
          <FieldGroup title="Dropping Accuracy (Strictly Manual)">
            <Select
              id="fl-drop"
              label="Hasil Dropping"
              value={droppingResult}
              onChange={(e) => setDroppingResult(e.target.value as 'NONE' | 'TEPAT' | 'MELESET')}
            >
              <option value="NONE">- (Tidak diuji)</option>
              <option value="TEPAT">TEPAT</option>
              <option value="MELESET">MELESET</option>
            </Select>
            <Input
              id="fl-drop-note"
              label="Catatan Deviasi Dropping (Opsional)"
              placeholder="cth. Meleset ~2 m ke utara karena angin silang"
              value={droppingNotes}
              onChange={(e) => setDroppingNotes(e.target.value)}
            />
          </FieldGroup>
        </div>

        <Input
          id="fl-notes"
          label="Flight Notes / Incident Remarks"
          placeholder="Vibrasi, angin, perilaku RTL, atau insiden pendaratan"
          value={flightNotes}
          onChange={(e) => setFlightNotes(e.target.value)}
        />

        <Button type="submit" variant="primary" loading={saveFlight.isPending} className="w-full sm:w-auto">
          {flight.status === 'IN_FLIGHT' ? 'Complete Flight (+1 Cycle)' : 'Save Changes'}
        </Button>
      </form>
    </div>
  );
}

function FieldGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="m-0 min-w-0 rounded-field border-0 bg-paper p-4 sm:p-5">
      <legend className="float-left mb-4 w-full p-0 text-[15px] font-semibold text-hangar">{title}</legend>
      <div className="clear-both grid grid-cols-1 items-start gap-4 sm:grid-cols-2">{children}</div>
    </fieldset>
  );
}

function MetricField({
  id,
  label,
  state,
  value,
  onChange,
  step = '1',
  hint,
}: {
  id: string;
  label: string;
  state: FieldState;
  value: string;
  onChange: (v: string) => void;
  step?: string;
  hint?: string;
}) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={id} className="text-[13px] font-medium text-body">
          {label}
        </label>
        <span className={`text-xs ${state === 'MANUAL' ? 'text-muted' : 'font-semibold text-navy'}`}>
          {state === 'MANUAL_OVERRIDE' ? 'Override' : state === 'AUTO_PARSED' ? 'Auto' : 'Manual'}
        </span>
      </div>
      <Input id={id} type="number" step={step} value={value} onChange={(e) => onChange(e.target.value)} hint={hint} />
    </div>
  );
}
