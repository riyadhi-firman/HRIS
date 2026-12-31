import React, { useMemo, useRef, useState } from 'react';
import {
  Building2,
  CalendarClock,
  Check,
  Copy,
  Cpu,
  Download,
  ExternalLink,
  Eye,
  FileDown,
  FileSpreadsheet,
  FileText,
  Hash,
  Mail,
  MapPin,
  MessageCircle,
  Pencil,
  Phone,
  Plus,
  Printer,
  Receipt,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  CustomerInstalledAsset,
  CustomerItem,
  CustomerPoRecord,
  CustomerSegment,
  CustomerStatus,
  Division,
  Employee,
  IncidentTicket,
  PmBastRecord,
  ProjectInvoiceRecord,
  ToolMaterialItem,
  WorkTask,
} from '../types';
import { downloadCSV, formatDisplayDateID } from '../utils/date';
import { getGoogleMapsLabel, resolveGoogleMapsUrl } from '../utils/maps';
import {
  exportCustomersToExcel,
  downloadCustomersTemplate,
  parseCustomersExcelFile,
} from '../utils/masterExcel';
import { buildMailtoUrl, buildWhatsAppUrl } from '../utils/messaging';
import { formatRupiah } from '../utils/payroll';
import { exportCustomerMonthlySlaPmPdf } from '../utils/pdfExport';
import { computeEffectiveInvoiceStatus, diffDaysISO } from '../utils/sales';
import { CustomerAssetsPanel } from './CustomerAssetsPanel';

interface CustomersViewProps {
  companyName?: string;
  customersCatalog: CustomerItem[];
  workTasks: WorkTask[];
  pmRecords?: PmBastRecord[];
  incidentTickets?: IncidentTicket[];
  customerAssets?: CustomerInstalledAsset[];
  toolsCatalog?: ToolMaterialItem[];
  customerPos?: CustomerPoRecord[];
  projectInvoices?: ProjectInvoiceRecord[];
  divisions: Division[];
  employees: Employee[];
  onAddCustomer: (item: Omit<CustomerItem, 'id'>) => void;
  onUpdateCustomerCatalog: (
    item: CustomerItem,
    originalNormalizedName: string,
  ) => void;
  onDeleteCustomer: (customerId: string) => void;
  onImportCustomers: (
    items: Array<Omit<CustomerItem, 'id'>>,
    mode: 'append' | 'replace',
  ) => void;
  onUpdateCustomerAcrossTasks: (
    originalNormalizedName: string,
    next: {
      customerName: string;
      customerPic: string;
      customerAddress: string;
      customerService: string;
      profile?: Omit<CustomerItem, 'id' | 'name' | 'pic' | 'address' | 'service'>;
    },
  ) => void;
  onAddCustomerAsset?: (asset: Omit<CustomerInstalledAsset, 'id' | 'createdAt'>) => void;
  onUpdateCustomerAsset?: (asset: CustomerInstalledAsset) => void;
  onDeleteCustomerAsset?: (assetId: string) => void;
}

import {
  CUSTOMER_SEGMENTS,
  CUSTOMER_STATUSES,
  CustomerFormState,
  EMPTY_CUSTOMER_FORM as EMPTY_FORM,
  PAYMENT_TERMS_SUGGESTIONS,
  splitVerticalValues,
  STATUS_BADGE_STYLE,
  suggestNextCustomerCode,
  UnifiedCustomer,
} from '../modules/customers/customerHelpers';
import { getLocalTodayISO as getTodayISO } from '../modules/shared';

