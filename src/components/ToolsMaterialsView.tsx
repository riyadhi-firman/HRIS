import React, { useMemo, useRef, useState } from 'react';
import {
  Download,
  FileSpreadsheet,
  History,
  PackagePlus,
  Pencil,
  Plus,
  Printer,
  Search,
  Trash2,
  Upload,
  Wrench,
  X,
} from 'lucide-react';
import {
  Employee,
  StockMovement,
  StockMovementType,
  ToolLoan,
  ToolMaterialItem,
  ToolMaterialType,
  WorkTask,
} from '../types';
import { downloadCSV, formatDisplayDateID } from '../utils/date';
import {
  downloadToolsTemplate,
  exportStockMovementsToExcel,
  exportToolsToExcel,
  parseToolsExcelFile,
} from '../utils/masterExcel';
import { getMinStockThreshold, isLowStock, isOutOfStock } from '../utils/toolUsage';
import { ToolLoansPanel } from './ToolLoansPanel';
import { ToolAssetsPanel } from './ToolAssetsPanel';

interface ToolsMaterialsViewProps {
  items: ToolMaterialItem[];
  stockMovements: StockMovement[];
  employees: Employee[];
  workTasks: WorkTask[];
  toolLoans: ToolLoan[];
  onAddItem: (item: Omit<ToolMaterialItem, 'id'>) => void;
  onUpdateItem: (item: ToolMaterialItem) => void;
  onDeleteItem: (itemId: string) => void;
  onAdjustStock: (
    itemId: string,
    delta: number,
    date: string,
    source: string,
    note: string,
  ) => void;
  onBorrowTool: (loan: Omit<ToolLoan, 'id' | 'status' | 'createdAt'>) => void;
  onReturnTool: (loanId: string, returnDate: string, conditionNote: string) => void;
  onImportItems: (
    items: Array<Omit<ToolMaterialItem, 'id'>>,
    mode: 'append' | 'replace',
  ) => void;
  canEdit?: boolean;
  canExport?: boolean;
}

const ITEM_TYPES: ToolMaterialType[] = ['Tool', 'Material'];

const TYPE_STYLE: Record<ToolMaterialType, string> = {
  Tool: 'bg-blue-50 text-blue-800 border-blue-200',
  Material: 'bg-amber-50 text-amber-900 border-amber-200',
};

const UNIT_SUGGESTIONS = ['Unit', 'Pcs', 'Set', 'Meter', 'Roll', 'Box', 'Kg', 'Liter', 'Batang'];

