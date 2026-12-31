import React from 'react';
import { CheckCircle2, Paperclip, Pencil, Printer, Send, Trash2 } from 'lucide-react';
import { ProjectInvoiceRecord } from '../../../types';
import { formatDisplayDateID } from '../../../utils/date';
import { formatProjectInvoiceMessage } from '../../../utils/messaging';
import { formatRupiah } from '../../../utils/payroll';
import { INVOICE_STATUS_STYLE } from '../../../utils/sales';
import { QuickMessagePayload } from '../../../components/QuickMessageModal';
import { SalesPrintPayload } from '../../../components/SalesDocumentPrintModal';
import { EffectiveProjectInvoice } from '../salesViewTypes';

interface SalesInvoiceTabProps {
  companyName: string;
  todayISO: string;
  invoices: EffectiveProjectInvoice[];
  canEdit: boolean;
  canDelete: boolean;
  confirmDeleteId: string | null;
  onSetConfirmDeleteId: (id: string | null) => void;
  onUpdateInvoice: (id: string, patch: Partial<ProjectInvoiceRecord>) => void;
  onDeleteInvoice: (id: string) => void;
  onOpenEditInvoice: (inv: ProjectInvoiceRecord) => void;
  onSendMessage: (payload: QuickMessagePayload) => void;
  onPrint: (payload: SalesPrintPayload) => void;
}

export const SalesInvoiceTab: React.FC<SalesInvoiceTabProps> = ({
  companyName,
  todayISO,
  invoices,
  canEdit,
  canDelete,
  confirmDeleteId,
  onSetConfirmDeleteId,
  onUpdateInvoice,
  onDeleteInvoice,
  onOpenEditInvoice,
  onSendMessage,
  onPrint,
}) => {
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-left text-xs">
        <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
          <tr>
            <th className="px-4 py-2.5">No. Invoice</th>
            <th className="px-4 py-2.5">Pelanggan & PO</th>
            <th className="px-3 py-2.5 text-center">Jenis</th>
            <th className="px-3 py-2.5">Jatuh Tempo</th>
            <th className="px-3 py-2.5 text-right">Total Tagihan</th>
            <th className="px-3 py-2.5 text-center">Status</th>
            <th className="px-4 py-2.5 text-right">Aksi</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {invoices.map((inv) => (
            <tr key={inv.id} className="hover:bg-slate-50/70">
              <td className="px-4 py-3 font-mono text-[11px] font-semibold text-[#163A6C]">
                {inv.invoiceNumber}
                <div className="mt-0.5 font-sans font-normal text-slate-400">
                  {formatDisplayDateID(inv.issueDate)}
                </div>
              </td>
              <td className="px-4 py-3">
                <div className="font-semibold text-slate-900">{inv.customerName}</div>
                <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                  <span>
                    PO {inv.poNumber} • {inv.title}
                  </span>
                  {inv.paymentProofDataUrl && inv.paymentProofName && (
                    <a
                      href={inv.paymentProofDataUrl}
                      download={inv.paymentProofName}
                      className="inline-flex items-center gap-1 rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 hover:bg-emerald-100"
                      title={`Unduh ${inv.paymentProofName}`}
                    >
                      <Paperclip className="h-2.5 w-2.5" />
                      Bukti Bayar
                    </a>
                  )}
                </div>
              </td>
              <td className="px-3 py-3 text-center">
                <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-700">
                  {inv.type} ({inv.percentOfContract}%)
                </span>
              </td>
              <td className="px-3 py-3 text-slate-600">
                <div
                  className={
                    inv.effectiveStatus === 'Jatuh Tempo'
                      ? 'font-semibold text-rose-700'
                      : ''
                  }
                >
                  {formatDisplayDateID(inv.dueDate)}
                </div>
                {inv.paidDate && (
                  <div className="text-[10px] text-emerald-700">
                    Lunas: {formatDisplayDateID(inv.paidDate)}
                  </div>
                )}
              </td>
              <td className="px-3 py-3 text-right tabular-nums font-bold text-slate-900">
                {formatRupiah(inv.totalAmount)}
              </td>
              <td className="px-3 py-3 text-center">
                <span
                  className={`inline-block rounded-md border px-2 py-0.5 text-[10px] font-semibold ${INVOICE_STATUS_STYLE[inv.effectiveStatus]}`}
                >
                  {inv.effectiveStatus}
                </span>
              </td>
              <td className="px-4 py-3">
                <div className="flex items-center justify-end gap-1">
                  {canEdit && inv.effectiveStatus !== 'Lunas' && (
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateInvoice(inv.id, {
                          status: 'Lunas',
                          paidDate: todayISO,
                        })
                      }
                      className="inline-flex items-center gap-1 rounded-md border border-emerald-300 bg-emerald-50 px-2 py-1 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-600 hover:text-white"
                      title="Tandai Lunas"
                    >
                      <CheckCircle2 className="h-3 w-3" />
                      Lunas
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      const msg = formatProjectInvoiceMessage(companyName, inv);
                      onSendMessage({
                        title: `Kirim Invoice ${inv.invoiceNumber}`,
                        recipientName: inv.customerPic || inv.customerName,
                        phone: inv.customerPhone,
                        subject: msg.subject,
                        body: msg.body,
                      });
                    }}
                    className="rounded-md p-1.5 text-slate-500 hover:bg-sky-50 hover:text-sky-700"
                    title="Kirim pengingat via WA / Email / Telegram"
                  >
                    <Send className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onPrint({ kind: 'invoice', doc: inv })}
                    className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                    title="Cetak / PDF"
                  >
                    <Printer className="h-3.5 w-3.5" />
                  </button>
                  {canEdit && (
                    <button
                      type="button"
                      onClick={() => onOpenEditInvoice(inv)}
                      className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-[#163A6C]"
                      title="Edit Invoice"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                  )}
                  {canDelete && (
                    confirmDeleteId === inv.id ? (
                      <button
                        type="button"
                        onClick={() => {
                          onDeleteInvoice(inv.id);
                          onSetConfirmDeleteId(null);
                        }}
                        className="rounded-md bg-rose-600 px-2 py-1 text-[10px] font-bold text-white"
                      >
                        Hapus?
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onSetConfirmDeleteId(inv.id)}
                        className="rounded-md p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        title="Hapus Invoice"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )
                  )}
                </div>
              </td>
            </tr>
          ))}
          {invoices.length === 0 && (
            <tr>
              <td colSpan={7} className="px-4 py-12 text-center text-slate-400">
                Belum ada Invoice. Buat dari tab <strong>PO Pelanggan</strong> atau klik <strong>Buat Invoice</strong>.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
};
