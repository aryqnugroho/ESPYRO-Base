import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { Html5Qrcode } from 'html5-qrcode';
import { Camera, X } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';

interface BatteryLookup {
  id: string;
  packCode: string;
}

export function QrScannerPanel({
  batteries,
  onClose,
}: {
  batteries: BatteryLookup[];
  onClose: () => void;
}) {
  const navigate = useNavigate();
  const rawId = useId();
  const readerId = `qr-reader-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [manualCode, setManualCode] = useState('');

  useEffect(() => {
    let cancelled = false;
    const scanner = new Html5Qrcode(readerId);
    scannerRef.current = scanner;

    scanner
      .start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 220, height: 220 } },
        (decodedText) => {
          if (cancelled) return;
          const match = decodedText.match(/\/batteries\/([0-9a-f-]{36})/i);
          if (match?.[1]) {
            void scanner.stop().catch(() => undefined);
            navigate(`/batteries/${match[1]}/quick-log`);
            return;
          }
          const found = batteries.find((b) => b.packCode.toUpperCase() === decodedText.trim().toUpperCase());
          if (found) {
            void scanner.stop().catch(() => undefined);
            navigate(`/batteries/${found.id}/quick-log`);
          }
        },
        () => undefined,
      )
      .catch(() => {
        if (!cancelled) {
          setError('Kamera tidak tersedia atau izin ditolak. Gunakan pencarian kode pack di bawah.');
        }
      });

    return () => {
      cancelled = true;
      const instance = scannerRef.current;
      scannerRef.current = null;
      if (instance?.isScanning) {
        void instance.stop().catch(() => undefined);
      }
    };
  }, [batteries, navigate, readerId]);

  function handleManualJump(e: FormEvent) {
    e.preventDefault();
    const target = batteries.find((b) => b.packCode.toUpperCase() === manualCode.trim().toUpperCase());
    if (!target) {
      setError(`Pack "${manualCode.trim()}" tidak ditemukan.`);
      return;
    }
    navigate(`/batteries/${target.id}/quick-log`);
  }

  return (
    <div className="border border-navy/40 bg-surface">
      <div className="flex items-center justify-between border-b border-chart bg-strip px-5 py-2.5">
        <div className="flex items-center gap-2 font-sans text-sm font-semibold text-hangar">
          <Camera className="h-4 w-4 shrink-0 text-navy" strokeWidth={1.6} />
          <span>Scan Battery QR Label</span>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup scanner"
          className="inline-flex h-11 w-11 items-center justify-center rounded-[2px] border border-chart bg-surface text-body transition-colors duration-150 hover:border-navy/40 hover:bg-paper"
        >
          <X className="h-4 w-4" strokeWidth={1.6} />
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 p-5 md:grid-cols-2">
        <div className="overflow-hidden border border-chart bg-paper">
          <div id={readerId} className="min-h-[240px] w-full" />
        </div>
        <div className="flex flex-col justify-between gap-4">
          <div className="space-y-2 text-sm text-body">
            <p>Arahkan kamera ke stiker QR pada pack baterai untuk langsung membuka form Quick Log.</p>
            {error && (
              <div role="alert" className="rounded-[2px] border border-[#f5c293] bg-[#fef3e6] px-3 py-2 text-sm text-[#9a3d0a]">
                {error}
              </div>
            )}
          </div>
          <form onSubmit={handleManualJump} className="space-y-2">
            <Input
              id="qr-manual-pack"
              label="Atau masukkan kode pack manual"
              placeholder="cth. LIION-LELA-01"
              value={manualCode}
              onChange={(e) => setManualCode(e.target.value)}
              className="font-mono uppercase"
            />
            <Button type="submit" variant="secondary" className="w-full">
              Buka Quick Log
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}