function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export const ToolsMaterialsView: React.FC<ToolsMaterialsViewProps> = ({
  items,
  stockMovements,
  employees,
  workTasks,
  toolLoans,
  onAddItem,
  onUpdateItem,
  onDeleteItem,
  onAdjustStock,
  onBorrowTool,
  onReturnTool,
  onImportItems,
  canEdit = true,
  canExport = true,
}) => {
  const todayISO = useMemo(() => getTodayISO(), []);
  const [activeTab, setActiveTab] = useState<'catalog' | 'loans' | 'assets'>('catalog');
  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState<'all' | ToolMaterialType>('all');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Inline quick-add row state
  const [quickCode, setQuickCode] = useState('');
  const [quickName, setQuickName] = useState('');
  const [quickType, setQuickType] = useState<ToolMaterialType>('Tool');
  const [quickUnit, setQuickUnit] = useState('Unit');
  const [quickStock, setQuickStock] = useState('1');
  const [quickNote, setQuickNote] = useState('');
  const [quickError, setQuickError] = useState('');

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<ToolMaterialItem | null>(null);
  const [formCode, setFormCode] = useState('');
  const [formName, setFormName] = useState('');
  const [formType, setFormType] = useState<ToolMaterialType>('Tool');
  const [formUnit, setFormUnit] = useState('Unit');
  const [formStock, setFormStock] = useState('1');
  const [formMinStock, setFormMinStock] = useState('2');
  const [formNote, setFormNote] = useState('');
  const [formError, setFormError] = useState('');

  // Excel import modal state
  const [importOpen, setImportOpen] = useState(false);
  const [importFileName, setImportFileName] = useState('');
  const [importItems, setImportItems] = useState<Array<Omit<ToolMaterialItem, 'id'>>>([]);
  const [importSkipped, setImportSkipped] = useState(0);
  const [importError, setImportError] = useState('');
  const [importMode, setImportMode] = useState<'append' | 'replace'>('append');
  const importInputRef = useRef<HTMLInputElement | null>(null);

  // Restock / adjustment modal state
  const [adjustItem, setAdjustItem] = useState<ToolMaterialItem | null>(null);
  const [adjustDirection, setAdjustDirection] = useState<'in' | 'out'>('in');
  const [adjustQty, setAdjustQty] = useState('1');
  const [adjustDate, setAdjustDate] = useState(todayISO);
  const [adjustSource, setAdjustSource] = useState('Restock');
  const [adjustNote, setAdjustNote] = useState('');
  const [adjustError, setAdjustError] = useState('');

  // Stock card / movement history modal state
  const [cardOpen, setCardOpen] = useState(false);
  const [cardItemId, setCardItemId] = useState<string>('all');
  const [cardTypeFilter, setCardTypeFilter] = useState<'all' | StockMovementType>('all');

  const openAdjustModal = (item: ToolMaterialItem) => {
    setAdjustItem(item);
    setAdjustDirection('in');
    setAdjustQty('1');
    setAdjustDate(todayISO);
    setAdjustSource('Restock');
    setAdjustNote('');
    setAdjustError('');
  };

  const handleSubmitAdjust = (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustItem) return;
    const numQty = Math.round((Number(adjustQty) || 0) * 100) / 100;
    if (numQty <= 0) {
      setAdjustError('Jumlah harus lebih dari 0.');
      return;
    }
    const delta = adjustDirection === 'in' ? numQty : -numQty;
    onAdjustStock(
      adjustItem.id,
      delta,
      adjustDate || todayISO,
      adjustSource.trim() || (adjustDirection === 'in' ? 'Restock' : 'Penyesuaian'),
      adjustNote.trim(),
    );
    setAdjustItem(null);
  };

  const filteredMovements = useMemo(() => {
    return stockMovements
      .filter((m) => {
        if (cardItemId !== 'all' && m.itemId !== cardItemId) return false;
        if (cardTypeFilter !== 'all' && m.type !== cardTypeFilter) return false;
        return true;
      })
      .sort((a, b) => b.timestamp.localeCompare(a.timestamp));
  }, [stockMovements, cardItemId, cardTypeFilter]);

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
    const res = await parseToolsExcelFile(file);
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
    onImportItems(importItems, importMode);
    setImportOpen(false);
  };

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items
      .filter((item) => {
        if (filterType !== 'all' && item.type !== filterType) return false;
        if (!q) return true;
        return (
          item.name.toLowerCase().includes(q) ||
          item.code.toLowerCase().includes(q) ||
          item.unit.toLowerCase().includes(q) ||
          item.note.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        const typeCmp = a.type.localeCompare(b.type);
        if (typeCmp !== 0) return typeCmp;
        return a.name.localeCompare(b.name);
      });
  }, [items, searchQuery, filterType]);

  const stats = useMemo(() => {
    const total = items.length;
    const tools = items.filter((i) => i.type === 'Tool').length;
    const materials = items.filter((i) => i.type === 'Material').length;
    const lowStock = items.filter((i) => isLowStock(i)).length;
    const outOfStock = items.filter((i) => isOutOfStock(i)).length;
    return { total, tools, materials, lowStock, outOfStock };
  }, [items]);

  const handleQuickAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickName.trim()) {
      setQuickError('Nama tool/material wajib diisi.');
      return;
    }
    const parsedStock = Math.max(0, Number(quickStock) || 0);
    onAddItem({
      code: quickCode.trim().toUpperCase(),
      name: quickName.trim(),
      type: quickType,
      unit: quickUnit.trim() || 'Unit',
      stock: parsedStock,
      note: quickNote.trim(),
    });
    setQuickCode('');
    setQuickName('');
    setQuickUnit(quickType === 'Tool' ? 'Unit' : 'Pcs');
    setQuickStock('1');
    setQuickNote('');
    setQuickError('');
  };

  const openAddModal = () => {
    setEditingItem(null);
    setFormCode('');
    setFormName('');
    setFormType('Tool');
    setFormUnit('Unit');
    setFormStock('1');
    setFormMinStock('2');
    setFormNote('');
    setFormError('');
    setModalOpen(true);
  };

  const openEditModal = (item: ToolMaterialItem) => {
    setEditingItem(item);
    setFormCode(item.code);
    setFormName(item.name);
    setFormType(item.type);
    setFormUnit(item.unit);
    setFormStock(String(item.stock));
    setFormMinStock(String(getMinStockThreshold(item)));
    setFormNote(item.note);
    setFormError('');
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim()) {
      setFormError('Nama tool/material wajib diisi.');
      return;
    }
    const payload = {
      code: formCode.trim().toUpperCase(),
      name: formName.trim(),
      type: formType,
      unit: formUnit.trim() || 'Unit',
      stock: Math.max(0, Number(formStock) || 0),
      minStock: Math.max(0, Math.round(Number(formMinStock) || 0)),
      note: formNote.trim(),
    };
    if (editingItem) {
      onUpdateItem({ ...editingItem, ...payload });
    } else {
      onAddItem(payload);
    }
    setModalOpen(false);
  };

  const handleExportCSV = () => {
    const header = [
      'No',
      'Kode',
      'Nama Tool / Material',
      'Jenis',
      'Satuan',
      'Stok',
      'Batas Min',
      'Keterangan',
    ];
    const rows = filteredItems.map((item, idx) => [
      String(idx + 1),
      item.code || '-',
      item.name,
      item.type,
      item.unit,
      String(item.stock),
      String(getMinStockThreshold(item)),
      item.note || '-',
    ]);
    downloadCSV(`master-tool-material-${todayISO}.csv`, [header, ...rows]);
  };

  const activeLoanCount = toolLoans.filter((l) => l.status === 'Dipinjam').length;
  const assetAttentionCount = useMemo(() => {
    const now = new Date();
    const todayMs = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    return items.filter((i) => {
      if (i.type !== 'Tool') return false;
      if (i.condition === 'Perlu Servis' || i.condition === 'Rusak') return true;
      if (i.nextServiceDate && /^\d{4}-\d{2}-\d{2}$/.test(i.nextServiceDate)) {
        const [y, m, d] = i.nextServiceDate.split('-').map(Number);
        const days = Math.round((new Date(y, (m || 1) - 1, d || 1).getTime() - todayMs) / 86400000);
        return days <= 30;
      }
      return false;
    }).length;
  }, [items]);

  return (
    <div className="space-y-4">
      <datalist id="tool-unit-suggestions">
        {UNIT_SUGGESTIONS.map((u) => (
          <option key={u} value={u} />
        ))}
      </datalist>

      {/* Top Mode Switch: Catalog vs Tool Loans vs Assets */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex flex-wrap rounded-xl border border-slate-200 bg-white p-1 shadow-xs">
          <button
            type="button"
            onClick={() => setActiveTab('catalog')}
            className={`h-8 rounded-lg px-4 text-xs font-bold transition-colors cursor-pointer ${
              activeTab === 'catalog'
                ? 'bg-[#163A6C] text-white'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            Katalog &amp; Stok ({stats.total})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('loans')}
            className={`h-8 rounded-lg px-4 text-xs font-bold transition-colors cursor-pointer ${
              activeTab === 'loans'
                ? 'bg-[#163A6C] text-white'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            Peminjaman Alat ({activeLoanCount})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('assets')}
            className={`h-8 rounded-lg px-4 text-xs font-bold transition-colors cursor-pointer ${
              activeTab === 'assets'
                ? 'bg-[#163A6C] text-white'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            Aset &amp; Jadwal Servis
            {assetAttentionCount > 0 ? ` (${assetAttentionCount})` : ''}
          </button>
        </div>
      </div>

      {activeTab === 'loans' ? (
        <ToolLoansPanel
          tools={items}
          employees={employees}
          workTasks={workTasks}
          loans={toolLoans}
          onBorrowTool={onBorrowTool}
          onReturnTool={onReturnTool}
        />
      ) : activeTab === 'assets' ? (
        <ToolAssetsPanel
          items={items}
          onUpdateItem={onUpdateItem}
          canEdit={canEdit}
          canExport={canExport}
        />
      ) : (
        <>
      {/* Compact Inline Summary Strip */}
      <div className="no-print flex flex-wrap items-center gap-x-5 gap-y-2 rounded-xl border border-slate-200 bg-white px-5 py-3 text-xs text-slate-600">
        <span>
          <strong className="font-bold text-slate-900 tabular-nums">{stats.total}</strong>{' '}
          total item master
        </span>
        <span aria-hidden="true" className="text-slate-300">·</span>
        <span>
          <strong className="font-semibold text-blue-700 tabular-nums">{stats.tools}</strong>{' '}
          tool
        </span>
        <span aria-hidden="true" className="text-slate-300">·</span>
        <span>
          <strong className="font-semibold text-amber-700 tabular-nums">{stats.materials}</strong>{' '}
          material
        </span>
        {(stats.lowStock > 0 || stats.outOfStock > 0) && (
          <>
            <span aria-hidden="true" className="text-slate-300">·</span>
            <span className="font-semibold text-red-700 tabular-nums">
              {stats.outOfStock > 0 ? `${stats.outOfStock} habis` : ''}
              {stats.outOfStock > 0 && stats.lowStock > 0 ? ', ' : ''}
              {stats.lowStock > 0 ? `${stats.lowStock} menipis` : ''}
            </span>
          </>
        )}
        <span aria-hidden="true" className="text-slate-300">·</span>
        <span className="text-slate-500">
          Otomatis terhubung dengan jumlah pemakaian stok di Jadwal Pekerjaan
        </span>
      </div>

      {/* Controls Bar */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3.5">
        <div className="flex flex-1 flex-wrap items-center gap-2">
          <div className="relative min-w-[200px] flex-1 sm:max-w-[300px]">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari kode, nama tool/material, atau satuan..."
              className="h-9 w-full rounded-lg border border-slate-200 bg-white pl-8 pr-3 text-xs text-slate-900 focus:border-[#163A6C] focus:outline-none"
            />
          </div>

          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
            {(['all', 'Tool', 'Material'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setFilterType(t)}
                className={`h-8 rounded-md px-3 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  filterType === t
                    ? 'bg-white text-[#163A6C] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {t === 'all' ? 'Semua' : t}
              </button>
            ))}
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setCardItemId('all');
              setCardTypeFilter('all');
              setCardOpen(true);
            }}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 text-xs font-semibold text-blue-800 hover:bg-blue-100 whitespace-nowrap cursor-pointer"
          >
            <History className="h-3.5 w-3.5" />
            Kartu Stok ({stockMovements.length})
          </button>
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
            disabled={filteredItems.length === 0}
            onClick={() => exportToolsToExcel(filteredItems)}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 whitespace-nowrap cursor-pointer"
          >
            <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-700" />
            Export Excel
          </button>
          <button
            type="button"
            disabled={filteredItems.length === 0}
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
            Tambah Item
          </button>
        </div>
      </div>

      {/* Table */}
      <section className="print-container rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
        <div className="mb-3 text-center">
          <h2 className="text-center text-base font-extrabold tracking-wide text-black sm:text-lg">
            MASTER DATA TOOL &amp; MATERIAL
          </h2>
          <p className="text-[11px] text-slate-500">
            Isi baris paling bawah untuk tambah cepat. Seluruh item di sini dapat langsung dipilih di menu <strong>Jadwal Pekerjaan</strong>.
          </p>
        </div>

        <div className="print-table-wrap roster-scroll overflow-x-auto">
          <form onSubmit={handleQuickAdd}>
            <table className="w-full min-w-[900px] border-collapse border-[2px] border-black text-left text-xs text-black">
              <thead>
                <tr className="bg-[#163A6C] text-center text-[11px] font-bold uppercase tracking-wide text-white">
                  <th className="w-10 border border-black px-2 py-2.5">No</th>
                  <th className="w-[110px] border border-black px-2 py-2.5">Kode</th>
                  <th className="min-w-[230px] border border-black px-3 py-2.5">
                    Nama Tool / Material
                  </th>
                  <th className="w-[115px] border border-black px-2 py-2.5">Jenis</th>
                  <th className="w-[105px] border border-black px-2 py-2.5">Satuan</th>
                  <th className="w-[88px] border border-black px-2 py-2.5">Stok</th>
                  <th className="min-w-[185px] border border-black px-2.5 py-2.5">
                    Keterangan
                  </th>
                  <th className="no-print w-[128px] border border-black px-2 py-2.5">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {filteredItems.length === 0 ? (
                  <tr>
                    <td
                      colSpan={8}
                      className="border border-black bg-slate-50/60 px-4 py-8 text-center"
                    >
                      <div className="mx-auto flex max-w-md flex-col items-center gap-1.5 text-slate-500">
                        <Wrench className="h-5 w-5 text-slate-400" />
                        <p className="text-xs font-semibold text-slate-700">
                          {items.length === 0
                            ? 'Belum ada master data tool/material'
                            : 'Tidak ada item yang sesuai filter'}
                        </p>
                        {items.length === 0 && (
                          <p className="text-[11px]">
                            Tambahkan daftar alat dan bahan kerja pada baris di bawah atau klik tombol <strong>Tambah Item</strong>.
                          </p>
                        )}
                      </div>
                    </td>
                  </tr>
                ) : (
                  filteredItems.map((item, idx) => (
                    <tr
                      key={item.id}
                      className="align-middle transition-colors hover:bg-slate-50"
                    >
                      <td className="border border-black px-2 py-2 text-center font-mono tabular-nums text-slate-700">
                        {idx + 1}
                      </td>
                      <td className="border border-black px-2 py-2 text-center font-mono text-[11px] font-semibold text-slate-700">
                        {item.code || <span className="text-slate-400">-</span>}
                      </td>
                      <td className="border border-black px-3 py-2 break-words whitespace-normal font-bold text-slate-900">
                        {item.name}
                      </td>
                      <td className="border border-black px-2 py-2 text-center">
                        <span
                          className={`inline-block rounded border px-2 py-0.5 text-[11px] font-semibold ${TYPE_STYLE[item.type]}`}
                        >
                          {item.type}
                        </span>
                      </td>
                      <td className="border border-black px-2 py-2 text-center text-slate-800">
                        {item.unit}
                      </td>
                      <td
                        className={`border border-black px-2 py-2 text-center font-mono font-semibold tabular-nums ${
                          isOutOfStock(item)
                            ? 'bg-red-50 text-red-700'
                            : isLowStock(item)
                              ? 'bg-amber-50 text-amber-800'
                              : 'text-slate-900'
                        }`}
                      >
                        <p>{item.stock}</p>
                        <p className="font-sans text-[9px] font-medium text-slate-500">
                          min {getMinStockThreshold(item)}
                        </p>
                        {isOutOfStock(item) && (
                          <p className="font-sans text-[9px] font-bold uppercase text-red-700">
                            Habis
                          </p>
                        )}
                        {isLowStock(item) && (
                          <p className="font-sans text-[9px] font-bold uppercase text-amber-800">
                            Menipis
                          </p>
                        )}
                      </td>
                      <td className="border border-black px-2.5 py-2 break-words whitespace-normal leading-snug text-slate-700">
                        {item.note || <span className="text-slate-400">-</span>}
                      </td>
                      <td className="no-print border border-black px-1.5 py-1.5 text-center">
                        {confirmDeleteId === item.id ? (
                          <div className="inline-flex flex-col gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                onDeleteItem(item.id);
                                setConfirmDeleteId(null);
                              }}
                              className="rounded bg-red-600 px-1.5 py-0.5 text-[10px] font-bold text-white hover:bg-red-700 cursor-pointer"
                            >
                              Hapus
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="rounded border border-slate-300 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
                            >
                              Batal
                            </button>
                          </div>
                        ) : (
                          <div className="inline-flex items-center justify-center gap-0.5">
                            <button
                              type="button"
                              onClick={() => openAdjustModal(item)}
                              title={`Restock / sesuaikan stok ${item.name}`}
                              className="rounded p-1 text-emerald-700 hover:bg-emerald-50 cursor-pointer"
                            >
                              <PackagePlus className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setCardItemId(item.id);
                                setCardTypeFilter('all');
                                setCardOpen(true);
                              }}
                              title={`Kartu stok ${item.name}`}
                              className="rounded p-1 text-blue-700 hover:bg-blue-50 cursor-pointer"
                            >
                              <History className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditModal(item)}
                              title={`Edit ${item.name}`}
                              className="rounded p-1 text-slate-600 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(item.id)}
                              title={`Hapus ${item.name}`}
                              className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))
                )}

                {/* Inline Quick-Add Row */}
                <tr className="no-print border-t-[2px] border-black bg-slate-50 align-middle">
                  <td className="border border-black px-2 py-2 text-center font-mono text-[11px] font-bold text-[#163A6C]">
                    +
                  </td>
                  <td className="border border-black p-1.5">
                    <input
                      type="text"
                      value={quickCode}
                      onChange={(e) => setQuickCode(e.target.value)}
                      placeholder="Kode..."
                      aria-label="Kode tool atau material"
                      className="h-8 w-full rounded border border-slate-300 bg-white px-2 text-[11px] uppercase text-slate-900 focus:border-[#163A6C] focus:outline-none"
                    />
                  </td>
                  <td className="border border-black p-1.5">
                    <input
                      type="text"
                      value={quickName}
                      onChange={(e) => {
                        setQuickName(e.target.value);
                        if (quickError) setQuickError('');
                      }}
                      placeholder="Nama tool / material baru..."
                      aria-label="Nama tool atau material"
                      className="h-8 w-full rounded border border-slate-300 bg-white px-2 text-xs text-slate-900 focus:border-[#163A6C] focus:outline-none"
                    />
                  </td>
                  <td className="border border-black p-1.5">
                    <select
                      value={quickType}
                      onChange={(e) => setQuickType(e.target.value as ToolMaterialType)}
                      aria-label="Jenis"
                      className="h-8 w-full rounded border border-slate-300 bg-white px-1.5 text-[11px] text-slate-800 focus:border-[#163A6C] focus:outline-none cursor-pointer"
                    >
                      {ITEM_TYPES.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="border border-black p-1.5">
                    <input
                      type="text"
                      list="tool-unit-suggestions"
                      value={quickUnit}
                      onChange={(e) => setQuickUnit(e.target.value)}
                      placeholder="Satuan..."
                      aria-label="Satuan"
                      className="h-8 w-full rounded border border-slate-300 bg-white px-2 text-[11px] text-slate-900 focus:border-[#163A6C] focus:outline-none"
                    />
                  </td>
                  <td className="border border-black p-1.5">
                    <input
                      type="number"
                      min={0}
                      value={quickStock}
                      onChange={(e) => setQuickStock(e.target.value)}
                      aria-label="Stok"
                      className="h-8 w-full rounded border border-slate-300 bg-white px-2 text-center font-mono text-[11px] tabular-nums text-slate-900 focus:border-[#163A6C] focus:outline-none"
                    />
                  </td>
                  <td className="border border-black p-1.5">
                    <input
                      type="text"
                      value={quickNote}
                      onChange={(e) => setQuickNote(e.target.value)}
                      placeholder="Keterangan..."
                      aria-label="Keterangan"
                      className="h-8 w-full rounded border border-slate-300 bg-white px-2 text-xs text-slate-900 focus:border-[#163A6C] focus:outline-none"
                    />
                  </td>
                  <td className="border border-black p-1.5 text-center">
                    <button
                      type="submit"
                      className="inline-flex h-8 w-full items-center justify-center rounded bg-[#163A6C] px-2 text-[11px] font-bold text-white hover:bg-[#0F2A50] cursor-pointer"
                    >
                      Simpan
                    </button>
                  </td>
                </tr>
              </tbody>
            </table>
            {quickError && (
              <p className="no-print mt-2 text-xs font-medium text-red-600">{quickError}</p>
            )}
          </form>
        </div>
      </section>
        </>
      )}

      {/* Add / Edit Modal */}
      {modalOpen && (
        <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[2px]">
          <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-5 shadow-xl">
            <div className="mb-4 flex items-start justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  {editingItem ? 'Edit Tool / Material' : 'Tambah Tool / Material'}
                </h3>
                <p className="text-xs text-slate-500">
                  Item yang disimpan langsung muncul pada daftar pilihan di Jadwal Pekerjaan.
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

            <form onSubmit={handleSubmit} className="space-y-3">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Kode (opsional)
                  </label>
                  <input
                    type="text"
                    value={formCode}
                    onChange={(e) => setFormCode(e.target.value)}
                    placeholder="Mis. TL-01 atau MT-01"
                    className="h-9 w-full rounded-lg border border-slate-200 px-3 text-xs uppercase text-slate-900 focus:border-[#163A6C] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Jenis
                  </label>
                  <select
                    value={formType}
                    onChange={(e) => setFormType(e.target.value as ToolMaterialType)}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-800 focus:border-[#163A6C] focus:outline-none cursor-pointer"
                  >
                    {ITEM_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Nama Tool / Material <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  placeholder="Contoh: Multimeter digital / Kabel NYM 3x2.5mm"
                  className="h-9 w-full rounded-lg border border-slate-200 px-3 text-xs text-slate-900 focus:border-[#163A6C] focus:outline-none"
                  required
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Satuan
                  </label>
                  <input
                    type="text"
                    list="tool-unit-suggestions"
                    value={formUnit}
                    onChange={(e) => setFormUnit(e.target.value)}
                    placeholder="Unit / Pcs"
                    className="h-9 w-full rounded-lg border border-slate-200 px-3 text-xs text-slate-900 focus:border-[#163A6C] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Stok
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={formStock}
                    onChange={(e) => setFormStock(e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-200 px-3 font-mono text-xs tabular-nums text-slate-900 focus:border-[#163A6C] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Batas Min.
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={formMinStock}
                    onChange={(e) => setFormMinStock(e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-200 px-3 font-mono text-xs tabular-nums text-slate-900 focus:border-[#163A6C] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Keterangan
                </label>
                <textarea
                  value={formNote}
                  onChange={(e) => setFormNote(e.target.value)}
                  rows={2}
                  placeholder="Spesifikasi, merek, atau lokasi penyimpanan..."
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
                  {editingItem ? 'Simpan Perubahan' : 'Simpan Item'}
                </button>
              </div>
            </form>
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
                  Import Excel Tool &amp; Material
                </h3>
                <p className="text-xs text-slate-500">
                  Unggah file .xlsx / .xls sesuai template untuk mengisi master data sekaligus.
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
                  onClick={downloadToolsTemplate}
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
                      {importItems.length} item siap diimpor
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
                          <th className="border border-black px-2 py-1.5">Kode</th>
                          <th className="border border-black px-2 py-1.5">Nama</th>
                          <th className="border border-black px-2 py-1.5">Jenis</th>
                          <th className="border border-black px-2 py-1.5">Satuan</th>
                          <th className="border border-black px-2 py-1.5">Stok</th>
                        </tr>
                      </thead>
                      <tbody>
                        {importItems.map((it, i) => (
                          <tr key={`${it.name}-${i}`} className="align-middle">
                            <td className="border border-black px-2 py-1 text-center font-mono">
                              {it.code || '-'}
                            </td>
                            <td className="border border-black px-2 py-1 break-words font-semibold">
                              {it.name}
                            </td>
                            <td className="border border-black px-2 py-1 text-center">
                              {it.type}
                            </td>
                            <td className="border border-black px-2 py-1 text-center">
                              {it.unit}
                            </td>
                            <td className="border border-black px-2 py-1 text-center font-mono tabular-nums">
                              {it.stock}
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
                Impor {importItems.length > 0 ? `${importItems.length} Item` : ''}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Restock / Adjust Stock Modal */}
      {adjustItem && (() => {
        const numQty = Math.round((Number(adjustQty) || 0) * 100) / 100;
        const projected = Math.max(
          0,
          Math.round((adjustItem.stock + (adjustDirection === 'in' ? numQty : -numQty)) * 100) / 100,
        );
        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[1px]">
            <div className="w-full max-w-md overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl">
              <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Restock / Penyesuaian Stok
                  </h3>
                  <p className="text-xs text-slate-500 break-words">
                    {adjustItem.code ? `${adjustItem.code} — ` : ''}
                    {adjustItem.name}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setAdjustItem(null)}
                  className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <form onSubmit={handleSubmitAdjust} className="space-y-3.5 p-5 text-xs">
                <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 flex items-center justify-between">
                  <span className="text-slate-600">Stok saat ini:</span>
                  <span className="font-mono font-bold text-slate-900">
                    {adjustItem.stock} {adjustItem.unit}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setAdjustDirection('in');
                      setAdjustSource('Restock');
                    }}
                    className={`h-9 rounded-lg border text-xs font-semibold cursor-pointer ${
                      adjustDirection === 'in'
                        ? 'border-emerald-600 bg-emerald-600 text-white'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    + Tambah Stok
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAdjustDirection('out');
                      setAdjustSource('Penyesuaian');
                    }}
                    className={`h-9 rounded-lg border text-xs font-semibold cursor-pointer ${
                      adjustDirection === 'out'
                        ? 'border-rose-600 bg-rose-600 text-white'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    − Kurangi Stok
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <label className="block">
                    <span className="mb-1 block font-semibold text-slate-700">
                      Jumlah ({adjustItem.unit})
                    </span>
                    <input
                      type="number"
                      min="0.01"
                      step="any"
                      value={adjustQty}
                      onChange={(e) => setAdjustQty(e.target.value)}
                      className="h-9 w-full rounded-lg border border-slate-300 px-3 font-mono text-xs focus:border-[#163A6C] focus:outline-none"
                    />
                  </label>
                  <label className="block">
                    <span className="mb-1 block font-semibold text-slate-700">Tanggal</span>
                    <input
                      type="date"
                      value={adjustDate}
                      onChange={(e) => setAdjustDate(e.target.value)}
                      className="h-9 w-full rounded-lg border border-slate-300 px-2.5 text-xs focus:border-[#163A6C] focus:outline-none"
                    />
                  </label>
                </div>
                <label className="block">
                  <span className="mb-1 block font-semibold text-slate-700">Sumber / Jenis</span>
                  <input
                    type="text"
                    value={adjustSource}
                    onChange={(e) => setAdjustSource(e.target.value)}
                    placeholder="Restock / Pembelian / Koreksi Stok"
                    className="h-9 w-full rounded-lg border border-slate-300 px-3 text-xs focus:border-[#163A6C] focus:outline-none"
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block font-semibold text-slate-700">Keterangan</span>
                  <input
                    type="text"
                    value={adjustNote}
                    onChange={(e) => setAdjustNote(e.target.value)}
                    placeholder="Mis. No. nota pembelian atau alasan koreksi"
                    className="h-9 w-full rounded-lg border border-slate-300 px-3 text-xs focus:border-[#163A6C] focus:outline-none"
                  />
                </label>
                <div className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 flex items-center justify-between">
                  <span className="text-blue-800">Proyeksi stok akhir:</span>
                  <span className="font-mono font-bold text-blue-900">
                    {projected} {adjustItem.unit}
                  </span>
                </div>
                {adjustError && (
                  <p className="text-xs font-semibold text-rose-600">{adjustError}</p>
                )}
                <div className="flex justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setAdjustItem(null)}
                    className="h-9 rounded-lg border border-slate-200 px-4 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    className="h-9 rounded-lg bg-[#163A6C] px-4 text-xs font-semibold text-white hover:bg-[#0F2A50] cursor-pointer"
                  >
                    Simpan Mutasi
                  </button>
                </div>
              </form>
            </div>
          </div>
        );
      })()}

      {/* Kartu Stok / Movement History Modal */}
      {cardOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[1px]">
          <div className="flex max-h-[88vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-3.5">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Kartu Stok &amp; Riwayat Mutasi Tool/Material
                </h3>
                <p className="text-xs text-slate-500">
                  Seluruh transaksi masuk, keluar otomatis dari pekerjaan, pengembalian, dan penyesuaian stok
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={filteredMovements.length === 0}
                  onClick={() => {
                    const label =
                      cardItemId === 'all'
                        ? 'semua-item'
                        : (items.find((i) => i.id === cardItemId)?.name ?? 'item');
                    exportStockMovementsToExcel(filteredMovements, label);
                  }}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 disabled:opacity-40 cursor-pointer"
                >
                  <FileSpreadsheet className="h-3.5 w-3.5" />
                  Export Excel
                </button>
                <button
                  type="button"
                  onClick={() => setCardOpen(false)}
                  className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 bg-slate-50 px-5 py-2.5 text-xs">
              <select
                value={cardItemId}
                onChange={(e) => setCardItemId(e.target.value)}
                aria-label="Filter item kartu stok"
                className="h-8 rounded-lg border border-slate-300 bg-white px-2.5 text-xs text-slate-800 focus:border-[#163A6C] focus:outline-none"
              >
                <option value="all">Semua Item ({stockMovements.length})</option>
                {items.map((it) => (
                  <option key={it.id} value={it.id}>
                    {it.code ? `${it.code} - ` : ''}
                    {it.name}
                  </option>
                ))}
              </select>
              <select
                value={cardTypeFilter}
                onChange={(e) => setCardTypeFilter(e.target.value as 'all' | StockMovementType)}
                aria-label="Filter tipe mutasi"
                className="h-8 rounded-lg border border-slate-300 bg-white px-2.5 text-xs text-slate-800 focus:border-[#163A6C] focus:outline-none"
              >
                <option value="all">Semua Tipe</option>
                <option value="in">Masuk (+)</option>
                <option value="out">Keluar (−)</option>
                <option value="adjust">Penyesuaian</option>
              </select>
              <span className="ml-auto text-[11px] text-slate-500">
                Menampilkan {filteredMovements.length} catatan
              </span>
            </div>

            <div className="flex-1 overflow-auto p-4">
              <table className="w-full min-w-[700px] border-collapse border border-black text-xs">
                <thead>
                  <tr className="bg-[#163A6C] text-center text-[11px] font-bold text-white">
                    <th className="w-10 border border-black px-2 py-2 align-middle">No</th>
                    <th className="w-28 border border-black px-2 py-2 align-middle">Tanggal</th>
                    <th className="border border-black px-2.5 py-2 align-middle">Item</th>
                    <th className="w-24 border border-black px-2 py-2 align-middle">Tipe</th>
                    <th className="w-24 border border-black px-2 py-2 align-middle">Perubahan</th>
                    <th className="w-24 border border-black px-2 py-2 align-middle">Saldo Akhir</th>
                    <th className="w-36 border border-black px-2 py-2 align-middle">Sumber</th>
                    <th className="border border-black px-2.5 py-2 align-middle">Keterangan</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredMovements.length === 0 ? (
                    <tr>
                      <td
                        colSpan={8}
                        className="border border-black px-3 py-8 text-center text-slate-500 align-middle"
                      >
                        Belum ada riwayat mutasi stok tercatat.
                      </td>
                    </tr>
                  ) : (
                    filteredMovements.map((m, idx) => (
                      <tr key={m.id} className="hover:bg-slate-50">
                        <td className="border border-black px-2 py-2 text-center font-mono text-slate-500 align-middle">
                          {idx + 1}
                        </td>
                        <td className="border border-black px-2 py-2 text-center font-mono text-[11px] align-middle">
                          {formatDisplayDateID(m.date)}
                        </td>
                        <td className="border border-black px-2.5 py-2 align-middle">
                          <p className="font-semibold text-slate-900 break-words whitespace-normal">
                            {m.itemName}
                          </p>
                          {m.itemCode && (
                            <p className="font-mono text-[10px] text-slate-500">{m.itemCode}</p>
                          )}
                        </td>
                        <td className="border border-black px-2 py-2 text-center align-middle">
                          <span
                            className={`inline-block rounded border px-2 py-0.5 text-[10px] font-bold ${
                              m.type === 'in'
                                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                                : m.type === 'out'
                                  ? 'border-rose-200 bg-rose-50 text-rose-800'
                                  : 'border-blue-200 bg-blue-50 text-blue-800'
                            }`}
                          >
                            {m.type === 'in' ? 'Masuk' : m.type === 'out' ? 'Keluar' : 'Koreksi'}
                          </span>
                        </td>
                        <td
                          className={`border border-black px-2 py-2 text-center font-mono font-bold tabular-nums align-middle ${
                            m.qtyChange > 0
                              ? 'text-emerald-700'
                              : m.qtyChange < 0
                                ? 'text-rose-700'
                                : 'text-slate-700'
                          }`}
                        >
                          {m.qtyChange > 0 ? `+${m.qtyChange}` : m.qtyChange} {m.unit}
                        </td>
                        <td className="border border-black px-2 py-2 text-center font-mono font-bold tabular-nums text-slate-900 align-middle">
                          {m.stockAfter} {m.unit}
                        </td>
                        <td className="border border-black px-2 py-2 text-center text-slate-700 break-words whitespace-normal align-middle">
                          {m.source}
                        </td>
                        <td className="border border-black px-2.5 py-2 text-slate-700 break-words whitespace-normal align-middle">
                          {m.note || '-'}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
