import {
  AppState,
  BoqLineItem,
  BoqRecord,
  CustomerPoRecord,
  CustomerPoStatus,
  ProjectInvoiceRecord,
  ProjectInvoiceStatus,
  ProjectInvoiceType,
  QuotationRecord,
  TaskToolRequest,
  WorkTask,
  WorkTaskPriority,
} from '../../types';
import { formatDisplayDateID } from '../../utils/date';
import {
  addDaysISO,
  computeBoqTotals,
  generateBoqNumber,
  generateCustomerPoInternalRef,
  generateInvoiceNumber,
  generateQuotationNumber,
} from '../../utils/sales';
import {
  buildTaskToolRequestLines,
  generateTaskToolRequestNumber,
} from '../../utils/taskToolRequest';
import { notifyTelegramEvent } from '../../utils/telegram';
import { ModuleActionDeps } from '../shared/types';

export interface UseSalesActionsDeps extends ModuleActionDeps {
  getCurrentActorName: (prev?: AppState) => string;
}

export function useSalesActions({
  state,
  setState,
  appendAudit,
  getCurrentActorName,
}: UseSalesActionsDeps) {
  const handleAddBoq = (
    payload: Omit<BoqRecord, 'id' | 'boqNumber' | 'createdAt' | 'createdBy'>,
  ) => {
    const id = `boq-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const now = new Date().toISOString();
    setState((prev) => {
      const existing = prev.boqRecords ?? [];
      const boqNumber = generateBoqNumber(existing, payload.createdDate);
      const record: BoqRecord = {
        ...payload,
        id,
        boqNumber,
        createdBy: getCurrentActorName(prev),
        createdAt: now,
      };
      return {
        ...prev,
        boqRecords: [record, ...existing],
        auditLogs: appendAudit(
          prev,
          'Penjualan',
          'Tambah BoQ',
          `${boqNumber} — ${record.title} (${record.customerName})`,
        ),
      };
    });
  };

  const handleUpdateBoq = (id: string, patch: Partial<BoqRecord>) => {
    const now = new Date().toISOString();
    setState((prev) => {
      const list = prev.boqRecords ?? [];
      const target = list.find((b) => b.id === id);
      if (!target) return prev;
      return {
        ...prev,
        boqRecords: list.map((b) => (b.id === id ? { ...b, ...patch, updatedAt: now } : b)),
        auditLogs: appendAudit(
          prev,
          'Penjualan',
          'Ubah BoQ',
          `${target.boqNumber} — ${patch.title ?? target.title}`,
        ),
      };
    });
  };

  const handleDeleteBoq = (id: string) => {
    setState((prev) => {
      const list = prev.boqRecords ?? [];
      const target = list.find((b) => b.id === id);
      if (!target) return prev;
      return {
        ...prev,
        boqRecords: list.filter((b) => b.id !== id),
        auditLogs: appendAudit(
          prev,
          'Penjualan',
          'Hapus BoQ',
          `${target.boqNumber} — ${target.title}`,
        ),
      };
    });
  };

  const handleConvertBoqToQuotation = (boqId: string) => {
    const now = new Date().toISOString();
    const issueDate = now.slice(0, 10);
    setState((prev) => {
      const boqs = prev.boqRecords ?? [];
      const boq = boqs.find((b) => b.id === boqId);
      if (!boq) return prev;
      const existingQuos = prev.quotations ?? [];
      const quotationNumber = generateQuotationNumber(existingQuos, issueDate);
      const quo: QuotationRecord = {
        id: `quo-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        quotationNumber,
        boqId: boq.id,
        boqNumber: boq.boqNumber,
        title: boq.title,
        customerId: boq.customerId,
        customerName: boq.customerName,
        customerPic: boq.customerPic,
        customerAddress: boq.customerAddress,
        customerPhone: boq.customerPhone,
        customerMapsUrl: boq.customerMapsUrl,
        issueDate,
        validUntil: addDaysISO(issueDate, 14),
        status: 'Draft',
        lines: boq.lines.map((l) => ({ ...l })),
        marginPercent: boq.marginPercent,
        discountAmount: boq.discountAmount,
        ppnPercent: boq.ppnPercent,
        paymentTerms: 'DP 50% saat PO terbit, Pelunasan 50% setelah BAST',
        notes: boq.notes,
        createdBy: getCurrentActorName(prev),
        createdAt: now,
      };
      return {
        ...prev,
        boqRecords: boqs.map((b) =>
          b.id === boq.id ? { ...b, status: 'Dikonversi', updatedAt: now } : b,
        ),
        quotations: [quo, ...existingQuos],
        auditLogs: appendAudit(
          prev,
          'Penjualan',
          'Konversi BoQ ke Penawaran',
          `${boq.boqNumber} → ${quotationNumber} (${boq.customerName})`,
        ),
      };
    });
  };

  const handleUpdateQuotation = (id: string, patch: Partial<QuotationRecord>) => {
    const now = new Date().toISOString();
    setState((prev) => {
      const list = prev.quotations ?? [];
      const target = list.find((q) => q.id === id);
      if (!target) return prev;
      return {
        ...prev,
        quotations: list.map((q) => (q.id === id ? { ...q, ...patch, updatedAt: now } : q)),
        auditLogs: appendAudit(
          prev,
          'Penjualan',
          'Ubah Penawaran',
          `${target.quotationNumber} (${patch.status ?? target.status})`,
        ),
      };
    });
  };

  const handleDeleteQuotation = (id: string) => {
    setState((prev) => {
      const list = prev.quotations ?? [];
      const target = list.find((q) => q.id === id);
      if (!target) return prev;
      return {
        ...prev,
        quotations: list.filter((q) => q.id !== id),
        auditLogs: appendAudit(
          prev,
          'Penjualan',
          'Hapus Penawaran',
          `${target.quotationNumber} — ${target.title}`,
        ),
      };
    });
  };

  const handleConvertQuotationToPo = (
    quotationId: string,
    poNumber: string,
    poDate: string,
    targetDate?: string,
  ) => {
    const now = new Date().toISOString();
    setState((prev) => {
      const quos = prev.quotations ?? [];
      const quo = quos.find((q) => q.id === quotationId);
      if (!quo) return prev;
      const existingPos = prev.customerPos ?? [];
      const totals = computeBoqTotals(quo.lines, quo.discountAmount, quo.ppnPercent);
      const internalRef = generateCustomerPoInternalRef(existingPos, poDate);
      const po: CustomerPoRecord = {
        id: `cpo-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        poNumber,
        internalRef,
        quotationId: quo.id,
        quotationNumber: quo.quotationNumber,
        boqId: quo.boqId,
        boqNumber: quo.boqNumber,
        title: quo.title,
        customerId: quo.customerId,
        customerName: quo.customerName,
        customerPic: quo.customerPic,
        customerAddress: quo.customerAddress,
        customerPhone: quo.customerPhone,
        customerMapsUrl: quo.customerMapsUrl,
        poDate,
        targetDate,
        status: 'Aktif',
        subtotal: totals.sellSubtotal,
        discountAmount: totals.discountAmount,
        ppnPercent: totals.ppnPercent,
        ppnAmount: totals.ppnAmount,
        grandTotal: totals.grandTotal,
        estimatedCost: totals.costSubtotal,
        paymentTerms: quo.paymentTerms,
        lines: quo.lines.map((l) => ({ ...l })),
        linkedTaskIds: [],
        notes: quo.notes,
        createdBy: getCurrentActorName(prev),
        createdAt: now,
      };
      return {
        ...prev,
        quotations: quos.map((q) =>
          q.id === quo.id ? { ...q, status: 'Deal', updatedAt: now } : q,
        ),
        customerPos: [po, ...existingPos],
        auditLogs: appendAudit(
          prev,
          'Penjualan',
          'Catat PO Pelanggan',
          `${poNumber} dari ${quo.quotationNumber} (${quo.customerName})`,
        ),
      };
    });
  };

  const handleAddCustomerPo = (payload: {
    poNumber: string;
    title: string;
    customerId?: string;
    customerName: string;
    customerPic: string;
    customerAddress: string;
    customerPhone?: string;
    customerMapsUrl?: string;
    poDate: string;
    targetDate?: string;
    status: CustomerPoStatus;
    subtotal: number;
    discountAmount: number;
    ppnPercent: number;
    estimatedCost: number;
    paymentTerms: string;
    referenceDocNote?: string;
    attachmentName?: string;
    attachmentDataUrl?: string;
    attachmentType?: string;
    lines: BoqLineItem[];
    notes: string;
  }) => {
    const now = new Date().toISOString();
    setState((prev) => {
      const existingPos = prev.customerPos ?? [];
      const dpp = Math.max(0, payload.subtotal - payload.discountAmount);
      const ppnAmount = Math.round((dpp * payload.ppnPercent) / 100);
      const po: CustomerPoRecord = {
        ...payload,
        id: `cpo-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        internalRef: generateCustomerPoInternalRef(existingPos, payload.poDate),
        ppnAmount,
        grandTotal: dpp + ppnAmount,
        linkedTaskIds: [],
        createdBy: getCurrentActorName(prev),
        createdAt: now,
      };
      return {
        ...prev,
        customerPos: [po, ...existingPos],
        auditLogs: appendAudit(
          prev,
          'Penjualan',
          'Tambah PO Pelanggan',
          `${po.poNumber} — ${po.title} (${po.customerName})`,
        ),
      };
    });
  };

  const handleUpdateCustomerPo = (id: string, patch: Partial<CustomerPoRecord>) => {
    const now = new Date().toISOString();
    setState((prev) => {
      const list = prev.customerPos ?? [];
      const target = list.find((p) => p.id === id);
      if (!target) return prev;
      return {
        ...prev,
        customerPos: list.map((p) => (p.id === id ? { ...p, ...patch, updatedAt: now } : p)),
        auditLogs: appendAudit(
          prev,
          'Penjualan',
          'Ubah PO Pelanggan',
          `${target.poNumber} (${patch.status ?? target.status})`,
        ),
      };
    });
  };

  const handleDeleteCustomerPo = (id: string) => {
    setState((prev) => {
      const list = prev.customerPos ?? [];
      const target = list.find((p) => p.id === id);
      if (!target) return prev;
      return {
        ...prev,
        customerPos: list.filter((p) => p.id !== id),
        auditLogs: appendAudit(
          prev,
          'Penjualan',
          'Hapus PO Pelanggan',
          `${target.poNumber} — ${target.title}`,
        ),
      };
    });
  };

  const handleCreateTaskFromPo = (
    poId: string,
    payload: {
      date: string;
      title: string;
      divisionId: string;
      assigneeIds: string[];
      priority: WorkTaskPriority;
      toolsMaterials: string;
      notes: string;
    },
  ) => {
    const now = new Date().toISOString();
    const taskId = `task-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const hasTools = Boolean(payload.toolsMaterials.trim());
    let customerNameForTg = '';
    setState((prev) => {
      const pos = prev.customerPos ?? [];
      const po = pos.find((p) => p.id === poId);
      if (!po) return prev;
      customerNameForTg = po.customerName;
      const existingReqs = prev.taskToolRequests ?? [];
      const newReq: TaskToolRequest | null = hasTools
        ? {
            id: `ttr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            requestNumber: generateTaskToolRequestNumber(existingReqs, payload.date),
            taskId,
            taskTitle: payload.title,
            taskDate: payload.date,
            customerName: po.customerName,
            divisionId: payload.divisionId,
            assigneeIds: [...payload.assigneeIds],
            requestedBy: getCurrentActorName(prev),
            status: 'Diminta',
            items: buildTaskToolRequestLines(
              payload.toolsMaterials,
              prev.toolsMaterialsCatalog,
            ),
            note: payload.notes,
            createdAt: now,
          }
        : null;
      const newTask: WorkTask = {
        id: taskId,
        date: payload.date,
        category: 'Implementasi Proyek',
        title: payload.title,
        description: `Proyek PO Pelanggan ${po.poNumber}: ${po.title}`,
        customerName: po.customerName,
        customerPic: po.customerPic,
        customerAddress: po.customerAddress,
        customerMapsUrl: po.customerMapsUrl,
        customerService: '',
        divisionId: payload.divisionId,
        assigneeIds: [...payload.assigneeIds],
        toolsMaterials: payload.toolsMaterials,
        priority: payload.priority,
        status: 'Belum Mulai',
        notes: payload.notes,
        stockDeducted: {},
        customerPoId: po.id,
        createdAt: now,
      };
      return {
        ...prev,
        workTasks: [...prev.workTasks, newTask],
        taskToolRequests: newReq ? [newReq, ...existingReqs] : existingReqs,
        customerPos: pos.map((p) =>
          p.id === po.id
            ? {
                ...p,
                status: p.status === 'Aktif' ? 'Berjalan' : p.status,
                linkedTaskIds: [...(p.linkedTaskIds ?? []), taskId],
                updatedAt: now,
              }
            : p,
        ),
        auditLogs: appendAudit(
          prev,
          'Penjualan',
          'Turunkan PO ke SPK/Jadwal',
          `${po.poNumber} → ${payload.title}${newReq ? ` · ${newReq.requestNumber}` : ''}`,
        ),
      };
    });
    if (hasTools) {
      const poDivName = state.divisions.find((d) => d.id === payload.divisionId)?.name;
      notifyTelegramEvent(
        state.telegramSettings,
        'warehouseRequest',
        `[${state.company.name}] Permintaan Gudang Baru (dari PO)\n• Tugas: ${payload.title}${poDivName ? `\n• Divisi: ${poDivName}` : ''}\n• Pelanggan: ${customerNameForTg || '-'}\n• Tanggal: ${formatDisplayDateID(payload.date)}\n• Item: ${payload.toolsMaterials}`,
        { divisionId: payload.divisionId, divisions: state.divisions },
      );
    }
  };

  const handleAddProjectInvoice = (payload: {
    customerPoId: string;
    type: ProjectInvoiceType;
    percentOfContract: number;
    amount: number;
    ppnPercent: number;
    issueDate: string;
    dueDate: string;
    bankInfo: string;
    notes: string;
    status: ProjectInvoiceStatus;
    signerName?: string;
    signatureDataUrl?: string;
    paymentProofName?: string;
    paymentProofDataUrl?: string;
    paymentProofType?: string;
  }) => {
    const now = new Date().toISOString();
    setState((prev) => {
      const po = (prev.customerPos ?? []).find((p) => p.id === payload.customerPoId);
      if (!po) return prev;
      const existing = prev.projectInvoices ?? [];
      const invoiceNumber = generateInvoiceNumber(existing, payload.issueDate);
      const ppnAmount = Math.round((payload.amount * payload.ppnPercent) / 100);
      const inv: ProjectInvoiceRecord = {
        id: `inv-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        invoiceNumber,
        customerPoId: po.id,
        poNumber: po.poNumber,
        title: po.title,
        customerName: po.customerName,
        customerPic: po.customerPic,
        customerAddress: po.customerAddress,
        customerPhone: po.customerPhone,
        type: payload.type,
        percentOfContract: payload.percentOfContract,
        amount: payload.amount,
        ppnPercent: payload.ppnPercent,
        ppnAmount,
        totalAmount: payload.amount + ppnAmount,
        issueDate: payload.issueDate,
        dueDate: payload.dueDate,
        paidDate: payload.status === 'Lunas' ? payload.issueDate : undefined,
        status: payload.status,
        bankInfo: payload.bankInfo,
        notes: payload.notes,
        signerName: payload.signerName,
        signatureDataUrl: payload.signatureDataUrl,
        paymentProofName: payload.paymentProofName,
        paymentProofDataUrl: payload.paymentProofDataUrl,
        paymentProofType: payload.paymentProofType,
        createdBy: getCurrentActorName(prev),
        createdAt: now,
      };
      return {
        ...prev,
        projectInvoices: [inv, ...existing],
        auditLogs: appendAudit(
          prev,
          'Penjualan',
          'Buat Invoice Proyek',
          `${invoiceNumber} (${inv.type}) — PO ${po.poNumber}`,
        ),
      };
    });
  };

  const handleUpdateProjectInvoice = (id: string, patch: Partial<ProjectInvoiceRecord>) => {
    const now = new Date().toISOString();
    setState((prev) => {
      const list = prev.projectInvoices ?? [];
      const target = list.find((i) => i.id === id);
      if (!target) return prev;
      return {
        ...prev,
        projectInvoices: list.map((i) => (i.id === id ? { ...i, ...patch, updatedAt: now } : i)),
        auditLogs: appendAudit(
          prev,
          'Penjualan',
          'Ubah Invoice Proyek',
          `${target.invoiceNumber} (${patch.status ?? target.status})`,
        ),
      };
    });
  };

  const handleDeleteProjectInvoice = (id: string) => {
    setState((prev) => {
      const list = prev.projectInvoices ?? [];
      const target = list.find((i) => i.id === id);
      if (!target) return prev;
      return {
        ...prev,
        projectInvoices: list.filter((i) => i.id !== id),
        auditLogs: appendAudit(
          prev,
          'Penjualan',
          'Hapus Invoice Proyek',
          `${target.invoiceNumber} — ${target.customerName}`,
        ),
      };
    });
  };

  return {
    handleAddBoq,
    handleUpdateBoq,
    handleDeleteBoq,
    handleConvertBoqToQuotation,
    handleUpdateQuotation,
    handleDeleteQuotation,
    handleConvertQuotationToPo,
    handleAddCustomerPo,
    handleUpdateCustomerPo,
    handleDeleteCustomerPo,
    handleCreateTaskFromPo,
    handleAddProjectInvoice,
    handleUpdateProjectInvoice,
    handleDeleteProjectInvoice,
  };
}
