import { spawn } from 'node:child_process';

export interface ParsedFlightMetrics {
  voltage_pre_takeoff: number | null;
  voltage_post_landing: number | null;
  time_on_air_sec: number | null;
  total_distance_m: number | null;
  max_range_m: number | null;
  power_consumed_mah: number | null;
  max_altitude_m: number | null;
  avg_speed_ms: number | null;
  max_speed_ms: number | null;
  rssi_min: number | null;
  lq_min: number | null;
}

export interface LogParseResult {
  ok: boolean;
  format: 'BIN' | 'TLOG';
  metrics: ParsedFlightMetrics;
  warnings: string[];
  error?: string;
}

export type LogParserRunner = (filePath: string, fileName: string) => Promise<LogParseResult>;

export function emptyMetrics(): ParsedFlightMetrics {
  return {
    voltage_pre_takeoff: null,
    voltage_post_landing: null,
    time_on_air_sec: null,
    total_distance_m: null,
    max_range_m: null,
    power_consumed_mah: null,
    max_altitude_m: null,
    avg_speed_ms: null,
    max_speed_ms: null,
    rssi_min: null,
    lq_min: null,
  };
}

export function detectLogFormat(fileName: string): 'BIN' | 'TLOG' {
  return fileName.toLowerCase().endsWith('.tlog') ? 'TLOG' : 'BIN';
}

export function createSubprocessLogParser(opts: {
  pythonBin: string;
  scriptPath: string;
  timeoutMs?: number;
}): LogParserRunner {
  const timeoutMs = opts.timeoutMs ?? 60_000;

  return (filePath, fileName) =>
    new Promise<LogParseResult>((resolve) => {
      const format = detectLogFormat(fileName);
      const baseWarnings =
        format === 'TLOG'
          ? ['Telemetry log (.tlog) bisa bolong saat sinyal putus. Cocokkan angkanya dengan DataFlash (.bin) atau hasil charger.']
          : [];

      const proc = spawn(opts.pythonBin, [opts.scriptPath, '--file', filePath], {
        stdio: ['ignore', 'pipe', 'pipe'],
      });

      let stdout = '';
      let stderr = '';
      let settled = false;

      const timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        proc.kill('SIGKILL');
        resolve({
          ok: false,
          format,
          metrics: emptyMetrics(),
          warnings: [...baseWarnings, 'Pembacaan log melewati batas 60 detik. Isi angkanya manual atau unggah ulang nanti.'],
        });
      }, timeoutMs);

      proc.stdout.on('data', (chunk) => {
        stdout += String(chunk);
      });
      proc.stderr.on('data', (chunk) => {
        stderr += String(chunk);
      });

      proc.on('error', (err) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve({
          ok: false,
          format,
          metrics: emptyMetrics(),
          warnings: [...baseWarnings, `Python untuk membaca log tidak ditemukan (${err.message}). Periksa PYTHON_BIN, atau isi angkanya manual.`],
        });
      });

      proc.on('close', () => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        try {
          const parsed = JSON.parse(stdout.trim()) as Partial<LogParseResult>;
          if (parsed.ok && parsed.metrics) {
            resolve({
              ok: true,
              format: parsed.format === 'TLOG' ? 'TLOG' : format,
              metrics: { ...emptyMetrics(), ...parsed.metrics },
              warnings: Array.isArray(parsed.warnings) ? parsed.warnings : baseWarnings,
            });
            return;
          }
          resolve({
            ok: false,
            format,
            metrics: emptyMetrics(),
            warnings: [...baseWarnings, parsed.error ?? (stderr.trim() || 'Parser tidak menghasilkan angka dari log ini.')],
          });
        } catch {
          resolve({
            ok: false,
            format,
            metrics: emptyMetrics(),
            warnings: [...baseWarnings, 'Hasil parser tidak bisa dibaca. Isi angkanya manual.'],
          });
        }
      });
    });
}
