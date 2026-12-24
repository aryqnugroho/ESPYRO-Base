import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { canManageDivision, formatDurationMmSs, formatIndonesianDate } from '@espyro/shared';
import { AlertTriangle, Archive, Download, Upload } from 'lucide-react';
import { PageHeader } from '../../components/ui/AviationMotifs';
import { Button } from '../../components/ui/Button';
import { DataPlate } from '../../components/ui/DataPlate';
import { Skeleton } from '../../components/ui/Feedback';
import { Input, Select } from '../../components/ui/Input';
import { PageBreadcrumb } from '../../components/ui/PageBreadcrumb';
import { StatusChip } from '../../components/ui/StatusChip';
import { ApiError, apiRequest, downloadFile } from '../../lib/api';
import { uploadFileChunked } from '../../lib/chunkedUpload';
import { useAuth } from '../auth/AuthContext';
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
  const [parsedFields, setParsedFields] = useState<Set<string>>(new Set());
  const [overrideFields, setOverrideFields] = useState<Set<string>>(new Set());
  const [warnings, setWarnings] = useState<string[]>([]);
  const [rawLogKey, setRawLogKey] = useState<string | null>(null);
  const [rawLogName, setRawLogName] = useState<string | null>(null);
  const [rawLogSize, setRawLogSize] = useState<number | null>(null);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    const f = flightQ.data?.flight;
    if (!f) return;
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

  function fieldTag(key: string): FieldState {
    if (overrideFields.has(key)) return 'MANUAL_OVERRIDE';
    if (parsedFields.has(key) || (dataSource !== 'MANUAL' && !overrideFields.has(key))) return 'AUTO_PARSED';
    return 'MANUAL';
  }

  function trackEdit(key: string, setter: (v: string) => void, val: string) {
    setter(val);
    if (parsedFields.has(key) || dataSource !== 'MANUAL') {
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
      setDataSource(res.dataSource);
      setWarnings(res.warnings);

      const filled = new Set<string>();
      if (res.parsedMetrics) {
        const m = res.parsedMetrics;
        if (m.voltage_post_landing !== null) { setVoltPost(fmtNum(m.voltage_post_landing, 2)); filled.add('voltage_post_landing'); }
        if (m.time_on_air_sec !== null) { setAirSec(fmtNum(m.time_on_air_sec, 0)); filled.add('time_on_air_sec'); }
        if (m.total_distance_m !== null) { setDistM(fmtNum(m.total_distance_m, 1)); filled.add('total_distance_m'); }
        if (m.max_range_m !== null) { setMaxRangeM(fmtNum(m.max_range_m, 1)); filled.add('max_range_m'); }
        if (m.power_consumed_mah !== null) { setMah(fmtNum(m.power_consumed_mah, 0)); filled.add('power_consumed_mah'); }
        if (m.max_altitude_m !== null) { setMaxAlt(fmtNum(m.max_altitude_m, 1)); filled.add('max_altitude_m'); }
        if (m.avg_speed_ms !== null) { setAvgSpd(fmtNum(m.avg_speed_ms, 1)); filled.add('avg_speed_ms'); }
        if (m.max_speed_ms !== null) { setMaxSpd(fmtNum(m.max_speed_ms, 1)); filled.add('max_speed_ms'); }
        if (m.rssi_min !== null) { setRssiMin(fmtNum(m.rssi_min, 0)); filled.add('rssi_min'); }
        if (m.lq_min !== null) { setLqMin(fmtNum(m.lq_min, 0)); filled.add('lq_min'); }
      }
      setParsedFields(filled);
      setOverrideFields(new Set());
      setFeedback({ tone: 'ok', text: `Log ${res.fileName} berhasil diunggah (${res.dataSource}). Periksa mAh sebelum simpan.` });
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

  const archiveMut = useMutation({
    mutationFn: () => apiRequest(`/flights/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['flights'] });
      navigate('/flights', { replace: true });
    },
    onError: (err) => setFeedback({ tone: 'err', text: err instanceof ApiError ? err.message : 'Gagal mengarsipkan flight log.' }),
  });

  if (flightQ.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  const flight = flightQ.data?.flight;
  if (!flight) {
    return <div className="rounded-[2px] border border-[#f5c2c2] bg-[#fdecec] p-6 text-sm text-[#9b1c1c]">Flight log tidak ditemukan.</div>;
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setFeedback(null);
    saveFlight.mutate(flight!.status === 'IN_FLIGHT');
  }

  return (
    <div className="space-y-6">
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
            <StatusChip tone={flight.status === 'IN_FLIGHT' ? 'warn' : 'ready'}>
              {flight.status === 'IN_FLIGHT' ? 'In Flight' : 'Completed'}
            </StatusChip>
            <StatusChip tone={dataSource === 'MANUAL' ? 'neutral' : 'navy'}>
              {dataSource === 'MANUAL' ? 'Manual' : `Log ${dataSource.replace('_PARSED', '')}`}
            </StatusChip>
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
            {/* An open session still holds its battery, so it has to be completed first */}
            {flight.status === 'COMPLETED' && canManageDivision(user, flight.divisionId) && (
              <Button
                variant="ghost"
                loading={archiveMut.isPending}
                onClick={() => window.confirm(`Arsipkan ${flight.flightCode}? Log ini hilang dari daftar dan statistik tim.`) && archiveMut.mutate()}
                icon={<Archive className="h-4 w-4 shrink-0" strokeWidth={1.6} aria-hidden="true" />}
              >
                Archive
              </Button>
            )}
          </div>
        }
      />

      <DataPlate
        rows={[
          { label: 'Airframe (Snapshot)', value: `${flight.componentSnapshotJson.airframeRegCode ?? ''} ${flight.componentSnapshotJson.airframeName}`.trim() },
          { label: 'Battery (Snapshot)', value: flight.componentSnapshotJson.batteryCode },
          { label: 'Motor (Snapshot)', value: flight.componentSnapshotJson.motorName },
          { label: 'Propeller (Snapshot)', value: flight.componentSnapshotJson.propellerName },
          { label: 'Pre-Takeoff Voltage', value: `${flight.voltagePreTakeoff.toFixed(2)} V` },
          { label: 'Time on Air', value: formatDurationMmSs(airSec ? Number(airSec) : null) },
        ]}
      />

      {/* Chunked .bin / .tlog Upload */}
      <section className="space-y-3 border border-chart bg-surface p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-display text-base font-semibold text-ink">Upload DataFlash .bin / Telemetry .tlog</h2>
            <p className="text-sm text-muted">
              Otomatis dipecah per 15 MB (aman di bawah batas 100 MB Cloudflare Free Tier).
            </p>
          </div>
          <label className="inline-flex min-h-11 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-[3px] border border-navy bg-navy px-4 font-sans text-sm font-semibold whitespace-nowrap text-surface hover:bg-hangar">
            <Upload className="h-4 w-4 shrink-0" strokeWidth={1.6} />
            <span>{uploadProgress !== null ? `Uploading ${uploadProgress}%` : 'Upload Log'}</span>
            <input type="file" accept=".bin,.tlog" className="sr-only" onChange={handleLogUpload} disabled={uploadProgress !== null} />
          </label>
        </div>

        {warnings.length > 0 && (
          <div className="space-y-1.5 rounded-[2px] border border-[#f5c293] bg-[#fef3e6] px-4 py-3 text-sm text-[#9a3d0a]">
            {warnings.map((w, idx) => (
              <div key={idx} className="flex items-start gap-2">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.5} />
                <span>{w}</span>
              </div>
            ))}
          </div>
        )}
      </section>

      <form onSubmit={handleSubmit} className="space-y-5 border border-chart bg-surface p-5 sm:p-6">
        {feedback && (
          <div
            role={feedback.tone === 'err' ? 'alert' : 'status'}
            className={`rounded-[2px] border px-3.5 py-2.5 text-sm ${
              feedback.tone === 'err'
                ? 'border-[#f5c2c2] bg-[#fdecec] text-[#9b1c1c]'
                : 'border-[#9ad8b8] bg-[#e6f6ee] text-[#13653f]'
            }`}
          >
            {feedback.text}
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <MetricField id="fl-vpost" label="Post-Landing (V)" state={fieldTag('voltage_post_landing')} value={voltPost} onChange={(v) => trackEdit('voltage_post_landing', setVoltPost, v)} step="0.01" />
          <MetricField id="fl-mah" label="Power (mAh)" state={fieldTag('power_consumed_mah')} value={mah} onChange={(v) => trackEdit('power_consumed_mah', setMah, v)} hint="Koreksi manual jika power module meleset." />
          <MetricField id="fl-air" label="Time on Air (s)" state={fieldTag('time_on_air_sec')} value={airSec} onChange={(v) => trackEdit('time_on_air_sec', setAirSec, v)} />
          <MetricField id="fl-dist" label="Distance (m)" state={fieldTag('total_distance_m')} value={distM} onChange={(v) => trackEdit('total_distance_m', setDistM, v)} step="0.1" />
          <MetricField id="fl-rng" label="Max Range (m)" state={fieldTag('max_range_m')} value={maxRangeM} onChange={(v) => trackEdit('max_range_m', setMaxRangeM, v)} step="0.1" />
          <MetricField id="fl-alt" label="Max Altitude (m)" state={fieldTag('max_altitude_m')} value={maxAlt} onChange={(v) => trackEdit('max_altitude_m', setMaxAlt, v)} step="0.1" />
          <MetricField id="fl-avgspd" label="Avg Speed (m/s)" state={fieldTag('avg_speed_ms')} value={avgSpd} onChange={(v) => trackEdit('avg_speed_ms', setAvgSpd, v)} step="0.1" />
          <MetricField id="fl-maxspd" label="Max Speed (m/s)" state={fieldTag('max_speed_ms')} value={maxSpd} onChange={(v) => trackEdit('max_speed_ms', setMaxSpd, v)} step="0.1" />
          <MetricField id="fl-rssi" label="RSSI Min" state={fieldTag('rssi_min')} value={rssiMin} onChange={(v) => trackEdit('rssi_min', setRssiMin, v)} />
          <MetricField id="fl-lq" label="LQ Min" state={fieldTag('lq_min')} value={lqMin} onChange={(v) => trackEdit('lq_min', setLqMin, v)} />
        </div>

        <div className="border-t border-chart pt-4">
          <div className="mb-3 font-sans text-sm font-semibold text-ink">
            Dropping Accuracy (Strictly Manual)
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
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
            <div className="sm:col-span-2">
              <Input
                id="fl-drop-note"
                label="Catatan Deviasi Dropping (Opsional)"
                placeholder="cth. Meleset ~2 m ke utara karena angin silang"
                value={droppingNotes}
                onChange={(e) => setDroppingNotes(e.target.value)}
              />
            </div>
          </div>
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
        <label htmlFor={id} className="font-sans text-xs font-semibold text-body">
          {label}
        </label>
        <StatusChip tone={state === 'MANUAL_OVERRIDE' ? 'warn' : state === 'AUTO_PARSED' ? 'navy' : 'neutral'}>
          {state === 'MANUAL_OVERRIDE' ? 'Override' : state === 'AUTO_PARSED' ? 'Auto' : 'Manual'}
        </StatusChip>
      </div>
      <Input id={id} type="number" step={step} value={value} onChange={(e) => onChange(e.target.value)} hint={hint} className="font-mono" />
    </div>
  );
}
