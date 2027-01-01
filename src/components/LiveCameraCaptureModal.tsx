import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Camera, Check, RefreshCw, RotateCcw, SwitchCamera, X } from 'lucide-react';

interface LiveCameraCaptureModalProps {
  open: boolean;
  title?: string;
  defaultFacingMode?: 'user' | 'environment';
  hintText?: string;
  onClose: () => void;
  onCapture: (dataUrl: string) => void;
}

export const LiveCameraCaptureModal: React.FC<LiveCameraCaptureModalProps> = ({
  open,
  title = 'Ambil Foto Kamera Langsung',
  defaultFacingMode = 'user',
  hintText = 'Absensi wajib menggunakan foto kamera langsung (tidak boleh unggah dari galeri).',
  onClose,
  onCapture,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>(defaultFacingMode);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [snapshot, setSnapshot] = useState('');

  const stopStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const startCamera = useCallback(
    async (mode: 'user' | 'environment') => {
      stopStream();
      setErrorMsg('');
      setLoading(true);

      if (typeof window === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
        setLoading(false);
        setErrorMsg(
          'Browser ini tidak mendukung akses kamera langsung. Gunakan browser modern (Chrome/Safari/Edge) via HTTPS.',
        );
        return;
      }

      if (!window.isSecureContext && window.location.hostname !== 'localhost') {
        setLoading(false);
        setErrorMsg('Akses kamera membutuhkan koneksi aman (HTTPS).');
        return;
      }

      try {
        let stream: MediaStream;
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: {
              facingMode: { ideal: mode },
              width: { ideal: 640 },
              height: { ideal: 480 },
            },
            audio: false,
          });
        } catch {
          // Fallback without facingMode constraint (common on desktop webcams)
          stream = await navigator.mediaDevices.getUserMedia({
            video: true,
            audio: false,
          });
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => undefined);
        }
      } catch (err) {
        const name = err instanceof Error ? err.name : '';
        if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
          setErrorMsg(
            'Izin kamera ditolak. Izinkan akses kamera pada browser/perangkat Anda lalu klik Coba Lagi.',
          );
        } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
          setErrorMsg('Kamera tidak ditemukan pada perangkat ini.');
        } else if (name === 'NotReadableError' || name === 'TrackStartError') {
          setErrorMsg('Kamera sedang dipakai oleh aplikasi lain. Tutup aplikasi tersebut lalu coba lagi.');
        } else {
          setErrorMsg('Gagal membuka kamera langsung. Pastikan izin kamera aktif di browser Anda.');
        }
      } finally {
        setLoading(false);
      }
    },
    [stopStream],
  );

  useEffect(() => {
    if (!open) {
      stopStream();
      setSnapshot('');
      setErrorMsg('');
      return;
    }
    setFacingMode(defaultFacingMode);
    setSnapshot('');
    void startCamera(defaultFacingMode);
    return () => {
      stopStream();
    };
  }, [open, defaultFacingMode, startCamera, stopStream]);

  if (!open) return null;

  const handleFlipCamera = () => {
    const nextMode = facingMode === 'user' ? 'environment' : 'user';
    setFacingMode(nextMode);
    setSnapshot('');
    void startCamera(nextMode);
  };

  const handleSnap = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) {
      setErrorMsg('Kamera belum siap. Tunggu sebentar hingga gambar tampil.');
      return;
    }
    const maxSize = 480;
    const scale = Math.min(1, maxSize / Math.max(video.videoWidth, video.videoHeight));
    const width = Math.max(1, Math.round(video.videoWidth * scale));
    const height = Math.max(1, Math.round(video.videoHeight * scale));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      setErrorMsg('Gagal mengambil foto dari kamera.');
      return;
    }
    if (facingMode === 'user') {
      ctx.translate(width, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(video, 0, 0, width, height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.78);
    setSnapshot(dataUrl);
    stopStream();
  };

  const handleRetake = () => {
    setSnapshot('');
    void startCamera(facingMode);
  };

  const handleConfirm = () => {
    if (!snapshot) return;
    onCapture(snapshot);
    stopStream();
    setSnapshot('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/70 p-4 backdrop-blur-[2px]"
      onClick={() => {
        stopStream();
        onClose();
      }}
    >
      <div
        className="flex max-h-[92vh] w-full max-w-md flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex shrink-0 items-center justify-between bg-[#163A6C] px-4 py-3 text-white">
          <div className="flex items-center gap-2">
            <Camera className="h-4 w-4" />
            <h3 className="text-sm font-bold">{title}</h3>
          </div>
          <button
            type="button"
            onClick={() => {
              stopStream();
              onClose();
            }}
            aria-label="Tutup kamera"
            className="rounded p-1 hover:bg-white/15 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4">
          <div className="relative aspect-[4/3] w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-950">
            {snapshot ? (
              <img
                src={snapshot}
                alt="Hasil foto kamera"
                className="h-full w-full object-cover"
              />
            ) : (
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className={`h-full w-full object-cover ${facingMode === 'user' ? 'scale-x-[-1]' : ''}`}
              />
            )}

            {loading && !snapshot && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-slate-950/75 text-white">
                <RefreshCw className="h-6 w-6 animate-spin" />
                <span className="text-xs font-medium">Menyiapkan kamera...</span>
              </div>
            )}

            {errorMsg && !snapshot && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-slate-950/90 p-5 text-center text-white">
                <Camera className="h-7 w-7 text-rose-400" />
                <p className="text-xs leading-relaxed text-slate-100">{errorMsg}</p>
                <button
                  type="button"
                  onClick={() => void startCamera(facingMode)}
                  className="mt-1 inline-flex h-8 items-center gap-1.5 rounded-lg bg-white px-3 text-xs font-bold text-slate-900 hover:bg-slate-100 cursor-pointer"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Coba Lagi
                </button>
              </div>
            )}
          </div>

          <p className="text-center text-[11px] text-slate-500">
            {hintText}
          </p>
        </div>

        <div className="flex shrink-0 items-center justify-between gap-2 border-t border-slate-200 bg-slate-50 px-4 py-3">
          {snapshot ? (
            <>
              <button
                type="button"
                onClick={handleRetake}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Ulangi
              </button>
              <button
                type="button"
                onClick={handleConfirm}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-emerald-600 px-4 text-xs font-bold text-white hover:bg-emerald-700 cursor-pointer"
              >
                <Check className="h-3.5 w-3.5" />
                Gunakan Foto
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={handleFlipCamera}
                disabled={loading}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
              >
                <SwitchCamera className="h-3.5 w-3.5" />
                Balik Kamera
              </button>
              <button
                type="button"
                onClick={handleSnap}
                disabled={loading || Boolean(errorMsg)}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#163A6C] px-4 text-xs font-bold text-white hover:bg-[#0F2A50] disabled:opacity-50 cursor-pointer"
              >
                <Camera className="h-3.5 w-3.5" />
                Ambil Foto
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
