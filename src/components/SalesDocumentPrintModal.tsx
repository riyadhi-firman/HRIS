import React, { useEffect, useState } from 'react';
import { Eye, EyeOff, Printer, X } from 'lucide-react';
import {
  BoqLineItem,
  BoqRecord,
  CompanyProfile,
  CustomerPoRecord,
  ProjectInvoiceRecord,
  QuotationRecord,
} from '../types';
import { formatDisplayDateID } from '../utils/date';
import { formatRupiah } from '../utils/payroll';
import { BOQ_CATEGORIES, computeBoqTotals } from '../utils/sales';

export type SalesPrintPayload =
  | { kind: 'boq'; doc: BoqRecord }
  | { kind: 'quotation'; doc: QuotationRecord }
  | { kind: 'po'; doc: CustomerPoRecord }
  | { kind: 'invoice'; doc: ProjectInvoiceRecord };

interface SalesDocumentPrintModalProps {
  open: boolean;
  payload: SalesPrintPayload | null;
  company: CompanyProfile;
  onClose: () => void;
}

function groupLinesByCategory(lines: BoqLineItem[]): Array<{ category: string; items: BoqLineItem[] }> {
  const map = new Map<string, BoqLineItem[]>();
  for (const cat of BOQ_CATEGORIES) {
    const items = lines.filter((l) => l.category === cat);
    if (items.length > 0) map.set(cat, items);
  }
  const known = new Set<string>(BOQ_CATEGORIES);
  const extras = lines.filter((l) => !known.has(l.category));
  if (extras.length > 0) map.set('Lainnya', extras);
  return Array.from(map.entries()).map(([category, items]) => ({ category, items }));
}

