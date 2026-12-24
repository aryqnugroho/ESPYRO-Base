const ID_DAYS = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'] as const;
const ID_MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'] as const;

export const STORAGE_OVERDUE_HOURS = 72;

// Explicit lookup arrays guarantee identical output regardless of runtime ICU locale data.
export function formatIndonesianDate(input: Date | string): string {
  const d = typeof input === 'string' ? new Date(input) : input;
  if (Number.isNaN(d.getTime())) return '-';
  const day = ID_DAYS[d.getDay()];
  const date = d.getDate();
  const month = ID_MONTHS_SHORT[d.getMonth()];
  const year = d.getFullYear();
  return `${day}, ${date} ${month} ${year}`;
}

// NEEDS_CHARGE -> "Needs Charge"
export function enumLabel(value: string): string {
  return value
    .split('_')
    .map((w) => w.charAt(0) + w.slice(1).toLowerCase())
    .join(' ');
}

export function formatDurationMmSs(seconds: number | null | undefined): string {
  if (seconds == null || !Number.isFinite(seconds) || seconds < 0) return '-';
  const total = Math.floor(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function isBatteryStorageOverdue(
  chargeState: string,
  lastStateChangedAt: Date | string | null | undefined,
  now: Date = new Date(),
): boolean {
  if (chargeState !== 'CHARGED' || !lastStateChangedAt) return false;
  const changed = typeof lastStateChangedAt === 'string' ? new Date(lastStateChangedAt) : lastStateChangedAt;
  if (Number.isNaN(changed.getTime())) return false;
  const elapsedMs = now.getTime() - changed.getTime();
  return elapsedMs > STORAGE_OVERDUE_HOURS * 60 * 60 * 1000;
}

export function slugifyTitle(title: string): string {
  return (
    title
      .toLowerCase()
      .normalize('NFKD')
      .replace(/[^\w\s-]/g, '')
      .trim()
      .replace(/[\s_-]+/g, '-')
      .slice(0, 80) || 'note'
  );
}
