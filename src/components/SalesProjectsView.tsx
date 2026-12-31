import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  Bell,
  Briefcase,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Download,
  FileSpreadsheet,
  FileText,
  Paperclip,
  Pencil,
  Plus,
  Printer,
  Receipt,
  Search,
  Send,
  ShieldCheck,
  ShoppingBag,
  Trash2,
  TrendingUp,
  Upload,
  X,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ApprovalWorkflowConfig,
  BoqLineCategory,
  BoqLineItem,
  BoqRecord,
  BoqStatus,
  CompanyProfile,
  CustomerItem,
  CustomerPoRecord,
  CustomerPoStatus,
  Division,
  Employee,
  EmployeeSalaryOverride,
  ExpenseClaim,
  OvertimeRequest,
  PayrollSettings,
  ProjectInvoiceRecord,
  ProjectInvoiceStatus,
  ProjectInvoiceType,
  QuotationRecord,
  QuotationStatus,
  TaskToolRequest,
  ToolMaterialItem,
  WorkTask,
  WorkTaskPriority,
} from '../types';
import { formatDisplayDateID } from '../utils/date';
import { formatProjectInvoiceMessage, formatQuotationMessage } from '../utils/messaging';
import { formatRupiah } from '../utils/payroll';
import {
  addDaysISO,
  BOQ_CATEGORIES,
  BOQ_STATUS_STYLE,
  computeArAging,
  computeBoqTotals,
  computeEffectiveInvoiceStatus,
  computeLineUnitPrice,
  computeProjectFullHpp,
  CUSTOMER_PO_STATUS_STYLE,
  exportBoqToExcel,
  formatBoqLinesToToolsText,
  formatShortRupiah,
  getInvoicesNeedingReminder,
  guessBoqCategoryFromType,
  INVOICE_STATUS_STYLE,
  QUOTATION_STATUS_STYLE,
  readSafeAttachmentFile,
} from '../utils/sales';
import { QuickMessageModal, QuickMessagePayload } from './QuickMessageModal';
import { SalesDocumentPrintModal, SalesPrintPayload } from './SalesDocumentPrintModal';
import { SignatureCanvas } from './SignatureCanvas';

export type SalesTab = 'boq' | 'quotation' | 'po' | 'invoice' | 'aging' | 'profit';

interface SalesProjectsViewProps {
  company: CompanyProfile;
  customers: CustomerItem[];
  catalog: ToolMaterialItem[];
  divisions: Division[];
  employees: Employee[];
  workTasks: WorkTask[];
  taskToolRequests: TaskToolRequest[];
  expenseClaims: ExpenseClaim[];
  overtimeRequests: OvertimeRequest[];
  payrollSettings: PayrollSettings;
  salaryOverrides: Record<string, EmployeeSalaryOverride>;
  quotationWorkflow: ApprovalWorkflowConfig;
  reminderDaysBefore: number;
  boqRecords: BoqRecord[];
  quotations: QuotationRecord[];
  customerPos: CustomerPoRecord[];
  projectInvoices: ProjectInvoiceRecord[];
  openTabRequest?: { tab: SalesTab; key: number } | null;
  canCreate: boolean;
  canEdit: boolean;
  canDelete: boolean;
  canExport: boolean;
  onAddBoq: (payload: Omit<BoqRecord, 'id' | 'boqNumber' | 'createdAt' | 'createdBy'>) => void;
  onUpdateBoq: (id: string, patch: Partial<BoqRecord>) => void;
  onDeleteBoq: (id: string) => void;
  onConvertBoqToQuotation: (boqId: string) => void;
  onUpdateQuotation: (id: string, patch: Partial<QuotationRecord>) => void;
  onDeleteQuotation: (id: string) => void;
  onConvertQuotationToPo: (quotationId: string, poNumber: string, poDate: string, targetDate?: string) => void;
  onAddCustomerPo: (payload: {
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
  }) => void;
  onUpdateCustomerPo: (id: string, patch: Partial<CustomerPoRecord>) => void;
  onDeleteCustomerPo: (id: string) => void;
  onCreateTaskFromPo: (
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
  ) => void;
  onAddProjectInvoice: (payload: {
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
  }) => void;
  onUpdateProjectInvoice: (id: string, patch: Partial<ProjectInvoiceRecord>) => void;
  onDeleteProjectInvoice: (id: string) => void;
  onSubmitQuotationApproval: (quotationId: string) => void;
  onSendInvoiceReminderDigest: () => Promise<{ ok: boolean; text: string }>;
  onNavigateToTasks?: () => void;
}

const DEFAULT_BANK_INFO = 'Bank BCA / Mandiri — No. Rek & Atas Nama Perusahaan';

