import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Camera,
  Check,
  CheckCircle2,
  Loader2,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  SwitchCamera,
  X,
} from 'lucide-react';
import { isSafeImageDataUrl } from '../utils/attendance';
import { verifyFaceMatch, type FaceVerificationResult } from '../utils/faceVerify';

interface LiveCameraCaptureModalProps {
  open: boolean;
  title?: string;
  defaultFacingMode?: 'user' | 'environment';
  lockFrontCamera?: boolean;
  referencePhotoDataUrl?: string;
  referenceName?: string;
  requireFaceMatch?: boolean;
  hintText?: string;
  onClose: () => void;
  onCapture: (dataUrl: string, verification?: FaceVerificationResult | null) => void;
}

const FRONT_CAMERA_LABEL_RE = /front|user|selfie|depan|facetime|integrated/i;

export const LiveCameraCaptureModal: React.FC<LiveCameraCaptureModalProps> = ({
  open,
  title = 'Ambil Foto Kamera Langsung',
  defaultFacingMode = 'user',
  lockFrontCamera = false,
  referencePhotoDataUrl,
  referenceName,
  requireFaceMatch = false,
  hintText = 'Absensi wajib menggunakan foto kamera langsung (tidak boleh unggah dari galeri).',
  onClose,
  onCapture,
}) => {
  const effectiveDefaultMode: 'user' | 'environment' = lockFrontCamera ? 'user' : defaultFacingMode;
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const verifySeqRef = useRef(0);

  const [facingMode, setFacingMode] = useState<'user' | 'environment'>(effectiveDefaultMode);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [snapshot, setSnapshot] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [verifyResult, setVerifyResult] = useState<FaceVerificationResult | null>(null);
  const [verifyError, setVerifyError] = useState('');

  const hasValidReference = isSafeImageDataUrl(referencePhotoDataUrl);

  const stopStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const resetVerifyState = useCallback(() => {
    verifySeqRef.current += 1;
    setVerifying(false);
    setVerifyResult(null);
    setVerifyError('');
  }, []);

  const requestCameraStream = useCallback(async (mode: 'user' | 'environment'): Promise<MediaStream> => {
    const mediaDevices = navigator.mediaDevices;
    if (mode === 'user') {
      // 1. Force exact front camera first (ensures mobile phones open front selfie lens automatically)
      try {
        return await mediaDevices.getUserMedia({
          video: {
            facingMode: { exact: 'user' },
            width: { ideal: 640 },
            height: { ideal: 480 },
          },
          audio: false,
        });
      } catch {
        // Continue to next strategy
      }

      // 2. Try matching front-facing device by label if enumerateDevices reveals labels
      try {
        if (mediaDevices.enumerateDevices) {
          const devices = await mediaDevices.enumerateDevices();
          const frontDevice = devices.find(
            (d) => d.kind === 'videoinput' && FRONT_CAMERA_LABEL_RE.test(d.label),
          );
          if (frontDevice) {
            return await mediaDevices.getUserMedia({
              video: {
                deviceId: { exact: frontDevice.deviceId },
                width: { ideal: 640 },
                height: { ideal: 480 },
              },
              audio: false,
            });
          }
        }
      } catch {
        // Continue to ideal fallback
      }
    }

    // 3. Ideal facing mode (works on most browsers)
    try {
      return await mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: mode },
          width: { ideal: 640 },
          height: { ideal: 480 },
        },
        audio: false,
      });
    } catch {
      // 4. Final fallback for desktop/single-webcam devices without facingMode metadata
      return mediaDevices.getUserMedia({
        video: true,
        audio: false,
      });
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
        const stream = await requestCameraStream(mode);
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
    [requestCameraStream, stopStream],
  );

  const runVerification = useCallback(
    async (liveDataUrl: string) => {
      if (!referencePhotoDataUrl || !isSafeImageDataUrl(referencePhotoDataUrl)) return;
      const seq = ++verifySeqRef.current;
      setVerifying(true);
      setVerifyResult(null);
      setVerifyError('');

      const outcome = await verifyFaceMatch({
        referencePhotoDataUrl,
        livePhotoDataUrl: liveDataUrl,
        employeeName: referenceName,
      });

      if (seq !== verifySeqRef.current) return;
      setVerifying(false);

      if (!outcome.ok) {
        setVerifyError(outcome.error);
        return;
      }
      setVerifyResult(outcome.result);
    },
    [referencePhotoDataUrl, referenceName],
  );

  useEffect(() => {
    if (!open) {
      stopStream();
      resetVerifyState();
      setSnapshot('');
      setErrorMsg('');
      return;
    }
    setFacingMode(effectiveDefaultMode);
    setSnapshot('');
    resetVerifyState();
    void startCamera(effectiveDefaultMode);
    return () => {
      stopStream();
      resetVerifyState();
    };
  }, [open, effectiveDefaultMode, startCamera, stopStream, resetVerifyState]);

  if (!open) return null;

  const handleClose = () => {
    stopStream();
    resetVerifyState();
    onClose();
  };

  const handleFlipCamera = () => {
    if (lockFrontCamera) return;
    const nextMode = facingMode === 'user' ? 'environment' : 'user';
    setFacingMode(nextMode);
    setSnapshot('');
    resetVerifyState();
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
    const trackSettings = streamRef.current?.getVideoTracks()[0]?.getSettings();
    const shouldMirror = facingMode === 'user' || trackSettings?.facingMode === 'user';
    if (shouldMirror) {
      ctx.translate(width, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(video, 0, 0, width, height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
    setSnapshot(dataUrl);
    stopStream();

    if (hasValidReference) {
      void runVerification(dataUrl);
    }
  };

  const handleRetake = () => {
    resetVerifyState();
    setSnapshot('');
    void startCamera(facingMode);
  };

  const canConfirmSnapshot = (() => {
    if (!snapshot) return false;
    if (verifying) return false;
    if (requireFaceMatch && hasValidReference) {
      return Boolean(verifyResult?.matched);
    }
    return true;
  })();

  const handleConfirm = () => {
    if (!canConfirmSnapshot) return;
    onCapture(snapshot, verifyResult);
    stopStream();
    resetVerifyState();
    setSnapshot('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/70 p-4 backdrop-blur-[2px]"
      onClick={handleClose}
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
          <div className="flex items-center gap-2">
            {facingMode === 'user' && (
              <span className="rounded bg-white/15 px-2 py-0.5 text-[10px] font-semibold tracking-wide text-white/95">
                Kamera Depan
              </span>
            )}
            <button
              type="button"
              onClick={handleClose}
              aria-label="Tutup kamera"
              className="rounded p-1 hover:bg-white/15 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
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

            {!snapshot && !loading && !errorMsg && hasValidReference && (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                <div className="h-[72%] w-[52%] rounded-full border-2 border-dashed border-white/60 shadow-[0_0_0_9999px_rgba(15,23,42,0.18)]" />
              </div>
            )}

            {snapshot && verifying && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-slate-950/65 text-white backdrop-blur-[1px]">
                <Loader2 className="h-7 w-7 animate-spin text-sky-300" />
                <span className="text-xs font-semibold">
                  Mencocokkan wajah dengan foto terdaftar...
                </span>
              </div>
            )}

            {loading && !snapshot && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-slate-950/75 text-white">
                <RefreshCw className="h-6 w-6 animate-spin" />
                <span className="text-xs font-medium">
                  {facingMode === 'user' ? 'Menyiapkan kamera depan...' : 'Menyiapkan kamera...'}
                </span>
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

          {snapshot && hasValidReference && (
            <div className="space-y-2">
              <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-2.5">
                <div className="flex shrink-0 items-center gap-1.5">
                  <div className="text-center">
                    <img
                      src={referencePhotoDataUrl}
                      alt="Foto terdaftar"
                      className="h-12 w-12 rounded-lg border border-slate-300 object-cover bg-white"
                    />
                    <span className="mt-0.5 block text-[9px] font-semibold text-slate-500">
                      Terdaftar
                    </span>
                  </div>
                  <div className="text-center">
                    <img
                      src={snapshot}
                      alt="Selfie baru"
                      className="h-12 w-12 rounded-lg border border-slate-300 object-cover bg-white"
                    />
                    <span className="mt-0.5 block text-[9px] font-semibold text-slate-500">
                      Selfie
                    </span>
                  </div>
                </div>

                <div className="min-w-0 flex-1 text-xs">
                  {verifying && (
                    <div className="flex items-center gap-1.5 font-semibold text-sky-700">
                      <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" />
                      <span>Sedang memverifikasi kemiripan wajah...</span>
                    </div>
                  )}

                  {!verifying && verifyResult?.matched && (
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-1.5 font-bold text-emerald-700">
                        <ShieldCheck className="h-4 w-4 shrink-0" />
                        <span>Wajah Cocok · {verifyResult.confidence}%</span>
                      </div>
                      <p className="text-[11px] leading-snug text-emerald-800/90">
                        {verifyResult.reason}
                      </p>
                    </div>
                  )}

                  {!verifying && verifyResult && !verifyResult.matched && (
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-1.5 font-bold text-rose-700">
                        <ShieldAlert className="h-4 w-4 shrink-0" />
                        <span>Tidak Cocok · {verifyResult.confidence}%</span>
                      </div>
                      <p className="text-[11px] leading-snug text-rose-700/90">
                        {verifyResult.reason}
                      </p>
                    </div>
                  )}

                  {!verifying && verifyError && (
                    <div className="space-y-1">
                      <div className="flex items-center gap-1.5 font-bold text-amber-700">
                        <AlertCircle className="h-4 w-4 shrink-0" />
                        <span>Verifikasi Gagal</span>
                      </div>
                      <p className="text-[11px] leading-snug text-amber-800">{verifyError}</p>
                      <button
                        type="button"
                        onClick={() => void runVerification(snapshot)}
                        className="mt-1 inline-flex h-7 items-center gap-1 rounded border border-amber-300 bg-white px-2 text-[10px] font-bold text-amber-800 hover:bg-amber-50 cursor-pointer"
                      >
                        <RefreshCw className="h-3 w-3" />
                        Coba Cocokkan Lagi
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {requireFaceMatch && !hasValidReference && (
            <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-800">
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
              <p className="leading-snug">
                Foto profil terdaftar belum tersedia. Pencocokan wajah otomatis aktif setelah foto
                selfie profil didaftarkan.
              </p>
            </div>
          )}

          <p className="text-center text-[11px] text-slate-500">{hintText}</p>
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
                Ulangi Foto
              </button>
              <button
                type="button"
                onClick={handleConfirm}
                disabled={!canConfirmSnapshot}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-emerald-600 px-4 text-xs font-bold text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-500 cursor-pointer"
              >
                {verifying ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Memverifikasi...
                  </>
                ) : (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    Gunakan Foto
                  </>
                )}
              </button>
            </>
          ) : (
            <>
              {lockFrontCamera ? (
                <span className="inline-flex h-9 items-center gap-1.5 text-[11px] font-medium text-slate-500">
                  <Camera className="h-3.5 w-3.5 text-[#163A6C]" />
                  Kamera depan otomatis aktif
                </span>
              ) : (
                <button
                  type="button"
                  onClick={handleFlipCamera}
                  disabled={loading}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
                >
                  <SwitchCamera className="h-3.5 w-3.5" />
                  Balik Kamera
                </button>
              )}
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
