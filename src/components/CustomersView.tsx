import React, { useMemo, useRef, useState } from 'react';
import {
  Building2,
  Download,
  FileSpreadsheet,
  Hash,
  History,
  Pencil,
  Plus,
  Printer,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { CustomerItem, Division, Employee, PmBastRecord, WorkTask } from '../types';
import { downloadCSV, formatDisplayDateID } from '../utils/date';
import {
  downloadCustomersTemplate,
  exportCustomersToExcel,
  parseCustomersExcelFile,
} from '../utils/masterExcel';

interface CustomersViewProps {
  customersCatalog: CustomerItem[];
  workTasks: WorkTask[];
  pmRecords?: PmBastRecord[];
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
    },
  ) => void;
}

interface UnifiedCustomer {
  key: string;
  catalogItem: CustomerItem | null;
  name: string;
  primaryPic: string;
  pics: string[];
  primaryAddress: string;
  addresses: string[];
  services: string[];
  tasks: WorkTask[];
  installedSerials: Array<{ serialNumber: string; source: string; date: string; itemName?: string }>;
  latestDate: string;
  latestTitle: string;
  completedCount: number;
  activeCount: number;
}

function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function splitVerticalValues(raw: string): string[] {
  return raw
    .split(/[\r\n,;]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export const CustomersView: React.FC<CustomersViewProps> = ({
  customersCatalog,
  workTasks,
  pmRecords = [],
  divisions,
  employees,
  onAddCustomer,
  onUpdateCustomerCatalog,
  onDeleteCustomer,
  onImportCustomers,
  onUpdateCustomerAcrossTasks,
}) => {
  const todayISO = useMemo(() => getTodayISO(), []);
  const [searchQuery, setSearchQuery] = useState('');
  const [historyKey, setHistoryKey] = useState<string | null>(null);
  const [confirmDeleteKey, setConfirmDeleteKey] = useState<string | null>(null);

  // Inline quick-add row state
  const [quickName, setQuickName] = useState('');
  const [quickPic, setQuickPic] = useState('');
  const [quickAddress, setQuickAddress] = useState('');
  const [quickService, setQuickService] = useState('');
  const [quickError, setQuickError] = useState('');

  // Modal state (Add / Edit)
  const [modalOpen, setModalOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<UnifiedCustomer | null>(null);
  const [formName, setFormName] = useState('');
  const [formPic, setFormPic] = useState('');
  const [formAddress, setFormAddress] = useState('');
  const [formService, setFormService] = useState('');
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

      const latest = groupTasks[0] ?? null;
      const picSet = new Set<string>();
      const addrSet = new Set<string>();
      const svcSet = new Set<string>();

      if (catalogItem) {
        if (catalogItem.pic.trim()) picSet.add(catalogItem.pic.trim());
        if (catalogItem.address.trim()) addrSet.add(catalogItem.address.trim());
        splitVerticalValues(catalogItem.service).forEach((s) => svcSet.add(s));
      }

      for (const t of groupTasks) {
        if (t.customerPic.trim()) picSet.add(t.customerPic.trim());
        if (t.customerAddress.trim()) addrSet.add(t.customerAddress.trim());
        splitVerticalValues(t.customerService).forEach((s) => svcSet.add(s));
      }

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

      result.push({
        key,
        catalogItem,
        name: catalogItem?.name.trim() || latest?.customerName.trim() || '',
        primaryPic: catalogItem?.pic.trim() || pics[0] || '',
        pics,
        primaryAddress: catalogItem?.address.trim() || addresses[0] || '',
        addresses,
        services,
        tasks: groupTasks,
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
  }, [customersCatalog, workTasks, pmRecords]);

  const filteredCustomers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.pics.some((p) => p.toLowerCase().includes(q)) ||
        c.addresses.some((a) => a.toLowerCase().includes(q)) ||
        c.services.some((s) => s.toLowerCase().includes(q)) ||
        c.installedSerials.some((sn) => sn.serialNumber.toLowerCase().includes(q)),
    );
  }, [customers, searchQuery]);

  const selectedHistoryCustomer = useMemo(
    () => (historyKey ? customers.find((c) => c.key === historyKey) ?? null : null),
    [historyKey, customers],
  );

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
      name,
      pic: quickPic.trim(),
      address: quickAddress.trim(),
      service: quickService.trim(),
    });
    setQuickName('');
    setQuickPic('');
    setQuickAddress('');
    setQuickService('');
    setQuickError('');
  };

  const openAddModal = () => {
    setEditingCustomer(null);
    setFormName('');
    setFormPic('');
    setFormAddress('');
    setFormService('');
    setFormError('');
    setModalOpen(true);
  };

  const openEditModal = (customer: UnifiedCustomer) => {
    setEditingCustomer(customer);
    setFormName(customer.name);
    setFormPic(customer.primaryPic);
    setFormAddress(customer.primaryAddress);
    setFormService(customer.services.join('\n'));
    setFormError('');
    setModalOpen(true);
  };

  const handleSaveModal = (e: React.FormEvent) => {
    e.preventDefault();
    const name = formName.trim();
    if (!name) {
      setFormError('Nama pelanggan wajib diisi.');
      return;
    }
    if (isDuplicateName(name, editingCustomer?.key)) {
      setFormError('Nama pelanggan sudah terdaftar.');
      return;
    }

    const pic = formPic.trim();
    const address = formAddress.trim();
    const service = formService.trim();

    if (editingCustomer) {
      if (editingCustomer.catalogItem) {
        onUpdateCustomerCatalog(
          {
            id: editingCustomer.catalogItem.id,
            name,
            pic,
            address,
            service,
          },
          editingCustomer.key,
        );
      } else {
        onUpdateCustomerAcrossTasks(editingCustomer.key, {
          customerName: name,
          customerPic: pic,
          customerAddress: address,
          customerService: service,
        });
      }
    } else {
      onAddCustomer({ name, pic, address, service });
    }
    setModalOpen(false);
  };

  const handleExportCSV = () => {
    const header = [
      'No',
      'Nama Pelanggan',
      'PIC',
      'Alamat',
      'Layanan',
      'Total Pekerjaan',
      'Selesai',
      'Aktif',
      'Pekerjaan Terakhir',
      'Tanggal Terakhir',
    ];
    const rows = filteredCustomers.map((c, idx) => [
      String(idx + 1),
      c.name,
      c.pics.join('\n') || '-',
      c.addresses.join('\n') || '-',
      c.services.join('\n') || '-',
      String(c.tasks.length),
      String(c.completedCount),
      String(c.activeCount),
      c.latestTitle || '-',
      c.latestDate || '-',
    ]);
    downloadCSV(`master-pelanggan-${todayISO}.csv`, [header, ...rows]);
  };

  const totalJobsWithCustomer = useMemo(
    () => customers.reduce((sum, c) => sum + c.tasks.length, 0),
    [customers],
  );

  return (
    <div className="space-y-4">
      {/* Compact Inline Summary Strip */}
      <div className="no-print flex flex-wrap items-center gap-x-5 gap-y-2 rounded-xl border border-slate-200 bg-white px-5 py-3 text-xs text-slate-600">
        <span>
          <strong className="font-bold text-slate-900 tabular-nums">
            {customers.length}
          </strong>{' '}
          pelanggan terdaftar
        </span>
        <span aria-hidden="true" className="text-slate-300">·</span>
        <span>
          <strong className="font-semibold text-[#163A6C] tabular-nums">
            {customersCatalog.length}
          </strong>{' '}
          di master data
        </span>
        <span aria-hidden="true" className="text-slate-300">·</span>
        <span>
          <strong className="font-semibold text-emerald-700 tabular-nums">
            {totalJobsWithCustomer}
          </strong>{' '}
          pekerjaan terhubung
        </span>
      </div>

      {/* Controls Bar */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3.5">
        <div className="relative min-w-[220px] flex-1 sm:max-w-[360px]">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari nama pelanggan, PIC, alamat, atau layanan..."
            className="h-9 w-full rounded-lg border border-slate-200 bg-white pl-8 pr-3 text-xs text-slate-900 focus:border-[#163A6C] focus:outline-none"
          />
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
                  name: c.name,
                  pic: c.primaryPic,
                  address: c.primaryAddress,
                  service: c.services.join('\n'),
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
            Data pelanggan dapat dipilih langsung di menu <strong>Jadwal Pekerjaan</strong>, dan pelanggan yang diketik di jadwal otomatis ikut tampil beserta riwayat pekerjaannya.
          </p>
        </div>

        <form onSubmit={handleQuickAdd}>
          <div className="print-table-wrap roster-scroll overflow-x-auto">
            <table className="w-full min-w-[1020px] border-collapse border-[2px] border-black text-left text-xs text-black">
              <thead>
                <tr className="bg-[#163A6C] text-center text-[11px] font-bold uppercase tracking-wide text-white">
                  <th className="w-10 border border-black px-2 py-2.5 text-center">No</th>
                  <th className="min-w-[180px] border border-black px-3 py-2.5 text-center">
                    Nama Pelanggan
                  </th>
                  <th className="min-w-[145px] border border-black px-2.5 py-2.5 text-center">
                    PIC
                  </th>
                  <th className="min-w-[200px] border border-black px-2.5 py-2.5 text-center">
                    Alamat
                  </th>
                  <th className="min-w-[165px] border border-black px-2.5 py-2.5 text-center">
                    Layanan
                  </th>
                  <th className="w-[100px] border border-black px-2 py-2.5 text-center">
                    Pekerjaan
                  </th>
                  <th className="min-w-[165px] border border-black px-2.5 py-2.5 text-center">
                    Pekerjaan Terakhir
                  </th>
                  <th className="no-print w-[100px] border border-black px-2 py-2.5 text-center">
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
                    <input
                      type="text"
                      value={quickPic}
                      onChange={(e) => setQuickPic(e.target.value)}
                      placeholder="Nama / kontak PIC..."
                      aria-label="PIC pelanggan baru"
                      className="h-8 w-full rounded border border-slate-300 bg-white px-2 text-xs text-slate-900 focus:border-[#163A6C] focus:outline-none"
                    />
                  </td>
                  <td className="border border-black p-1.5">
                    <input
                      type="text"
                      value={quickAddress}
                      onChange={(e) => setQuickAddress(e.target.value)}
                      placeholder="Alamat pelanggan..."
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
                      <span>Tambah langsung ke master data</span>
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
                            : 'Tidak ada pelanggan yang sesuai pencarian'}
                        </p>
                        {customers.length === 0 && (
                          <p className="text-[11px] leading-relaxed">
                            Tambahkan pelanggan melalui baris di atas atau tombol <strong>Tambah Pelanggan</strong>, atau isi kolom <strong>Pelanggan</strong> di <strong>Jadwal Pekerjaan</strong> agar langsung masuk otomatis.
                          </p>
                        )}
                      </div>
                    </td>
                  </tr>
                ) : (
                  filteredCustomers.map((customer, idx) => (
                    <tr
                      key={customer.key}
                      className="align-middle transition-colors hover:bg-slate-50"
                    >
                      <td className="border border-black px-2 py-2.5 text-center font-mono tabular-nums text-slate-700">
                        {idx + 1}
                      </td>
                      <td className="border border-black px-3 py-2.5 break-words whitespace-normal font-bold leading-snug text-slate-900">
                        {customer.name}
                      </td>
                      <td className="border border-black px-2.5 py-2.5 break-words whitespace-normal leading-snug text-slate-800">
                        {customer.pics.length === 0 ? (
                          <span className="text-slate-400">-</span>
                        ) : (
                          <ul className="space-y-0.5">
                            {customer.pics.map((pic, i) => (
                              <li key={`${pic}-${i}`}>{pic}</li>
                            ))}
                          </ul>
                        )}
                      </td>
                      <td className="border border-black px-2.5 py-2.5 break-words whitespace-normal leading-snug text-slate-800">
                        {customer.addresses.length === 0 ? (
                          <span className="text-slate-400">-</span>
                        ) : (
                          <ul className="space-y-1">
                            {customer.addresses.map((addr, i) => (
                              <li key={`${addr}-${i}`}>{addr}</li>
                            ))}
                          </ul>
                        )}
                      </td>
                      <td className="border border-black px-2.5 py-2.5 break-words whitespace-normal leading-snug text-slate-800">
                        {customer.services.length === 0 ? (
                          <span className="text-slate-400">-</span>
                        ) : (
                          <ul className="space-y-0.5">
                            {customer.services.map((svc, i) => (
                              <li key={`${svc}-${i}`}>{svc}</li>
                            ))}
                          </ul>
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
                            {customer.tasks.length > 0 && (
                              <button
                                type="button"
                                onClick={() => setHistoryKey(customer.key)}
                                title={`Riwayat pekerjaan ${customer.name}`}
                                className="rounded p-1.5 text-slate-600 hover:bg-slate-100 hover:text-[#163A6C] cursor-pointer"
                              >
                                <History className="h-3.5 w-3.5" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => openEditModal(customer)}
                              title={`Edit data ${customer.name}`}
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
                  ))
                )}
              </tbody>
            </table>
          </div>
        </form>
      </section>

      {/* Add / Edit Customer Modal */}
      {modalOpen && (
        <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[2px]">
          <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-5 shadow-xl">
            <div className="mb-4 flex items-start justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  {editingCustomer ? 'Edit Data Pelanggan' : 'Tambah Pelanggan Baru'}
                </h3>
                <p className="text-xs text-slate-500">
                  {editingCustomer && editingCustomer.tasks.length > 0 ? (
                    <>
                      Memperbarui master data sekaligus <strong>{editingCustomer.tasks.length}</strong> jadwal pekerjaan terkait.
                    </>
                  ) : (
                    'Data akan langsung tersedia untuk dipilih di Jadwal Pekerjaan.'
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

            <form onSubmit={handleSaveModal} className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Nama Pelanggan <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={formName}
                  onChange={(e) => {
                    setFormName(e.target.value);
                    if (formError) setFormError('');
                  }}
                  placeholder="Contoh: PT Maju Bersama"
                  className="h-9 w-full rounded-lg border border-slate-200 px-3 text-xs text-slate-900 focus:border-[#163A6C] focus:outline-none"
                  required
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  PIC
                </label>
                <input
                  type="text"
                  value={formPic}
                  onChange={(e) => setFormPic(e.target.value)}
                  placeholder="Nama / kontak PIC"
                  className="h-9 w-full rounded-lg border border-slate-200 px-3 text-xs text-slate-900 focus:border-[#163A6C] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Alamat
                </label>
                <textarea
                  value={formAddress}
                  onChange={(e) => setFormAddress(e.target.value)}
                  rows={2}
                  placeholder="Alamat lengkap pelanggan"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:border-[#163A6C] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Layanan
                </label>
                <textarea
                  value={formService}
                  onChange={(e) => setFormService(e.target.value)}
                  rows={2}
                  placeholder="Tulis 1 layanan per baris"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:border-[#163A6C] focus:outline-none"
                />
              </div>

              {formError && (
                <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                  {formError}
                </p>
              )}

              <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-3">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="h-9 rounded-lg border border-slate-200 px-4 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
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

      {/* History Modal */}
      {selectedHistoryCustomer && (
        <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[2px]">
          <div className="flex max-h-[88vh] w-full max-w-3xl flex-col rounded-xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-start justify-between gap-2 border-b border-slate-200 px-5 py-3.5">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Riwayat Pekerjaan — {selectedHistoryCustomer.name}
                </h3>
                <p className="text-xs text-slate-500">
                  {selectedHistoryCustomer.tasks.length} pekerjaan tercatat pada pelanggan ini.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setHistoryKey(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {selectedHistoryCustomer.installedSerials.length > 0 && (
                <div className="rounded-lg border border-blue-200 bg-blue-50/50 p-3">
                  <p className="mb-1.5 inline-flex items-center gap-1 text-[11px] font-bold text-[#163A6C]">
                    <Hash className="h-3.5 w-3.5" />
                    Perangkat &amp; Serial Number Terpasang ({selectedHistoryCustomer.installedSerials.length})
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {selectedHistoryCustomer.installedSerials.map((sn) => (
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
                    {selectedHistoryCustomer.tasks.map((t) => {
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
            </div>
          </div>
        </div>
      )}

      {/* Excel Import Modal */}
      {importOpen && (
        <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[2px]">
          <div className="flex max-h-[88vh] w-full max-w-2xl flex-col rounded-xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-start justify-between gap-2 border-b border-slate-200 px-5 py-3.5">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Import Excel Data Pelanggan
                </h3>
                <p className="text-xs text-slate-500">
                  Unggah file .xlsx / .xls sesuai template untuk mengisi master pelanggan sekaligus.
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
                  Template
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
                    <table className="w-full min-w-[540px] border-collapse border border-black text-left text-[11px] text-black">
                      <thead>
                        <tr className="bg-slate-100 text-center font-bold uppercase text-slate-800">
                          <th className="border border-black px-2 py-1.5">Nama</th>
                          <th className="border border-black px-2 py-1.5">PIC</th>
                          <th className="border border-black px-2 py-1.5">Alamat</th>
                          <th className="border border-black px-2 py-1.5">Layanan</th>
                        </tr>
                      </thead>
                      <tbody>
                        {importItems.map((it, i) => (
                          <tr key={`${it.name}-${i}`} className="align-middle">
                            <td className="border border-black px-2 py-1 break-words font-semibold">
                              {it.name}
                            </td>
                            <td className="border border-black px-2 py-1 break-words">
                              {it.pic || '-'}
                            </td>
                            <td className="border border-black px-2 py-1 break-words">
                              {it.address || '-'}
                            </td>
                            <td className="border border-black px-2 py-1 break-words">
                              {it.service || '-'}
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
