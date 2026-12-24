import { Star } from '../../components/ui/AviationMotifs';

export interface TrendPoint {
  id: string;
  createdAt: string;
  voltageEnd: number | null;
  avgIrMohm: number | null;
}

function buildPolyline(
  values: (number | null)[],
  width: number,
  height: number,
  pad: number,
): { d: string; min: number; max: number } | null {
  const valid = values.filter((v): v is number => v !== null && Number.isFinite(v));
  if (valid.length < 2) return null;
  const min = Math.min(...valid);
  const max = Math.max(...valid);
  const span = max - min || 1;
  const stepX = values.length > 1 ? (width - pad * 2) / (values.length - 1) : 0;

  const coords: string[] = [];
  values.forEach((v, i) => {
    if (v === null || !Number.isFinite(v)) return;
    const x = pad + i * stepX;
    const y = height - pad - ((v - min) / span) * (height - pad * 2);
    coords.push(`${x.toFixed(1)},${y.toFixed(1)}`);
  });
  return { d: coords.join(' '), min, max };
}

export function BatteryTrendChart({ points }: { points: TrendPoint[] }) {
  const voltageLine = buildPolyline(points.map((p) => p.voltageEnd), 560, 140, 18);
  const irLine = buildPolyline(points.map((p) => p.avgIrMohm), 560, 140, 18);

  if (!voltageLine && !irLine) {
    return (
      <div className="panel px-4 py-8 text-center text-sm text-muted">
        Tambahkan minimal 2 pencatatan tegangan atau IR (<span className="normal-case">mΩ</span>) untuk menampilkan grafik tren.
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
      <div className="panel overflow-hidden">
        <div className="flex items-center justify-between gap-2 border-b border-chart bg-strip px-4 py-2 text-xs">
          <span className="inline-flex items-center gap-1.5 font-sans font-semibold text-navy">
            <Star size={9} />
            End Voltage (V)
          </span>
          {voltageLine && (
            <span className="font-mono whitespace-nowrap text-body tabular-nums">
              {voltageLine.min.toFixed(2)} sampai {voltageLine.max.toFixed(2)} V
            </span>
          )}
        </div>
        <div className="p-4">
          {voltageLine ? (
            <svg viewBox="0 0 560 140" className="h-[140px] w-full" role="img" aria-label="Tren tegangan baterai">
              <line x1="18" y1="18" x2="542" y2="18" className="stroke-chart" strokeWidth="1" />
              <line x1="18" y1="70" x2="542" y2="70" className="stroke-chart" strokeWidth="1" strokeDasharray="4 4" />
              <line x1="18" y1="122" x2="542" y2="122" className="stroke-chart" strokeWidth="1" />
              <polyline fill="none" className="stroke-navy" strokeWidth="2" points={voltageLine.d} />
            </svg>
          ) : (
            <p className="py-10 text-center text-xs text-muted">Belum cukup data tegangan.</p>
          )}
        </div>
      </div>

      <div className="panel overflow-hidden">
        <div className="flex items-center justify-between gap-2 border-b border-chart bg-strip px-4 py-2 text-xs">
          <span className="inline-flex items-center gap-1.5 font-sans font-semibold text-navy">
            <Star size={9} />
            <span>Avg IR (<span className="normal-case">mΩ</span> / cell)</span>
          </span>
          {irLine && (
            <span className="font-mono whitespace-nowrap text-body normal-case tabular-nums">
              {irLine.min.toFixed(2)} sampai {irLine.max.toFixed(2)} mΩ
            </span>
          )}
        </div>
        <div className="p-4">
          {irLine ? (
            <svg viewBox="0 0 560 140" className="h-[140px] w-full" role="img" aria-label="Tren internal resistance baterai">
              <line x1="18" y1="18" x2="542" y2="18" className="stroke-chart" strokeWidth="1" />
              <line x1="18" y1="70" x2="542" y2="70" className="stroke-chart" strokeWidth="1" strokeDasharray="4 4" />
              <line x1="18" y1="122" x2="542" y2="122" className="stroke-chart" strokeWidth="1" />
              <polyline fill="none" className="stroke-warn" strokeWidth="2" points={irLine.d} />
            </svg>
          ) : (
            <p className="py-10 text-center text-xs text-muted">Belum cukup data IR.</p>
          )}
        </div>
      </div>
    </div>
  );
}
