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
      <div className="panel px-5 py-10 text-center text-sm text-muted">
        Tambahkan minimal 2 pencatatan tegangan atau IR (<span className="normal-case">mΩ</span>) untuk menampilkan grafik tren.
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
      <TrendPanel title="End Voltage" unit="V" line={voltageLine} label="Tren tegangan baterai" empty="Belum cukup data tegangan." />
      <TrendPanel title="Avg IR per cell" unit="mΩ" line={irLine} label="Tren internal resistance baterai" empty="Belum cukup data IR." />
    </div>
  );
}

function TrendPanel({
  title,
  unit,
  line,
  label,
  empty,
}: {
  title: string;
  unit: string;
  line: ReturnType<typeof buildPolyline>;
  label: string;
  empty: string;
}) {
  const last = line?.d.split(' ').at(-1)?.split(',');
  return (
    <div className="panel p-5">
      <h3 className="text-[15px] font-semibold text-hangar">{title}</h3>
      {line && last ? (
        <>
          <p className="mt-0.5 text-[13px] text-muted tabular-nums">
            {line.min.toFixed(2)} sampai {line.max.toFixed(2)} {unit}
          </p>
          <svg viewBox="0 0 560 140" className="mt-3 h-auto w-full" role="img" aria-label={label}>
            <path d="M18 18h524M18 70h524M18 122h524" className="stroke-strip" strokeWidth="2" />
            <polyline fill="none" className="stroke-navy" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" points={line.d} />
            {/* The newest reading, the one the next flight depends on */}
            <circle cx={last[0]} cy={last[1]} r="8" className="fill-signal stroke-hangar" strokeWidth="3" />
          </svg>
        </>
      ) : (
        <p className="py-10 text-center text-sm text-muted">{empty}</p>
      )}
    </div>
  );
}
