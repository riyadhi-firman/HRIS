import React, { useEffect, useState } from 'react';
import { Download, Share, Wifi, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { canPrompt, isInstalled, isIOS, promptInstall } = usePWAInstall();
  const [iosGuideOpen, setIosGuideOpen] = useState(false);

  if (isInstalled) return null;
  if (!canPrompt && !isIOS) return null;

  return (
    <>
      <button
        type="button"
        onClick={() => {
          if (canPrompt) {
            void promptInstall();
          } else {
            setIosGuideOpen(true);
          }
        }}
        title="Pasang NetKerja di perangkat untuk akses cepat & mode offline"
        className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#163A6C]/20 bg-[#163A6C]/5 px-2.5 text-xs font-semibold text-[#163A6C] transition-colors hover:bg-[#163A6C]/10 whitespace-nowrap cursor-pointer"
      >
        <Download className="h-3.5 w-3.5" />
        <span className="hidden sm:inline">Pasang App</span>
      </button>

      {iosGuideOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-5 shadow-xl">
            <div className="flex items-start justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900">
                Pasang NetKerja di iPhone / iPad
              </h3>
              <button
                type="button"
                onClick={() => setIosGuideOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <ol className="mt-3 space-y-2 text-xs leading-relaxed text-slate-600">
              <li className="flex items-start gap-2">
                <span className="font-mono font-bold text-[#163A6C]">1.</span>
                <span>
                  Ketuk tombol <Share className="inline h-3.5 w-3.5 text-[#163A6C]" />{' '}
                  <strong>Bagikan (Share)</strong> di bilah Safari.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <span className="font-mono font-bold text-[#163A6C]">2.</span>
                <span>
                  Pilih <strong>Tambahkan ke Layar Utama</strong> (Add to Home Screen).
                </span>
              </li>
              <li className="flex items-start gap-2">
                <span className="font-mono font-bold text-[#163A6C]">3.</span>
                <span>
                  Ketuk <strong>Tambah</strong>. Aplikasi siap dibuka cepat bahkan saat sinyal lemah.
                </span>
              </li>
            </ol>
            <div className="mt-4 flex justify-end">
              <button
                type="button"
                onClick={() => setIosGuideOpen(false)}
                className="h-8 rounded-lg bg-[#163A6C] px-4 text-xs font-semibold text-white hover:bg-[#0F2A50] cursor-pointer"
              >
                Mengerti
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  const [showReconnected, setShowReconnected] = useState(false);
  const [wasOffline, setWasOffline] = useState(false);

  useEffect(() => {
    if (!isOnline) {
      setWasOffline(true);
      setShowReconnected(false);
      return;
    }
    if (wasOffline) {
      setShowReconnected(true);
      const t = window.setTimeout(() => {
        setShowReconnected(false);
        setWasOffline(false);
      }, 3000);
      return () => window.clearTimeout(t);
    }
  }, [isOnline, wasOffline]);

  if (isOnline && !showReconnected) return null;

  return (
    <div className="no-print fixed bottom-4 left-4 z-50">
      {!isOnline ? (
        <div className="flex items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-semibold text-amber-900 shadow-lg">
          <WifiOff className="h-4 w-4 text-amber-700" />
          <span>Mode Offline — Data tetap tersimpan di perangkat ini</span>
        </div>
      ) : (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-800 shadow-lg">
          <Wifi className="h-4 w-4 text-emerald-700" />
          <span>Koneksi internet kembali aktif</span>
        </div>
      )}
    </div>
  );
};
