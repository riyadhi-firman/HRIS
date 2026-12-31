import React, { useEffect, useId, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { Camera, Keyboard, QrCode, X } from 'lucide-react';

interface BarcodeQrScannerModalProps {
  open: boolean;
  title?: string;
  subtitle?: string;
  keepOpenOnScan?: boolean;
  onClose: () => void;
  onScan: (code: string) => { ok: boolean; message: string } | void;
}

export const BarcodeQrScannerModal: React.FC<BarcodeQrScannerModalProps> = ({
  open,
  title = 'Scan Barcode / QR Code',
  subtitle = 'Arahkan kamera ke label barang/SN atau gunakan scanner USB / ketik manual.',
  keepOpenOnScan = true,
  onClose,
  onScan,
}) => {
  const regionId = useId().replace(/:/g, '');
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const lastScanRef = useRef<{ code: string; at: number }>({ code: '', at: 0 });
  const manualInputRef = useRef<HTMLInputElement | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [manualCode, setManualCode] = useState('');
  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(null);

  const stopCamera = async () => {
    const inst = scannerRef.current;
    scannerRef.current = null;
    if (!inst) {
      setCameraActive(false);
      return;
    }
    try {
      if (inst.isScanning) {
        await inst.stop();
      }
      inst.clear();
    } catch {
      // Ignore cleanup errors if element already unmounted
    } finally {
      setCameraActive(false);
    }
  };

  useEffect(() => {
    if (!open) {
      void stopCamera();
      setFeedback(null);
      setCameraError('');
      setManualCode('');
      return;
    }
    const timer = window.setTimeout(() => {
      manualInputRef.current?.focus();
    }, 80);
    return () => {
      window.clearTimeout(timer);
      void stopCamera();
    };
  }, [open]);

  const handleDetected = (raw: string) => {
    const clean = raw.trim();
    if (!clean) return;
    const now = Date.now();
    if (
      lastScanRef.current.code === clean &&
      now - lastScanRef.current.at < 1400
    ) {
      return;
    }
    lastScanRef.current = { code: clean, at: now };

    const result = onScan(clean);
    if (result) {
      setFeedback(result);
      if (result.ok && !keepOpenOnScan) {
        void stopCamera();
        onClose();
      }
    } else {
      setFeedback({ ok: true, message: `Terbaca: ${clean}` });
      if (!keepOpenOnScan) {
        void stopCamera();
        onClose();
      }
    }
  };

  const startCamera = async () => {
    setCameraError('');
    setFeedback(null);
    await stopCamera();
    try {
      const html5QrCode = new Html5Qrcode(regionId);
      scannerRef.current = html5QrCode;
      await html5QrCode.start(
        { facingMode: 'environment' },
        {
          fps: 10,
          qrbox: { width: 240, height: 180 },
          aspectRatio: 1.333334,
        },
        (decodedText) => {
          handleDetected(decodedText);
        },
        () => {
          // Ignore per-frame decode misses
        },
      );
      setCameraActive(true);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Kamera tidak dapat diakses.';
      setCameraError(
        `Kamera tidak aktif (${msg}). Pastikan izin kamera diaktifkan atau gunakan input scanner USB / ketik manual di bawah.`,
      );
      setCameraActive(false);
    }
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = manualCode.trim();
    if (!clean) return;
    lastScanRef.current = { code: '', at: 0 };
    handleDetected(clean);
    setManualCode('');
    manualInputRef.current?.focus();
  };

  if (!open) return null;

  return (
    <div className="no-print fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-[1px]">
      <div className="flex w-full max-w-md flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-3.5">
          <div className="flex items-start gap-2.5">
            <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#163A6C]/10 text-[#163A6C]">
              <QrCode className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">{title}</h3>
              <p className="mt-0.5 text-[11px] text-slate-500">{subtitle}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              void stopCamera();
              onClose();
            }}
            className="rounded p-1 text-slate-400 hover:bg-slate-100 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-5 text-xs">
          {/* Camera preview box */}
          <div className="space-y-2">
            <div className="relative overflow-hidden rounded-xl border border-slate-200 bg-slate-950">
              <div
                id={regionId}
                className="min-h-[210px] w-full [&_video]:w-full [&_video]:rounded-xl"
              />
              {!cameraActive && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-slate-900/90 p-4 text-center text-white">
                  <Camera className="h-8 w-8 text-slate-400" />
                  <p className="text-xs font-medium text-slate-200">
                    Kamera belum dijalankan
                  </p>
                  <button
                    type="button"
                    onClick={() => void startCamera()}
                    className="mt-1 inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#163A6C] px-3.5 text-xs font-semibold text-white hover:bg-[#1E4A87] cursor-pointer"
                  >
                    <Camera className="h-3.5 w-3.5" />
                    Aktifkan Kamera
                  </button>
                </div>
              )}
            </div>
            {cameraActive && (
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-700">
                  <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                  Kamera aktif — arahkan ke QR / Barcode
                </span>
                <button
                  type="button"
                  onClick={() => void stopCamera()}
                  className="text-[11px] font-semibold text-rose-600 hover:underline cursor-pointer"
                >
                  Matikan
                </button>
              </div>
            )}
            {cameraError && (
              <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-800">
                {cameraError}
              </p>
            )}
          </div>

          {/* Feedback banner */}
          {feedback && (
            <div
              className={`rounded-lg border px-3 py-2 text-[11px] font-semibold ${
                feedback.ok
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                  : 'border-rose-200 bg-rose-50 text-rose-700'
              }`}
            >
              {feedback.message}
            </div>
          )}

          {/* Manual / USB Scanner gun input */}
          <form onSubmit={handleManualSubmit} className="space-y-1.5 border-t border-slate-100 pt-3">
            <label className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-700">
              <Keyboard className="h-3.5 w-3.5 text-[#163A6C]" />
              Input Scanner USB / Ketik Kode Barcode / SN
            </label>
            <div className="flex gap-2">
              <input
                ref={manualInputRef}
                type="text"
                value={manualCode}
                onChange={(e) => setManualCode(e.target.value)}
                placeholder="Scan atau ketik kode lalu Enter..."
                className="h-9 flex-1 rounded-lg border border-slate-300 px-3 font-mono text-xs focus:border-[#163A6C] focus:outline-none"
              />
              <button
                type="submit"
                className="h-9 rounded-lg bg-[#163A6C] px-3.5 text-xs font-bold text-white hover:bg-[#0F2A50] cursor-pointer"
              >
                Cari
              </button>
            </div>
          </form>
        </div>

        <div className="flex justify-end border-t border-slate-200 bg-slate-50 px-5 py-3">
          <button
            type="button"
            onClick={() => {
              void stopCamera();
              onClose();
            }}
            className="h-8 rounded-lg border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
          >
            Selesai
          </button>
        </div>
      </div>
    </div>
  );
};
