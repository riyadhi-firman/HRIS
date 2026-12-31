import React, { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import { Download, Hash, Printer, QrCode, X } from 'lucide-react';
import { SerializedUnit, ToolMaterialItem, Warehouse } from '../types';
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
  const units: SerializedUnit[] = useMemo(() => item.serialUnits ?? [], [item.serialUnits]);
  const [printMode, setPrintMode] = useState<'single' | 'all'>('single');
  const [selectedUnitId, setSelectedUnitId] = useState<string>(() => units[0]?.id ?? '');
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [batchQrs, setBatchQrs] = useState<Record<string, string>>({});

  const selectedUnit = useMemo(
    () => (selectedUnitId ? units.find((u) => u.id === selectedUnitId) : undefined),
    [selectedUnitId, units],
  );

  const activeSerial = selectedUnit?.serialNumber || item.serialNumber || '';
  const codeValue = (activeSerial || item.barcode || item.code || item.id).trim();
  const qrPayload = useMemo(
    () =>
      JSON.stringify({
        code: item.code,
        barcode: codeValue,
        sn: activeSerial || undefined,
        name: item.name,
        warehouse: warehouse?.name || undefined,
      }),
    [item, codeValue, activeSerial, warehouse],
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

  useEffect(() => {
    if (printMode !== 'all' || units.length === 0) return;
    let active = true;
    Promise.all(
      units.map(async (u) => {
        const payload = JSON.stringify({
          code: item.code,
          barcode: u.serialNumber,
          sn: u.serialNumber,
          name: item.name,
          warehouse: warehouse?.name || undefined,
        });
        try {
          const url = await QRCode.toDataURL(payload, {
            width: 160,
            margin: 1,
            color: { dark: '#0f172a', light: '#ffffff' },
          });
          return [u.id, url] as const;
        } catch {
          return [u.id, ''] as const;
        }
      }),
    ).then((entries) => {
      if (!active) return;
      const map: Record<string, string> = {};
      for (const [id, url] of entries) {
        if (url) map[id] = url;
      }
      setBatchQrs(map);
    });
    return () => {
      active = false;
    };
  }, [printMode, units, item.code, item.name, warehouse?.name]);

  const bars = useMemo(() => buildBarcodeBars(codeValue), [codeValue]);
  const svgWidth = useMemo(() => {
    const last = bars[bars.length - 1];
    return last ? last.x + last.w + 2 : 120;
  }, [bars]);

  const handleDownloadQr = () => {
    if (!qrDataUrl) return;
    const suffix = activeSerial ? `-${activeSerial}` : '';
    const a = document.createElement('a');
    a.href = qrDataUrl;
    a.download = `qr-${(item.code || item.name + suffix).toLowerCase().replace(/[^a-z0-9]+/g, '-')}${activeSerial ? `-${activeSerial.toLowerCase().replace(/[^a-z0-9]+/g, '-')}` : ''}.png`;
    a.click();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        className={`flex max-h-[90vh] w-full flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl ${
          printMode === 'all' ? 'max-w-3xl' : 'max-w-md'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="no-print flex items-center justify-between bg-[#163A6C] px-5 py-3.5 text-white">
          <div className="flex items-center gap-2">
            <QrCode className="h-4 w-4" />
            <h3 className="text-sm font-bold">Label QR &amp; Barcode {units.length > 0 ? 'per SN (1/1)' : 'Item'}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 hover:bg-white/15 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {units.length > 0 && (
            <div className="no-print rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1 font-bold text-slate-800">
                  <Hash className="h-3.5 w-3.5 text-[#163A6C]" />
                  Pilih Serial Number ({units.length} unit)
                </span>
                <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setPrintMode('single')}
                    className={`rounded-md px-2.5 py-1 font-semibold cursor-pointer ${
                      printMode === 'single' ? 'bg-[#163A6C] text-white' : 'text-slate-600'
                    }`}
                  >
                    1 Label
                  </button>
                  <button
                    type="button"
                    onClick={() => setPrintMode('all')}
                    className={`rounded-md px-2.5 py-1 font-semibold cursor-pointer ${
                      printMode === 'all' ? 'bg-[#163A6C] text-white' : 'text-slate-600'
                    }`}
                  >
                    Cetak Semua ({units.length})
                  </button>
                </div>
              </div>
              {printMode === 'single' && (
                <select
                  value={selectedUnitId}
                  onChange={(e) => setSelectedUnitId(e.target.value)}
                  className="h-8 w-full rounded-lg border border-slate-300 bg-white px-2.5 font-mono text-xs text-slate-800 focus:border-[#163A6C] focus:outline-none"
                >
                  <option value="">Label Master Barang (tanpa SN spesifik)</option>
                  {units.map((u, idx) => (
                    <option key={u.id} value={u.id}>
                      {idx + 1}/{units.length} · {u.serialNumber} ({u.status})
                    </option>
                  ))}
                </select>
              )}
            </div>
          )}

          {printMode === 'all' && units.length > 0 ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {units.map((u, idx) => {
                const uBars = buildBarcodeBars(u.serialNumber);
                const last = uBars[uBars.length - 1];
                const uWidth = last ? last.x + last.w + 2 : 120;
                return (
                  <div
                    key={u.id}
                    className="rounded-lg border border-dashed border-slate-400 bg-white p-2.5 text-center break-inside-avoid"
                  >
                    <p className="truncate text-[9px] font-bold uppercase tracking-wider text-[#163A6C]">
                      {item.code || 'INV'} · {idx + 1}/{units.length}
                    </p>
                    <p className="truncate text-[11px] font-extrabold text-slate-900">
                      {item.name}
                    </p>
                    <div className="my-1.5 flex justify-center">
                      {batchQrs[u.id] ? (
                        <img
                          src={batchQrs[u.id]}
                          alt={`QR ${u.serialNumber}`}
                          className="h-24 w-24 rounded border border-slate-200 bg-white p-0.5"
                        />
                      ) : (
                        <div className="flex h-24 w-24 items-center justify-center rounded border border-slate-200 text-[10px] text-slate-400">
                          QR...
                        </div>
                      )}
                    </div>
                    <svg
                      viewBox={`0 0 ${uWidth} 24`}
                      className="mx-auto h-5 w-full max-w-[140px]"
                      role="img"
                      aria-label={`Barcode ${u.serialNumber}`}
                    >
                      {uBars.map((b, i) => (
                        <rect key={i} x={b.x} y={0} width={b.w} height={24} fill="#0f172a" />
                      ))}
                    </svg>
                    <p className="mt-0.5 truncate font-mono text-[10px] font-bold text-slate-900">
                      {u.serialNumber}
                    </p>
                  </div>
                );
              })}
            </div>
          ) : (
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
                {activeSerial && (
                  <span>
                    SN: <strong className="font-mono text-slate-800">{activeSerial}</strong>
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
          )}

          <div className="no-print flex flex-wrap justify-end gap-2">
            {printMode === 'single' && (
              <button
                type="button"
                onClick={handleDownloadQr}
                disabled={!qrDataUrl}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                Unduh QR PNG
              </button>
            )}
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#163A6C] px-3.5 text-xs font-semibold text-white hover:bg-[#0F2A50] cursor-pointer"
            >
              <Printer className="h-3.5 w-3.5" />
              {printMode === 'all' ? `Cetak Semua (${units.length} Label)` : 'Cetak Label'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
