import React from 'react';
import { ArrowRight, Pencil, Printer, Send, ShieldCheck, Trash2 } from 'lucide-react';
import {
  ApprovalWorkflowConfig,
  CustomerPoRecord,
  QuotationRecord,
  QuotationStatus,
} from '../../../types';
import { formatDisplayDateID } from '../../../utils/date';
import { formatQuotationMessage } from '../../../utils/messaging';
import { formatRupiah } from '../../../utils/payroll';
import {
  computeBoqTotals,
  formatShortRupiah,
  QUOTATION_STATUS_STYLE,
} from '../../../utils/sales';
import { QuickMessagePayload } from '../../../components/QuickMessageModal';
import { SalesPrintPayload } from '../../../components/SalesDocumentPrintModal';

interface SalesQuotationTabProps {
  companyName: string;
  quotations: QuotationRecord[];
  customerPos: CustomerPoRecord[];
  quotationWorkflow: ApprovalWorkflowConfig;
  canCreate: boolean;
  canEdit: boolean;
  canDelete: boolean;
  confirmDeleteId: string | null;
  onSetConfirmDeleteId: (id: string | null) => void;
  onUpdateQuotation: (id: string, patch: Partial<QuotationRecord>) => void;
  onDeleteQuotation: (id: string) => void;
  onSubmitQuotationApproval: (quo: QuotationRecord) => void;
  onOpenConvertToPo: (quo: QuotationRecord) => void;
  onOpenEditQuotation: (quo: QuotationRecord) => void;
  onSendMessage: (payload: QuickMessagePayload) => void;
  onPrint: (payload: SalesPrintPayload) => void;
}

