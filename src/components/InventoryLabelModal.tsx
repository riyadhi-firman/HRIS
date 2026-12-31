import React, { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import { Download, Printer, QrCode, X } from 'lucide-react';
import { ToolMaterialItem, Warehouse } from '../types';
import { formatRupiah } from '../utils/payroll';

interface InventoryLabelModalProps {
  item: ToolMaterialItem;
  warehouse?: Warehouse;
  onClose: () => void;
}

/**
 * Generates deterministic crisp SVG bar widths from an arbitrary text string
 * for visual barcode labeling alongside the scannable QR code.
 */
function buildBarcodeBars(value: string): Array<{ x: number; w: number }> {
  const safe = value || 'ITEM';
  const bars: Array<{ x: number; w: number }> = [];
  let x = 2;
  // Start guard
  bars.push({ x, w: 2 });
  x += 4;
  bars.push({ x, w: 1 });
  x += 3;
  for (let i = 0; i < safe.length; i++) {
    const code = safe.charCodeAt(i);
    const p1 = (code % 3) + 1;
    const s1 = ((code >> 2) % 2) + 1;
    const p2 = ((code >> 3) % 3) + 1;
    const s2 = ((code >> 5) % 2) + 1;
    bars.push({ x, w: p1 });
    x += p1 + s1;
    bars.push({ x, w: p2 });
    x += p2 + s2;
  }
  // Stop guard
  bars.push({ x, w: 2 });
  x += 3;
  bars.push({ x, w: 2 });
  return bars;
}

export const InventoryLabelModal: React.FC<InventoryLabelModalProps> = ({
  item,
  warehouse,
  onClose,
}) => {
  const [qrDataUrl, setQrDataUrl] = useState('');
  const codeValue = (item.barcode || item.serialNumber || item.code || item.id).trim();
  const qrPayload = useMemo(
    () =>
      JSON.stringify({
        code: item.code,
        barcode: codeValue,
        sn: item.serialNumber || undefined,
        name: item.name,
        warehouse: warehouse?.name || undefined,
      }),
    [item, codeValue, warehouse],
  );

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(qrPayload, {
      width: 220,
      margin: 1,
      color: { dark: '#0f172a', light: '#ffffff' },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl('');
      });
    return () => {
      active = false;
    };
  }, [qrPayload]);

  const bars = useMemo(() => buildBarcodeBars(codeValue), [codeValue]);
  const svgWidth = useMemo(() => {
    const last = bars[bars.length - 1];
    return last ? last.x + last.w + 2 : 120;
  }, [bars]);

  const handleDownloadQr = () => {
    if (!qrDataUrl) return;
    const a = document.createElement('a');
    a.href = qrDataUrl;
    a.download = `qr-${(item.code || item.name).toLowerCase().replace(/[^a-z0-9]+/g, '-')}.png`;
    a.click();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="no-print flex items-center justify-between bg-[#163A6C] px-5 py-3.5 text-white">
          <div className="flex items-center gap-2">
            <QrCode className="h-4 w-4" />
            <h3 className="text-sm font-bold">Label QR &amp; Barcode Item</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 hover:bg-white/15 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5">
          <div className="rounded-xl border-2 border-dashed border-slate-300 bg-white p-4 text-center">
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#163A6C]">
              {warehouse ? `${warehouse.code} · ${warehouse.name}` : 'INVENTORY & ASET'}
            </p>
            <h4 className="mt-1 text-base font-extrabold text-slate-900">{item.name}</h4>
            <p className="mt-0.5 font-mono text-xs font-semibold text-slate-600">
              {item.code || '-'} · {item.type}
            </p>

            <div className="my-3 flex justify-center">
              {qrDataUrl ? (
                <img
                  src={qrDataUrl}
                  alt={`QR Code ${item.name}`}
                  className="h-40 w-40 rounded-lg border border-slate-200 bg-white p-1"
                />
              ) : (
                <div className="flex h-40 w-40 items-center justify-center rounded-lg border border-slate-200 text-xs text-slate-400">
                  Membuat QR...
                </div>
              )}
            </div>

            <div className="mx-auto inline-flex flex-col items-center rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
              <svg
                viewBox={`0 0 ${svgWidth} 36`}
                className="h-8 w-44"
                role="img"
                aria-label={`Barcode ${codeValue}`}
              >
                {bars.map((b, i) => (
                  <rect key={i} x={b.x} y={0} width={b.w} height={36} fill="#0f172a" />
                ))}
              </svg>
              <span className="mt-1 font-mono text-[11px] font-bold tracking-wider text-slate-800">
                {codeValue}
              </span>
            </div>

            <div className="mt-3 flex flex-wrap justify-center gap-x-4 gap-y-1 text-[11px] text-slate-600">
              {item.serialNumber && (
                <span>
                  SN: <strong className="font-mono text-slate-800">{item.serialNumber}</strong>
                </span>
              )}
              <span>
                Stok: <strong className="font-mono text-slate-800">{item.stock} {item.unit}</strong>
              </span>
              {typeof item.unitPrice === 'number' && item.unitPrice > 0 && (
                <span>
                  Harga: <strong className="font-mono text-slate-800">{formatRupiah(item.unitPrice)}</strong>
                </span>
              )}
            </div>
          </div>

          <div className="no-print mt-4 flex flex-wrap justify-end gap-2">
            <button
              type="button"
              onClick={handleDownloadQr}
              disabled={!qrDataUrl}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              Unduh QR PNG
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#163A6C] px-3.5 text-xs font-semibold text-white hover:bg-[#0F2A50] cursor-pointer"
            >
              <Printer className="h-3.5 w-3.5" />
              Cetak Label
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