function uid(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

export const SalesProjectsView: React.FC<SalesProjectsViewProps> = ({
  company,
  customers,
  catalog,
  divisions,
  employees,
  workTasks,
  taskToolRequests,
  expenseClaims,
  overtimeRequests,
  payrollSettings,
  salaryOverrides,
  quotationWorkflow,
  reminderDaysBefore,
  boqRecords,
  quotations,
  customerPos,
  projectInvoices,
  canCreate,
  canEdit,
  canDelete,
  canExport,
  onAddBoq,
  onUpdateBoq,
  onDeleteBoq,
  onConvertBoqToQuotation,
  onUpdateQuotation,
  onDeleteQuotation,
  onConvertQuotationToPo,
  onAddCustomerPo,
  onUpdateCustomerPo,
  onDeleteCustomerPo,
  onCreateTaskFromPo,
  onAddProjectInvoice,
  onUpdateProjectInvoice,
  onDeleteProjectInvoice,
  onSubmitQuotationApproval,
  onSendInvoiceReminderDigest,
  onNavigateToTasks,
  openTabRequest,
}) => {
  const todayISO = new Date().toISOString().slice(0, 10);
  const [activeTab, setActiveTab] = useState<SalesTab>(openTabRequest?.tab ?? 'boq');

  useEffect(() => {
    if (openTabRequest?.tab) {
      setActiveTab(openTabRequest.tab);
    }
  }, [openTabRequest]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const [printPayload, setPrintPayload] = useState<SalesPrintPayload | null>(null);
  const [messagePayload, setMessagePayload] = useState<QuickMessagePayload | null>(null);

  // BoQ Modal state
  const [boqModalOpen, setBoqModalOpen] = useState(false);
  const [editingBoqId, setEditingBoqId] = useState<string | null>(null);
  const [boqForm, setBoqForm] = useState({
    title: '',
    customerId: '',
    customerName: '',
    customerPic: '',
    customerAddress: '',
    customerPhone: '',
    customerMapsUrl: '',
    createdDate: todayISO,
    status: 'Draft' as BoqStatus,
    marginPercent: 20,
    discountAmount: 0,
    ppnPercent: 11,
    notes: '',
    lines: [] as BoqLineItem[],
  });
  const [pickerItemId, setPickerItemId] = useState('');
  const [pickerQty, setPickerQty] = useState(1);

  // Quotation Edit Modal state
  const [editingQuotation, setEditingQuotation] = useState<QuotationRecord | null>(null);
  const [quoForm, setQuoForm] = useState({
    status: 'Draft' as QuotationStatus,
    issueDate: todayISO,
    validUntil: addDaysISO(todayISO, 14),
    paymentTerms: 'DP 50% saat PO terbit, Pelunasan 50% setelah BAST',
    notes: '',
    signerName: '',
    signerTitle: 'Sales / Project Manager',
    signatureDataUrl: undefined as string | undefined,
  });

  // Convert Quotation → PO Modal
  const [convertQuo, setConvertQuo] = useState<QuotationRecord | null>(null);
  const [convertPoNumber, setConvertPoNumber] = useState('');
  const [convertPoDate, setConvertPoDate] = useState(todayISO);
  const [convertPoTarget, setConvertPoTarget] = useState(addDaysISO(todayISO, 14));

  // Standalone Customer PO Modal
  const [poModalOpen, setPoModalOpen] = useState(false);
  const [editingPoId, setEditingPoId] = useState<string | null>(null);
  const [poForm, setPoForm] = useState({
    poNumber: '',
    title: '',
    customerId: '',
    customerName: '',
    customerPic: '',
    customerAddress: '',
    customerPhone: '',
    customerMapsUrl: '',
    poDate: todayISO,
    targetDate: addDaysISO(todayISO, 14),
    status: 'Aktif' as CustomerPoStatus,
    subtotal: 0,
    discountAmount: 0,
    ppnPercent: 11,
    estimatedCost: 0,
    paymentTerms: 'DP 50%, Pelunasan 50% setelah BAST',
    referenceDocNote: '',
    attachmentName: undefined as string | undefined,
    attachmentDataUrl: undefined as string | undefined,
    attachmentType: undefined as string | undefined,
    notes: '',
  });

  // PO → WorkTask Modal
  const [taskFromPo, setTaskFromPo] = useState<CustomerPoRecord | null>(null);
  const [taskPoForm, setTaskPoForm] = useState({
    date: todayISO,
    title: '',
    divisionId: '',
    assigneeIds: [] as string[],
    priority: 'Tinggi' as WorkTaskPriority,
    toolsMaterials: '',
    notes: '',
  });

  // Invoice Modal
  const [invoiceModalOpen, setInvoiceModalOpen] = useState(false);
  const [editingInvoiceId, setEditingInvoiceId] = useState<string | null>(null);
  const [invForm, setInvForm] = useState({
    customerPoId: '',
    type: 'DP' as ProjectInvoiceType,
    percentOfContract: 30,
    amount: 0,
    ppnPercent: 11,
    issueDate: todayISO,
    dueDate: addDaysISO(todayISO, 14),
    status: 'Terbit' as ProjectInvoiceStatus,
    bankInfo: DEFAULT_BANK_INFO,
    notes: '',
    signerName: '',
    signatureDataUrl: undefined as string | undefined,
    paymentProofName: undefined as string | undefined,
    paymentProofDataUrl: undefined as string | undefined,
    paymentProofType: undefined as string | undefined,
  });
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [sendingReminder, setSendingReminder] = useState(false);

  // Profit expandable rows
  const [expandedPoId, setExpandedPoId] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => setToastMsg((prev) => (prev === msg ? null : prev)), 3200);
  };

  // Precomputed maps
  const taskById = useMemo(() => {
    const map = new Map<string, WorkTask>();
    for (const t of workTasks) map.set(t.id, t);
    return map;
  }, [workTasks]);

  const effectiveInvoices = useMemo(
    () =>
      projectInvoices.map((inv) => ({
        ...inv,
        effectiveStatus: computeEffectiveInvoiceStatus(inv, todayISO),
      })),
    [projectInvoices, todayISO],
  );

  // Global KPI stats for top strip (Full HPP: Material + Reimbursement + Lembur)
  const profitRows = useMemo(() => {
    return customerPos
      .filter((po) => po.status !== 'Dibatalkan')
      .map((po) => {
        const contractDpp = Math.max(0, po.subtotal - po.discountAmount);
        const hppInfo = computeProjectFullHpp({
          po,
          taskToolRequests,
          catalog,
          workTasks,
          expenseClaims,
          overtimeRequests,
          employees,
          payrollSettings,
          salaryOverrides,
        });
        const poInvoices = effectiveInvoices.filter((i) => i.customerPoId === po.id);
        const invoicedTotal = poInvoices
          .filter((i) => i.effectiveStatus !== 'Draft')
          .reduce((sum, i) => sum + i.totalAmount, 0);
        const paidTotal = poInvoices
          .filter((i) => i.effectiveStatus === 'Lunas')
          .reduce((sum, i) => sum + i.totalAmount, 0);
        const effectiveHpp = hppInfo.totalActualCost > 0 ? hppInfo.totalActualCost : po.estimatedCost;
        const usingEstimate = hppInfo.totalActualCost === 0 && po.estimatedCost > 0;
        const grossProfit = contractDpp - effectiveHpp;
        const marginPercent = contractDpp > 0 ? (grossProfit / contractDpp) * 100 : 0;
        return {
          po,
          contractDpp,
          hppInfo,
          effectiveHpp,
          usingEstimate,
          grossProfit,
          marginPercent,
          invoicedTotal,
          paidTotal,
          paidPct: po.grandTotal > 0 ? Math.min(100, (paidTotal / po.grandTotal) * 100) : 0,
        };
      });
  }, [
    customerPos,
    taskToolRequests,
    catalog,
    workTasks,
    expenseClaims,
    overtimeRequests,
    employees,
    payrollSettings,
    salaryOverrides,
    effectiveInvoices,
  ]);

  const arAging = useMemo(
    () => computeArAging(projectInvoices, todayISO),
    [projectInvoices, todayISO],
  );

  const reminderInvoices = useMemo(
    () => getInvoicesNeedingReminder(projectInvoices, reminderDaysBefore, todayISO),
    [projectInvoices, reminderDaysBefore, todayISO],
  );

  const summaryKpis = useMemo(() => {
    const activePoValue = profitRows.reduce((s, r) => s + r.po.grandTotal, 0);
    const activePoDpp = profitRows.reduce((s, r) => s + r.contractDpp, 0);
    const totalPaid = profitRows.reduce((s, r) => s + r.paidTotal, 0);
    const totalActualHpp = profitRows.reduce((s, r) => s + r.hppInfo.totalActualCost, 0);
    const totalMaterialHpp = profitRows.reduce((s, r) => s + r.hppInfo.materialCost, 0);
    const totalExpenseHpp = profitRows.reduce((s, r) => s + r.hppInfo.expenseCost, 0);
    const totalOvertimeHpp = profitRows.reduce((s, r) => s + r.hppInfo.overtimeCost, 0);
    const totalEstOrActualHpp = profitRows.reduce((s, r) => s + r.effectiveHpp, 0);
    const netProfit = activePoDpp - totalEstOrActualHpp;
    const overdueCount = effectiveInvoices.filter((i) => i.effectiveStatus === 'Jatuh Tempo').length;
    return {
      activePoValue,
      activePoDpp,
      totalPaid,
      totalActualHpp,
      totalMaterialHpp,
      totalExpenseHpp,
      totalOvertimeHpp,
      netProfit,
      overdueCount,
      dealQuotationCount: quotations.filter((q) => q.status === 'Deal').length,
    };
  }, [profitRows, effectiveInvoices, quotations]);

  const chartData = useMemo(() => {
    return profitRows.slice(0, 8).map((r) => ({
      name: r.po.poNumber.length > 14 ? `${r.po.poNumber.slice(0, 14)}…` : r.po.poNumber,
      fullTitle: `${r.po.poNumber} — ${r.po.customerName}`,
      Kontrak: r.contractDpp,
      Material: r.hppInfo.materialCost,
      Reimburse: r.hppInfo.expenseCost,
      Lembur: r.hppInfo.overtimeCost,
      Laba: r.grossProfit,
    }));
  }, [profitRows]);

  const agingChartData = useMemo(
    () => [
      { name: 'Belum JT', Nilai: arAging.totals.current },
      { name: '1–30 hr', Nilai: arAging.totals.d1_30 },
      { name: '31–60 hr', Nilai: arAging.totals.d31_60 },
      { name: '61–90 hr', Nilai: arAging.totals.d61_90 },
      { name: '> 90 hr', Nilai: arAging.totals.d90_plus },
    ],
    [arAging],
  );

  // Filtered lists
  const q = search.trim().toLowerCase();
  const filteredBoqs = useMemo(
    () =>
      boqRecords.filter((r) => {
        if (statusFilter !== 'all' && r.status !== statusFilter) return false;
        if (!q) return true;
        return (
          r.boqNumber.toLowerCase().includes(q) ||
          r.title.toLowerCase().includes(q) ||
          r.customerName.toLowerCase().includes(q)
        );
      }),
    [boqRecords, statusFilter, q],
  );

  const filteredQuotations = useMemo(
    () =>
      quotations.filter((r) => {
        if (statusFilter !== 'all' && r.status !== statusFilter) return false;
        if (!q) return true;
        return (
          r.quotationNumber.toLowerCase().includes(q) ||
          r.boqNumber.toLowerCase().includes(q) ||
          r.title.toLowerCase().includes(q) ||
          r.customerName.toLowerCase().includes(q)
        );
      }),
    [quotations, statusFilter, q],
  );

  const filteredPos = useMemo(
    () =>
      customerPos.filter((r) => {
        if (statusFilter !== 'all' && r.status !== statusFilter) return false;
        if (!q) return true;
        return (
          r.poNumber.toLowerCase().includes(q) ||
          r.internalRef.toLowerCase().includes(q) ||
          r.title.toLowerCase().includes(q) ||
          r.customerName.toLowerCase().includes(q)
        );
      }),
    [customerPos, statusFilter, q],
  );

  const filteredInvoices = useMemo(
    () =>
      effectiveInvoices.filter((r) => {
        if (statusFilter !== 'all' && r.effectiveStatus !== statusFilter) return false;
        if (!q) return true;
        return (
          r.invoiceNumber.toLowerCase().includes(q) ||
          r.poNumber.toLowerCase().includes(q) ||
          r.title.toLowerCase().includes(q) ||
          r.customerName.toLowerCase().includes(q)
        );
      }),
    [effectiveInvoices, statusFilter, q],
  );

  // Handlers for BoQ modal
  const openCreateBoq = () => {
    setEditingBoqId(null);
    setBoqForm({
      title: '',
      customerId: '',
      customerName: '',
      customerPic: '',
      customerAddress: '',
      customerPhone: '',
      customerMapsUrl: '',
      createdDate: todayISO,
      status: 'Draft',
      marginPercent: 20,
      discountAmount: 0,
      ppnPercent: 11,
      notes: '',
      lines: [],
    });
    setPickerItemId('');
    setPickerQty(1);
    setBoqModalOpen(true);
  };

  const openEditBoq = (boq: BoqRecord) => {
    setEditingBoqId(boq.id);
    setBoqForm({
      title: boq.title,
      customerId: boq.customerId ?? '',
      customerName: boq.customerName,
      customerPic: boq.customerPic,
      customerAddress: boq.customerAddress,
      customerPhone: boq.customerPhone ?? '',
      customerMapsUrl: boq.customerMapsUrl ?? '',
      createdDate: boq.createdDate,
      status: boq.status,
      marginPercent: boq.marginPercent,
      discountAmount: boq.discountAmount,
      ppnPercent: boq.ppnPercent,
      notes: boq.notes,
      lines: boq.lines.map((l) => ({ ...l })),
    });
    setPickerItemId('');
    setPickerQty(1);
    setBoqModalOpen(true);
  };

  const handleSelectCustomerForBoq = (customerId: string) => {
    const cust = customers.find((c) => c.id === customerId);
    if (!cust) {
      setBoqForm((f) => ({ ...f, customerId: '' }));
      return;
    }
    setBoqForm((f) => ({
      ...f,
      customerId: cust.id,
      customerName: cust.name,
      customerPic: cust.pic,
      customerAddress: cust.address,
      customerPhone: cust.phone ?? f.customerPhone,
      customerMapsUrl: cust.mapsUrl ?? f.customerMapsUrl,
    }));
  };

  const handleAddCatalogLine = () => {
    const item = catalog.find((c) => c.id === pickerItemId);
    if (!item) return;
    const cost = Math.max(0, Number(item.unitPrice) || 0);
    const newLine: BoqLineItem = {
      id: uid('bline'),
      category: guessBoqCategoryFromType(item.type, item.name),
      catalogItemId: item.id,
      itemCode: item.code,
      name: item.name,
      spec: item.note || '',
      unit: item.unit || 'unit',
      qty: Math.max(1, Number(pickerQty) || 1),
      unitCost: cost,
      unitPrice: computeLineUnitPrice(cost, boqForm.marginPercent),
      manualPriceOverride: false,
    };
    setBoqForm((f) => ({ ...f, lines: [...f.lines, newLine] }));
    setPickerItemId('');
    setPickerQty(1);
  };

  const handleAddCustomLine = (category: BoqLineCategory = 'Jasa Instalasi') => {
    const newLine: BoqLineItem = {
      id: uid('bline'),
      category,
      name: '',
      spec: '',
      unit: category === 'Jasa Instalasi' ? 'paket' : 'unit',
      qty: 1,
      unitCost: 0,
      unitPrice: 0,
      manualPriceOverride: true,
    };
    setBoqForm((f) => ({ ...f, lines: [...f.lines, newLine] }));
  };

  const handleApplyGlobalMargin = (nextMargin: number) => {
    setBoqForm((f) => ({
      ...f,
      marginPercent: nextMargin,
      lines: f.lines.map((l) =>
        l.manualPriceOverride
          ? l
          : { ...l, unitPrice: computeLineUnitPrice(l.unitCost, nextMargin) },
      ),
    }));
  };

  const handleSaveBoq = (e: React.FormEvent) => {
    e.preventDefault();
    if (!boqForm.title.trim() || !boqForm.customerName.trim()) return;
    const cleanedLines = boqForm.lines.filter((l) => l.name.trim());
    const payload = {
      ...boqForm,
      title: boqForm.title.trim(),
      customerName: boqForm.customerName.trim(),
      lines: cleanedLines,
    };
    if (editingBoqId) {
      onUpdateBoq(editingBoqId, payload);
      showToast('BoQ berhasil diperbarui.');
    } else {
      onAddBoq(payload);
      showToast('BoQ baru berhasil dibuat.');
    }
    setBoqModalOpen(false);
  };

  const boqFormTotals = useMemo(
    () => computeBoqTotals(boqForm.lines, boqForm.discountAmount, boqForm.ppnPercent),
    [boqForm.lines, boqForm.discountAmount, boqForm.ppnPercent],
  );

  // Handlers for Quotation modal
  const openEditQuotation = (quo: QuotationRecord) => {
    setEditingQuotation(quo);
    setQuoForm({
      status: quo.status,
      issueDate: quo.issueDate,
      validUntil: quo.validUntil,
      paymentTerms: quo.paymentTerms,
      notes: quo.notes,
      signerName: quo.signerName ?? '',
      signerTitle: quo.signerTitle ?? 'Sales / Project Manager',
      signatureDataUrl: quo.signatureDataUrl,
    });
  };

  const handleSaveQuotation = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingQuotation) return;
    onUpdateQuotation(editingQuotation.id, quoForm);
    setEditingQuotation(null);
    showToast(`Penawaran ${editingQuotation.quotationNumber} diperbarui.`);
  };

  // Handlers for Convert Quotation → PO
  const openConvertQuotationToPo = (quo: QuotationRecord) => {
    setConvertQuo(quo);
    setConvertPoNumber('');
    setConvertPoDate(todayISO);
    setConvertPoTarget(addDaysISO(todayISO, 14));
  };

  const handleSubmitConvertPo = (e: React.FormEvent) => {
    e.preventDefault();
    if (!convertQuo || !convertPoNumber.trim()) return;
    onConvertQuotationToPo(
      convertQuo.id,
      convertPoNumber.trim(),
      convertPoDate,
      convertPoTarget || undefined,
    );
    setConvertQuo(null);
    setActiveTab('po');
    setStatusFilter('all');
    showToast(`PO Pelanggan ${convertPoNumber.trim()} berhasil dicatat.`);
  };

  // Standalone Customer PO modal
  const openCreatePo = () => {
    setEditingPoId(null);
    setPoForm({
      poNumber: '',
      title: '',
      customerId: '',
      customerName: '',
      customerPic: '',
      customerAddress: '',
      customerPhone: '',
      customerMapsUrl: '',
      poDate: todayISO,
      targetDate: addDaysISO(todayISO, 14),
      status: 'Aktif',
      subtotal: 0,
      discountAmount: 0,
      ppnPercent: 11,
      estimatedCost: 0,
      paymentTerms: 'DP 50%, Pelunasan 50% setelah BAST',
      referenceDocNote: '',
      attachmentName: undefined,
      attachmentDataUrl: undefined,
      attachmentType: undefined,
      notes: '',
    });
    setUploadError(null);
    setPoModalOpen(true);
  };

  const openEditPo = (po: CustomerPoRecord) => {
    setEditingPoId(po.id);
    setPoForm({
      poNumber: po.poNumber,
      title: po.title,
      customerId: po.customerId ?? '',
      customerName: po.customerName,
      customerPic: po.customerPic,
      customerAddress: po.customerAddress,
      customerPhone: po.customerPhone ?? '',
      customerMapsUrl: po.customerMapsUrl ?? '',
      poDate: po.poDate,
      targetDate: po.targetDate ?? '',
      status: po.status,
      subtotal: po.subtotal,
      discountAmount: po.discountAmount,
      ppnPercent: po.ppnPercent,
      estimatedCost: po.estimatedCost,
      paymentTerms: po.paymentTerms,
      referenceDocNote: po.referenceDocNote ?? '',
      attachmentName: po.attachmentName,
      attachmentDataUrl: po.attachmentDataUrl,
      attachmentType: po.attachmentType,
      notes: po.notes,
    });
    setUploadError(null);
    setPoModalOpen(true);
  };

  const handleSavePo = (e: React.FormEvent) => {
    e.preventDefault();
    if (!poForm.poNumber.trim() || !poForm.title.trim() || !poForm.customerName.trim()) return;
    if (editingPoId) {
      const dpp = Math.max(0, poForm.subtotal - poForm.discountAmount);
      const ppnAmount = Math.round((dpp * poForm.ppnPercent) / 100);
      onUpdateCustomerPo(editingPoId, {
        ...poForm,
        poNumber: poForm.poNumber.trim(),
        title: poForm.title.trim(),
        customerName: poForm.customerName.trim(),
        ppnAmount,
        grandTotal: dpp + ppnAmount,
      });
      showToast('PO Pelanggan berhasil diperbarui.');
    } else {
      onAddCustomerPo({
        ...poForm,
        poNumber: poForm.poNumber.trim(),
        title: poForm.title.trim(),
        customerName: poForm.customerName.trim(),
        lines: [],
      });
      showToast('PO Pelanggan baru berhasil dicatat.');
    }
    setPoModalOpen(false);
  };

  // PO → WorkTask modal
  const openTaskFromPo = (po: CustomerPoRecord) => {
    setTaskFromPo(po);
    setTaskPoForm({
      date: po.poDate || todayISO,
      title: `[PO ${po.poNumber}] ${po.title}`,
      divisionId: divisions[0]?.id ?? '',
      assigneeIds: [],
      priority: 'Tinggi',
      toolsMaterials: formatBoqLinesToToolsText(po.lines),
      notes: `Diturunkan dari PO Pelanggan ${po.poNumber}${po.notes ? `\n${po.notes}` : ''}`,
    });
  };

  const handleSubmitTaskFromPo = (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskFromPo || !taskPoForm.title.trim()) return;
    onCreateTaskFromPo(taskFromPo.id, taskPoForm);
    setTaskFromPo(null);
    showToast('Jadwal Pekerjaan / SPK dibuat & material masuk ke antrian Gudang.');
  };

  // Invoice Modal
  const openCreateInvoiceForPo = (po?: CustomerPoRecord) => {
    const targetPo = po ?? customerPos.find((p) => p.status !== 'Dibatalkan');
    const baseDpp = targetPo ? Math.max(0, targetPo.subtotal - targetPo.discountAmount) : 0;
    const defaultPct = 30;
    setEditingInvoiceId(null);
    setInvForm({
      customerPoId: targetPo?.id ?? '',
      type: 'DP',
      percentOfContract: defaultPct,
      amount: Math.round((baseDpp * defaultPct) / 100),
      ppnPercent: targetPo?.ppnPercent ?? 11,
      issueDate: todayISO,
      dueDate: addDaysISO(todayISO, 14),
      status: 'Terbit',
      bankInfo: DEFAULT_BANK_INFO,
      notes: '',
      signerName: '',
      signatureDataUrl: undefined,
      paymentProofName: undefined,
      paymentProofDataUrl: undefined,
      paymentProofType: undefined,
    });
    setUploadError(null);
    setInvoiceModalOpen(true);
  };

  const openEditInvoice = (inv: ProjectInvoiceRecord) => {
    setEditingInvoiceId(inv.id);
    setInvForm({
      customerPoId: inv.customerPoId,
      type: inv.type,
      percentOfContract: inv.percentOfContract,
      amount: inv.amount,
      ppnPercent: inv.ppnPercent,
      issueDate: inv.issueDate,
      dueDate: inv.dueDate,
      status: inv.status,
      bankInfo: inv.bankInfo,
      notes: inv.notes,
      signerName: inv.signerName ?? '',
      signatureDataUrl: inv.signatureDataUrl,
      paymentProofName: inv.paymentProofName,
      paymentProofDataUrl: inv.paymentProofDataUrl,
      paymentProofType: inv.paymentProofType,
    });
    setUploadError(null);
    setInvoiceModalOpen(true);
  };

  const handleInvoicePctChange = (pct: number, poId = invForm.customerPoId) => {
    const targetPo = customerPos.find((p) => p.id === poId);
    const baseDpp = targetPo ? Math.max(0, targetPo.subtotal - targetPo.discountAmount) : 0;
    setInvForm((f) => ({
      ...f,
      customerPoId: poId,
      percentOfContract: pct,
      amount: Math.round((baseDpp * pct) / 100),
      ppnPercent: targetPo?.ppnPercent ?? f.ppnPercent,
    }));
  };

  const handleSaveInvoice = (e: React.FormEvent) => {
    e.preventDefault();
    if (!invForm.customerPoId) return;
    if (editingInvoiceId) {
      const ppnAmount = Math.round((invForm.amount * invForm.ppnPercent) / 100);
      onUpdateProjectInvoice(editingInvoiceId, {
        type: invForm.type,
        percentOfContract: invForm.percentOfContract,
        amount: invForm.amount,
        ppnPercent: invForm.ppnPercent,
        ppnAmount,
        totalAmount: invForm.amount + ppnAmount,
        issueDate: invForm.issueDate,
        dueDate: invForm.dueDate,
        status: invForm.status,
        paidDate: invForm.status === 'Lunas' ? todayISO : undefined,
        bankInfo: invForm.bankInfo,
        notes: invForm.notes,
        signerName: invForm.signerName,
        signatureDataUrl: invForm.signatureDataUrl,
        paymentProofName: invForm.paymentProofName,
        paymentProofDataUrl: invForm.paymentProofDataUrl,
        paymentProofType: invForm.paymentProofType,
      });
      showToast('Invoice berhasil diperbarui.');
    } else {
      onAddProjectInvoice(invForm);
      showToast('Invoice baru berhasil dibuat.');
    }
    setInvoiceModalOpen(false);
    setActiveTab('invoice');
  };

  const handleSendReminderClick = async () => {
    setSendingReminder(true);
    const res = await onSendInvoiceReminderDigest();
    setSendingReminder(false);
    showToast(res.text);
  };

  const handlePoFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadError(null);
    const res = await readSafeAttachmentFile(file);
    if (!res.ok) {
      setUploadError(res.error);
      return;
    }
    setPoForm((f) => ({
      ...f,
      attachmentName: res.name,
      attachmentDataUrl: res.dataUrl,
      attachmentType: res.type,
    }));
  };

  const handlePaymentProofChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadError(null);
    const res = await readSafeAttachmentFile(file);
    if (!res.ok) {
      setUploadError(res.error);
      return;
    }
    setInvForm((f) => ({
      ...f,
      paymentProofName: res.name,
      paymentProofDataUrl: res.dataUrl,
      paymentProofType: res.type,
    }));
  };

  const tabs: Array<{ id: SalesTab; label: string; count?: number; icon: React.FC<{ className?: string }> }> = [
    { id: 'boq', label: 'BoQ', count: boqRecords.length, icon: FileSpreadsheet },
    { id: 'quotation', label: 'Penawaran', count: quotations.length, icon: FileText },
    { id: 'po', label: 'PO Pelanggan', count: customerPos.length, icon: ShoppingBag },
    { id: 'invoice', label: 'Invoice & Termin', count: projectInvoices.length, icon: Receipt },
    { id: 'aging', label: 'Umur Piutang', count: arAging.totals.count || undefined, icon: Clock },
    { id: 'profit', label: 'Laba Proyek', icon: TrendingUp },
  ];

  const statusOptions =
    activeTab === 'boq'
      ? ['Draft', 'Siap Ditawarkan', 'Dikonversi']
      : activeTab === 'quotation'
        ? ['Draft', 'Terkirim', 'Negosiasi', 'Deal', 'Ditolak']
        : activeTab === 'po'
          ? ['Aktif', 'Berjalan', 'Selesai', 'Dibatalkan']
          : activeTab === 'invoice'
            ? ['Draft', 'Terbit', 'Jatuh Tempo', 'Lunas']
            : [];

  return (
    <div className="space-y-4">
      {toastMsg && (
        <div className="fixed right-5 bottom-5 z-[80] flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-800 shadow-lg">
          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          {toastMsg}
        </div>
      )}

      {/* Top KPI summary strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            Nilai PO Aktif (incl. PPN)
          </div>
          <div className="mt-1 tabular-nums text-lg font-extrabold text-[#163A6C]">
            {formatRupiah(summaryKpis.activePoValue)}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500">
            {profitRows.length} proyek • {summaryKpis.dealQuotationCount} penawaran Deal
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            Invoice Terbayar (Lunas)
          </div>
          <div className="mt-1 tabular-nums text-lg font-extrabold text-emerald-700">
            {formatRupiah(summaryKpis.totalPaid)}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500">
            {summaryKpis.overdueCount > 0 ? (
              <span className="font-semibold text-rose-600">
                {summaryKpis.overdueCount} invoice jatuh tempo
              </span>
            ) : (
              'Tidak ada invoice jatuh tempo'
            )}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            HPP Aktual Lengkap
          </div>
          <div className="mt-1 tabular-nums text-lg font-extrabold text-amber-700">
            {formatRupiah(summaryKpis.totalActualHpp)}
          </div>
          <div className="mt-0.5 text-[10px] text-slate-500">
            Mat {formatShortRupiah(summaryKpis.totalMaterialHpp)} • Reimb{' '}
            {formatShortRupiah(summaryKpis.totalExpenseHpp)} • Lbr{' '}
            {formatShortRupiah(summaryKpis.totalOvertimeHpp)}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            Estimasi Laba Proyek
          </div>
          <div
            className={`mt-1 tabular-nums text-lg font-extrabold ${
              summaryKpis.netProfit >= 0 ? 'text-emerald-700' : 'text-rose-700'
            }`}
          >
            {formatRupiah(summaryKpis.netProfit)}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500">
            {summaryKpis.activePoDpp > 0
              ? `Margin ${((summaryKpis.netProfit / summaryKpis.activePoDpp) * 100).toFixed(1)}% dari DPP`
              : 'Belum ada proyek aktif'}
          </div>
        </div>
      </div>

      {/* Main Card with Sub-tabs */}
      <div className="rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 pt-3">
          <div className="flex flex-wrap items-center gap-1">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(tab.id);
                    setStatusFilter('all');
                    setConfirmDeleteId(null);
                  }}
                  className={`inline-flex items-center gap-1.5 border-b-2 px-3 pb-2.5 pt-1 text-xs font-semibold transition-colors ${
                    active
                      ? 'border-[#163A6C] text-[#163A6C]'
                      : 'border-transparent text-slate-500 hover:text-slate-800'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {tab.label}
                  {typeof tab.count === 'number' && (
                    <span
                      className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                        active ? 'bg-[#163A6C]/10 text-[#163A6C]' : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {tab.count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2 pb-2">
            {activeTab === 'boq' && canCreate && (
              <button
                type="button"
                onClick={openCreateBoq}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#163A6C] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#102C54]"
              >
                <Plus className="h-3.5 w-3.5" />
                Buat BoQ
              </button>
            )}
            {activeTab === 'po' && canCreate && (
              <button
                type="button"
                onClick={openCreatePo}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#163A6C] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#102C54]"
              >
                <Plus className="h-3.5 w-3.5" />
                Catat PO Pelanggan
              </button>
            )}
            {activeTab === 'invoice' && (
              <>
                <button
                  type="button"
                  onClick={() => void handleSendReminderClick()}
                  disabled={sendingReminder || reminderInvoices.length === 0}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-sky-300 bg-sky-50 px-3 py-1.5 text-xs font-semibold text-sky-800 hover:bg-sky-100 disabled:cursor-not-allowed disabled:opacity-50"
                  title={`Kirim ringkasan ${reminderInvoices.length} invoice mendekati / lewat jatuh tempo ke Telegram`}
                >
                  <Bell className="h-3.5 w-3.5" />
                  {sendingReminder
                    ? 'Mengirim...'
                    : `Pengingat TG (${reminderInvoices.length})`}
                </button>
                {canCreate && (
                  <button
                    type="button"
                    onClick={() => openCreateInvoiceForPo()}
                    disabled={customerPos.length === 0}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#163A6C] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#102C54] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Buat Invoice
                  </button>
                )}
              </>
            )}
            {activeTab === 'aging' && (
              <button
                type="button"
                onClick={() => void handleSendReminderClick()}
                disabled={sendingReminder || reminderInvoices.length === 0}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0088cc] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0073ad] disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Bell className="h-3.5 w-3.5" />
                {sendingReminder
                  ? 'Mengirim...'
                  : `Kirim Pengingat TG (${reminderInvoices.length})`}
              </button>
            )}
          </div>
        </div>

        {/* Search & Status filter bar */}
        {activeTab !== 'profit' && activeTab !== 'aging' && (
          <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 bg-slate-50/60 px-4 py-2.5">
            <div className="relative min-w-[220px] flex-1 max-w-sm">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari nomor dokumen, judul, atau pelanggan..."
                className="w-full rounded-lg border border-slate-200 bg-white py-1.5 pl-8 pr-3 text-xs outline-none focus:border-[#163A6C]"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs outline-none focus:border-[#163A6C]"
            >
              <option value="all">Semua Status</option>
              {statusOptions.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>
        )}

        {/* TAB: BoQ */}
        {activeTab === 'boq' && (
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
                {filteredBoqs.map((boq) => {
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
                              onClick={() => {
                                onConvertBoqToQuotation(boq.id);
                                setActiveTab('quotation');
                                setStatusFilter('all');
                                showToast(`Penawaran berhasil dibuat dari ${boq.boqNumber}.`);
                              }}
                              className="inline-flex items-center gap-1 rounded-md border border-[#163A6C]/30 bg-[#163A6C]/5 px-2 py-1 text-[11px] font-semibold text-[#163A6C] hover:bg-[#163A6C] hover:text-white"
                              title="Buat Penawaran dari BoQ"
                            >
                              Penawaran
                              <ArrowRight className="h-3 w-3" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setPrintPayload({ kind: 'boq', doc: boq })}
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
                              onClick={() => openEditBoq(boq)}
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
                                  setConfirmDeleteId(null);
                                }}
                                className="rounded-md bg-rose-600 px-2 py-1 text-[10px] font-bold text-white"
                              >
                                Hapus?
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(boq.id)}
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
                {filteredBoqs.length === 0 && (
                  <tr>
                    <td colSpan={8} className="px-4 py-12 text-center text-slate-400">
                      Belum ada dokumen BoQ. Klik <strong>Buat BoQ</strong> untuk menyusun estimasi perangkat, kabel, dan jasa instalasi.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* TAB: Quotation / Penawaran */}
        {activeTab === 'quotation' && (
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
                {filteredQuotations.map((quo) => {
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
                                onClick={() => {
                                  onSubmitQuotationApproval(quo.id);
                                  showToast(
                                    `${quo.quotationNumber} diajukan ke Pusat Persetujuan Berjenjang.`,
                                  );
                                }}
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
                              onClick={() => openConvertQuotationToPo(quo)}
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
                              const msg = formatQuotationMessage(company.name, quo, t.grandTotal);
                              setMessagePayload({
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
                            onClick={() => setPrintPayload({ kind: 'quotation', doc: quo })}
                            className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                            title="Cetak / PDF"
                          >
                            <Printer className="h-3.5 w-3.5" />
                          </button>
                          {canEdit && (
                            <button
                              type="button"
                              onClick={() => openEditQuotation(quo)}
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
                                  setConfirmDeleteId(null);
                                }}
                                className="rounded-md bg-rose-600 px-2 py-1 text-[10px] font-bold text-white"
                              >
                                Hapus?
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(quo.id)}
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
                {filteredQuotations.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-4 py-12 text-center text-slate-400">
                      Belum ada Penawaran Harga. Buat dari tab <strong>BoQ</strong> lalu klik tombol <strong>Penawaran →</strong>.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* TAB: PO Pelanggan */}
        {activeTab === 'po' && (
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
                {filteredPos.map((po) => {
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
                                onClick={() => openTaskFromPo(po)}
                                className="inline-flex items-center gap-1 rounded-md border border-[#163A6C]/30 bg-[#163A6C]/5 px-2 py-1 text-[11px] font-semibold text-[#163A6C] hover:bg-[#163A6C] hover:text-white"
                                title="Turunkan ke Jadwal Pekerjaan / SPK & Antrian Gudang"
                              >
                                <Briefcase className="h-3 w-3" />
                                SPK
                              </button>
                              <button
                                type="button"
                                onClick={() => openCreateInvoiceForPo(po)}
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
                            onClick={() => setPrintPayload({ kind: 'po', doc: po })}
                            className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                            title="Cetak / PDF"
                          >
                            <Printer className="h-3.5 w-3.5" />
                          </button>
                          {canEdit && (
                            <button
                              type="button"
                              onClick={() => openEditPo(po)}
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
                                  setConfirmDeleteId(null);
                                }}
                                className="rounded-md bg-rose-600 px-2 py-1 text-[10px] font-bold text-white"
                              >
                                Hapus?
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(po.id)}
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
                {filteredPos.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-4 py-12 text-center text-slate-400">
                      Belum ada PO Pelanggan tercatat. Konversi dari tab <strong>Penawaran</strong> atau klik <strong>Catat PO Pelanggan</strong>.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* TAB: Invoice & Termin */}
        {activeTab === 'invoice' && (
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
                {filteredInvoices.map((inv) => (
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
                              onUpdateProjectInvoice(inv.id, {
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
                            const msg = formatProjectInvoiceMessage(company.name, inv);
                            setMessagePayload({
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
                          onClick={() => setPrintPayload({ kind: 'invoice', doc: inv })}
                          className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                          title="Cetak / PDF"
                        >
                          <Printer className="h-3.5 w-3.5" />
                        </button>
                        {canEdit && (
                          <button
                            type="button"
                            onClick={() => openEditInvoice(inv)}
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
                                onDeleteProjectInvoice(inv.id);
                                setConfirmDeleteId(null);
                              }}
                              className="rounded-md bg-rose-600 px-2 py-1 text-[10px] font-bold text-white"
                            >
                              Hapus?
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(inv.id)}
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
                {filteredInvoices.length === 0 && (
                  <tr>
                    <td colSpan={7} className="px-4 py-12 text-center text-slate-400">
                      Belum ada Invoice. Buat dari tab <strong>PO Pelanggan</strong> atau klik <strong>Buat Invoice</strong>.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* TAB: Umur Piutang (AR Aging) */}
        {activeTab === 'aging' && (
          <div className="space-y-5 p-4">
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
              <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
                <div className="text-[10px] font-bold uppercase text-slate-500">Belum Jatuh Tempo</div>
                <div className="mt-1 tabular-nums text-sm font-extrabold text-slate-800">
                  {formatRupiah(arAging.totals.current)}
                </div>
              </div>
              <div className="rounded-lg border border-amber-200 bg-amber-50/60 p-3">
                <div className="text-[10px] font-bold uppercase text-amber-800">Lewat 1–30 Hari</div>
                <div className="mt-1 tabular-nums text-sm font-extrabold text-amber-800">
                  {formatRupiah(arAging.totals.d1_30)}
                </div>
              </div>
              <div className="rounded-lg border border-orange-200 bg-orange-50/60 p-3">
                <div className="text-[10px] font-bold uppercase text-orange-800">Lewat 31–60 Hari</div>
                <div className="mt-1 tabular-nums text-sm font-extrabold text-orange-800">
                  {formatRupiah(arAging.totals.d31_60)}
                </div>
              </div>
              <div className="rounded-lg border border-rose-200 bg-rose-50/60 p-3">
                <div className="text-[10px] font-bold uppercase text-rose-700">Lewat 61–90 Hari</div>
                <div className="mt-1 tabular-nums text-sm font-extrabold text-rose-700">
                  {formatRupiah(arAging.totals.d61_90)}
                </div>
              </div>
              <div className="rounded-lg border border-rose-300 bg-rose-100/70 p-3">
                <div className="text-[10px] font-bold uppercase text-rose-900">Lewat &gt; 90 Hari</div>
                <div className="mt-1 tabular-nums text-sm font-extrabold text-rose-900">
                  {formatRupiah(arAging.totals.d90_plus)}
                </div>
              </div>
            </div>

            {arAging.totals.count > 0 ? (
              <>
                <div className="rounded-xl border border-slate-200 bg-slate-50/40 p-4">
                  <div className="mb-3 flex items-center justify-between gap-2 text-xs font-bold text-slate-800">
                    <span className="inline-flex items-center gap-2">
                      <BarChart3 className="h-4 w-4 text-[#163A6C]" />
                      Distribusi Umur Piutang (Total {formatRupiah(arAging.totals.total)})
                    </span>
                    <span className="text-[11px] font-normal text-slate-500">
                      {arAging.totals.count} invoice belum lunas
                    </span>
                  </div>
                  <div className="h-52 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={agingChartData} margin={{ top: 8, right: 16, left: 0, bottom: 4 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                        <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#475569' }} />
                        <YAxis
                          tickFormatter={(v) => formatShortRupiah(Number(v))}
                          tick={{ fontSize: 11, fill: '#475569' }}
                          width={76}
                        />
                        <Tooltip
                          formatter={(value) => formatRupiah(Number(value))}
                          contentStyle={{
                            borderRadius: '8px',
                            border: '1px solid #e2e8f0',
                            fontSize: '12px',
                          }}
                        />
                        <Bar dataKey="Nilai" fill="#163A6C" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="overflow-x-auto rounded-lg border border-slate-200">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                      <tr>
                        <th className="px-4 py-2.5">Pelanggan</th>
                        <th className="px-3 py-2.5 text-right">Belum JT</th>
                        <th className="px-3 py-2.5 text-right">1–30 hr</th>
                        <th className="px-3 py-2.5 text-right">31–60 hr</th>
                        <th className="px-3 py-2.5 text-right">61–90 hr</th>
                        <th className="px-3 py-2.5 text-right">&gt; 90 hr</th>
                        <th className="px-3 py-2.5 text-right">Total Piutang</th>
                        <th className="px-3 py-2.5 text-center">Tagih</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {arAging.byCustomer.map((row) => (
                        <tr key={row.customerName} className="hover:bg-slate-50/70">
                          <td className="px-4 py-3">
                            <div className="font-semibold text-slate-900">{row.customerName}</div>
                            <div className="text-[10px] text-slate-500">
                              {row.count} invoice • JT tertua {formatDisplayDateID(row.oldestDueDate)}
                              {row.maxDaysOverdue > 0 && (
                                <span className="ml-1 font-bold text-rose-700">
                                  (lewat {row.maxDaysOverdue} hr)
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="px-3 py-3 text-right tabular-nums text-slate-700">
                            {row.current > 0 ? formatRupiah(row.current) : '—'}
                          </td>
                          <td className="px-3 py-3 text-right tabular-nums text-amber-800">
                            {row.d1_30 > 0 ? formatRupiah(row.d1_30) : '—'}
                          </td>
                          <td className="px-3 py-3 text-right tabular-nums text-orange-800">
                            {row.d31_60 > 0 ? formatRupiah(row.d31_60) : '—'}
                          </td>
                          <td className="px-3 py-3 text-right tabular-nums text-rose-700">
                            {row.d61_90 > 0 ? formatRupiah(row.d61_90) : '—'}
                          </td>
                          <td className="px-3 py-3 text-right tabular-nums font-bold text-rose-900">
                            {row.d90_plus > 0 ? formatRupiah(row.d90_plus) : '—'}
                          </td>
                          <td className="px-3 py-3 text-right tabular-nums font-extrabold text-[#163A6C]">
                            {formatRupiah(row.total)}
                          </td>
                          <td className="px-3 py-3 text-center">
                            <button
                              type="button"
                              onClick={() => {
                                const first = row.invoices[0];
                                const body = [
                                  `Yth. ${row.customerPic || 'Tim Finance'} (${row.customerName}),`,
                                  '',
                                  `Berikut rekap tagihan yang masih belum terbayar di ${company.name}:`,
                                  ...row.invoices.map(
                                    (inv) =>
                                      `• ${inv.invoiceNumber}: ${formatRupiah(inv.totalAmount)} (JT ${formatDisplayDateID(inv.dueDate)})`,
                                  ),
                                  '',
                                  `Total Piutang: ${formatRupiah(row.total)}`,
                                  'Mohon informasi jadwal pembayaran. Terima kasih.',
                                ].join('\n');
                                setMessagePayload({
                                  title: `Pengingat Piutang — ${row.customerName}`,
                                  recipientName: row.customerPic || row.customerName,
                                  phone: row.customerPhone || first?.customerPhone,
                                  subject: `[${company.name}] Rekap Tagihan Belum Lunas — ${row.customerName}`,
                                  body,
                                });
                              }}
                              className="inline-flex items-center gap-1 rounded-md border border-sky-200 bg-sky-50 px-2 py-1 text-[10px] font-semibold text-sky-800 hover:bg-sky-600 hover:text-white"
                            >
                              <Send className="h-3 w-3" />
                              Ingatkan
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            ) : (
              <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 px-6 py-10 text-center text-xs text-slate-500">
                Tidak ada piutang terbuka saat ini. Semua invoice sudah Lunas atau masih Draft.
              </div>
            )}
          </div>
        )}

        {/* TAB: Laba Proyek (HPP Lengkap: Material + Reimbursement + Lembur) */}
        {activeTab === 'profit' && (
          <div className="space-y-5 p-4">
            {chartData.length > 0 ? (
              <div className="rounded-xl border border-slate-200 bg-slate-50/40 p-4">
                <div className="mb-3 flex items-center gap-2 text-xs font-bold text-slate-800">
                  <BarChart3 className="h-4 w-4 text-[#163A6C]" />
                  Perbandingan Kontrak (DPP) vs HPP Lengkap (Material, Reimburse, Lembur) vs Laba
                </div>
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartData} margin={{ top: 8, right: 16, left: 0, bottom: 4 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#475569' }} />
                      <YAxis
                        tickFormatter={(v) => formatShortRupiah(Number(v))}
                        tick={{ fontSize: 11, fill: '#475569' }}
                        width={76}
                      />
                      <Tooltip
                        formatter={(value) => formatRupiah(Number(value))}
                        labelFormatter={(_label, payload) =>
                          payload?.[0]?.payload?.fullTitle ?? String(_label)
                        }
                        contentStyle={{
                          borderRadius: '8px',
                          border: '1px solid #e2e8f0',
                          fontSize: '12px',
                        }}
                      />
                      <Legend wrapperStyle={{ fontSize: '12px' }} />
                      <Bar dataKey="Kontrak" fill="#163A6C" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="Material" stackId="hpp" fill="#d97706" />
                      <Bar dataKey="Reimburse" stackId="hpp" fill="#8b5cf6" />
                      <Bar dataKey="Lembur" stackId="hpp" fill="#0ea5e9" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="Laba" fill="#059669" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 px-6 py-10 text-center text-xs text-slate-500">
                Catat minimal 1 <strong>PO Pelanggan</strong> aktif untuk melihat grafik perbandingan nilai kontrak vs HPP aktual lengkap dan laba proyek.
              </div>
            )}

            <div className="overflow-x-auto rounded-lg border border-slate-200">
              <table className="w-full border-collapse text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="w-8 px-2 py-2.5" />
                    <th className="px-3 py-2.5">PO & Pelanggan</th>
                    <th className="px-3 py-2.5 text-right">Kontrak (DPP)</th>
                    <th className="px-3 py-2.5 text-right">Material</th>
                    <th className="px-3 py-2.5 text-right">Reimburse</th>
                    <th className="px-3 py-2.5 text-right">Lembur</th>
                    <th className="px-3 py-2.5 text-right">Laba & Margin</th>
                    <th className="px-3 py-2.5">Progres Bayar</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {profitRows.map((row) => {
                    const expanded = expandedPoId === row.po.id;
                    return (
                      <React.Fragment key={row.po.id}>
                        <tr className="hover:bg-slate-50/70">
                          <td className="px-2 py-3 text-center">
                            <button
                              type="button"
                              onClick={() => setExpandedPoId(expanded ? null : row.po.id)}
                              className="rounded p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-700"
                              title="Lihat rincian HPP lengkap"
                            >
                              {expanded ? (
                                <ChevronUp className="h-3.5 w-3.5" />
                              ) : (
                                <ChevronDown className="h-3.5 w-3.5" />
                              )}
                            </button>
                          </td>
                          <td className="px-3 py-3">
                            <div className="font-mono text-[11px] font-bold text-[#163A6C]">
                              {row.po.poNumber}
                            </div>
                            <div className="font-medium text-slate-900">{row.po.customerName}</div>
                            <div className="text-[10px] text-slate-500">
                              {row.po.linkedTaskIds.length} SPK • Est. BoQ {formatShortRupiah(row.po.estimatedCost)}
                            </div>
                          </td>
                          <td className="px-3 py-3 text-right tabular-nums font-semibold text-slate-900">
                            {formatRupiah(row.contractDpp)}
                          </td>
                          <td className="px-3 py-3 text-right tabular-nums text-amber-700">
                            {formatRupiah(row.hppInfo.materialCost)}
                          </td>
                          <td className="px-3 py-3 text-right tabular-nums text-violet-700">
                            {formatRupiah(row.hppInfo.expenseCost)}
                            {row.hppInfo.pendingExpenseCost > 0 && (
                              <div className="text-[9px] text-slate-400">
                                +{formatShortRupiah(row.hppInfo.pendingExpenseCost)} pending
                              </div>
                            )}
                          </td>
                          <td className="px-3 py-3 text-right tabular-nums text-sky-700">
                            {formatRupiah(row.hppInfo.overtimeCost)}
                            {row.hppInfo.overtimeHours > 0 && (
                              <div className="text-[9px] text-slate-400">
                                {row.hppInfo.overtimeHours} jam
                              </div>
                            )}
                          </td>
                          <td className="px-3 py-3 text-right tabular-nums">
                            <div
                              className={`font-bold ${
                                row.grossProfit >= 0 ? 'text-emerald-700' : 'text-rose-700'
                              }`}
                            >
                              {formatRupiah(row.grossProfit)}
                            </div>
                            <div className="text-[10px] font-semibold text-slate-500">
                              {row.marginPercent.toFixed(1)}%
                              {row.usingEstimate ? ' (est.)' : ''}
                            </div>
                          </td>
                          <td className="px-3 py-3 min-w-[150px]">
                            <div className="flex justify-between text-[10px] text-slate-600">
                              <span>{formatRupiah(row.paidTotal)}</span>
                              <span className="font-semibold">{row.paidPct.toFixed(0)}%</span>
                            </div>
                            <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-slate-200">
                              <div
                                className="h-full rounded-full bg-emerald-600 transition-all"
                                style={{ width: `${row.paidPct}%` }}
                              />
                            </div>
                            <div className="mt-0.5 text-[10px] text-slate-400">
                              Tertagih: {formatRupiah(row.invoicedTotal)}
                            </div>
                          </td>
                        </tr>
                        {expanded && (
                          <tr className="bg-slate-50/80">
                            <td colSpan={8} className="space-y-4 px-6 py-4">
                              {/* 1. Material */}
                              <div>
                                <div className="text-[11px] font-bold text-amber-800">
                                  1. Material Gudang ({row.hppInfo.materialDetails.length} baris — {formatRupiah(row.hppInfo.materialCost)})
                                </div>
                                {row.hppInfo.materialDetails.length > 0 ? (
                                  <table className="mt-1.5 w-full border-collapse text-[11px]">
                                    <thead>
                                      <tr className="border-b border-slate-200 text-slate-500">
                                        <th className="py-1 text-left">No. PR Gudang</th>
                                        <th className="py-1 text-left">Barang / Material</th>
                                        <th className="py-1 text-center">Net Keluar</th>
                                        <th className="py-1 text-right">Harga Satuan</th>
                                        <th className="py-1 text-right">Subtotal</th>
                                      </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-200/70">
                                      {row.hppInfo.materialDetails.map((d, idx) => (
                                        <tr key={`${d.requestNumber}-${idx}`}>
                                          <td className="py-1 font-mono text-slate-600">{d.requestNumber}</td>
                                          <td className="py-1 text-slate-800">{d.itemName}</td>
                                          <td className="py-1 text-center tabular-nums">{d.netQty} {d.unit}</td>
                                          <td className="py-1 text-right tabular-nums">{formatRupiah(d.unitPrice)}</td>
                                          <td className="py-1 text-right tabular-nums font-semibold">{formatRupiah(d.total)}</td>
                                        </tr>
                                      ))}
                                    </tbody>
                                  </table>
                                ) : (
                                  <div className="mt-1 text-[11px] text-slate-500">
                                    Belum ada material keluar dari gudang untuk PO ini.
                                  </div>
                                )}
                              </div>

                              {/* 2. Reimbursement */}
                              <div>
                                <div className="text-[11px] font-bold text-violet-800">
                                  2. Reimbursement Lapangan ({row.hppInfo.expenseDetails.length} klaim — {formatRupiah(row.hppInfo.expenseCost)} disetujui/dibayar)
                                </div>
                                {row.hppInfo.expenseDetails.length > 0 ? (
                                  <table className="mt-1.5 w-full border-collapse text-[11px]">
                                    <thead>
                                      <tr className="border-b border-slate-200 text-slate-500">
                                        <th className="py-1 text-left">Tanggal</th>
                                        <th className="py-1 text-left">Karyawan</th>
                                        <th className="py-1 text-left">Jenis & Keterangan</th>
                                        <th className="py-1 text-center">Status</th>
                                        <th className="py-1 text-right">Nominal</th>
                                      </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-200/70">
                                      {row.hppInfo.expenseDetails.map((d) => (
                                        <tr key={d.id}>
                                          <td className="py-1 text-slate-600">{formatDisplayDateID(d.date)}</td>
                                          <td className="py-1 text-slate-800">{d.employeeName}</td>
                                          <td className="py-1 text-slate-700">{d.type} — {d.description}</td>
                                          <td className="py-1 text-center text-[10px] font-semibold text-slate-600">{d.status}</td>
                                          <td className="py-1 text-right tabular-nums font-semibold">{formatRupiah(d.amount)}</td>
                                        </tr>
                                      ))}
                                    </tbody>
                                  </table>
                                ) : (
                                  <div className="mt-1 text-[11px] text-slate-500">
                                    Belum ada klaim reimbursement yang terhubung ke tugas/pelanggan/PO ini.
                                  </div>
                                )}
                              </div>

                              {/* 3. Lembur */}
                              <div>
                                <div className="text-[11px] font-bold text-sky-800">
                                  3. Lembur Teknisi Disetujui ({row.hppInfo.overtimeHours} jam — {formatRupiah(row.hppInfo.overtimeCost)})
                                </div>
                                {row.hppInfo.overtimeDetails.length > 0 ? (
                                  <table className="mt-1.5 w-full border-collapse text-[11px]">
                                    <thead>
                                      <tr className="border-b border-slate-200 text-slate-500">
                                        <th className="py-1 text-left">Tanggal</th>
                                        <th className="py-1 text-left">Teknisi</th>
                                        <th className="py-1 text-left">Alasan</th>
                                        <th className="py-1 text-center">Jam × Tarif</th>
                                        <th className="py-1 text-right">Biaya</th>
                                      </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-200/70">
                                      {row.hppInfo.overtimeDetails.map((d) => (
                                        <tr key={d.id}>
                                          <td className="py-1 text-slate-600">{formatDisplayDateID(d.date)}</td>
                                          <td className="py-1 text-slate-800">{d.employeeName}</td>
                                          <td className="py-1 text-slate-700">{d.reason}</td>
                                          <td className="py-1 text-center tabular-nums">{d.hours}j × {formatRupiah(d.rate)}</td>
                                          <td className="py-1 text-right tabular-nums font-semibold">{formatRupiah(d.amount)}</td>
                                        </tr>
                                      ))}
                                    </tbody>
                                  </table>
                                ) : (
                                  <div className="mt-1 text-[11px] text-slate-500">
                                    Belum ada lembur teknisi disetujui pada tanggal/SPK PO ini.
                                    {row.po.linkedTaskIds.length > 0 && (
                                      <span className="ml-1">
                                        (SPK: {row.po.linkedTaskIds
                                          .map((id) => taskById.get(id)?.title)
                                          .filter(Boolean)
                                          .join(', ')})
                                      </span>
                                    )}
                                  </div>
                                )}
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* MODAL: Create / Edit BoQ */}
      {boqModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-3 backdrop-blur-[2px]">
          <form
            onSubmit={handleSaveBoq}
            className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-5 py-3">
              <h3 className="text-sm font-bold text-slate-900">
                {editingBoqId ? 'Edit BoQ' : 'Buat BoQ (Bill of Quantity) Baru'}
              </h3>
              <button
                type="button"
                onClick={() => setBoqModalOpen(false)}
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto p-5 text-xs">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label className="mb-1 block font-semibold text-slate-700">Judul Proyek *</label>
                  <input
                    required
                    type="text"
                    value={boqForm.title}
                    onChange={(e) => setBoqForm((f) => ({ ...f, title: e.target.value }))}
                    placeholder="mis. Instalasi FO Dedicated 100 Mbps Gedung A"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-[#163A6C]"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Tanggal</label>
                  <input
                    type="date"
                    value={boqForm.createdDate}
                    onChange={(e) => setBoqForm((f) => ({ ...f, createdDate: e.target.value }))}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-[#163A6C]"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Pilih dari Master Pelanggan</label>
                  <select
                    value={boqForm.customerId}
                    onChange={(e) => handleSelectCustomerForBoq(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 outline-none focus:border-[#163A6C]"
                  >
                    <option value="">-- Ketik Manual --</option>
                    {customers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Nama Pelanggan *</label>
                  <input
                    required
                    type="text"
                    value={boqForm.customerName}
                    onChange={(e) => setBoqForm((f) => ({ ...f, customerName: e.target.value }))}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-[#163A6C]"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">PIC / No. HP</label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={boqForm.customerPic}
                      onChange={(e) => setBoqForm((f) => ({ ...f, customerPic: e.target.value }))}
                      placeholder="PIC"
                      className="w-1/2 rounded-lg border border-slate-300 px-2.5 py-2 outline-none focus:border-[#163A6C]"
                    />
                    <input
                      type="text"
                      value={boqForm.customerPhone}
                      onChange={(e) => setBoqForm((f) => ({ ...f, customerPhone: e.target.value }))}
                      placeholder="08xx"
                      className="w-1/2 rounded-lg border border-slate-300 px-2.5 py-2 outline-none focus:border-[#163A6C]"
                    />
                  </div>
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block font-semibold text-slate-700">Alamat Lokasi</label>
                  <input
                    type="text"
                    value={boqForm.customerAddress}
                    onChange={(e) => setBoqForm((f) => ({ ...f, customerAddress: e.target.value }))}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-[#163A6C]"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Status BoQ</label>
                  <select
                    value={boqForm.status}
                    onChange={(e) => setBoqForm((f) => ({ ...f, status: e.target.value as BoqStatus }))}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 outline-none focus:border-[#163A6C]"
                  >
                    <option value="Draft">Draft</option>
                    <option value="Siap Ditawarkan">Siap Ditawarkan</option>
                    <option value="Dikonversi">Dikonversi</option>
                  </select>
                </div>
              </div>

              {/* Add item toolbar */}
              <div className="flex flex-wrap items-end gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
                <div className="min-w-[240px] flex-1">
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    Tambah dari Katalog Inventory
                  </label>
                  <select
                    value={pickerItemId}
                    onChange={(e) => setPickerItemId(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs outline-none focus:border-[#163A6C]"
                  >
                    <option value="">-- Pilih perangkat / material --</option>
                    {catalog.map((item) => (
                      <option key={item.id} value={item.id}>
                        [{item.code}] {item.name} — HPP {formatRupiah(item.unitPrice ?? 0)}/{item.unit} (stok: {item.stock})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="w-20">
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">Qty</label>
                  <input
                    type="number"
                    min={1}
                    value={pickerQty}
                    onChange={(e) => setPickerQty(Math.max(1, Number(e.target.value) || 1))}
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs outline-none focus:border-[#163A6C]"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleAddCatalogLine}
                  disabled={!pickerItemId}
                  className="inline-flex items-center gap-1 rounded-lg bg-[#163A6C] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#102C54] disabled:opacity-40"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Tambah Item
                </button>
                <button
                  type="button"
                  onClick={() => handleAddCustomLine('Jasa Instalasi')}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Baris Jasa / Manual
                </button>
              </div>

              {/* Lines table */}
              <div className="overflow-x-auto rounded-lg border border-slate-200">
                <table className="w-full border-collapse text-left text-[11px]">
                  <thead className="bg-slate-100 font-semibold text-slate-600">
                    <tr>
                      <th className="px-2 py-2 w-36">Kategori</th>
                      <th className="px-2 py-2 min-w-[180px]">Nama Barang / Jasa</th>
                      <th className="px-2 py-2 w-16 text-center">Qty</th>
                      <th className="px-2 py-2 w-20 text-center">Satuan</th>
                      <th className="px-2 py-2 w-28 text-right">HPP Sat.</th>
                      <th className="px-2 py-2 w-28 text-right">Harga Jual Sat.</th>
                      <th className="px-2 py-2 w-28 text-right">Subtotal</th>
                      <th className="px-2 py-2 w-8" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {boqForm.lines.map((line, idx) => (
                      <tr key={line.id}>
                        <td className="p-1.5">
                          <select
                            value={line.category}
                            onChange={(e) => {
                              const val = e.target.value as BoqLineCategory;
                              setBoqForm((f) => ({
                                ...f,
                                lines: f.lines.map((l, i) => (i === idx ? { ...l, category: val } : l)),
                              }));
                            }}
                            className="w-full rounded border border-slate-200 bg-white px-1.5 py-1 outline-none"
                          >
                            {BOQ_CATEGORIES.map((c) => (
                              <option key={c} value={c}>
                                {c}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="p-1.5">
                          <input
                            type="text"
                            value={line.name}
                            onChange={(e) =>
                              setBoqForm((f) => ({
                                ...f,
                                lines: f.lines.map((l, i) =>
                                  i === idx ? { ...l, name: e.target.value } : l,
                                ),
                              }))
                            }
                            placeholder="Nama item / uraian jasa"
                            className="w-full rounded border border-slate-200 px-2 py-1 outline-none focus:border-[#163A6C]"
                          />
                        </td>
                        <td className="p-1.5">
                          <input
                            type="number"
                            min={0}
                            step="any"
                            value={line.qty}
                            onChange={(e) =>
                              setBoqForm((f) => ({
                                ...f,
                                lines: f.lines.map((l, i) =>
                                  i === idx ? { ...l, qty: Math.max(0, Number(e.target.value) || 0) } : l,
                                ),
                              }))
                            }
                            className="w-full rounded border border-slate-200 px-1.5 py-1 text-center tabular-nums outline-none"
                          />
                        </td>
                        <td className="p-1.5">
                          <input
                            type="text"
                            value={line.unit}
                            onChange={(e) =>
                              setBoqForm((f) => ({
                                ...f,
                                lines: f.lines.map((l, i) =>
                                  i === idx ? { ...l, unit: e.target.value } : l,
                                ),
                              }))
                            }
                            className="w-full rounded border border-slate-200 px-1.5 py-1 text-center outline-none"
                          />
                        </td>
                        <td className="p-1.5">
                          <input
                            type="number"
                            min={0}
                            value={line.unitCost}
                            onChange={(e) => {
                              const nextCost = Math.max(0, Number(e.target.value) || 0);
                              setBoqForm((f) => ({
                                ...f,
                                lines: f.lines.map((l, i) =>
                                  i === idx
                                    ? {
                                        ...l,
                                        unitCost: nextCost,
                                        unitPrice: l.manualPriceOverride
                                          ? l.unitPrice
                                          : computeLineUnitPrice(nextCost, f.marginPercent),
                                      }
                                    : l,
                                ),
                              }));
                            }}
                            className="w-full rounded border border-slate-200 px-2 py-1 text-right tabular-nums outline-none"
                          />
                        </td>
                        <td className="p-1.5">
                          <input
                            type="number"
                            min={0}
                            value={line.unitPrice}
                            onChange={(e) => {
                              const nextPrice = Math.max(0, Number(e.target.value) || 0);
                              setBoqForm((f) => ({
                                ...f,
                                lines: f.lines.map((l, i) =>
                                  i === idx
                                    ? { ...l, unitPrice: nextPrice, manualPriceOverride: true }
                                    : l,
                                ),
                              }));
                            }}
                            className="w-full rounded border border-slate-200 px-2 py-1 text-right tabular-nums font-semibold text-[#163A6C] outline-none"
                          />
                        </td>
                        <td className="px-2 py-1.5 text-right tabular-nums font-bold text-slate-900">
                          {formatRupiah(line.qty * line.unitPrice)}
                        </td>
                        <td className="p-1.5 text-center">
                          <button
                            type="button"
                            onClick={() =>
                              setBoqForm((f) => ({
                                ...f,
                                lines: f.lines.filter((_, i) => i !== idx),
                              }))
                            }
                            className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                    {boqForm.lines.length === 0 && (
                      <tr>
                        <td colSpan={8} className="px-3 py-6 text-center text-slate-400">
                          Tambahkan perangkat dari katalog atau baris jasa manual di atas.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {/* Calculation & Notes */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-3">
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                        Margin Default (%)
                      </label>
                      <input
                        type="number"
                        step="any"
                        value={boqForm.marginPercent}
                        onChange={(e) => handleApplyGlobalMargin(Number(e.target.value) || 0)}
                        className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 tabular-nums outline-none focus:border-[#163A6C]"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                        Diskon (Rp)
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={boqForm.discountAmount}
                        onChange={(e) =>
                          setBoqForm((f) => ({
                            ...f,
                            discountAmount: Math.max(0, Number(e.target.value) || 0),
                          }))
                        }
                        className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 tabular-nums outline-none focus:border-[#163A6C]"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                        PPN (%)
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={boqForm.ppnPercent}
                        onChange={(e) =>
                          setBoqForm((f) => ({
                            ...f,
                            ppnPercent: Math.max(0, Math.min(100, Number(e.target.value) || 0)),
                          }))
                        }
                        className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 tabular-nums outline-none focus:border-[#163A6C]"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                      Catatan BoQ
                    </label>
                    <textarea
                      rows={2}
                      value={boqForm.notes}
                      onChange={(e) => setBoqForm((f) => ({ ...f, notes: e.target.value }))}
                      className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 outline-none focus:border-[#163A6C]"
                    />
                  </div>
                </div>

                <div className="space-y-1.5 rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs">
                  <div className="flex justify-between text-slate-500">
                    <span>Total HPP</span>
                    <span className="tabular-nums">{formatRupiah(boqFormTotals.costSubtotal)}</span>
                  </div>
                  <div className="flex justify-between text-slate-700">
                    <span>Subtotal Jual</span>
                    <span className="tabular-nums font-medium">{formatRupiah(boqFormTotals.sellSubtotal)}</span>
                  </div>
                  <div className="flex justify-between text-rose-700">
                    <span>Diskon</span>
                    <span className="tabular-nums">-{formatRupiah(boqFormTotals.discountAmount)}</span>
                  </div>
                  <div className="flex justify-between text-slate-700">
                    <span>DPP</span>
                    <span className="tabular-nums font-medium">{formatRupiah(boqFormTotals.dpp)}</span>
                  </div>
                  <div className="flex justify-between text-slate-700">
                    <span>PPN ({boqFormTotals.ppnPercent}%)</span>
                    <span className="tabular-nums font-medium">{formatRupiah(boqFormTotals.ppnAmount)}</span>
                  </div>
                  <div className="flex justify-between border-t border-slate-300 pt-2 text-sm font-extrabold text-[#163A6C]">
                    <span>Grand Total</span>
                    <span className="tabular-nums">{formatRupiah(boqFormTotals.grandTotal)}</span>
                  </div>
                  <div className="flex justify-between border-t border-dashed border-slate-300 pt-1.5 font-semibold text-emerald-700">
                    <span>Estimasi Laba ({boqFormTotals.estimatedMarginPercent.toFixed(1)}%)</span>
                    <span className="tabular-nums">{formatRupiah(boqFormTotals.estimatedGrossProfit)}</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3">
              <button
                type="button"
                onClick={() => setBoqModalOpen(false)}
                className="rounded-lg border border-slate-300 bg-white px-4 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
              >
                Batal
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#163A6C] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#102C54]"
              >
                Simpan BoQ
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: Edit Quotation */}
      {editingQuotation && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-3 backdrop-blur-[2px]">
          <form
            onSubmit={handleSaveQuotation}
            className="flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-5 py-3">
              <h3 className="text-sm font-bold text-slate-900">
                Edit Penawaran {editingQuotation.quotationNumber}
              </h3>
              <button
                type="button"
                onClick={() => setEditingQuotation(null)}
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 space-y-3 overflow-y-auto p-5 text-xs">
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Status</label>
                  <select
                    value={quoForm.status}
                    onChange={(e) => setQuoForm((f) => ({ ...f, status: e.target.value as QuotationStatus }))}
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 outline-none"
                  >
                    {(['Draft', 'Terkirim', 'Negosiasi', 'Deal', 'Ditolak'] as QuotationStatus[]).map(
                      (st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ),
                    )}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Tanggal Terbit</label>
                  <input
                    type="date"
                    value={quoForm.issueDate}
                    onChange={(e) => setQuoForm((f) => ({ ...f, issueDate: e.target.value }))}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-2 outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Berlaku s/d</label>
                  <input
                    type="date"
                    value={quoForm.validUntil}
                    onChange={(e) => setQuoForm((f) => ({ ...f, validUntil: e.target.value }))}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-2 outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-700">Syarat Pembayaran</label>
                <input
                  type="text"
                  value={quoForm.paymentTerms}
                  onChange={(e) => setQuoForm((f) => ({ ...f, paymentTerms: e.target.value }))}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-700">Catatan</label>
                <textarea
                  rows={2}
                  value={quoForm.notes}
                  onChange={(e) => setQuoForm((f) => ({ ...f, notes: e.target.value }))}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Nama Penandatangan</label>
                  <input
                    type="text"
                    value={quoForm.signerName}
                    onChange={(e) => setQuoForm((f) => ({ ...f, signerName: e.target.value }))}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Jabatan</label>
                  <input
                    type="text"
                    value={quoForm.signerTitle}
                    onChange={(e) => setQuoForm((f) => ({ ...f, signerTitle: e.target.value }))}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 outline-none"
                  />
                </div>
              </div>
              <SignatureCanvas
                label="Tanda Tangan Penawaran"
                initialDataUrl={quoForm.signatureDataUrl}
                onChange={(url) => setQuoForm((f) => ({ ...f, signatureDataUrl: url }))}
              />
            </div>
            <div className="flex justify-end gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3">
              <button
                type="button"
                onClick={() => setEditingQuotation(null)}
                className="rounded-lg border border-slate-300 bg-white px-4 py-1.5 text-xs font-semibold text-slate-700"
              >
                Batal
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#163A6C] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#102C54]"
              >
                Simpan Perubahan
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: Convert Quotation → PO Pelanggan */}
      {convertQuo && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-3 backdrop-blur-[2px]">
          <form
            onSubmit={handleSubmitConvertPo}
            className="w-full max-w-md overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-5 py-3">
              <h3 className="text-sm font-bold text-slate-900">Catat PO Pelanggan</h3>
              <button
                type="button"
                onClick={() => setConvertQuo(null)}
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-3 p-5 text-xs">
              <div className="rounded-lg border border-sky-200 bg-sky-50/70 p-3 text-slate-700">
                <div className="font-bold text-[#163A6C]">{convertQuo.quotationNumber}</div>
                <div>{convertQuo.title}</div>
                <div className="mt-0.5 text-[11px] text-slate-500">{convertQuo.customerName}</div>
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-700">
                  Nomor PO / Kontrak dari Pelanggan *
                </label>
                <input
                  required
                  type="text"
                  value={convertPoNumber}
                  onChange={(e) => setConvertPoNumber(e.target.value)}
                  placeholder="mis. 045/PO-IT/XII/2026"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono outline-none focus:border-[#163A6C]"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Tanggal PO</label>
                  <input
                    type="date"
                    value={convertPoDate}
                    onChange={(e) => setConvertPoDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-2 outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Target Selesai</label>
                  <input
                    type="date"
                    value={convertPoTarget}
                    onChange={(e) => setConvertPoTarget(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-2 outline-none"
                  />
                </div>
              </div>
            </div>
            <div className="flex justify-end gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3">
              <button
                type="button"
                onClick={() => setConvertQuo(null)}
                className="rounded-lg border border-slate-300 bg-white px-4 py-1.5 text-xs font-semibold text-slate-700"
              >
                Batal
              </button>
              <button
                type="submit"
                className="rounded-lg bg-emerald-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
              >
                Simpan PO Pelanggan
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: Standalone Create / Edit PO Pelanggan */}
      {poModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-3 backdrop-blur-[2px]">
          <form
            onSubmit={handleSavePo}
            className="flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-5 py-3">
              <h3 className="text-sm font-bold text-slate-900">
                {editingPoId ? 'Edit PO Pelanggan' : 'Catat PO Pelanggan Manual'}
              </h3>
              <button
                type="button"
                onClick={() => setPoModalOpen(false)}
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 space-y-3 overflow-y-auto p-5 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">No. PO Pelanggan *</label>
                  <input
                    required
                    type="text"
                    value={poForm.poNumber}
                    onChange={(e) => setPoForm((f) => ({ ...f, poNumber: e.target.value }))}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono outline-none focus:border-[#163A6C]"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Status</label>
                  <select
                    value={poForm.status}
                    onChange={(e) => setPoForm((f) => ({ ...f, status: e.target.value as CustomerPoStatus }))}
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 outline-none"
                  >
                    {(['Aktif', 'Berjalan', 'Selesai', 'Dibatalkan'] as CustomerPoStatus[]).map(
                      (st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ),
                    )}
                  </select>
                </div>
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-700">Judul Pekerjaan / Proyek *</label>
                <input
                  required
                  type="text"
                  value={poForm.title}
                  onChange={(e) => setPoForm((f) => ({ ...f, title: e.target.value }))}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-[#163A6C]"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Pilih Pelanggan</label>
                  <select
                    value={poForm.customerId}
                    onChange={(e) => {
                      const c = customers.find((x) => x.id === e.target.value);
                      if (c) {
                        setPoForm((f) => ({
                          ...f,
                          customerId: c.id,
                          customerName: c.name,
                          customerPic: c.pic,
                          customerAddress: c.address,
                          customerPhone: c.phone ?? f.customerPhone,
                          customerMapsUrl: c.mapsUrl ?? f.customerMapsUrl,
                          paymentTerms: c.paymentTerms ?? f.paymentTerms,
                        }));
                      } else {
                        setPoForm((f) => ({ ...f, customerId: '' }));
                      }
                    }}
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 outline-none"
                  >
                    <option value="">-- Ketik Manual --</option>
                    {customers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Nama Pelanggan *</label>
                  <input
                    required
                    type="text"
                    value={poForm.customerName}
                    onChange={(e) => setPoForm((f) => ({ ...f, customerName: e.target.value }))}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 outline-none"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Tanggal PO</label>
                  <input
                    type="date"
                    value={poForm.poDate}
                    onChange={(e) => setPoForm((f) => ({ ...f, poDate: e.target.value }))}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-2 outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Target Selesai</label>
                  <input
                    type="date"
                    value={poForm.targetDate}
                    onChange={(e) => setPoForm((f) => ({ ...f, targetDate: e.target.value }))}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-2 outline-none"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Subtotal (Rp)</label>
                  <input
                    type="number"
                    min={0}
                    value={poForm.subtotal}
                    onChange={(e) => setPoForm((f) => ({ ...f, subtotal: Math.max(0, Number(e.target.value) || 0) }))}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-2 tabular-nums outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Diskon (Rp)</label>
                  <input
                    type="number"
                    min={0}
                    value={poForm.discountAmount}
                    onChange={(e) => setPoForm((f) => ({ ...f, discountAmount: Math.max(0, Number(e.target.value) || 0) }))}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-2 tabular-nums outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">PPN (%)</label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={poForm.ppnPercent}
                    onChange={(e) => setPoForm((f) => ({ ...f, ppnPercent: Math.max(0, Math.min(100, Number(e.target.value) || 0)) }))}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-2 tabular-nums outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Est. HPP (Rp)</label>
                  <input
                    type="number"
                    min={0}
                    value={poForm.estimatedCost}
                    onChange={(e) => setPoForm((f) => ({ ...f, estimatedCost: Math.max(0, Number(e.target.value) || 0) }))}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-2 tabular-nums outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-700">Syarat Pembayaran</label>
                <input
                  type="text"
                  value={poForm.paymentTerms}
                  onChange={(e) => setPoForm((f) => ({ ...f, paymentTerms: e.target.value }))}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-700">Catatan / Ref. File PO</label>
                <textarea
                  rows={2}
                  value={poForm.notes}
                  onChange={(e) => setPoForm((f) => ({ ...f, notes: e.target.value }))}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 outline-none"
                />
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-slate-700">Lampiran PDF / Foto PO Pelanggan</span>
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100">
                    <Upload className="h-3 w-3" />
                    Unggah File
                    <input
                      type="file"
                      accept=".pdf,image/png,image/jpeg,image/webp"
                      onChange={handlePoFileChange}
                      className="hidden"
                    />
                  </label>
                </div>
                <div className="text-[10px] text-slate-500">Format: PDF, PNG, JPG, WEBP (maks. 2 MB)</div>
                {uploadError && <div className="text-[11px] font-semibold text-rose-600">{uploadError}</div>}
                {poForm.attachmentName && poForm.attachmentDataUrl && (
                  <div className="flex items-center justify-between gap-2 rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1.5">
                    <a
                      href={poForm.attachmentDataUrl}
                      download={poForm.attachmentName}
                      className="inline-flex items-center gap-1.5 truncate text-[11px] font-semibold text-emerald-800 hover:underline"
                    >
                      <Paperclip className="h-3 w-3 shrink-0" />
                      {poForm.attachmentName}
                    </a>
                    <button
                      type="button"
                      onClick={() =>
                        setPoForm((f) => ({
                          ...f,
                          attachmentName: undefined,
                          attachmentDataUrl: undefined,
                          attachmentType: undefined,
                        }))
                      }
                      className="text-rose-600 hover:text-rose-800"
                      title="Hapus lampiran"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
              </div>
            </div>
            <div className="flex justify-end gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3">
              <button
                type="button"
                onClick={() => setPoModalOpen(false)}
                className="rounded-lg border border-slate-300 bg-white px-4 py-1.5 text-xs font-semibold text-slate-700"
              >
                Batal
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#163A6C] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#102C54]"
              >
                Simpan PO
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: Turunkan PO ke Jadwal Pekerjaan / SPK */}
      {taskFromPo && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-3 backdrop-blur-[2px]">
          <form
            onSubmit={handleSubmitTaskFromPo}
            className="flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-5 py-3">
              <h3 className="text-sm font-bold text-slate-900">
                Turunkan PO ke Jadwal Pekerjaan / SPK
              </h3>
              <button
                type="button"
                onClick={() => setTaskFromPo(null)}
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 space-y-3 overflow-y-auto p-5 text-xs">
              <div className="rounded-lg border border-sky-200 bg-sky-50/70 p-3 text-slate-700">
                Otomatis membuat jadwal kerja di menu <strong>Jadwal Pekerjaan</strong> dan meneruskan daftar material ke antrian <strong>Admin Gudang</strong>.
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-700">Judul Pekerjaan *</label>
                <input
                  required
                  type="text"
                  value={taskPoForm.title}
                  onChange={(e) => setTaskPoForm((f) => ({ ...f, title: e.target.value }))}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 outline-none"
                />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Tanggal</label>
                  <input
                    type="date"
                    value={taskPoForm.date}
                    onChange={(e) => setTaskPoForm((f) => ({ ...f, date: e.target.value }))}
                    className="w-full rounded-lg border border-slate-300 px-2 py-2 outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Divisi</label>
                  <select
                    value={taskPoForm.divisionId}
                    onChange={(e) => setTaskPoForm((f) => ({ ...f, divisionId: e.target.value }))}
                    className="w-full rounded-lg border border-slate-300 bg-white px-2 py-2 outline-none"
                  >
                    {divisions.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Prioritas</label>
                  <select
                    value={taskPoForm.priority}
                    onChange={(e) =>
                      setTaskPoForm((f) => ({ ...f, priority: e.target.value as WorkTaskPriority }))
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-2 py-2 outline-none"
                  >
                    <option value="Rendah">Rendah</option>
                    <option value="Sedang">Sedang</option>
                    <option value="Tinggi">Tinggi</option>
                    <option value="Mendesak">Mendesak</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-700">Pilih Tim Teknisi</label>
                <div className="flex max-h-28 flex-wrap gap-1.5 overflow-y-auto rounded-lg border border-slate-200 p-2">
                  {employees.map((emp) => {
                    const checked = taskPoForm.assigneeIds.includes(emp.id);
                    return (
                      <button
                        key={emp.id}
                        type="button"
                        onClick={() =>
                          setTaskPoForm((f) => ({
                            ...f,
                            assigneeIds: checked
                              ? f.assigneeIds.filter((id) => id !== emp.id)
                              : [...f.assigneeIds, emp.id],
                          }))
                        }
                        className={`rounded-md border px-2 py-1 text-[11px] font-medium transition-colors ${
                          checked
                            ? 'border-[#163A6C] bg-[#163A6C] text-white'
                            : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        {emp.name}
                      </button>
                    );
                  })}
                </div>
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-700">
                  Daftar Tool / Material (otomatis ke Admin Gudang)
                </label>
                <textarea
                  rows={4}
                  value={taskPoForm.toolsMaterials}
                  onChange={(e) => setTaskPoForm((f) => ({ ...f, toolsMaterials: e.target.value }))}
                  placeholder="2x MikroTik RB4011&#10;100x Kabel Dropcore"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-[11px] outline-none"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3">
              <button
                type="button"
                onClick={() => setTaskFromPo(null)}
                className="rounded-lg border border-slate-300 bg-white px-4 py-1.5 text-xs font-semibold text-slate-700"
              >
                Batal
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#163A6C] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#102C54]"
              >
                Buat Jadwal & Kirim ke Gudang
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: Create / Edit Invoice */}
      {invoiceModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-3 backdrop-blur-[2px]">
          <form
            onSubmit={handleSaveInvoice}
            className="flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-5 py-3">
              <h3 className="text-sm font-bold text-slate-900">
                {editingInvoiceId ? 'Edit Invoice' : 'Buat Invoice Termin Baru'}
              </h3>
              <button
                type="button"
                onClick={() => setInvoiceModalOpen(false)}
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 space-y-3 overflow-y-auto p-5 text-xs">
              <div>
                <label className="mb-1 block font-semibold text-slate-700">Pilih PO Pelanggan *</label>
                <select
                  required
                  disabled={Boolean(editingInvoiceId)}
                  value={invForm.customerPoId}
                  onChange={(e) => handleInvoicePctChange(invForm.percentOfContract, e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 outline-none disabled:bg-slate-100"
                >
                  {customerPos.map((po) => (
                    <option key={po.id} value={po.id}>
                      {po.poNumber} — {po.customerName} ({formatRupiah(po.grandTotal)})
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Jenis</label>
                  <select
                    value={invForm.type}
                    onChange={(e) => setInvForm((f) => ({ ...f, type: e.target.value as ProjectInvoiceType }))}
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 outline-none"
                  >
                    <option value="DP">DP</option>
                    <option value="Termin">Termin</option>
                    <option value="Pelunasan">Pelunasan</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Porsi (%)</label>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={invForm.percentOfContract}
                    onChange={(e) => handleInvoicePctChange(Math.max(0, Math.min(100, Number(e.target.value) || 0)))}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-2 tabular-nums outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Status</label>
                  <select
                    value={invForm.status}
                    onChange={(e) => setInvForm((f) => ({ ...f, status: e.target.value as ProjectInvoiceStatus }))}
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 outline-none"
                  >
                    <option value="Draft">Draft</option>
                    <option value="Terbit">Terbit</option>
                    <option value="Lunas">Lunas</option>
                  </select>
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {[30, 50, 70, 100].map((pct) => (
                  <button
                    key={pct}
                    type="button"
                    onClick={() => handleInvoicePctChange(pct)}
                    className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-200"
                  >
                    {pct}%
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-2">
                  <label className="mb-1 block font-semibold text-slate-700">Nominal DPP (Rp)</label>
                  <input
                    type="number"
                    min={0}
                    value={invForm.amount}
                    onChange={(e) => setInvForm((f) => ({ ...f, amount: Math.max(0, Number(e.target.value) || 0) }))}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 tabular-nums font-bold text-[#163A6C] outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">PPN (%)</label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={invForm.ppnPercent}
                    onChange={(e) => setInvForm((f) => ({ ...f, ppnPercent: Math.max(0, Math.min(100, Number(e.target.value) || 0)) }))}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-2 tabular-nums outline-none"
                  />
                </div>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 flex justify-between text-xs font-bold text-[#163A6C]">
                <span>Total Tagihan (+ PPN {invForm.ppnPercent}%)</span>
                <span className="tabular-nums">
                  {formatRupiah(invForm.amount + Math.round((invForm.amount * invForm.ppnPercent) / 100))}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Tanggal Terbit</label>
                  <input
                    type="date"
                    value={invForm.issueDate}
                    onChange={(e) => setInvForm((f) => ({ ...f, issueDate: e.target.value }))}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-2 outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Jatuh Tempo</label>
                  <input
                    type="date"
                    value={invForm.dueDate}
                    onChange={(e) => setInvForm((f) => ({ ...f, dueDate: e.target.value }))}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-2 outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-700">Informasi Rekening</label>
                <textarea
                  rows={2}
                  value={invForm.bankInfo}
                  onChange={(e) => setInvForm((f) => ({ ...f, bankInfo: e.target.value }))}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-700">Nama Penandatangan</label>
                <input
                  type="text"
                  value={invForm.signerName}
                  onChange={(e) => setInvForm((f) => ({ ...f, signerName: e.target.value }))}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 outline-none"
                />
              </div>
              <SignatureCanvas
                label="Tanda Tangan Invoice"
                initialDataUrl={invForm.signatureDataUrl}
                onChange={(url) => setInvForm((f) => ({ ...f, signatureDataUrl: url }))}
              />
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-slate-700">Upload Bukti Bayar / Transfer</span>
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100">
                    <Upload className="h-3 w-3" />
                    Unggah Bukti
                    <input
                      type="file"
                      accept=".pdf,image/png,image/jpeg,image/webp"
                      onChange={handlePaymentProofChange}
                      className="hidden"
                    />
                  </label>
                </div>
                <div className="text-[10px] text-slate-500">Format: PDF, PNG, JPG, WEBP (maks. 2 MB)</div>
                {uploadError && <div className="text-[11px] font-semibold text-rose-600">{uploadError}</div>}
                {invForm.paymentProofName && invForm.paymentProofDataUrl && (
                  <div className="flex items-center justify-between gap-2 rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1.5">
                    <a
                      href={invForm.paymentProofDataUrl}
                      download={invForm.paymentProofName}
                      className="inline-flex items-center gap-1.5 truncate text-[11px] font-semibold text-emerald-800 hover:underline"
                    >
                      <Paperclip className="h-3 w-3 shrink-0" />
                      {invForm.paymentProofName}
                    </a>
                    <button
                      type="button"
                      onClick={() =>
                        setInvForm((f) => ({
                          ...f,
                          paymentProofName: undefined,
                          paymentProofDataUrl: undefined,
                          paymentProofType: undefined,
                        }))
                      }
                      className="text-rose-600 hover:text-rose-800"
                      title="Hapus bukti bayar"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
              </div>
            </div>
            <div className="flex justify-end gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3">
              <button
                type="button"
                onClick={() => setInvoiceModalOpen(false)}
                className="rounded-lg border border-slate-300 bg-white px-4 py-1.5 text-xs font-semibold text-slate-700"
              >
                Batal
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#163A6C] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#102C54]"
              >
                Simpan Invoice
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Printable Preview Modal */}
      <SalesDocumentPrintModal
        open={Boolean(printPayload)}
        payload={printPayload}
        company={company}
        onClose={() => setPrintPayload(null)}
      />

      {/* Quick Message Modal (WA / Email / Telegram) */}
      <QuickMessageModal
        open={Boolean(messagePayload)}
        initial={messagePayload}
        onClose={() => setMessagePayload(null)}
      />
    </div>
  );
};
