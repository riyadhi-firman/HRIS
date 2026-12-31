import React from 'react';
import { ArrowRight, Download, Pencil, Printer, Trash2 } from 'lucide-react';
import { BoqRecord } from '../../../types';
import { formatDisplayDateID } from '../../../utils/date';
import { formatRupiah } from '../../../utils/payroll';
import { BOQ_STATUS_STYLE, computeBoqTotals, exportBoqToExcel } from '../../../utils/sales';
import { SalesPrintPayload } from '../../../components/SalesDocumentPrintModal';

interface SalesBoqTabProps {
  boqs: BoqRecord[];
  canCreate: boolean;
  canEdit: boolean;
  canDelete: boolean;
  canExport: boolean;
  confirmDeleteId: string | null;
  onSetConfirmDeleteId: (id: string | null) => void;
  onConvertBoqToQuotation: (boq: BoqRecord) => void;
  onPrint: (payload: SalesPrintPayload) => void;
  onEditBoq: (boq: BoqRecord) => void;
  onDeleteBoq: (id: string) => void;
}

export const SalesBoqTab: React.FC<SalesBoqTabProps> = ({
  boqs,
  canCreate,
  canEdit,
  canDelete,
  canExport,
  confirmDeleteId,
  onSetConfirmDeleteId,
  onConvertBoqToQuotation,
  onPrint,
  onEditBoq,
  onDeleteBoq,
}) => {
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-left text-xs">
        <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
          <tr>
            <th className="px-4 py-2.5">No. BoQ</th>
            <th className="px-4 py-2.5">Proyek & Pelanggan</th>
            <th className="px-3 py-2.5 text-center">Item</th>
            <th className="px-3 py-2.5 text-right">Total HPP</th>
            <th className="px-3 py-2.5 text-right">Grand Total</th>
            <th className="px-3 py-2.5 text-right">Margin</th>
            <th className="px-3 py-2.5 text-center">Status</th>
            <th className="px-4 py-2.5 text-right">Aksi</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {boqs.map((boq) => {
            const t = computeBoqTotals(boq.lines, boq.discountAmount, boq.ppnPercent);
            return (
              <tr key={boq.id} className="hover:bg-slate-50/70">
                <td className="px-4 py-3 font-mono text-[11px] font-semibold text-[#163A6C]">
                  {boq.boqNumber}
                  <div className="mt-0.5 font-sans font-normal text-slate-400">
                    {formatDisplayDateID(boq.createdDate)}
                  </div>
                </td>
                <td className="px-4 py-3">
                  <div className="font-semibold text-slate-900">{boq.title}</div>
                  <div className="text-[11px] text-slate-500">{boq.customerName}</div>
                </td>
                <td className="px-3 py-3 text-center tabular-nums text-slate-600">
                  {boq.lines.length}
                </td>
                <td className="px-3 py-3 text-right tabular-nums text-slate-600">
                  {formatRupiah(t.costSubtotal)}
                </td>
                <td className="px-3 py-3 text-right tabular-nums font-bold text-slate-900">
                  {formatRupiah(t.grandTotal)}
                </td>
                <td className="px-3 py-3 text-right tabular-nums font-semibold text-emerald-700">
                  {t.estimatedMarginPercent.toFixed(1)}%
                </td>
                <td className="px-3 py-3 text-center">
                  <span
                    className={`inline-block rounded-md border px-2 py-0.5 text-[10px] font-semibold ${BOQ_STATUS_STYLE[boq.status]}`}
                  >
                    {boq.status}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center justify-end gap-1">
                    {canCreate && (
                      <button
                        type="button"
                        onClick={() => onConvertBoqToQuotation(boq)}
                        className="inline-flex items-center gap-1 rounded-md border border-[#163A6C]/30 bg-[#163A6C]/5 px-2 py-1 text-[11px] font-semibold text-[#163A6C] hover:bg-[#163A6C] hover:text-white"
                        title="Buat Penawaran dari BoQ"
                      >
                        Penawaran
                        <ArrowRight className="h-3 w-3" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onPrint({ kind: 'boq', doc: boq })}
                      className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                      title="Cetak / PDF"
                    >
                      <Printer className="h-3.5 w-3.5" />
                    </button>
                    {canExport && (
                      <button
                        type="button"
                        onClick={() => exportBoqToExcel(boq)}
                        className="rounded-md p-1.5 text-slate-500 hover:bg-emerald-50 hover:text-emerald-700"
                        title="Export Excel (.xlsx)"
                      >
                        <Download className="h-3.5 w-3.5" />
                      </button>
                    )}
                    {canEdit && (
                      <button
                        type="button"
                        onClick={() => onEditBoq(boq)}
                        className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-[#163A6C]"
                        title="Edit BoQ"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                    )}
                    {canDelete && (
                      confirmDeleteId === boq.id ? (
                        <button
                          type="button"
                          onClick={() => {
                            onDeleteBoq(boq.id);
                            onSetConfirmDeleteId(null);
                          }}
                          className="rounded-md bg-rose-600 px-2 py-1 text-[10px] font-bold text-white"
                        >
                          Hapus?
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onSetConfirmDeleteId(boq.id)}
                          className="rounded-md p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                          title="Hapus BoQ"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )
                    )}
                  </div>
                </td>
              </tr>
            );
          })}
          {boqs.length === 0 && (
            <tr>
              <td colSpan={8} className="px-4 py-12 text-center text-slate-400">
                Belum ada dokumen BoQ. Klik <strong>Buat BoQ</strong> untuk menyusun estimasi perangkat, kabel, dan jasa instalasi.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
};