export const CustomersView: React.FC<CustomersViewProps> = ({
  companyName = 'NetKerja',
  customersCatalog,
  workTasks,
  pmRecords = [],
  incidentTickets = [],
  customerAssets = [],
  toolsCatalog = [],
  customerPos = [],
  projectInvoices = [],
  divisions,
  employees,
  onAddCustomer,
  onUpdateCustomerCatalog,
  onDeleteCustomer,
  onImportCustomers,
  onUpdateCustomerAcrossTasks,
  onAddCustomerAsset,
  onUpdateCustomerAsset,
  onDeleteCustomerAsset,
}) => {
  const todayISO = useMemo(() => getTodayISO(), []);
  const [subTab, setSubTab] = useState<'customers' | 'assets'>('customers');
  const [searchQuery, setSearchQuery] = useState('');
  const [filterStatus, setFilterStatus] = useState<CustomerStatus | 'all'>('all');
  const [filterSegment, setFilterSegment] = useState<CustomerSegment | 'all'>('all');
  const [detailKey, setDetailKey] = useState<string | null>(null);
  const [confirmDeleteKey, setConfirmDeleteKey] = useState<string | null>(null);
  const [copiedEmail, setCopiedEmail] = useState(false);

  // Inline quick-add row state
  const [quickName, setQuickName] = useState('');
  const [quickPic, setQuickPic] = useState('');
  const [quickPhone, setQuickPhone] = useState('');
  const [quickAddress, setQuickAddress] = useState('');
  const [quickService, setQuickService] = useState('');
  const [quickError, setQuickError] = useState('');

  // Modal state (Add / Edit)
  const [modalOpen, setModalOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<UnifiedCustomer | null>(null);
  const [form, setForm] = useState<CustomerFormState>(EMPTY_FORM);
  const [formError, setFormError] = useState('');

  // Excel import modal state
  const [importOpen, setImportOpen] = useState(false);
  const [importFileName, setImportFileName] = useState('');
  const [importItems, setImportItems] = useState<Array<Omit<CustomerItem, 'id'>>>([]);
  const [importSkipped, setImportSkipped] = useState(0);
  const [importError, setImportError] = useState('');
  const [importMode, setImportMode] = useState<'append' | 'replace'>('append');
  const importInputRef = useRef<HTMLInputElement | null>(null);

  const openImportModal = () => {
    setImportFileName('');
    setImportItems([]);
    setImportSkipped(0);
    setImportError('');
    setImportMode('append');
    setImportOpen(true);
  };

  const handleSelectExcelFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportError('');
    setImportFileName(file.name);
    const res = await parseCustomersExcelFile(file);
    if (res.error) {
      setImportItems([]);
      setImportSkipped(res.skippedCount);
      setImportError(res.error);
    } else {
      setImportItems(res.items);
      setImportSkipped(res.skippedCount);
    }
    e.target.value = '';
  };

  const handleConfirmImport = () => {
    if (importItems.length === 0) return;
    onImportCustomers(importItems, importMode);
    setImportOpen(false);
  };

  const divisionMap = useMemo(() => {
    const map = new Map<string, Division>();
    divisions.forEach((d) => map.set(d.id, d));
    return map;
  }, [divisions]);

  const employeeMap = useMemo(() => {
    const map = new Map<string, Employee>();
    employees.forEach((e) => map.set(e.id, e));
    return map;
  }, [employees]);

  // Merge Master Data Pelanggan + unique customers automatically detected from Jadwal Pekerjaan
  const customers = useMemo<UnifiedCustomer[]>(() => {
    const taskGroups = new Map<string, WorkTask[]>();
    for (const task of workTasks) {
      const name = task.customerName.trim();
      if (!name) continue;
      const key = name.toLowerCase();
      const list = taskGroups.get(key);
      if (list) list.push(task);
      else taskGroups.set(key, [task]);
    }

    const poGroups = new Map<string, CustomerPoRecord[]>();
    for (const po of customerPos) {
      const key = po.customerName.trim().toLowerCase();
      if (!key) continue;
      const list = poGroups.get(key);
      if (list) list.push(po);
      else poGroups.set(key, [po]);
    }

    const invGroups = new Map<string, ProjectInvoiceRecord[]>();
    for (const inv of projectInvoices) {
      const key = inv.customerName.trim().toLowerCase();
      if (!key) continue;
      const list = invGroups.get(key);
      if (list) list.push(inv);
      else invGroups.set(key, [inv]);
    }

    const catalogByKey = new Map<string, CustomerItem>();
    for (const item of customersCatalog) {
      const name = item.name.trim();
      if (!name) continue;
      catalogByKey.set(name.toLowerCase(), item);
    }

    const allKeys = new Set<string>([
      ...catalogByKey.keys(),
      ...taskGroups.keys(),
    ]);

    const result: UnifiedCustomer[] = [];
    for (const key of allKeys) {
      const catalogItem = catalogByKey.get(key) ?? null;
      const groupTasks = (taskGroups.get(key) ?? []).slice().sort((a, b) => {
        const dCmp = b.date.localeCompare(a.date);
        if (dCmp !== 0) return dCmp;
        return (b.updatedAt ?? b.createdAt).localeCompare(a.updatedAt ?? a.createdAt);
      });
      const groupPos = poGroups.get(key) ?? [];
      const groupInvoices = invGroups.get(key) ?? [];

      const latest = groupTasks[0] ?? null;
      const picSet = new Set<string>();
      const addrSet = new Set<string>();
      const svcSet = new Set<string>();

      if (catalogItem) {
        if (catalogItem.pic.trim()) picSet.add(catalogItem.pic.trim());
        if (catalogItem.address.trim()) addrSet.add(catalogItem.address.trim());
        splitVerticalValues(catalogItem.service).forEach((s) => svcSet.add(s));
      }

      let fallbackMaps = '';
      for (const t of groupTasks) {
        if (t.customerPic.trim()) picSet.add(t.customerPic.trim());
        if (t.customerAddress.trim()) addrSet.add(t.customerAddress.trim());
        splitVerticalValues(t.customerService).forEach((s) => svcSet.add(s));
        if (!fallbackMaps && t.customerMapsUrl?.trim()) {
          fallbackMaps = t.customerMapsUrl.trim();
        }
      }

      const fallbackPhone =
        groupPos.find((p) => p.customerPhone?.trim())?.customerPhone?.trim() ||
        groupInvoices.find((i) => i.customerPhone?.trim())?.customerPhone?.trim() ||
        '';

      const pics = Array.from(picSet);
      const addresses = Array.from(addrSet);
      const services = Array.from(svcSet);

      const serialMap = new Map<
        string,
        { serialNumber: string; source: string; date: string; itemName?: string }
      >();
      for (const t of groupTasks) {
        for (const u of t.usedSerialNumbers ?? []) {
          const k = u.serialNumber.trim().toUpperCase();
          if (k && !serialMap.has(k)) {
            serialMap.set(k, {
              serialNumber: u.serialNumber,
              source: `SPK: ${t.title}`,
              date: t.date,
              itemName: u.itemName,
            });
          }
        }
      }
      for (const rec of pmRecords) {
        if (rec.customerName.trim().toLowerCase() !== key) continue;
        for (const sn of rec.deviceSerials ?? []) {
          const k = sn.trim().toUpperCase();
          if (k && !serialMap.has(k)) {
            serialMap.set(k, {
              serialNumber: sn,
              source: rec.docNumber,
              date: rec.date,
              itemName: rec.assetType,
            });
          }
        }
      }

      const phone = catalogItem?.phone?.trim() || fallbackPhone;
      const email = catalogItem?.email?.trim() || '';
      const mapsUrl = catalogItem?.mapsUrl?.trim() || fallbackMaps;
      const contractEndDate = catalogItem?.contractEndDate?.trim() || '';
      const daysUntilContractEnd =
        contractEndDate && /^\d{4}-\d{2}-\d{2}$/.test(contractEndDate)
          ? diffDaysISO(todayISO, contractEndDate)
          : null;

      const totalPoValue = groupPos
        .filter((p) => p.status !== 'Dibatalkan')
        .reduce((sum, p) => sum + p.grandTotal, 0);
      const unpaidInvoiceAmount = groupInvoices
        .filter((inv) => {
          const eff = computeEffectiveInvoiceStatus(inv, todayISO);
          return eff === 'Terbit' || eff === 'Jatuh Tempo';
        })
        .reduce((sum, inv) => sum + inv.totalAmount, 0);

      const primaryPic = catalogItem?.pic.trim() || pics[0] || '';
      const primaryAddress = catalogItem?.address.trim() || addresses[0] || '';
      const isIncomplete = !phone || !primaryAddress || !primaryPic;

      result.push({
        key,
        catalogItem,
        code: catalogItem?.code?.trim() || '',
        name: catalogItem?.name.trim() || latest?.customerName.trim() || '',
        segment: catalogItem?.segment,
        status: catalogItem?.status ?? 'Aktif',
        primaryPic,
        pics,
        phone,
        email,
        picFinance: catalogItem?.picFinance?.trim() || '',
        primaryAddress,
        addresses,
        city: catalogItem?.city?.trim() || '',
        mapsUrl,
        services,
        bandwidth: catalogItem?.bandwidth?.trim() || '',
        contractNumber: catalogItem?.contractNumber?.trim() || '',
        contractEndDate,
        daysUntilContractEnd,
        monthlyFee:
          typeof catalogItem?.monthlyFee === 'number' && Number.isFinite(catalogItem.monthlyFee)
            ? catalogItem.monthlyFee
            : null,
        paymentTerms: catalogItem?.paymentTerms?.trim() || '',
        npwp: catalogItem?.npwp?.trim() || '',
        billingAddress: catalogItem?.billingAddress?.trim() || '',
        notes: catalogItem?.notes?.trim() || '',
        isIncomplete,
        tasks: groupTasks,
        pos: groupPos,
        invoices: groupInvoices,
        totalPoValue,
        unpaidInvoiceAmount,
        installedSerials: Array.from(serialMap.values()),
        latestDate: latest?.date ?? '',
        latestTitle: latest?.title ?? '',
        completedCount: groupTasks.filter((t) => t.status === 'Selesai').length,
        activeCount: groupTasks.filter(
          (t) =>
            t.status === 'Belum Mulai' ||
            t.status === 'Berjalan' ||
            t.status === 'Menunggu Review',
        ).length,
      });
    }

    return result.sort((a, b) => a.name.localeCompare(b.name));
  }, [customersCatalog, workTasks, pmRecords, customerPos, projectInvoices, todayISO]);

  const filteredCustomers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return customers.filter((c) => {
      if (filterStatus !== 'all' && c.status !== filterStatus) return false;
      if (filterSegment !== 'all' && c.segment !== filterSegment) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.code.toLowerCase().includes(q) ||
        c.pics.some((p) => p.toLowerCase().includes(q)) ||
        c.phone.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        c.picFinance.toLowerCase().includes(q) ||
        c.addresses.some((a) => a.toLowerCase().includes(q)) ||
        c.city.toLowerCase().includes(q) ||
        c.services.some((s) => s.toLowerCase().includes(q)) ||
        c.bandwidth.toLowerCase().includes(q) ||
        c.contractNumber.toLowerCase().includes(q) ||
        c.npwp.toLowerCase().includes(q) ||
        c.installedSerials.some((sn) => sn.serialNumber.toLowerCase().includes(q))
      );
    });
  }, [customers, searchQuery, filterStatus, filterSegment]);

  const selectedDetailCustomer = useMemo(
    () => (detailKey ? customers.find((c) => c.key === detailKey) ?? null : null),
    [detailKey, customers],
  );

  const summary = useMemo(() => {
    const activeCount = customers.filter((c) => c.status === 'Aktif').length;
    const totalMrc = customers
      .filter((c) => c.status === 'Aktif' && c.monthlyFee)
      .reduce((sum, c) => sum + (c.monthlyFee ?? 0), 0);
    const expiringSoon = customers.filter(
      (c) =>
        c.status === 'Aktif' &&
        c.daysUntilContractEnd !== null &&
        c.daysUntilContractEnd <= 30,
    ).length;
    const incompleteCount = customers.filter((c) => c.isIncomplete).length;
    const totalJobs = customers.reduce((sum, c) => sum + c.tasks.length, 0);
    return { activeCount, totalMrc, expiringSoon, incompleteCount, totalJobs };
  }, [customers]);

  const isDuplicateName = (name: string, excludeKey?: string) => {
    const target = name.trim().toLowerCase();
    if (!target) return false;
    return customers.some((c) => c.key === target && c.key !== excludeKey);
  };

  const handleQuickAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const name = quickName.trim();
    if (!name) {
      setQuickError('Nama pelanggan wajib diisi.');
      return;
    }
    if (isDuplicateName(name)) {
      setQuickError('Nama pelanggan sudah terdaftar.');
      return;
    }
    onAddCustomer({
      code: suggestNextCustomerCode(customersCatalog),
      name,
      status: 'Aktif',
      pic: quickPic.trim(),
      phone: quickPhone.trim() || undefined,
      address: quickAddress.trim(),
      service: quickService.trim(),
    });
    setQuickName('');
    setQuickPic('');
    setQuickPhone('');
    setQuickAddress('');
    setQuickService('');
    setQuickError('');
  };

  const openAddModal = () => {
    setEditingCustomer(null);
    setForm({
      ...EMPTY_FORM,
      code: suggestNextCustomerCode(customersCatalog),
    });
    setFormError('');
    setModalOpen(true);
  };

  const openEditModal = (customer: UnifiedCustomer) => {
    setEditingCustomer(customer);
    setForm({
      code: customer.code,
      name: customer.name,
      segment: customer.segment ?? '',
      status: customer.status,
      pic: customer.primaryPic,
      phone: customer.phone,
      email: customer.email,
      picFinance: customer.picFinance,
      address: customer.primaryAddress,
      city: customer.city,
      mapsUrl: customer.mapsUrl,
      service: customer.services.join('\n'),
      bandwidth: customer.bandwidth,
      contractNumber: customer.contractNumber,
      contractEndDate: customer.contractEndDate,
      monthlyFee: customer.monthlyFee !== null ? String(customer.monthlyFee) : '',
      paymentTerms: customer.paymentTerms,
      npwp: customer.npwp,
      billingAddress: customer.billingAddress,
      notes: customer.notes,
    });
    setFormError('');
    setModalOpen(true);
  };

  const handleSaveModal = (e: React.FormEvent) => {
    e.preventDefault();
    const name = form.name.trim();
    if (!name) {
      setFormError('Nama pelanggan wajib diisi.');
      return;
    }
    if (isDuplicateName(name, editingCustomer?.key)) {
      setFormError('Nama pelanggan sudah terdaftar.');
      return;
    }

    const monthlyNum = form.monthlyFee.trim()
      ? Number(form.monthlyFee.replace(/[^\d]/g, ''))
      : NaN;

    const extendedProfile: Omit<CustomerItem, 'id' | 'name' | 'pic' | 'address' | 'service'> = {
      code: form.code.trim() || undefined,
      segment: form.segment || undefined,
      status: form.status,
      phone: form.phone.trim() || undefined,
      email: form.email.trim() || undefined,
      picFinance: form.picFinance.trim() || undefined,
      city: form.city.trim() || undefined,
      mapsUrl: form.mapsUrl.trim() || undefined,
      bandwidth: form.bandwidth.trim() || undefined,
      contractNumber: form.contractNumber.trim() || undefined,
      contractEndDate: form.contractEndDate.trim() || undefined,
      monthlyFee: Number.isFinite(monthlyNum) && monthlyNum >= 0 ? monthlyNum : undefined,
      paymentTerms: form.paymentTerms.trim() || undefined,
      npwp: form.npwp.trim() || undefined,
      billingAddress: form.billingAddress.trim() || undefined,
      notes: form.notes.trim() || undefined,
    };

    const pic = form.pic.trim();
    const address = form.address.trim();
    const service = form.service.trim();

    if (editingCustomer) {
      if (editingCustomer.catalogItem) {
        onUpdateCustomerCatalog(
          {
            id: editingCustomer.catalogItem.id,
            name,
            pic,
            address,
            service,
            ...extendedProfile,
          },
          editingCustomer.key,
        );
      } else {
        onUpdateCustomerAcrossTasks(editingCustomer.key, {
          customerName: name,
          customerPic: pic,
          customerAddress: address,
          customerService: service,
          profile: extendedProfile,
        });
      }
    } else {
      onAddCustomer({
        name,
        pic,
        address,
        service,
        ...extendedProfile,
      });
    }
    setModalOpen(false);
  };

  const handleExportCSV = () => {
    const header = [
      'No',
      'Kode / CID',
      'Nama Pelanggan',
      'Segmen',
      'Status',
      'PIC',
      'No. Telepon / WA',
      'Email',
      'PIC Keuangan',
      'Alamat Instalasi',
      'Kota / Area',
      'Link Google Maps',
      'Layanan',
      'Bandwidth',
      'No. Kontrak',
      'Berakhir Kontrak',
      'MRC (Rp)',
      'Termin Pembayaran',
      'NPWP',
      'Alamat Penagihan',
      'Catatan',
      'Total Pekerjaan',
      'Selesai',
      'Pekerjaan Terakhir',
      'Tanggal Terakhir',
    ];
    const rows = filteredCustomers.map((c, idx) => [
      String(idx + 1),
      c.code || '-',
      c.name,
      c.segment || '-',
      c.status,
      c.pics.join('\n') || '-',
      c.phone || '-',
      c.email || '-',
      c.picFinance || '-',
      c.addresses.join('\n') || '-',
      c.city || '-',
      resolveGoogleMapsUrl(c.mapsUrl) || c.mapsUrl || '-',
      c.services.join('\n') || '-',
      c.bandwidth || '-',
      c.contractNumber || '-',
      c.contractEndDate || '-',
      c.monthlyFee !== null ? String(c.monthlyFee) : '-',
      c.paymentTerms || '-',
      c.npwp || '-',
      c.billingAddress || '-',
      c.notes || '-',
      String(c.tasks.length),
      String(c.completedCount),
      c.latestTitle || '-',
      c.latestDate || '-',
    ]);
    downloadCSV(`master-pelanggan-${todayISO}.csv`, [header, ...rows]);
  };

  const handleCopyEmail = (email: string) => {
    if (!email) return;
    void navigator.clipboard?.writeText(email).then(() => {
      setCopiedEmail(true);
      window.setTimeout(() => setCopiedEmail(false), 1800);
    });
  };

  const mapsPreviewUrl = resolveGoogleMapsUrl(form.mapsUrl);

  return (
    <div className="space-y-4">
      {/* Sub-tab Switcher */}
      <div className="no-print flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-200 bg-white p-1.5 w-fit">
        <button
          type="button"
          onClick={() => setSubTab('customers')}
          className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition-colors cursor-pointer ${
            subTab === 'customers'
              ? 'bg-[#163A6C] text-white'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Building2 className="h-3.5 w-3.5" />
          Daftar Pelanggan
          <span
            className={`rounded px-1.5 py-0.2 font-mono text-[10px] ${
              subTab === 'customers' ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'
            }`}
          >
            {customers.length}
          </span>
        </button>
        <button
          type="button"
          onClick={() => setSubTab('assets')}
          className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition-colors cursor-pointer ${
            subTab === 'assets'
              ? 'bg-[#163A6C] text-white'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Cpu className="h-3.5 w-3.5" />
          Perangkat Terpasang (CMDB)
          <span
            className={`rounded px-1.5 py-0.2 font-mono text-[10px] ${
              subTab === 'assets' ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'
            }`}
          >
            {customerAssets.length}
          </span>
        </button>
      </div>

      {subTab === 'assets' ? (
        <CustomerAssetsPanel
          assets={customerAssets}
          customersCatalog={customersCatalog}
          toolsCatalog={toolsCatalog}
          onAddAsset={onAddCustomerAsset ?? (() => {})}
          onUpdateAsset={onUpdateCustomerAsset ?? (() => {})}
          onDeleteAsset={onDeleteCustomerAsset ?? (() => {})}
        />
      ) : (
        <>
      {/* Compact Summary Strip */}
      <div className="no-print flex flex-wrap items-center gap-x-5 gap-y-2 rounded-xl border border-slate-200 bg-white px-5 py-3 text-xs text-slate-600">
        <span>
          <strong className="font-bold text-slate-900 tabular-nums">
            {customers.length}
          </strong>{' '}
          pelanggan ({summary.activeCount} aktif)
        </span>
        <span aria-hidden="true" className="text-slate-300">·</span>
        <span>
          <strong className="font-semibold text-[#163A6C] tabular-nums">
            {customersCatalog.length}
          </strong>{' '}
          di master data
        </span>
        {summary.totalMrc > 0 && (
          <>
            <span aria-hidden="true" className="text-slate-300">·</span>
            <span>
              MRC aktif:{' '}
              <strong className="font-semibold text-emerald-700 tabular-nums">
                {formatRupiah(summary.totalMrc)}/bln
              </strong>
            </span>
          </>
        )}
        <span aria-hidden="true" className="text-slate-300">·</span>
        <span>
          <strong className="font-semibold text-slate-800 tabular-nums">
            {summary.totalJobs}
          </strong>{' '}
          pekerjaan
        </span>
        {summary.expiringSoon > 0 && (
          <>
            <span aria-hidden="true" className="text-slate-300">·</span>
            <span className="font-semibold text-amber-700 tabular-nums">
              {summary.expiringSoon} kontrak segera habis
            </span>
          </>
        )}
        {summary.incompleteCount > 0 && (
          <>
            <span aria-hidden="true" className="text-slate-300">·</span>
            <span className="text-slate-500 tabular-nums">
              {summary.incompleteCount} profil belum lengkap
            </span>
          </>
        )}
      </div>

      {/* Controls Bar */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3.5">
        <div className="flex min-w-[240px] flex-1 flex-wrap items-center gap-2">
          <div className="relative min-w-[200px] flex-1 sm:max-w-[320px]">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nama, CID, PIC, WA, email, kota, kontrak, NPWP..."
              className="h-9 w-full rounded-lg border border-slate-200 bg-white pl-8 pr-3 text-xs text-slate-900 focus:border-[#163A6C] focus:outline-none"
            />
          </div>
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value as CustomerStatus | 'all')}
            aria-label="Filter status pelanggan"
            className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-[#163A6C] focus:outline-none"
          >
            <option value="all">Semua Status</option>
            {CUSTOMER_STATUSES.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
          <select
            value={filterSegment}
            onChange={(e) => setFilterSegment(e.target.value as CustomerSegment | 'all')}
            aria-label="Filter segmen pelanggan"
            className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-[#163A6C] focus:outline-none"
          >
            <option value="all">Semua Segmen</option>
            {CUSTOMER_SEGMENTS.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={openImportModal}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 whitespace-nowrap cursor-pointer"
          >
            <Upload className="h-3.5 w-3.5" />
            Import Excel
          </button>
          <button
            type="button"
            disabled={filteredCustomers.length === 0}
            onClick={() =>
              exportCustomersToExcel(
                filteredCustomers.map((c, i) => ({
                  id: c.catalogItem?.id ?? `exp-${i}`,
                  code: c.code || undefined,
                  name: c.name,
                  segment: c.segment,
                  status: c.status,
                  pic: c.primaryPic,
                  phone: c.phone || undefined,
                  email: c.email || undefined,
                  picFinance: c.picFinance || undefined,
                  address: c.primaryAddress,
                  city: c.city || undefined,
                  mapsUrl: c.mapsUrl || undefined,
                  service: c.services.join('\n'),
                  bandwidth: c.bandwidth || undefined,
                  contractNumber: c.contractNumber || undefined,
                  contractEndDate: c.contractEndDate || undefined,
                  monthlyFee: c.monthlyFee ?? undefined,
                  paymentTerms: c.paymentTerms || undefined,
                  npwp: c.npwp || undefined,
                  billingAddress: c.billingAddress || undefined,
                  notes: c.notes || undefined,
                })),
              )
            }
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 whitespace-nowrap cursor-pointer"
          >
            <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-700" />
            Export Excel
          </button>
          <button
            type="button"
            disabled={filteredCustomers.length === 0}
            onClick={handleExportCSV}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 whitespace-nowrap cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            CSV
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap cursor-pointer"
          >
            <Printer className="h-3.5 w-3.5" />
            Cetak / PDF
          </button>
          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#163A6C] px-3.5 text-xs font-semibold text-white hover:bg-[#0F2A50] whitespace-nowrap cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            Tambah Pelanggan
          </button>
        </div>
      </div>

      {/* Table */}
      <section className="print-container rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
        <div className="mb-3 text-center">
          <h2 className="text-center text-base font-extrabold tracking-wide text-black sm:text-lg">
            MASTER DATA PELANGGAN
          </h2>
          <p className="text-[11px] text-slate-500">
            Data lengkap pelanggan otomatis terhubung ke <strong>Jadwal Pekerjaan</strong> (termasuk link Google Maps), <strong>Penjualan &amp; BoQ</strong> (No. HP &amp; termin), dan riwayat perangkat terpasang.
          </p>
        </div>

        <form onSubmit={handleQuickAdd}>
          <div className="print-table-wrap roster-scroll overflow-x-auto">
            <table className="w-full min-w-[1160px] border-collapse border-[2px] border-black text-left text-xs text-black">
              <thead>
                <tr className="bg-[#163A6C] text-center text-[11px] font-bold uppercase tracking-wide text-white">
                  <th className="w-10 border border-black px-2 py-2.5 text-center">No</th>
                  <th className="min-w-[190px] border border-black px-3 py-2.5 text-center">
                    Pelanggan &amp; Status
                  </th>
                  <th className="min-w-[180px] border border-black px-2.5 py-2.5 text-center">
                    PIC &amp; Kontak
                  </th>
                  <th className="min-w-[205px] border border-black px-2.5 py-2.5 text-center">
                    Alamat &amp; Lokasi
                  </th>
                  <th className="min-w-[185px] border border-black px-2.5 py-2.5 text-center">
                    Layanan &amp; Kontrak
                  </th>
                  <th className="w-[90px] border border-black px-2 py-2.5 text-center">
                    Pekerjaan
                  </th>
                  <th className="min-w-[155px] border border-black px-2.5 py-2.5 text-center">
                    Pekerjaan Terakhir
                  </th>
                  <th className="no-print w-[108px] border border-black px-2 py-2.5 text-center">
                    Aksi
                  </th>
                </tr>
              </thead>
              <tbody>
                {/* Inline Quick-Add Row */}
                <tr className="no-print bg-blue-50/40 align-middle">
                  <td className="border border-black px-2 py-2 text-center font-mono text-[11px] font-bold text-[#163A6C]">
                    +
                  </td>
                  <td className="border border-black p-1.5">
                    <input
                      type="text"
                      value={quickName}
                      onChange={(e) => {
                        setQuickName(e.target.value);
                        if (quickError) setQuickError('');
                      }}
                      placeholder="Nama pelanggan..."
                      aria-label="Nama pelanggan baru"
                      className="h-8 w-full rounded border border-slate-300 bg-white px-2 text-xs text-slate-900 focus:border-[#163A6C] focus:outline-none"
                    />
                  </td>
                  <td className="border border-black p-1.5">
                    <div className="flex flex-col gap-1">
                      <input
                        type="text"
                        value={quickPic}
                        onChange={(e) => setQuickPic(e.target.value)}
                        placeholder="Nama PIC..."
                        aria-label="PIC pelanggan baru"
                        className="h-7 w-full rounded border border-slate-300 bg-white px-2 text-[11px] text-slate-900 focus:border-[#163A6C] focus:outline-none"
                      />
                      <input
                        type="text"
                        value={quickPhone}
                        onChange={(e) => setQuickPhone(e.target.value)}
                        placeholder="No. WA / Telp..."
                        aria-label="Nomor telepon pelanggan baru"
                        className="h-7 w-full rounded border border-slate-300 bg-white px-2 text-[11px] text-slate-900 focus:border-[#163A6C] focus:outline-none"
                      />
                    </div>
                  </td>
                  <td className="border border-black p-1.5">
                    <input
                      type="text"
                      value={quickAddress}
                      onChange={(e) => setQuickAddress(e.target.value)}
                      placeholder="Alamat instalasi..."
                      aria-label="Alamat pelanggan baru"
                      className="h-8 w-full rounded border border-slate-300 bg-white px-2 text-xs text-slate-900 focus:border-[#163A6C] focus:outline-none"
                    />
                  </td>
                  <td className="border border-black p-1.5">
                    <textarea
                      value={quickService}
                      onChange={(e) => setQuickService(e.target.value)}
                      rows={1}
                      placeholder="Layanan (1/baris)..."
                      aria-label="Layanan pelanggan baru"
                      className="w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs leading-snug text-slate-900 focus:border-[#163A6C] focus:outline-none"
                    />
                  </td>
                  <td
                    colSpan={2}
                    className="border border-black px-2 py-1.5 text-center text-[11px] text-slate-500"
                  >
                    {quickError ? (
                      <span className="font-semibold text-red-600">{quickError}</span>
                    ) : (
                      <span>Tambah cepat (lengkapi detail via Edit)</span>
                    )}
                  </td>
                  <td className="border border-black p-1.5 text-center">
                    <button
                      type="submit"
                      className="inline-flex h-8 w-full items-center justify-center gap-1 rounded bg-[#163A6C] px-2 text-[11px] font-semibold text-white hover:bg-[#0F2A50] cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Tambah
                    </button>
                  </td>
                </tr>

                {filteredCustomers.length === 0 ? (
                  <tr>
                    <td
                      colSpan={8}
                      className="border border-black bg-slate-50/60 px-4 py-12 text-center"
                    >
                      <div className="mx-auto flex max-w-md flex-col items-center gap-2 text-slate-500">
                        <Building2 className="h-6 w-6 text-slate-400" />
                        <p className="text-xs font-semibold text-slate-700">
                          {customers.length === 0
                            ? 'Belum ada data pelanggan'
                            : 'Tidak ada pelanggan yang sesuai pencarian/filter'}
                        </p>
                        {customers.length === 0 && (
                          <p className="text-[11px] leading-relaxed">
                            Tambahkan pelanggan melalui baris di atas atau tombol <strong>Tambah Pelanggan</strong> untuk melengkapi kontak, lokasi Maps, layanan, dan kontrak.
                          </p>
                        )}
                      </div>
                    </td>
                  </tr>
                ) : (
                  filteredCustomers.map((customer, idx) => {
                    const mapsHref = resolveGoogleMapsUrl(customer.mapsUrl);
                    const contractExpiring =
                      customer.daysUntilContractEnd !== null &&
                      customer.daysUntilContractEnd <= 30;
                    return (
                      <tr
                        key={customer.key}
                        className="align-top transition-colors hover:bg-slate-50"
                      >
                        <td className="border border-black px-2 py-2.5 text-center font-mono tabular-nums text-slate-700">
                          {idx + 1}
                        </td>
                        <td className="border border-black px-3 py-2.5 break-words whitespace-normal leading-snug">
                          <div className="flex flex-wrap items-center gap-1.5">
                            {customer.code && (
                              <span className="font-mono text-[10px] font-bold text-[#163A6C]">
                                {customer.code}
                              </span>
                            )}
                            <span
                              className={`inline-block rounded border px-1.5 py-0 text-[10px] font-semibold ${STATUS_BADGE_STYLE[customer.status]}`}
                            >
                              {customer.status}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => setDetailKey(customer.key)}
                            className="mt-0.5 text-left font-bold text-slate-900 hover:text-[#163A6C] hover:underline cursor-pointer"
                          >
                            {customer.name}
                          </button>
                          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] text-slate-500">
                            {customer.segment && <span>{customer.segment}</span>}
                            {!customer.catalogItem && (
                              <span className="italic text-amber-700">Dari Jadwal</span>
                            )}
                            {customer.unpaidInvoiceAmount > 0 && (
                              <span className="font-semibold text-red-700 tabular-nums">
                                Piutang: {formatRupiah(customer.unpaidInvoiceAmount)}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="border border-black px-2.5 py-2.5 break-words whitespace-normal leading-snug text-slate-800">
                          {customer.pics.length === 0 && !customer.phone && !customer.email ? (
                            <span className="text-slate-400">-</span>
                          ) : (
                            <div className="space-y-1">
                              {customer.pics.length > 0 && (
                                <ul className="space-y-0.5 font-medium text-slate-900">
                                  {customer.pics.map((pic, i) => (
                                    <li key={`${pic}-${i}`}>{pic}</li>
                                  ))}
                                </ul>
                              )}
                              {customer.phone && (
                                <a
                                  href={buildWhatsAppUrl(customer.phone, `Halo ${customer.primaryPic || customer.name}, `)}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="no-print inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-emerald-700 hover:underline tabular-nums"
                                >
                                  <Phone className="h-3 w-3 shrink-0" />
                                  {customer.phone}
                                </a>
                              )}
                              {customer.phone && (
                                <span className="hidden print:inline font-mono text-[10px]">
                                  {customer.phone}
                                </span>
                              )}
                              {customer.email && (
                                <a
                                  href={buildMailtoUrl(customer.email)}
                                  className="flex items-center gap-1 break-all text-[10px] text-slate-600 hover:text-[#163A6C] hover:underline"
                                >
                                  <Mail className="h-3 w-3 shrink-0 text-slate-400" />
                                  {customer.email}
                                </a>
                              )}
                              {customer.picFinance && (
                                <p className="text-[10px] text-slate-500">
                                  <span className="font-semibold">Billing:</span> {customer.picFinance}
                                </p>
                              )}
                            </div>
                          )}
                        </td>
                        <td className="border border-black px-2.5 py-2.5 break-words whitespace-normal leading-snug text-slate-800">
                          {customer.addresses.length === 0 && !customer.city && !mapsHref ? (
                            <span className="text-slate-400">-</span>
                          ) : (
                            <div className="space-y-1">
                              {customer.addresses.map((addr, i) => (
                                <p key={`${addr}-${i}`}>{addr}</p>
                              ))}
                              {(customer.city || mapsHref) && (
                                <div className="flex flex-wrap items-center gap-2 pt-0.5 text-[10px]">
                                  {customer.city && (
                                    <span className="font-semibold text-slate-600">
                                      Area: {customer.city}
                                    </span>
                                  )}
                                  {mapsHref && (
                                    <a
                                      href={mapsHref}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      title={customer.mapsUrl}
                                      className="inline-flex items-center gap-0.5 rounded border border-blue-200 bg-blue-50 px-1.5 py-0 font-semibold text-[#163A6C] hover:bg-blue-100"
                                    >
                                      <MapPin className="h-2.5 w-2.5" />
                                      {getGoogleMapsLabel(customer.mapsUrl)}
                                    </a>
                                  )}
                                </div>
                              )}
                            </div>
                          )}
                        </td>
                        <td className="border border-black px-2.5 py-2.5 break-words whitespace-normal leading-snug text-slate-800">
                          {customer.services.length === 0 &&
                          !customer.bandwidth &&
                          !customer.contractNumber &&
                          customer.monthlyFee === null ? (
                            <span className="text-slate-400">-</span>
                          ) : (
                            <div className="space-y-1">
                              {customer.services.length > 0 && (
                                <ul className="space-y-0.5 font-medium text-slate-900">
                                  {customer.services.map((svc, i) => (
                                    <li key={`${svc}-${i}`}>{svc}</li>
                                  ))}
                                </ul>
                              )}
                              {customer.bandwidth && (
                                <p className="text-[10px] font-semibold text-[#163A6C]">
                                  {customer.bandwidth}
                                </p>
                              )}
                              {customer.monthlyFee !== null && customer.monthlyFee > 0 && (
                                <p className="font-mono text-[10px] font-bold text-emerald-700 tabular-nums">
                                  {formatRupiah(customer.monthlyFee)}/bln
                                  {customer.paymentTerms ? ` · ${customer.paymentTerms}` : ''}
                                </p>
                              )}
                              {(customer.contractNumber || customer.contractEndDate) && (
                                <p
                                  className={`text-[10px] ${contractExpiring ? 'font-bold text-amber-700' : 'text-slate-500'}`}
                                >
                                  {customer.contractNumber && <span>{customer.contractNumber}</span>}
                                  {customer.contractNumber && customer.contractEndDate && ' · '}
                                  {customer.contractEndDate && (
                                    <span className="tabular-nums">
                                      s/d {formatDisplayDateID(customer.contractEndDate)}
                                      {customer.daysUntilContractEnd !== null &&
                                        customer.daysUntilContractEnd < 0 &&
                                        ' (lewat)'}
                                    </span>
                                  )}
                                </p>
                              )}
                            </div>
                          )}
                        </td>
                        <td className="border border-black px-2 py-2.5 text-center font-mono tabular-nums">
                          {customer.tasks.length === 0 ? (
                            <span className="text-slate-400">0</span>
                          ) : (
                            <>
                              <p className="text-xs font-bold text-slate-900">
                                {customer.tasks.length}
                              </p>
                              <p className="font-sans text-[10px] text-slate-500">
                                {customer.completedCount} selesai
                              </p>
                            </>
                          )}
                          {customer.pos.length > 0 && (
                            <p className="mt-0.5 font-sans text-[10px] font-semibold text-[#163A6C]">
                              {customer.pos.length} PO
                            </p>
                          )}
                        </td>
                        <td className="border border-black px-2.5 py-2.5 break-words whitespace-normal leading-snug">
                          {customer.latestDate ? (
                            <>
                              <p className="font-mono text-[10px] tabular-nums text-slate-500">
                                {formatDisplayDateID(customer.latestDate)}
                              </p>
                              <p className="font-semibold text-slate-800">
                                {customer.latestTitle}
                              </p>
                            </>
                          ) : (
                            <span className="text-slate-400">-</span>
                          )}
                        </td>
                        <td className="no-print border border-black px-1.5 py-2 text-center">
                          {confirmDeleteKey === customer.key && customer.catalogItem ? (
                            <div className="inline-flex flex-col gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  if (customer.catalogItem) {
                                    onDeleteCustomer(customer.catalogItem.id);
                                  }
                                  setConfirmDeleteKey(null);
                                }}
                                className="rounded bg-red-600 px-1.5 py-0.5 text-[10px] font-bold text-white hover:bg-red-700 cursor-pointer"
                              >
                                Hapus
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteKey(null)}
                                className="rounded border border-slate-300 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
                              >
                                Batal
                              </button>
                            </div>
                          ) : (
                            <div className="inline-flex items-center justify-center gap-0.5">
                              <button
                                type="button"
                                onClick={() => setDetailKey(customer.key)}
                                title={`Detail & riwayat ${customer.name}`}
                                className="rounded p-1.5 text-slate-600 hover:bg-slate-100 hover:text-[#163A6C] cursor-pointer"
                              >
                                <Eye className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => openEditModal(customer)}
                                title={`Edit data lengkap ${customer.name}`}
                                className="rounded p-1.5 text-slate-600 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                              {customer.catalogItem && (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteKey(customer.key)}
                                  title={`Hapus ${customer.name} dari master data`}
                                  className="rounded p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              )}
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </form>
      </section>
        </>
      )}

      {/* Add / Edit Customer Modal (Complete 4-Section Form) */}
      {modalOpen && (
        <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[2px]">
          <div className="flex max-h-[92vh] w-full max-w-2xl flex-col rounded-xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-start justify-between gap-2 border-b border-slate-200 px-5 py-3.5">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  {editingCustomer ? 'Edit Informasi Pelanggan' : 'Tambah Pelanggan Baru'}
                </h3>
                <p className="text-xs text-slate-500">
                  {editingCustomer && editingCustomer.tasks.length > 0 ? (
                    <>
                      Memperbarui master data sekaligus <strong>{editingCustomer.tasks.length}</strong> jadwal pekerjaan terkait.
                    </>
                  ) : (
                    'Lengkapi profil agar otomatis terisi di Jadwal Pekerjaan, BoQ, PO, dan Invoice.'
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveModal} className="flex flex-1 flex-col overflow-hidden">
              <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4 text-xs">
                {/* Section 1: Identitas & Status */}
                <fieldset className="space-y-3">
                  <legend className="border-b border-slate-100 pb-1 text-[11px] font-bold uppercase tracking-wider text-[#163A6C]">
                    1. Identitas &amp; Klasifikasi
                  </legend>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div>
                      <label className="mb-1 block font-semibold text-slate-700">
                        Kode / CID
                      </label>
                      <input
                        type="text"
                        value={form.code}
                        onChange={(e) => setForm((f) => ({ ...f, code: e.target.value }))}
                        placeholder="CUST-001"
                        className="h-9 w-full rounded-lg border border-slate-200 px-3 font-mono text-slate-900 focus:border-[#163A6C] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block font-semibold text-slate-700">
                        Status
                      </label>
                      <select
                        value={form.status}
                        onChange={(e) =>
                          setForm((f) => ({ ...f, status: e.target.value as CustomerStatus }))
                        }
                        className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-slate-900 focus:border-[#163A6C] focus:outline-none"
                      >
                        {CUSTOMER_STATUSES.map((s) => (
                          <option key={s} value={s}>{s}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block font-semibold text-slate-700">
                        Segmen
                      </label>
                      <select
                        value={form.segment}
                        onChange={(e) =>
                          setForm((f) => ({
                            ...f,
                            segment: e.target.value as CustomerSegment | '',
                          }))
                        }
                        className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-slate-900 focus:border-[#163A6C] focus:outline-none"
                      >
                        <option value="">-- Pilih Segmen --</option>
                        {CUSTOMER_SEGMENTS.map((s) => (
                          <option key={s} value={s}>{s}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div className="sm:col-span-2">
                      <label className="mb-1 block font-semibold text-slate-700">
                        Nama Pelanggan <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="text"
                        value={form.name}
                        onChange={(e) => {
                          setForm((f) => ({ ...f, name: e.target.value }));
                          if (formError) setFormError('');
                        }}
                        placeholder="Contoh: PT Maju Bersama"
                        className="h-9 w-full rounded-lg border border-slate-200 px-3 text-slate-900 focus:border-[#163A6C] focus:outline-none"
                        required
                      />
                    </div>
                    <div>
                      <label className="mb-1 block font-semibold text-slate-700">
                        Kota / Area POP
                      </label>
                      <input
                        type="text"
                        value={form.city}
                        onChange={(e) => setForm((f) => ({ ...f, city: e.target.value }))}
                        placeholder="mis. Bandung / POP Dago"
                        className="h-9 w-full rounded-lg border border-slate-200 px-3 text-slate-900 focus:border-[#163A6C] focus:outline-none"
                      />
                    </div>
                  </div>
                </fieldset>

                {/* Section 2: Kontak & PIC */}
                <fieldset className="space-y-3">
                  <legend className="border-b border-slate-100 pb-1 text-[11px] font-bold uppercase tracking-wider text-[#163A6C]">
                    2. Kontak &amp; PIC
                  </legend>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block font-semibold text-slate-700">
                        PIC Utama / Teknis
                      </label>
                      <input
                        type="text"
                        value={form.pic}
                        onChange={(e) => setForm((f) => ({ ...f, pic: e.target.value }))}
                        placeholder="Nama PIC lokasi"
                        className="h-9 w-full rounded-lg border border-slate-200 px-3 text-slate-900 focus:border-[#163A6C] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block font-semibold text-slate-700">
                        No. Telepon / WhatsApp
                      </label>
                      <input
                        type="text"
                        value={form.phone}
                        onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                        placeholder="0812xxxxxxxx"
                        className="h-9 w-full rounded-lg border border-slate-200 px-3 font-mono text-slate-900 focus:border-[#163A6C] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block font-semibold text-slate-700">
                        Email Perusahaan / PIC
                      </label>
                      <input
                        type="email"
                        value={form.email}
                        onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                        placeholder="it@perusahaan.co.id"
                        className="h-9 w-full rounded-lg border border-slate-200 px-3 text-slate-900 focus:border-[#163A6C] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block font-semibold text-slate-700">
                        PIC Keuangan / Billing
                      </label>
                      <input
                        type="text"
                        value={form.picFinance}
                        onChange={(e) => setForm((f) => ({ ...f, picFinance: e.target.value }))}
                        placeholder="Nama & no. telp finance"
                        className="h-9 w-full rounded-lg border border-slate-200 px-3 text-slate-900 focus:border-[#163A6C] focus:outline-none"
                      />
                    </div>
                  </div>
                </fieldset>

                {/* Section 3: Lokasi & Layanan */}
                <fieldset className="space-y-3">
                  <legend className="border-b border-slate-100 pb-1 text-[11px] font-bold uppercase tracking-wider text-[#163A6C]">
                    3. Lokasi Instalasi &amp; Layanan
                  </legend>
                  <div>
                    <label className="mb-1 block font-semibold text-slate-700">
                      Alamat Instalasi
                    </label>
                    <textarea
                      value={form.address}
                      onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))}
                      rows={2}
                      placeholder="Jl. lengkap, gedung, lantai, kode pos"
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 text-slate-900 focus:border-[#163A6C] focus:outline-none"
                    />
                  </div>
                  <div>
                    <div className="mb-1 flex items-center justify-between gap-2">
                      <label className="font-semibold text-slate-700">
                        Link Google Maps / Koordinat (Opsional)
                      </label>
                      {mapsPreviewUrl && (
                        <a
                          href={mapsPreviewUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#163A6C] hover:underline"
                        >
                          <ExternalLink className="h-3 w-3" />
                          Cek Lokasi
                        </a>
                      )}
                    </div>
                    <input
                      type="text"
                      value={form.mapsUrl}
                      onChange={(e) => setForm((f) => ({ ...f, mapsUrl: e.target.value }))}
                      placeholder="https://maps.app.goo.gl/... atau -6.9175, 107.6191"
                      className="h-9 w-full rounded-lg border border-slate-200 px-3 text-slate-900 focus:border-[#163A6C] focus:outline-none"
                    />
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block font-semibold text-slate-700">
                        Layanan (1 per baris)
                      </label>
                      <textarea
                        value={form.service}
                        onChange={(e) => setForm((f) => ({ ...f, service: e.target.value }))}
                        rows={2}
                        placeholder="Internet Dedicated FO&#10;Metro Ethernet"
                        className="w-full rounded-lg border border-slate-200 px-3 py-2 text-slate-900 focus:border-[#163A6C] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block font-semibold text-slate-700">
                        Kapasitas / Bandwidth
                      </label>
                      <input
                        type="text"
                        value={form.bandwidth}
                        onChange={(e) => setForm((f) => ({ ...f, bandwidth: e.target.value }))}
                        placeholder="mis. 100 Mbps Dedicated 1:1"
                        className="h-9 w-full rounded-lg border border-slate-200 px-3 text-slate-900 focus:border-[#163A6C] focus:outline-none"
                      />
                    </div>
                  </div>
                </fieldset>

                {/* Section 4: Kontrak, Penagihan & Catatan */}
                <fieldset className="space-y-3">
                  <legend className="border-b border-slate-100 pb-1 text-[11px] font-bold uppercase tracking-wider text-[#163A6C]">
                    4. Kontrak, Penagihan &amp; Catatan Teknis
                  </legend>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block font-semibold text-slate-700">
                        Nomor Kontrak / PKS / SLA
                      </label>
                      <input
                        type="text"
                        value={form.contractNumber}
                        onChange={(e) =>
                          setForm((f) => ({ ...f, contractNumber: e.target.value }))
                        }
                        placeholder="mis. PKS/2026/015"
                        className="h-9 w-full rounded-lg border border-slate-200 px-3 font-mono text-slate-900 focus:border-[#163A6C] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block font-semibold text-slate-700">
                        Tanggal Berakhir Kontrak
                      </label>
                      <input
                        type="date"
                        value={form.contractEndDate}
                        onChange={(e) =>
                          setForm((f) => ({ ...f, contractEndDate: e.target.value }))
                        }
                        className="h-9 w-full rounded-lg border border-slate-200 px-3 text-slate-900 focus:border-[#163A6C] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block font-semibold text-slate-700">
                        Biaya Bulanan / MRC (Rp)
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={form.monthlyFee}
                        onChange={(e) =>
                          setForm((f) => ({ ...f, monthlyFee: e.target.value }))
                        }
                        placeholder="mis. 3500000"
                        className="h-9 w-full rounded-lg border border-slate-200 px-3 font-mono tabular-nums text-slate-900 focus:border-[#163A6C] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block font-semibold text-slate-700">
                        Termin Pembayaran Default
                      </label>
                      <input
                        type="text"
                        list="customer-payment-terms-list"
                        value={form.paymentTerms}
                        onChange={(e) =>
                          setForm((f) => ({ ...f, paymentTerms: e.target.value }))
                        }
                        placeholder="mis. NET 14 / NET 30"
                        className="h-9 w-full rounded-lg border border-slate-200 px-3 text-slate-900 focus:border-[#163A6C] focus:outline-none"
                      />
                      <datalist id="customer-payment-terms-list">
                        {PAYMENT_TERMS_SUGGESTIONS.map((t) => (
                          <option key={t} value={t} />
                        ))}
                      </datalist>
                    </div>
                    <div className="sm:col-span-2">
                      <label className="mb-1 block font-semibold text-slate-700">
                        NPWP (untuk Faktur / Invoice)
                      </label>
                      <input
                        type="text"
                        value={form.npwp}
                        onChange={(e) => setForm((f) => ({ ...f, npwp: e.target.value }))}
                        placeholder="00.000.000.0-000.000"
                        className="h-9 w-full rounded-lg border border-slate-200 px-3 font-mono text-slate-900 focus:border-[#163A6C] focus:outline-none"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-slate-700">
                      Alamat Penagihan (jika berbeda)
                    </label>
                    <textarea
                      value={form.billingAddress}
                      onChange={(e) =>
                        setForm((f) => ({ ...f, billingAddress: e.target.value }))
                      }
                      rows={2}
                      placeholder="Kosongkan jika sama dengan alamat instalasi"
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 text-slate-900 focus:border-[#163A6C] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-slate-700">
                      Catatan Teknis / Akses Gedung / ODP
                    </label>
                    <textarea
                      value={form.notes}
                      onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
                      rows={2}
                      placeholder="mis. ODP-DGO-04 Port 2, izin kerja lapor security min. H-1"
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 text-slate-900 focus:border-[#163A6C] focus:outline-none"
                    />
                  </div>
                </fieldset>

                {formError && (
                  <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                    {formError}
                  </p>
                )}
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-slate-200 bg-slate-50/70 px-5 py-3">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="h-9 rounded-lg border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="h-9 rounded-lg bg-[#163A6C] px-4 text-xs font-semibold text-white hover:bg-[#0F2A50] cursor-pointer"
                >
                  {editingCustomer ? 'Simpan Perubahan' : 'Simpan Pelanggan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Complete Detail & History Modal */}
      {selectedDetailCustomer && (
        <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[2px]">
          <div className="flex max-h-[90vh] w-full max-w-4xl flex-col rounded-xl border border-slate-200 bg-white shadow-xl">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 px-5 py-3.5">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  {selectedDetailCustomer.code && (
                    <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-bold text-[#163A6C]">
                      {selectedDetailCustomer.code}
                    </span>
                  )}
                  <span
                    className={`rounded border px-2 py-0.5 text-[10px] font-bold ${STATUS_BADGE_STYLE[selectedDetailCustomer.status]}`}
                  >
                    {selectedDetailCustomer.status}
                  </span>
                  {selectedDetailCustomer.segment && (
                    <span className="rounded border border-slate-200 bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                      {selectedDetailCustomer.segment}
                    </span>
                  )}
                </div>
                <h3 className="mt-1 text-base font-bold text-slate-900">
                  {selectedDetailCustomer.name}
                </h3>
                <p className="text-xs text-slate-500">
                  {selectedDetailCustomer.tasks.length} pekerjaan ·{' '}
                  {selectedDetailCustomer.pos.length} PO ·{' '}
                  {selectedDetailCustomer.installedSerials.length} perangkat SN terpasang
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    exportCustomerMonthlySlaPmPdf({
                      companyName,
                      customerName: selectedDetailCustomer.name,
                      monthKey: todayISO.slice(0, 7),
                      tickets: incidentTickets,
                      pmRecords,
                    })
                  }
                  title="Unduh Laporan SLA & PM bulan ini (PDF)"
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  <FileDown className="h-3.5 w-3.5 text-[#163A6C]" />
                  PDF SLA &amp; PM
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const target = selectedDetailCustomer;
                    setDetailKey(null);
                    openEditModal(target);
                  }}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#163A6C] px-3 text-xs font-semibold text-white hover:bg-[#0F2A50] cursor-pointer"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  Edit Data
                </button>
                <button
                  type="button"
                  onClick={() => setDetailKey(null)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto p-5 text-xs">
              {/* Structured Info Cards */}
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {/* Kontak & Lokasi */}
                <div className="space-y-2.5 rounded-lg border border-slate-200 bg-slate-50/60 p-3.5">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#163A6C]">
                    Kontak &amp; Lokasi
                  </p>
                  <dl className="space-y-1.5">
                    <div>
                      <dt className="text-[10px] font-semibold text-slate-500">PIC Utama</dt>
                      <dd className="font-medium text-slate-900">
                        {selectedDetailCustomer.pics.join(', ') || '-'}
                      </dd>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <dt className="text-[10px] font-semibold text-slate-500">Telepon / WhatsApp</dt>
                        <dd className="font-mono font-semibold text-slate-900 tabular-nums">
                          {selectedDetailCustomer.phone || '-'}
                        </dd>
                      </div>
                      {selectedDetailCustomer.phone && (
                        <a
                          href={buildWhatsAppUrl(
                            selectedDetailCustomer.phone,
                            `Halo ${selectedDetailCustomer.primaryPic || selectedDetailCustomer.name}, `,
                          )}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex h-7 items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2.5 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-100"
                        >
                          <MessageCircle className="h-3 w-3" />
                          WhatsApp
                        </a>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="min-w-0">
                        <dt className="text-[10px] font-semibold text-slate-500">Email</dt>
                        <dd className="break-all text-slate-900">
                          {selectedDetailCustomer.email || '-'}
                        </dd>
                      </div>
                      {selectedDetailCustomer.email && (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleCopyEmail(selectedDetailCustomer.email)}
                            className="inline-flex h-7 items-center gap-1 rounded-md border border-slate-200 bg-white px-2 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                          >
                            {copiedEmail ? (
                              <Check className="h-3 w-3 text-emerald-600" />
                            ) : (
                              <Copy className="h-3 w-3" />
                            )}
                            {copiedEmail ? 'Disalin' : 'Salin'}
                          </button>
                          <a
                            href={buildMailtoUrl(selectedDetailCustomer.email)}
                            className="inline-flex h-7 items-center gap-1 rounded-md border border-slate-200 bg-white px-2 text-[11px] font-semibold text-[#163A6C] hover:bg-slate-50"
                          >
                            <Mail className="h-3 w-3" />
                            Email
                          </a>
                        </div>
                      )}
                    </div>
                    {selectedDetailCustomer.picFinance && (
                      <div>
                        <dt className="text-[10px] font-semibold text-slate-500">PIC Keuangan / Billing</dt>
                        <dd className="text-slate-900">{selectedDetailCustomer.picFinance}</dd>
                      </div>
                    )}
                    <div>
                      <dt className="text-[10px] font-semibold text-slate-500">Alamat Instalasi</dt>
                      <dd className="text-slate-900">
                        {selectedDetailCustomer.addresses.join(' / ') || '-'}
                        {selectedDetailCustomer.city && (
                          <span className="text-slate-600"> · {selectedDetailCustomer.city}</span>
                        )}
                      </dd>
                    </div>
                    {resolveGoogleMapsUrl(selectedDetailCustomer.mapsUrl) && (
                      <div>
                        <a
                          href={resolveGoogleMapsUrl(selectedDetailCustomer.mapsUrl) ?? undefined}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-md border border-blue-200 bg-blue-50 px-2.5 py-1 text-[11px] font-semibold text-[#163A6C] hover:bg-blue-100"
                        >
                          <MapPin className="h-3.5 w-3.5" />
                          Buka di Google Maps
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      </div>
                    )}
                  </dl>
                </div>

                {/* Layanan, Kontrak & Penagihan */}
                <div className="space-y-2.5 rounded-lg border border-slate-200 bg-slate-50/60 p-3.5">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#163A6C]">
                    Layanan, Kontrak &amp; Penagihan
                  </p>
                  <dl className="space-y-1.5">
                    <div>
                      <dt className="text-[10px] font-semibold text-slate-500">Layanan</dt>
                      <dd className="font-medium text-slate-900">
                        {selectedDetailCustomer.services.join(', ') || '-'}
                      </dd>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <dt className="text-[10px] font-semibold text-slate-500">Bandwidth</dt>
                        <dd className="font-semibold text-[#163A6C]">
                          {selectedDetailCustomer.bandwidth || '-'}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[10px] font-semibold text-slate-500">MRC / Bulan</dt>
                        <dd className="font-mono font-bold text-emerald-700 tabular-nums">
                          {selectedDetailCustomer.monthlyFee !== null
                            ? formatRupiah(selectedDetailCustomer.monthlyFee)
                            : '-'}
                        </dd>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <dt className="text-[10px] font-semibold text-slate-500">No. Kontrak</dt>
                        <dd className="font-mono text-slate-900">
                          {selectedDetailCustomer.contractNumber || '-'}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[10px] font-semibold text-slate-500">Berakhir Kontrak</dt>
                        <dd
                          className={`inline-flex items-center gap-1 tabular-nums ${
                            selectedDetailCustomer.daysUntilContractEnd !== null &&
                            selectedDetailCustomer.daysUntilContractEnd <= 30
                              ? 'font-bold text-amber-700'
                              : 'text-slate-900'
                          }`}
                        >
                          {selectedDetailCustomer.contractEndDate ? (
                            <>
                              <CalendarClock className="h-3 w-3" />
                              {formatDisplayDateID(selectedDetailCustomer.contractEndDate)}
                            </>
                          ) : (
                            '-'
                          )}
                        </dd>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <dt className="text-[10px] font-semibold text-slate-500">Termin Pembayaran</dt>
                        <dd className="text-slate-900">
                          {selectedDetailCustomer.paymentTerms || '-'}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[10px] font-semibold text-slate-500">NPWP</dt>
                        <dd className="font-mono text-slate-900">
                          {selectedDetailCustomer.npwp || '-'}
                        </dd>
                      </div>
                    </div>
                    {selectedDetailCustomer.billingAddress && (
                      <div>
                        <dt className="text-[10px] font-semibold text-slate-500">Alamat Penagihan</dt>
                        <dd className="text-slate-900">{selectedDetailCustomer.billingAddress}</dd>
                      </div>
                    )}
                    {selectedDetailCustomer.notes && (
                      <div>
                        <dt className="text-[10px] font-semibold text-slate-500">Catatan Teknis</dt>
                        <dd className="italic text-slate-700">{selectedDetailCustomer.notes}</dd>
                      </div>
                    )}
                  </dl>
                </div>
              </div>

              {/* Ringkasan PO & Piutang */}
              {(selectedDetailCustomer.pos.length > 0 ||
                selectedDetailCustomer.invoices.length > 0) && (
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                  <div className="rounded-lg border border-slate-200 bg-white p-3">
                    <p className="inline-flex items-center gap-1 text-[10px] font-bold uppercase text-slate-500">
                      <FileText className="h-3 w-3" /> Total PO Aktif/Selesai
                    </p>
                    <p className="mt-1 font-mono text-sm font-bold text-[#163A6C] tabular-nums">
                      {formatRupiah(selectedDetailCustomer.totalPoValue)}
                    </p>
                    <p className="text-[10px] text-slate-500">
                      {selectedDetailCustomer.pos.length} dokumen PO
                    </p>
                  </div>
                  <div className="rounded-lg border border-slate-200 bg-white p-3">
                    <p className="inline-flex items-center gap-1 text-[10px] font-bold uppercase text-slate-500">
                      <Receipt className="h-3 w-3" /> Total Invoice
                    </p>
                    <p className="mt-1 font-mono text-sm font-bold text-slate-900 tabular-nums">
                      {selectedDetailCustomer.invoices.length} invoice
                    </p>
                    <p className="text-[10px] text-slate-500">
                      {selectedDetailCustomer.invoices.filter((i) => i.status === 'Lunas').length} lunas
                    </p>
                  </div>
                  <div
                    className={`rounded-lg border p-3 ${
                      selectedDetailCustomer.unpaidInvoiceAmount > 0
                        ? 'border-red-200 bg-red-50/60'
                        : 'border-emerald-200 bg-emerald-50/60'
                    }`}
                  >
                    <p className="text-[10px] font-bold uppercase text-slate-600">
                      Piutang Belum Lunas
                    </p>
                    <p
                      className={`mt-1 font-mono text-sm font-bold tabular-nums ${
                        selectedDetailCustomer.unpaidInvoiceAmount > 0
                          ? 'text-red-700'
                          : 'text-emerald-700'
                      }`}
                    >
                      {formatRupiah(selectedDetailCustomer.unpaidInvoiceAmount)}
                    </p>
                  </div>
                </div>
              )}

              {/* Perangkat Terpasang */}
              {selectedDetailCustomer.installedSerials.length > 0 && (
                <div className="rounded-lg border border-blue-200 bg-blue-50/50 p-3">
                  <p className="mb-1.5 inline-flex items-center gap-1 text-[11px] font-bold text-[#163A6C]">
                    <Hash className="h-3.5 w-3.5" />
                    Perangkat &amp; Serial Number Terpasang ({selectedDetailCustomer.installedSerials.length})
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {selectedDetailCustomer.installedSerials.map((sn) => (
                      <span
                        key={sn.serialNumber}
                        title={`${sn.itemName ? sn.itemName + ' · ' : ''}${sn.source} (${formatDisplayDateID(sn.date)})`}
                        className="inline-flex items-center gap-1 rounded border border-blue-200 bg-white px-2 py-0.5 font-mono text-[10px] font-bold text-[#163A6C]"
                      >
                        {sn.serialNumber}
                        {sn.itemName && (
                          <span className="font-sans text-[9px] font-normal text-slate-500">
                            · {sn.itemName}
                          </span>
                        )}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Riwayat Pekerjaan */}
              <div>
                <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-700">
                  Riwayat Pekerjaan ({selectedDetailCustomer.tasks.length})
                </p>
                {selectedDetailCustomer.tasks.length === 0 ? (
                  <p className="rounded-lg border border-dashed border-slate-200 bg-slate-50 px-4 py-6 text-center text-xs text-slate-500">
                    Belum ada jadwal pekerjaan tercatat untuk pelanggan ini.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[620px] border-collapse border border-black text-left text-xs text-black">
                      <thead>
                        <tr className="bg-slate-100 text-center text-[11px] font-bold uppercase tracking-wide text-slate-800">
                          <th className="border border-black px-2 py-2 text-center">Tanggal</th>
                          <th className="border border-black px-2.5 py-2 text-center">Kategori &amp; Pekerjaan</th>
                          <th className="border border-black px-2.5 py-2 text-center">Divisi</th>
                          <th className="border border-black px-2.5 py-2 text-center">Tim</th>
                          <th className="border border-black px-2 py-2 text-center">Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {selectedDetailCustomer.tasks.map((t) => {
                          const div = divisionMap.get(t.divisionId);
                          const teamNames = t.assigneeIds
                            .map((id) => employeeMap.get(id)?.name)
                            .filter((n): n is string => Boolean(n));
                          return (
                            <tr key={t.id} className="align-middle">
                              <td className="border border-black px-2 py-2 text-center font-mono text-[11px] tabular-nums whitespace-nowrap">
                                {formatDisplayDateID(t.date)}
                              </td>
                              <td className="border border-black px-2.5 py-2 break-words whitespace-normal">
                                {t.category && (
                                  <p className="text-[10px] font-bold uppercase tracking-wide text-[#163A6C]">
                                    {t.category}
                                  </p>
                                )}
                                <p className="font-semibold text-slate-900">{t.title}</p>
                                {t.usedSerialNumbers && t.usedSerialNumbers.length > 0 && (
                                  <div className="mt-1 flex flex-wrap gap-1">
                                    {t.usedSerialNumbers.map((u) => (
                                      <span
                                        key={`${u.itemId}-${u.serialNumber}`}
                                        className="rounded border border-blue-200 bg-blue-50 px-1.5 py-0 font-mono text-[9px] font-bold text-[#163A6C]"
                                      >
                                        SN: {u.serialNumber}
                                      </span>
                                    ))}
                                  </div>
                                )}
                                {t.notes && (
                                  <p className="mt-0.5 text-[11px] italic text-slate-500">
                                    {t.notes}
                                  </p>
                                )}
                              </td>
                              <td className="border border-black px-2.5 py-2 break-words whitespace-normal text-[11px]">
                                {div ? div.name : '-'}
                              </td>
                              <td className="border border-black px-2.5 py-2 break-words whitespace-normal text-[11px]">
                                {teamNames.length === 0 ? (
                                  <span className="text-slate-400">-</span>
                                ) : (
                                  <ul className="space-y-0.5">
                                    {teamNames.map((n, i) => (
                                      <li key={`${n}-${i}`}>{n}</li>
                                    ))}
                                  </ul>
                                )}
                              </td>
                              <td className="border border-black px-2 py-2 text-center text-[11px] font-semibold">
                                {t.status}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Excel Import Modal */}
      {importOpen && (
        <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[2px]">
          <div className="flex max-h-[88vh] w-full max-w-3xl flex-col rounded-xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-start justify-between gap-2 border-b border-slate-200 px-5 py-3.5">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Import Excel Data Pelanggan
                </h3>
                <p className="text-xs text-slate-500">
                  Mendukung template lengkap 20 kolom maupun file Excel lama (Nama, PIC, Alamat, Layanan).
                </p>
              </div>
              <button
                type="button"
                onClick={() => setImportOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 space-y-3 overflow-y-auto p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-dashed border-slate-300 bg-slate-50 p-3">
                <div className="flex items-center gap-2">
                  <input
                    ref={importInputRef}
                    type="file"
                    accept=".xlsx,.xls"
                    onChange={handleSelectExcelFile}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => importInputRef.current?.click()}
                    className="inline-flex h-8 items-center gap-1.5 rounded-md bg-[#163A6C] px-3 text-xs font-semibold text-white hover:bg-[#0F2A50] cursor-pointer"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    Pilih File Excel
                  </button>
                  {importFileName && (
                    <span className="break-words text-xs font-medium text-slate-700">
                      {importFileName}
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={downloadCustomersTemplate}
                  className="inline-flex h-8 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  Template Lengkap
                </button>
              </div>

              {importError && (
                <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                  {importError}
                </p>
              )}

              {importItems.length > 0 && (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-emerald-800">
                      {importItems.length} pelanggan siap diimpor
                      {importSkipped > 0 ? ` (${importSkipped} baris kosong dilewati)` : ''}
                    </span>
                    <div className="inline-flex items-center gap-3">
                      <label className="inline-flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="radio"
                          checked={importMode === 'append'}
                          onChange={() => setImportMode('append')}
                        />
                        <span>Tambahkan</span>
                      </label>
                      <label className="inline-flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="radio"
                          checked={importMode === 'replace'}
                          onChange={() => setImportMode('replace')}
                        />
                        <span className="text-red-700">Ganti semua</span>
                      </label>
                    </div>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[660px] border-collapse border border-black text-left text-[11px] text-black">
                      <thead>
                        <tr className="bg-slate-100 text-center font-bold uppercase text-slate-800">
                          <th className="border border-black px-2 py-1.5">CID</th>
                          <th className="border border-black px-2 py-1.5">Nama</th>
                          <th className="border border-black px-2 py-1.5">Segmen / Status</th>
                          <th className="border border-black px-2 py-1.5">PIC / Telp</th>
                          <th className="border border-black px-2 py-1.5">Kota / Alamat</th>
                          <th className="border border-black px-2 py-1.5">Layanan / MRC</th>
                        </tr>
                      </thead>
                      <tbody>
                        {importItems.map((it, i) => (
                          <tr key={`${it.name}-${i}`} className="align-middle">
                            <td className="border border-black px-2 py-1 font-mono">
                              {it.code || '-'}
                            </td>
                            <td className="border border-black px-2 py-1 break-words font-semibold">
                              {it.name}
                            </td>
                            <td className="border border-black px-2 py-1 break-words">
                              {[it.segment, it.status || 'Aktif'].filter(Boolean).join(' · ')}
                            </td>
                            <td className="border border-black px-2 py-1 break-words">
                              {it.pic || '-'}
                              {it.phone ? ` (${it.phone})` : ''}
                            </td>
                            <td className="border border-black px-2 py-1 break-words">
                              {[it.city, it.address].filter(Boolean).join(' — ') || '-'}
                            </td>
                            <td className="border border-black px-2 py-1 break-words">
                              {it.service || '-'}
                              {it.monthlyFee ? ` · ${formatRupiah(it.monthlyFee)}` : ''}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>
            <div className="flex items-center justify-end gap-2 border-t border-slate-200 px-5 py-3">
              <button
                type="button"
                onClick={() => setImportOpen(false)}
                className="h-9 rounded-lg border border-slate-200 px-4 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={importItems.length === 0}
                onClick={handleConfirmImport}
                className="h-9 rounded-lg bg-[#163A6C] px-4 text-xs font-semibold text-white hover:bg-[#0F2A50] disabled:opacity-40 cursor-pointer"
              >
                Impor {importItems.length > 0 ? `${importItems.length} Pelanggan` : ''}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