export const SalesQuotationTab: React.FC<SalesQuotationTabProps> = ({
  companyName,
  quotations,
  customerPos,
  quotationWorkflow,
  canCreate,
  canEdit,
  canDelete,
  confirmDeleteId,
  onSetConfirmDeleteId,
  onUpdateQuotation,
  onDeleteQuotation,
  onSubmitQuotationApproval,
  onOpenConvertToPo,
  onOpenEditQuotation,
  onSendMessage,
  onPrint,
}) => {
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-left text-xs">
        <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
          <tr>
            <th className="px-4 py-2.5">No. Penawaran</th>
            <th className="px-4 py-2.5">Proyek & Pelanggan</th>
            <th className="px-3 py-2.5">Berlaku s/d</th>
            <th className="px-3 py-2.5 text-right">Total (incl. PPN)</th>
            <th className="px-3 py-2.5 text-center">Status</th>
            <th className="px-4 py-2.5 text-right">Aksi</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {quotations.map((quo) => {
            const t = computeBoqTotals(quo.lines, quo.discountAmount, quo.ppnPercent);
            const alreadyPo = customerPos.some((p) => p.quotationId === quo.id);
            const minAmt = quotationWorkflow.minAmount ?? 10_000_000;
            const requiresApproval =
              quotationWorkflow.enabled && t.grandTotal >= minAmt;
            const approvalState = quo.approvalStatus ?? (requiresApproval ? undefined : 'Tidak Perlu');
            const blockedByApproval =
              requiresApproval && approvalState !== 'Disetujui';
            return (
              <tr key={quo.id} className="hover:bg-slate-50/70">
                <td className="px-4 py-3 font-mono text-[11px] font-semibold text-[#163A6C]">
                  {quo.quotationNumber}
                  <div className="mt-0.5 font-sans font-normal text-slate-400">
                    Ref: {quo.boqNumber}
                  </div>
                </td>
                <td className="px-4 py-3">
                  <div className="font-semibold text-slate-900">{quo.title}</div>
                  <div className="text-[11px] text-slate-500">
                    {quo.customerName}
                    {quo.customerPic ? ` • PIC: ${quo.customerPic}` : ''}
                  </div>
                  {requiresApproval && (
                    <div className="mt-1">
                      <span
                        className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-semibold ${
                          approvalState === 'Disetujui'
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                            : approvalState === 'Ditolak'
                              ? 'border-rose-200 bg-rose-50 text-rose-700'
                              : approvalState === 'Menunggu'
                                ? 'border-amber-200 bg-amber-50 text-amber-800'
                                : 'border-blue-200 bg-blue-50 text-[#163A6C]'
                        }`}
                      >
                        <ShieldCheck className="h-3 w-3" />
                        {approvalState === 'Disetujui'
                          ? 'Approval Disetujui'
                          : approvalState === 'Ditolak'
                            ? `Approval Ditolak${quo.rejectionReason ? `: ${quo.rejectionReason}` : ''}`
                            : approvalState === 'Menunggu'
                              ? `Menunggu Approval${quo.currentApprovalLevel ? ` Tahap ${quo.currentApprovalLevel}` : ''}`
                              : `Perlu Approval (≥ ${formatShortRupiah(minAmt)})`}
                      </span>
                    </div>
                  )}
                </td>
                <td className="px-3 py-3 text-slate-600">
                  {formatDisplayDateID(quo.validUntil)}
                </td>
                <td className="px-3 py-3 text-right tabular-nums font-bold text-slate-900">
                  {formatRupiah(t.grandTotal)}
                </td>
                <td className="px-3 py-3 text-center">
                  {canEdit ? (
                    <select
                      value={quo.status}
                      onChange={(e) =>
                        onUpdateQuotation(quo.id, {
                          status: e.target.value as QuotationStatus,
                        })
                      }
                      className={`rounded-md border px-2 py-0.5 text-[10px] font-semibold outline-none ${QUOTATION_STATUS_STYLE[quo.status]}`}
                    >
                      {(['Draft', 'Terkirim', 'Negosiasi', 'Deal', 'Ditolak'] as QuotationStatus[]).map(
                        (st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ),
                      )}
                    </select>
                  ) : (
                    <span
                      className={`inline-block rounded-md border px-2 py-0.5 text-[10px] font-semibold ${QUOTATION_STATUS_STYLE[quo.status]}`}
                    >
                      {quo.status}
                    </span>
                  )}
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center justify-end gap-1">
                    {canCreate &&
                      !alreadyPo &&
                      quo.status !== 'Ditolak' &&
                      requiresApproval &&
                      approvalState !== 'Menunggu' &&
                      approvalState !== 'Disetujui' && (
                        <button
                          type="button"
                          onClick={() => onSubmitQuotationApproval(quo)}
                          className="inline-flex items-center gap-1 rounded-md border border-blue-300 bg-blue-50 px-2 py-1 text-[11px] font-semibold text-[#163A6C] hover:bg-[#163A6C] hover:text-white"
                          title="Ajukan ke Pusat Persetujuan Berjenjang"
                        >
                          <ShieldCheck className="h-3 w-3" />
                          Ajukan
                        </button>
                      )}
                    {canCreate && !alreadyPo && quo.status !== 'Ditolak' && (
                      <button
                        type="button"
                        disabled={blockedByApproval}
                        onClick={() => onOpenConvertToPo(quo)}
                        className="inline-flex items-center gap-1 rounded-md border border-emerald-300 bg-emerald-50 px-2 py-1 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-600 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
                        title={
                          blockedByApproval
                            ? 'Menunggu persetujuan di Pusat Persetujuan sebelum menjadi PO'
                            : 'Catat PO Pelanggan'
                        }
                      >
                        Catat PO
                        <ArrowRight className="h-3 w-3" />
                      </button>
                    )}
                    {alreadyPo && (
                      <span className="rounded-md bg-emerald-50 px-2 py-1 text-[10px] font-semibold text-emerald-700">
                        PO Tercatat
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        const msg = formatQuotationMessage(companyName, quo, t.grandTotal);
                        onSendMessage({
                          title: `Kirim Penawaran ${quo.quotationNumber}`,
                          recipientName: quo.customerPic || quo.customerName,
                          phone: quo.customerPhone,
                          subject: msg.subject,
                          body: msg.body,
                        });
                      }}
                      className="rounded-md p-1.5 text-slate-500 hover:bg-sky-50 hover:text-sky-700"
                      title="Kirim via WA / Email / Telegram"
                    >
                      <Send className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onPrint({ kind: 'quotation', doc: quo })}
                      className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                      title="Cetak / PDF"
                    >
                      <Printer className="h-3.5 w-3.5" />
                    </button>
                    {canEdit && (
                      <button
                        type="button"
                        onClick={() => onOpenEditQuotation(quo)}
                        className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-[#163A6C]"
                        title="Edit Termin & Tanda Tangan"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                    )}
                    {canDelete && (
                      confirmDeleteId === quo.id ? (
                        <button
                          type="button"
                          onClick={() => {
                            onDeleteQuotation(quo.id);
                            onSetConfirmDeleteId(null);
                          }}
                          className="rounded-md bg-rose-600 px-2 py-1 text-[10px] font-bold text-white"
                        >
                          Hapus?
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onSetConfirmDeleteId(quo.id)}
                          className="rounded-md p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                          title="Hapus Penawaran"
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
          {quotations.length === 0 && (
            <tr>
              <td colSpan={6} className="px-4 py-12 text-center text-slate-400">
                Belum ada Penawaran Harga. Buat dari tab <strong>BoQ</strong> lalu klik tombol <strong>Penawaran →</strong>.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
};
