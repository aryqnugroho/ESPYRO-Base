import type { UploadPurpose } from '@espyro/shared';
import { apiRequest } from './api';

const DEFAULT_CHUNK_SIZE = 15 * 1024 * 1024; // 15 MB stays safely below Cloudflare Free Tier's 100 MB cap

export interface ChunkedUploadResult {
  ok: true;
  storageKey: string;
  fileName: string;
  mimeType: string;
  fileSizeBytes: number;
  url: string;
  dataSource: 'MANUAL' | 'BIN_PARSED' | 'TLOG_PARSED';
  parsedMetrics: {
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
  } | null;
  warnings: string[];
}

export async function uploadFileChunked(
  file: File,
  purpose: UploadPurpose,
  opts: {
    airframeCode?: string;
    flightCode?: string;
    flightDate?: string;
    onProgress?: (percent: number) => void;
  } = {},
): Promise<ChunkedUploadResult> {
  const init = await apiRequest<{ uploadId: string; chunkSizeBytes: number; totalChunks: number }>('/uploads/init', {
    method: 'POST',
    body: JSON.stringify({
      purpose,
      fileName: file.name,
      mimeType: file.type || 'application/octet-stream',
      totalSizeBytes: Math.max(1, file.size),
      chunkSizeBytes: DEFAULT_CHUNK_SIZE,
    }),
  });

  for (let i = 0; i < init.totalChunks; i++) {
    const start = i * init.chunkSizeBytes;
    const end = Math.min(file.size, start + init.chunkSizeBytes);
    const chunk = file.slice(start, end);
    await apiRequest(`/uploads/${init.uploadId}/chunk/${i}`, {
      method: 'PUT',
      body: chunk,
      headers: { 'Content-Type': 'application/octet-stream' },
    });
    opts.onProgress?.(Math.round(((i + 1) / init.totalChunks) * 100));
  }

  return apiRequest<ChunkedUploadResult>(`/uploads/${init.uploadId}/complete`, {
    method: 'POST',
    body: JSON.stringify({
      airframeCode: opts.airframeCode,
      flightCode: opts.flightCode,
      flightDate: opts.flightDate,
    }),
  });
}