export const SalesDocumentPrintModal: React.FC<SalesDocumentPrintModalProps> = ({
  open,
  payload,
  company,
  onClose,
}) => {
  const [showInternalCost, setShowInternalCost] = useState(false);

  useEffect(() => {
    if (open && payload?.kind === 'boq') {
      setShowInternalCost(true);
    } else {
      setShowInternalCost(false);
    }
  }, [open, payload]);

  if (!open || !payload) return null;

  const handlePrint = () => {
    document.body.classList.add('printing-spk');
    const cleanup = () => {
      document.body.classList.remove('printing-spk');
      window.removeEventListener('afterprint', cleanup);
    };
    window.addEventListener('afterprint', cleanup);
    window.setTimeout(() => {
      window.print();
      window.setTimeout(cleanup, 1200);
    }, 60);
  };

  const docHeading =
    payload.kind === 'boq'
      ? 'BILL OF QUANTITY (BoQ)'
      : payload.kind === 'quotation'
        ? 'PENAWARAN HARGA'
        : payload.kind === 'po'
          ? 'RINGKASAN PO PELANGGAN'
          : 'INVOICE TAGIHAN';

  const docNumber =
    payload.kind === 'boq'
      ? payload.doc.boqNumber
      : payload.kind === 'quotation'
        ? payload.doc.quotationNumber
        : payload.kind === 'po'
          ? payload.doc.poNumber
          : payload.doc.invoiceNumber;

  const showCostCols = payload.kind === 'boq' && showInternalCost;

  return (
    <div className="spk-print-root fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-[2px]">
      <div className="spk-print-sheet flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl">
        {/* Toolbar (hidden on print) */}
        <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-5 py-3 print:hidden">
          <div className="flex items-center gap-3">
            <span className="text-sm font-bold text-slate-900">
              Pratinjau Cetak — {docNumber}
            </span>
            {payload.kind === 'boq' && (
              <button
                type="button"
                onClick={() => setShowInternalCost((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
              >
                {showInternalCost ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                {showInternalCost ? 'Sembunyikan HPP' : 'Tampilkan HPP'}
              </button>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#163A6C] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#102C54]"
            >
              <Printer className="h-3.5 w-3.5" />
              Cetak / Simpan PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-200 hover:text-slate-700"
              aria-label="Tutup"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Printable content */}
        <div className="overflow-y-auto bg-white p-8 text-slate-900 print:overflow-visible print:p-2">
          {/* Header */}
          <div className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-[#163A6C] pb-4">
            <div className="flex items-start gap-3">
              {company.logoDataUrl && (
                <img
                  src={company.logoDataUrl}
                  alt={company.name}
                  className="h-12 w-12 rounded-lg object-contain"
                />
              )}
              <div>
                <h1 className="text-lg font-extrabold tracking-tight text-[#163A6C]">
                  {company.name}
                </h1>
                {company.unit && (
                  <p className="text-xs font-medium text-slate-600">{company.unit}</p>
                )}
                {company.address && (
                  <p className="max-w-sm text-xs text-slate-500">{company.address}</p>
                )}
              </div>
            </div>
            <div className="text-right">
              <div className="text-sm font-extrabold uppercase tracking-wider text-[#163A6C]">
                {docHeading}
              </div>
              <div className="mt-1 font-mono text-xs font-semibold text-slate-800">
                {docNumber}
              </div>
              {payload.kind === 'po' && (
                <div className="text-[11px] text-slate-500">Ref: {payload.doc.internalRef}</div>
              )}
              {payload.kind === 'quotation' && (
                <div className="text-[11px] text-slate-500">Ref BoQ: {payload.doc.boqNumber}</div>
              )}
              {payload.kind === 'invoice' && (
                <div className="text-[11px] text-slate-500">Ref PO: {payload.doc.poNumber}</div>
              )}
            </div>
          </div>

          {/* Customer & Metadata */}
          <div className="mt-5 grid grid-cols-1 gap-4 rounded-lg border border-slate-200 bg-slate-50/60 p-4 text-xs sm:grid-cols-2">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                Kepada Pelanggan
              </div>
              <div className="mt-1 text-sm font-bold text-slate-900">{payload.doc.customerName}</div>
              {payload.doc.customerPic && (
                <div className="text-slate-700">PIC: {payload.doc.customerPic}</div>
              )}
              {payload.doc.customerAddress && (
                <div className="mt-0.5 text-slate-600">{payload.doc.customerAddress}</div>
              )}
              {payload.doc.customerPhone && (
                <div className="mt-0.5 text-slate-600">Telp/WA: {payload.doc.customerPhone}</div>
              )}
            </div>
            <div className="space-y-1 sm:text-right">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                Detail Dokumen
              </div>
              <div className="font-semibold text-slate-900">{payload.doc.title}</div>
              {payload.kind === 'boq' && (
                <>
                  <div className="text-slate-600">
                    Tanggal: <span className="font-medium text-slate-900">{formatDisplayDateID(payload.doc.createdDate)}</span>
                  </div>
                  <div className="text-slate-600">
                    Status: <span className="font-medium text-slate-900">{payload.doc.status}</span>
                  </div>
                </>
              )}
              {payload.kind === 'quotation' && (
                <>
                  <div className="text-slate-600">
                    Tanggal Terbit: <span className="font-medium text-slate-900">{formatDisplayDateID(payload.doc.issueDate)}</span>
                  </div>
                  <div className="text-slate-600">
                    Berlaku s/d: <span className="font-medium text-slate-900">{formatDisplayDateID(payload.doc.validUntil)}</span>
                  </div>
                </>
              )}
              {payload.kind === 'po' && (
                <>
                  <div className="text-slate-600">
                    Tanggal PO: <span className="font-medium text-slate-900">{formatDisplayDateID(payload.doc.poDate)}</span>
                  </div>
                  {payload.doc.targetDate && (
                    <div className="text-slate-600">
                      Target Selesai: <span className="font-medium text-slate-900">{formatDisplayDateID(payload.doc.targetDate)}</span>
                    </div>
                  )}
                </>
              )}
              {payload.kind === 'invoice' && (
                <>
                  <div className="text-slate-600">
                    Tanggal Terbit: <span className="font-medium text-slate-900">{formatDisplayDateID(payload.doc.issueDate)}</span>
                  </div>
                  <div className="text-slate-600">
                    Jatuh Tempo: <span className="font-semibold text-rose-700">{formatDisplayDateID(payload.doc.dueDate)}</span>
                  </div>
                  <div className="text-slate-600">
                    Jenis: <span className="font-medium text-slate-900">{payload.doc.type} ({payload.doc.percentOfContract}%)</span>
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Line items for BoQ, Quotation, PO */}
          {payload.kind !== 'invoice' && (() => {
            const grouped = groupLinesByCategory(payload.doc.lines);
            const totals = computeBoqTotals(
              payload.doc.lines,
              payload.doc.discountAmount,
              payload.doc.ppnPercent,
            );
            let rowNo = 0;

            return (
              <>
                <div className="mt-5 overflow-x-auto rounded-lg border border-slate-200">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead className="bg-[#163A6C] text-white">
                      <tr>
                        <th className="w-10 px-2.5 py-2 text-center font-semibold">No</th>
                        <th className="px-3 py-2 font-semibold">Uraian Barang / Jasa</th>
                        <th className="w-20 px-2.5 py-2 text-center font-semibold">Qty</th>
                        <th className="w-20 px-2.5 py-2 text-center font-semibold">Satuan</th>
                        {showCostCols && (
                          <th className="w-28 px-2.5 py-2 text-right font-semibold">HPP Sat.</th>
                        )}
                        <th className="w-28 px-2.5 py-2 text-right font-semibold">Harga Sat.</th>
                        <th className="w-32 px-3 py-2 text-right font-semibold">Jumlah</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {grouped.map((g) => (
                        <React.Fragment key={g.category}>
                          <tr className="bg-slate-100/90">
                            <td
                              colSpan={showCostCols ? 7 : 6}
                              className="px-3 py-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-700"
                            >
                              {g.category}
                            </td>
                          </tr>
                          {g.items.map((item) => {
                            rowNo += 1;
                            return (
                              <tr key={item.id}>
                                <td className="px-2.5 py-2 text-center tabular-nums text-slate-500">
                                  {rowNo}
                                </td>
                                <td className="px-3 py-2">
                                  <div className="font-medium text-slate-900">{item.name}</div>
                                  {(item.itemCode || item.spec) && (
                                    <div className="text-[11px] text-slate-500">
                                      {[item.itemCode, item.spec].filter(Boolean).join(' • ')}
                                    </div>
                                  )}
                                </td>
                                <td className="px-2.5 py-2 text-center tabular-nums font-medium">
                                  {item.qty}
                                </td>
                                <td className="px-2.5 py-2 text-center text-slate-600">
                                  {item.unit}
                                </td>
                                {showCostCols && (
                                  <td className="px-2.5 py-2 text-right tabular-nums text-slate-600">
                                    {formatRupiah(item.unitCost)}
                                  </td>
                                )}
                                <td className="px-2.5 py-2 text-right tabular-nums text-slate-700">
                                  {formatRupiah(item.unitPrice)}
                                </td>
                                <td className="px-3 py-2 text-right tabular-nums font-semibold text-slate-900">
                                  {formatRupiah(item.qty * item.unitPrice)}
                                </td>
                              </tr>
                            );
                          })}
                        </React.Fragment>
                      ))}
                      {payload.doc.lines.length === 0 && (
                        <tr>
                          <td
                            colSpan={showCostCols ? 7 : 6}
                            className="px-3 py-6 text-center text-slate-400"
                          >
                            Belum ada item rincian.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>

                {/* Totals */}
                <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div className="max-w-md space-y-2 text-xs text-slate-600">
                    {(payload.kind === 'quotation' || payload.kind === 'po') &&
                      payload.doc.paymentTerms && (
                        <div>
                          <div className="font-bold text-slate-800">Syarat Pembayaran:</div>
                          <div>{payload.doc.paymentTerms}</div>
                        </div>
                      )}
                    {payload.doc.notes && (
                      <div>
                        <div className="font-bold text-slate-800">Catatan:</div>
                        <div className="whitespace-pre-line">{payload.doc.notes}</div>
                      </div>
                    )}
                  </div>
                  <div className="w-full max-w-xs space-y-1.5 rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 text-xs">
                    {showCostCols && (
                      <div className="flex justify-between text-slate-500">
                        <span>Total HPP (Internal)</span>
                        <span className="tabular-nums">{formatRupiah(totals.costSubtotal)}</span>
                      </div>
                    )}
                    <div className="flex justify-between text-slate-700">
                      <span>Subtotal</span>
                      <span className="tabular-nums font-medium">{formatRupiah(totals.sellSubtotal)}</span>
                    </div>
                    {totals.discountAmount > 0 && (
                      <div className="flex justify-between text-rose-700">
                        <span>Diskon</span>
                        <span className="tabular-nums">-{formatRupiah(totals.discountAmount)}</span>
                      </div>
                    )}
                    <div className="flex justify-between text-slate-700">
                      <span>DPP</span>
                      <span className="tabular-nums font-medium">{formatRupiah(totals.dpp)}</span>
                    </div>
                    <div className="flex justify-between text-slate-700">
                      <span>PPN ({totals.ppnPercent}%)</span>
                      <span className="tabular-nums font-medium">{formatRupiah(totals.ppnAmount)}</span>
                    </div>
                    <div className="flex justify-between border-t border-slate-300 pt-2 text-sm font-extrabold text-[#163A6C]">
                      <span>TOTAL</span>
                      <span className="tabular-nums">{formatRupiah(totals.grandTotal)}</span>
                    </div>
                    {showCostCols && (
                      <div className="flex justify-between border-t border-dashed border-slate-300 pt-1.5 text-[11px] font-semibold text-emerald-700">
                        <span>Est. Laba ({totals.estimatedMarginPercent.toFixed(1)}%)</span>
                        <span className="tabular-nums">{formatRupiah(totals.estimatedGrossProfit)}</span>
                      </div>
                    )}
                  </div>
                </div>
              </>
            );
          })()}

          {/* Invoice detail */}
          {payload.kind === 'invoice' && (
            <>
              <div className="mt-5 overflow-hidden rounded-lg border border-slate-200">
                <table className="w-full border-collapse text-left text-xs">
                  <thead className="bg-[#163A6C] text-white">
                    <tr>
                      <th className="px-4 py-2.5 font-semibold">Deskripsi Tagihan</th>
                      <th className="w-28 px-4 py-2.5 text-center font-semibold">Porsi</th>
                      <th className="w-40 px-4 py-2.5 text-right font-semibold">Nominal</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr className="border-b border-slate-200">
                      <td className="px-4 py-4">
                        <div className="text-sm font-bold text-slate-900">
                          Pembayaran {payload.doc.type} — {payload.doc.title}
                        </div>
                        <div className="mt-1 text-xs text-slate-500">
                          Berdasarkan PO / Kontrak Pelanggan No. {payload.doc.poNumber}
                        </div>
                      </td>
                      <td className="px-4 py-4 text-center tabular-nums font-semibold">
                        {payload.doc.percentOfContract}%
                      </td>
                      <td className="px-4 py-4 text-right tabular-nums text-sm font-bold text-slate-900">
                        {formatRupiah(payload.doc.amount)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                <div className="max-w-md space-y-2 text-xs">
                  {payload.doc.bankInfo && (
                    <div className="rounded-lg border border-sky-200 bg-sky-50/70 p-3">
                      <div className="font-bold text-[#163A6C]">Informasi Pembayaran / Rekening</div>
                      <div className="mt-1 whitespace-pre-line text-slate-700">{payload.doc.bankInfo}</div>
                    </div>
                  )}
                  {payload.doc.notes && (
                    <div className="text-slate-600">
                      <span className="font-bold text-slate-800">Catatan:</span> {payload.doc.notes}
                    </div>
                  )}
                  {payload.doc.status === 'Lunas' && payload.doc.paidDate && (
                    <div className="inline-block rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-1.5 text-xs font-extrabold uppercase tracking-wider text-emerald-800">
                      LUNAS — {formatDisplayDateID(payload.doc.paidDate)}
                    </div>
                  )}
                </div>
                <div className="w-full max-w-xs space-y-1.5 rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 text-xs">
                  <div className="flex justify-between text-slate-700">
                    <span>DPP Tagihan</span>
                    <span className="tabular-nums font-medium">{formatRupiah(payload.doc.amount)}</span>
                  </div>
                  <div className="flex justify-between text-slate-700">
                    <span>PPN ({payload.doc.ppnPercent}%)</span>
                    <span className="tabular-nums font-medium">{formatRupiah(payload.doc.ppnAmount)}</span>
                  </div>
                  <div className="flex justify-between border-t border-slate-300 pt-2 text-sm font-extrabold text-[#163A6C]">
                    <span>TOTAL TAGIHAN</span>
                    <span className="tabular-nums">{formatRupiah(payload.doc.totalAmount)}</span>
                  </div>
                </div>
              </div>
            </>
          )}

          {/* Signature */}
          <div className="mt-10 flex justify-end">
            <div className="w-56 text-center text-xs">
              <div className="text-slate-600">Hormat kami,</div>
              <div className="font-semibold text-slate-800">{company.name}</div>
              <div className="my-2 flex h-20 items-center justify-center">
                {(payload.kind === 'quotation' || payload.kind === 'invoice') &&
                payload.doc.signatureDataUrl ? (
                  <img
                    src={payload.doc.signatureDataUrl}
                    alt="Tanda tangan"
                    className="max-h-20 object-contain"
                  />
                ) : (
                  <div className="h-16" />
                )}
              </div>
              <div className="border-t border-slate-400 pt-1 font-bold text-slate-900">
                {(payload.kind === 'quotation' || payload.kind === 'invoice') &&
                payload.doc.signerName
                  ? payload.doc.signerName
                  : company.directorName || '________________________'}
              </div>
              <div className="text-[11px] text-slate-500">
                {payload.kind === 'quotation' && payload.doc.signerTitle
                  ? payload.doc.signerTitle
                  : company.directorTitle || ''}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
