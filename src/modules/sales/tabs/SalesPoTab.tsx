import React from 'react';
import { Briefcase, Paperclip, Pencil, Printer, Receipt, Trash2 } from 'lucide-react';
import { CustomerPoRecord, CustomerPoStatus } from '../../../types';
import { formatDisplayDateID } from '../../../utils/date';
import { formatRupiah } from '../../../utils/payroll';
import { CUSTOMER_PO_STATUS_STYLE } from '../../../utils/sales';
import { SalesPrintPayload } from '../../../components/SalesDocumentPrintModal';

interface SalesPoTabProps {
  customerPos: CustomerPoRecord[];
  canCreate: boolean;
  canEdit: boolean;
  canDelete: boolean;
  confirmDeleteId: string | null;
  onSetConfirmDeleteId: (id: string | null) => void;
  onUpdateCustomerPo: (id: string, patch: Partial<CustomerPoRecord>) => void;
  onDeleteCustomerPo: (id: string) => void;
  onOpenTaskFromPo: (po: CustomerPoRecord) => void;
  onOpenCreateInvoiceForPo: (po: CustomerPoRecord) => void;
  onOpenEditPo: (po: CustomerPoRecord) => void;
  onNavigateToTasks?: () => void;
  onPrint: (payload: SalesPrintPayload) => void;
}

export const SalesPoTab: React.FC<SalesPoTabProps> = ({
  customerPos,
  canCreate,
  canEdit,
  canDelete,
  confirmDeleteId,
  onSetConfirmDeleteId,
  onUpdateCustomerPo,
  onDeleteCustomerPo,
  onOpenTaskFromPo,
  onOpenCreateInvoiceForPo,
  onOpenEditPo,
  onNavigateToTasks,
  onPrint,
}) => {
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-left text-xs">
        <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
          <tr>
            <th className="px-4 py-2.5">No. PO Pelanggan</th>
            <th className="px-4 py-2.5">Proyek & Pelanggan</th>
            <th className="px-3 py-2.5 text-center">SPK / Jadwal</th>
            <th className="px-3 py-2.5 text-right">Nilai Kontrak</th>
            <th className="px-3 py-2.5 text-center">Status</th>
            <th className="px-4 py-2.5 text-right">Aksi</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {customerPos.map((po) => {
            const linkedCount = po.linkedTaskIds.length;
            return (
              <tr key={po.id} className="hover:bg-slate-50/70">
                <td className="px-4 py-3 font-mono text-[11px] font-semibold text-[#163A6C]">
                  {po.poNumber}
                  <div className="mt-0.5 font-sans font-normal text-slate-400">
                    {formatDisplayDateID(po.poDate)}
                    {po.quotationNumber ? ` • ${po.quotationNumber}` : ''}
                  </div>
                </td>
                <td className="px-4 py-3">
                  <div className="font-semibold text-slate-900">{po.title}</div>
                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                    <span>{po.customerName}</span>
                    {po.attachmentDataUrl && po.attachmentName && (
                      <a
                        href={po.attachmentDataUrl}
                        download={po.attachmentName}
                        className="inline-flex items-center gap-1 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-[#163A6C] hover:bg-slate-200"
                        title={`Unduh ${po.attachmentName}`}
                      >
                        <Paperclip className="h-2.5 w-2.5" />
                        PDF PO
                      </a>
                    )}
                  </div>
                </td>
                <td className="px-3 py-3 text-center">
                  {linkedCount > 0 ? (
                    <button
                      type="button"
                      onClick={() => onNavigateToTasks?.()}
                      className="inline-flex items-center gap-1 rounded-md border border-sky-200 bg-sky-50 px-2 py-0.5 text-[10px] font-semibold text-sky-800 hover:bg-sky-100"
                      title="Lihat di Jadwal Pekerjaan"
                    >
                      <Briefcase className="h-3 w-3" />
                      {linkedCount} SPK
                    </button>
                  ) : (
                    <span className="text-[11px] text-slate-400">—</span>
                  )}
                </td>
                <td className="px-3 py-3 text-right tabular-nums font-bold text-slate-900">
                  {formatRupiah(po.grandTotal)}
                </td>
                <td className="px-3 py-3 text-center">
                  {canEdit ? (
                    <select
                      value={po.status}
                      onChange={(e) =>
                        onUpdateCustomerPo(po.id, {
                          status: e.target.value as CustomerPoStatus,
                        })
                      }
                      className={`rounded-md border px-2 py-0.5 text-[10px] font-semibold outline-none ${CUSTOMER_PO_STATUS_STYLE[po.status]}`}
                    >
                      {(['Aktif', 'Berjalan', 'Selesai', 'Dibatalkan'] as CustomerPoStatus[]).map(
                        (st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ),
                      )}
                    </select>
                  ) : (
                    <span
                      className={`inline-block rounded-md border px-2 py-0.5 text-[10px] font-semibold ${CUSTOMER_PO_STATUS_STYLE[po.status]}`}
                    >
                      {po.status}
                    </span>
                  )}
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center justify-end gap-1">
                    {canCreate && po.status !== 'Dibatalkan' && (
                      <>
                        <button
                          type="button"
                          onClick={() => onOpenTaskFromPo(po)}
                          className="inline-flex items-center gap-1 rounded-md border border-[#163A6C]/30 bg-[#163A6C]/5 px-2 py-1 text-[11px] font-semibold text-[#163A6C] hover:bg-[#163A6C] hover:text-white"
                          title="Turunkan ke Jadwal Pekerjaan / SPK & Antrian Gudang"
                        >
                          <Briefcase className="h-3 w-3" />
                          SPK
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenCreateInvoiceForPo(po)}
                          className="inline-flex items-center gap-1 rounded-md border border-emerald-300 bg-emerald-50 px-2 py-1 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-600 hover:text-white"
                          title="Buat Invoice Termin"
                        >
                          <Receipt className="h-3 w-3" />
                          Invoice
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() => onPrint({ kind: 'po', doc: po })}
                      className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                      title="Cetak / PDF"
                    >
                      <Printer className="h-3.5 w-3.5" />
                    </button>
                    {canEdit && (
                      <button
                        type="button"
                        onClick={() => onOpenEditPo(po)}
                        className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-[#163A6C]"
                        title="Edit PO"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                    )}
                    {canDelete && (
                      confirmDeleteId === po.id ? (
                        <button
                          type="button"
                          onClick={() => {
                            onDeleteCustomerPo(po.id);
                            onSetConfirmDeleteId(null);
                          }}
                          className="rounded-md bg-rose-600 px-2 py-1 text-[10px] font-bold text-white"
                        >
                          Hapus?
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onSetConfirmDeleteId(po.id)}
                          className="rounded-md p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                          title="Hapus PO"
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
          {customerPos.length === 0 && (
            <tr>
              <td colSpan={6} className="px-4 py-12 text-center text-slate-400">
                Belum ada PO Pelanggan tercatat. Konversi dari tab <strong>Penawaran</strong> atau klik <strong>Catat PO Pelanggan</strong>.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
};
