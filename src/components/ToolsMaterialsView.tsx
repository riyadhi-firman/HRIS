import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  Download,
  FileSpreadsheet,
  Hash,
  History,
  Layers,
  PackagePlus,
  Pencil,
  Plus,
  Printer,
  QrCode,
  Search,
  Sparkles,
  Tags,
  Trash2,
  Upload,
  Wrench,
  X,
} from 'lucide-react';
import {
  Division,
  Employee,
  PurchaseOrder,
  PurchaseOrderStatus,
  StockMovement,
  StockMovementType,
  StockOpnameRecord,
  Supplier,
  TaskToolHandoverPhoto,
  TaskToolRequest,
  ToolLoan,
  ToolMaterialItem,
  ToolMaterialType,
  Warehouse,
  WorkTask,
} from '../types';
import { downloadCSV } from '../utils/date';
import { formatRupiah } from '../utils/payroll';
import {
  exportToolsToExcel,
  parseToolsExcelFile,
} from '../utils/masterExcel';
import { getMinStockThreshold, isLowStock, isOutOfStock } from '../utils/toolUsage';
import {
  getInventoryTypePrefix,
  getInventoryTypeStyle,
  getSuggestedUnitForType,
  isAssetServiceType,
  resolveInventoryTypes,
} from '../utils/inventoryTypes';
import { ToolLoansPanel } from './ToolLoansPanel';
import { ToolAssetsPanel } from './ToolAssetsPanel';
import { InventoryLabelModal } from './InventoryLabelModal';
import { ItemSerialNumbersModal } from './ItemSerialNumbersModal';
import { InventoryWarehousesSuppliersPanel } from './InventoryWarehousesSuppliersPanel';
import { InventoryPurchaseOrdersPanel } from './InventoryPurchaseOrdersPanel';
import { InventoryStockOpnamePanel } from './InventoryStockOpnamePanel';
import {
  IssueLinePayload,
  ReturnLinePayload,
  TaskToolRequestsPanel,
} from './TaskToolRequestsPanel';
import { InventoryTrendChart } from './InventoryTrendChart';
import { InventoryCostReportPanel } from './InventoryCostReportPanel';
import { InventoryRestockPanel } from './InventoryRestockPanel';
import { computeRestockRecommendations } from '../utils/restockForecast';
import { countPendingWarehouseActions } from '../utils/taskToolRequest';
import { getLocalTodayISO as getTodayISO } from '../modules/shared';
import {
  formatStructuredLocation,
  getBatchExpirySummary,
} from '../utils/assetAccounting';
import {
  InventoryImportModal,
  InventoryTypesModal,
  ItemBatchesModal,
  StockAdjustModal,
  StockCardModal,
  WarehouseTransferModal,
} from '../modules/inventory';

interface ToolsMaterialsViewProps {
  companyName?: string;
  items: ToolMaterialItem[];
  stockMovements: StockMovement[];
  employees: Employee[];
  divisions?: Division[];
  workTasks: WorkTask[];
  toolLoans: ToolLoan[];
  taskToolRequests?: TaskToolRequest[];
  actorName?: string;
  openTabRequest?: {
    tab: 'catalog' | 'requests' | 'warehouses' | 'po' | 'opname' | 'loans' | 'assets' | 'hpp' | 'restock';
    key: number;
  } | null;
  warehouses?: Warehouse[];
  suppliers?: Supplier[];
  purchaseOrders?: PurchaseOrder[];
  stockOpnames?: StockOpnameRecord[];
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
  onTransferWarehouse?: (
    itemId: string,
    targetWarehouseId: string,
    qty: number,
    date: string,
    note: string,
    selectedSerials?: string[],
  ) => void;
  onBorrowTool: (loan: Omit<ToolLoan, 'id' | 'status' | 'createdAt'>) => void;
  onReturnTool: (loanId: string, returnDate: string, conditionNote: string) => void;
  onImportItems: (
    items: Array<Omit<ToolMaterialItem, 'id'>>,
    mode: 'append' | 'replace',
  ) => void;
  onAddWarehouse?: (wh: Omit<Warehouse, 'id'>) => void;
  onUpdateWarehouse?: (wh: Warehouse) => void;
  onDeleteWarehouse?: (id: string) => void;
  onAddSupplier?: (sup: Omit<Supplier, 'id'>) => void;
  onUpdateSupplier?: (sup: Supplier) => void;
  onDeleteSupplier?: (id: string) => void;
  onAddPurchaseOrder?: (
    po: Omit<PurchaseOrder, 'id' | 'poNumber' | 'createdAt' | 'status'>,
  ) => void;
  onUpdatePurchaseOrderStatus?: (
    poId: string,
    status: PurchaseOrderStatus,
    receivedSerials?: Record<number, string[]>,
  ) => void;
  onReceivePurchaseOrderPartial?: (payload: {
    poId: string;
    date: string;
    deliveryNoteNo?: string;
    note?: string;
    lines: Array<{
      lineIndex: number;
      qtyReceived: number;
      serialNumbers?: string[];
      batchNumber?: string;
      expiryDate?: string;
    }>;
  }) => void;
  onReturnPurchaseOrder?: (payload: {
    poId: string;
    date: string;
    note?: string;
    lines: Array<{
      lineIndex: number;
      qtyReturned: number;
      serialNumbers?: string[];
      reason: string;
    }>;
  }) => void;
  onDeletePurchaseOrder?: (poId: string) => void;
  onSubmitStockOpname?: (
    payload: Omit<StockOpnameRecord, 'id' | 'opnameNumber' | 'createdAt'>,
  ) => void;
  inventoryTypes?: string[];
  onAddInventoryType?: (label: string) => void;
  onRenameInventoryType?: (oldLabel: string, newLabel: string) => void;
  onDeleteInventoryType?: (label: string) => void;
  onResetInventoryTypes?: () => void;
  onSyncAllLegacyTaskRequests?: () => void;
  onMarkToolRequestPrepared?: (requestId: string) => void;
  onIssueTaskToolRequest?: (payload: {
    requestId: string;
    issuedDate: string;
    receivedByName: string;
    note: string;
    adminSignatureDataUrl?: string;
    receiverSignatureDataUrl?: string;
    photos?: TaskToolHandoverPhoto[];
    lines: IssueLinePayload[];
  }) => void;
  onReturnTaskToolRequest?: (payload: {
    requestId: string;
    returnedDate: string;
    note: string;
    markComplete: boolean;
    adminSignatureDataUrl?: string;
    techSignatureDataUrl?: string;
    photos?: TaskToolHandoverPhoto[];
    lines: ReturnLinePayload[];
  }) => void;
  onDeleteTaskToolRequest?: (requestId: string) => void;
  canEdit?: boolean;
  canExport?: boolean;
}

const UNIT_SUGGESTIONS = ['Unit', 'Pcs', 'Set', 'Meter', 'Roll', 'Box', 'Core', 'Kg', 'Liter', 'Batang'];

export const ToolsMaterialsView: React.FC<ToolsMaterialsViewProps> = ({
  companyName = '',
  items,
  stockMovements,
  employees,
  divisions = [],
  workTasks,
  toolLoans,
  taskToolRequests = [],
  actorName = 'Admin Gudang',
  openTabRequest = null,
  warehouses = [],
  suppliers = [],
  purchaseOrders = [],
  stockOpnames = [],
  onAddItem,
  onUpdateItem,
  onDeleteItem,
  onAdjustStock,
  onTransferWarehouse,
  onBorrowTool,
  onReturnTool,
  onImportItems,
  onAddWarehouse,
  onUpdateWarehouse,
  onDeleteWarehouse,
  onAddSupplier,
  onUpdateSupplier,
  onDeleteSupplier,
  onAddPurchaseOrder,
  onUpdatePurchaseOrderStatus,
  onReceivePurchaseOrderPartial,
  onReturnPurchaseOrder,
  onDeletePurchaseOrder,
  onSubmitStockOpname,
  inventoryTypes,
  onAddInventoryType,
  onRenameInventoryType,
  onDeleteInventoryType,
  onResetInventoryTypes,
  onSyncAllLegacyTaskRequests,
  onMarkToolRequestPrepared,
  onIssueTaskToolRequest,
  onReturnTaskToolRequest,
  onDeleteTaskToolRequest,
  canEdit = true,
  canExport = true,
}) => {
  const todayISO = useMemo(() => getTodayISO(), []);
  const allTypes = useMemo(
    () => resolveInventoryTypes(inventoryTypes, items),
    [inventoryTypes, items],
  );
  const typeCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const it of items) {
      map.set(it.type, (map.get(it.type) ?? 0) + 1);
    }
    return map;
  }, [items]);

  const [activeTab, setActiveTab] = useState<
    'catalog' | 'requests' | 'warehouses' | 'po' | 'opname' | 'loans' | 'assets' | 'hpp' | 'restock'
  >('catalog');

  useEffect(() => {
    if (openTabRequest) {
      setActiveTab(openTabRequest.tab);
    }
  }, [openTabRequest?.key]);

  const warehouseRequestCounts = useMemo(
    () => countPendingWarehouseActions(taskToolRequests),
    [taskToolRequests],
  );
  const restockAttentionCount = useMemo(() => {
    const res = computeRestockRecommendations(items, stockMovements, {
      lookbackDays: 30,
      leadTimeDays: 7,
      targetCoverDays: 30,
    });
    return res.rows.filter((r) => r.urgency === 'Kritis' || r.urgency === 'Segera PO').length;
  }, [items, stockMovements]);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState<'all' | ToolMaterialType>('all');
  const [filterWarehouse, setFilterWarehouse] = useState('all');
  const [filterStockStatus, setFilterStockStatus] = useState<'all' | 'ok' | 'low' | 'out'>('all');
  const [labelItem, setLabelItem] = useState<ToolMaterialItem | null>(null);
  const [serialItemId, setSerialItemId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [poPrefillKey, setPoPrefillKey] = useState(0);

  // Manage custom inventory types modal
  const [typesModalOpen, setTypesModalOpen] = useState(false);
  const [newTypeName, setNewTypeName] = useState('');
  const [editingTypeOld, setEditingTypeOld] = useState<string | null>(null);
  const [editingTypeVal, setEditingTypeVal] = useState('');
  const [inlineCustomTypeOpen, setInlineCustomTypeOpen] = useState(false);
  const [inlineCustomTypeVal, setInlineCustomTypeVal] = useState('');

  // Transfer warehouse modal state
  const [transferItem, setTransferItem] = useState<ToolMaterialItem | null>(null);
  const [transferTargetWhId, setTransferTargetWhId] = useState('');
  const [transferQty, setTransferQty] = useState('1');
  const [transferDate, setTransferDate] = useState(todayISO);
  const [transferNote, setTransferNote] = useState('');
  const [transferError, setTransferError] = useState('');
  const [transferSelectedSerials, setTransferSelectedSerials] = useState<string[]>([]);
  const [batchItemId, setBatchItemId] = useState<string | null>(null);
  const [formRackZone, setFormRackZone] = useState('');
  const [formRackCode, setFormRackCode] = useState('');
  const [formBinCode, setFormBinCode] = useState('');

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
  const [formUnitPrice, setFormUnitPrice] = useState('0');
  const [formWarehouseId, setFormWarehouseId] = useState('');
  const [formSerialNumber, setFormSerialNumber] = useState('');
  const [formBarcode, setFormBarcode] = useState('');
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
    const res = await parseToolsExcelFile(file, warehouses);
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

  const warehouseMap = useMemo(() => {
    const m = new Map<string, Warehouse>();
    warehouses.forEach((w) => m.set(w.id, w));
    return m;
  }, [warehouses]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items
      .filter((item) => {
        if (filterType !== 'all' && item.type !== filterType) return false;
        if (filterWarehouse !== 'all' && item.warehouseId !== filterWarehouse) return false;
        if (filterStockStatus === 'out' && !isOutOfStock(item)) return false;
        if (filterStockStatus === 'low' && !isLowStock(item)) return false;
        if (filterStockStatus === 'ok' && (isOutOfStock(item) || isLowStock(item))) return false;
        if (!q) return true;
        const whName = item.warehouseId ? (warehouseMap.get(item.warehouseId)?.name ?? '') : '';
        return (
          item.name.toLowerCase().includes(q) ||
          item.code.toLowerCase().includes(q) ||
          item.unit.toLowerCase().includes(q) ||
          item.note.toLowerCase().includes(q) ||
          (item.serialNumber ?? '').toLowerCase().includes(q) ||
          (item.serialUnits ?? []).some((u) => u.serialNumber.toLowerCase().includes(q)) ||
          (item.barcode ?? '').toLowerCase().includes(q) ||
          whName.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        const typeCmp = a.type.localeCompare(b.type);
        if (typeCmp !== 0) return typeCmp;
        return a.name.localeCompare(b.name);
      });
  }, [items, searchQuery, filterType, filterWarehouse, filterStockStatus, warehouseMap]);

  const filteredTotalValue = useMemo(
    () =>
      filteredItems.reduce(
        (sum, i) => sum + (Number(i.stock) || 0) * (Number(i.unitPrice) || 0),
        0,
      ),
    [filteredItems],
  );

  const openTransferModal = (item: ToolMaterialItem) => {
    const otherWh = warehouses.find((w) => w.id !== item.warehouseId);
    setTransferItem(item);
    setTransferTargetWhId(otherWh?.id ?? '');
    setTransferQty(String(item.stock));
    setTransferDate(todayISO);
    setTransferNote('');
    setTransferError('');
    setTransferSelectedSerials([]);
  };

  const toggleTransferSerial = (sn: string) => {
    setTransferSelectedSerials((prev) => {
      const next = prev.includes(sn) ? prev.filter((x) => x !== sn) : [...prev, sn];
      if (next.length > 0) setTransferQty(String(next.length));
      else if (transferItem) setTransferQty(String(transferItem.stock));
      return next;
    });
  };

  const handleSubmitTransfer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!transferItem || !onTransferWarehouse) return;
    if (!transferTargetWhId) {
      setTransferError('Pilih gudang tujuan.');
      return;
    }
    const qty =
      transferSelectedSerials.length > 0
        ? transferSelectedSerials.length
        : Math.round((Number(transferQty) || 0) * 100) / 100;
    if (transferItem.stock > 0 && (qty <= 0 || qty > transferItem.stock)) {
      setTransferError(`Jumlah transfer harus antara 1 sampai ${transferItem.stock}.`);
      return;
    }
    onTransferWarehouse(
      transferItem.id,
      transferTargetWhId,
      qty,
      transferDate,
      transferNote,
      transferSelectedSerials.length > 0 ? transferSelectedSerials : undefined,
    );
    setTransferItem(null);
    setTransferSelectedSerials([]);
  };

  const handleGenerateBarcode = () => {
    const prefix = (formCode.trim() || getInventoryTypePrefix(formType))
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '')
      .slice(0, 6);
    const rand = String(Math.floor(100000 + Math.random() * 900000));
    setFormBarcode(`${prefix}-${rand}`);
  };

  const handleAddCustomTypeInline = () => {
    const clean = inlineCustomTypeVal.trim();
    if (!clean) return;
    if (onAddInventoryType) {
      onAddInventoryType(clean);
    }
    setFormType(clean);
    setInlineCustomTypeVal('');
    setInlineCustomTypeOpen(false);
  };

  const stats = useMemo(() => {
    const total = items.length;
    const activeTypesCount = new Set(items.map((i) => i.type)).size;
    const lowStock = items.filter((i) => isLowStock(i)).length;
    const outOfStock = items.filter((i) => isOutOfStock(i)).length;
    const totalValue = items.reduce(
      (sum, i) => sum + (Number(i.stock) || 0) * (Number(i.unitPrice) || 0),
      0,
    );
    return { total, activeTypesCount, lowStock, outOfStock, totalValue };
  }, [items]);

  const handleQuickAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickName.trim()) {
      setQuickError('Nama item wajib diisi.');
      return;
    }
    const parsedStock = Math.max(0, Number(quickStock) || 0);
    onAddItem({
      code: quickCode.trim().toUpperCase(),
      name: quickName.trim(),
      type: quickType,
      unit: quickUnit.trim() || getSuggestedUnitForType(quickType),
      stock: parsedStock,
      warehouseId: filterWarehouse !== 'all' ? filterWarehouse : warehouses[0]?.id,
      note: quickNote.trim(),
    });
    setQuickCode('');
    setQuickName('');
    setQuickUnit(getSuggestedUnitForType(quickType));
    setQuickStock('1');
    setQuickNote('');
    setQuickError('');
  };

  const openAddModal = () => {
    setEditingItem(null);
    setFormCode('');
    setFormName('');
    const initialType = filterType !== 'all' ? filterType : (allTypes[0] ?? 'Tool');
    setFormType(initialType);
    setFormUnit(getSuggestedUnitForType(initialType));
    setInlineCustomTypeOpen(false);
    setInlineCustomTypeVal('');
    setFormStock('1');
    setFormMinStock('2');
    setFormUnitPrice('0');
    setFormWarehouseId(warehouses[0]?.id ?? '');
    setFormSerialNumber('');
    setFormBarcode('');
    setFormRackZone('');
    setFormRackCode('');
    setFormBinCode('');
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
    setFormUnitPrice(String(item.unitPrice ?? 0));
    setFormWarehouseId(item.warehouseId ?? '');
    setFormSerialNumber(item.serialNumber ?? '');
    setFormBarcode(item.barcode ?? '');
    setFormRackZone(item.rackZone ?? '');
    setFormRackCode(item.rackCode ?? '');
    setFormBinCode(item.binCode ?? '');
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
      unitPrice: Math.max(0, Number(formUnitPrice) || 0),
      warehouseId: formWarehouseId || undefined,
      serialNumber: formSerialNumber.trim() || undefined,
      barcode: formBarcode.trim() || undefined,
      rackZone: formRackZone.trim() || undefined,
      rackCode: formRackCode.trim() || undefined,
      binCode: formBinCode.trim() || undefined,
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
      'Barcode',
      'Serial Number',
      'Nama Tool / Material',
      'Jenis',
      'Gudang',
      'Satuan',
      'Stok',
      'Batas Min',
      'Harga Satuan',
      'Nilai Stok',
      'Keterangan',
    ];
    const rows = filteredItems.map((item, idx) => {
      const price = Number(item.unitPrice) || 0;
      const whName = item.warehouseId ? (warehouseMap.get(item.warehouseId)?.name ?? '-') : '-';
      return [
        String(idx + 1),
        item.code || '-',
        item.barcode || '-',
        item.serialNumber || '-',
        item.name,
        item.type,
        whName,
        item.unit,
        String(item.stock),
        String(getMinStockThreshold(item)),
        String(price),
        String(Math.round(price * item.stock)),
        item.note || '-',
      ];
    });
    downloadCSV(`inventory-aset-${todayISO}.csv`, [header, ...rows]);
  };

  const activeLoanCount = toolLoans.filter((l) => l.status === 'Dipinjam').length;
  const assetAttentionCount = useMemo(() => {
    const now = new Date();
    const todayMs = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    return items.filter((i) => {
      if (!isAssetServiceType(i.type)) return false;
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

      {/* Top Mode Switch: Inventory modules */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex flex-wrap gap-0.5 rounded-xl border border-slate-200 bg-white p-1 shadow-xs">
          <button
            type="button"
            onClick={() => setActiveTab('catalog')}
            className={`h-8 rounded-lg px-3 text-xs font-bold transition-colors cursor-pointer ${
              activeTab === 'catalog'
                ? 'bg-[#163A6C] text-white'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            Katalog &amp; Stok ({stats.total})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('requests')}
            className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-bold transition-colors cursor-pointer ${
              activeTab === 'requests'
                ? 'bg-[#163A6C] text-white'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            <span>Permintaan Gudang</span>
            {warehouseRequestCounts.totalActive > 0 ? (
              <span
                className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-bold leading-none tabular-nums ${
                  activeTab === 'requests'
                    ? 'bg-white/20 text-white'
                    : warehouseRequestCounts.overdueReturn > 0 || warehouseRequestCounts.returnRequested > 0
                      ? 'bg-rose-100 text-rose-700'
                      : 'bg-amber-100 text-amber-800'
                }`}
              >
                {warehouseRequestCounts.totalActive}
              </span>
            ) : (
              <span className="font-mono text-[11px] opacity-75">
                ({taskToolRequests.length})
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('warehouses')}
            className={`h-8 rounded-lg px-3 text-xs font-bold transition-colors cursor-pointer ${
              activeTab === 'warehouses'
                ? 'bg-[#163A6C] text-white'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            Gudang &amp; Supplier ({warehouses.length}/{suppliers.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('po')}
            className={`h-8 rounded-lg px-3 text-xs font-bold transition-colors cursor-pointer ${
              activeTab === 'po'
                ? 'bg-[#163A6C] text-white'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            PO &amp; Barang Masuk ({purchaseOrders.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('opname')}
            className={`h-8 rounded-lg px-3 text-xs font-bold transition-colors cursor-pointer ${
              activeTab === 'opname'
                ? 'bg-[#163A6C] text-white'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            Stock Opname ({stockOpnames.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('loans')}
            className={`h-8 rounded-lg px-3 text-xs font-bold transition-colors cursor-pointer ${
              activeTab === 'loans'
                ? 'bg-[#163A6C] text-white'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            Peminjaman ({activeLoanCount})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('assets')}
            className={`h-8 rounded-lg px-3 text-xs font-bold transition-colors cursor-pointer ${
              activeTab === 'assets'
                ? 'bg-[#163A6C] text-white'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            Aset &amp; Servis
            {assetAttentionCount > 0 ? ` (${assetAttentionCount})` : ''}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('hpp')}
            className={`h-8 rounded-lg px-3 text-xs font-bold transition-colors cursor-pointer ${
              activeTab === 'hpp'
                ? 'bg-[#163A6C] text-white'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            Biaya Proyek
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('restock')}
            className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-bold transition-colors cursor-pointer ${
              activeTab === 'restock'
                ? 'bg-[#163A6C] text-white'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            <span>Prediksi Restock</span>
            {restockAttentionCount > 0 && (
              <span
                className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-bold leading-none tabular-nums ${
                  activeTab === 'restock'
                    ? 'bg-white/20 text-white'
                    : 'bg-rose-100 text-rose-700'
                }`}
              >
                {restockAttentionCount}
              </span>
            )}
          </button>
        </div>
      </div>

      {activeTab === 'requests' &&
      onMarkToolRequestPrepared &&
      onIssueTaskToolRequest &&
      onReturnTaskToolRequest &&
      onDeleteTaskToolRequest ? (
        <TaskToolRequestsPanel
          companyName={companyName}
          requests={taskToolRequests}
          catalog={items}
          employees={employees}
          divisions={divisions}
          workTasks={workTasks}
          actorName={actorName}
          canEdit={canEdit}
          onSyncAllLegacyTasks={onSyncAllLegacyTaskRequests}
          onMarkPrepared={onMarkToolRequestPrepared}
          onIssueRequest={onIssueTaskToolRequest}
          onReturnRequest={onReturnTaskToolRequest}
          onDeleteRequest={onDeleteTaskToolRequest}
        />
      ) : activeTab === 'warehouses' &&
      onAddWarehouse &&
      onUpdateWarehouse &&
      onDeleteWarehouse &&
      onAddSupplier &&
      onUpdateSupplier &&
      onDeleteSupplier ? (
        <InventoryWarehousesSuppliersPanel
          items={items}
          warehouses={warehouses}
          suppliers={suppliers}
          purchaseOrders={purchaseOrders}
          onAddWarehouse={onAddWarehouse}
          onUpdateWarehouse={onUpdateWarehouse}
          onDeleteWarehouse={onDeleteWarehouse}
          onAddSupplier={onAddSupplier}
          onUpdateSupplier={onUpdateSupplier}
          onDeleteSupplier={onDeleteSupplier}
          onViewWarehouseInCatalog={(whId) => {
            setFilterWarehouse(whId);
            setActiveTab('catalog');
          }}
          canEdit={canEdit}
        />
      ) : activeTab === 'po' &&
        onAddPurchaseOrder &&
        onUpdatePurchaseOrderStatus &&
        onDeletePurchaseOrder ? (
        <InventoryPurchaseOrdersPanel
          companyName={companyName}
          items={items}
          warehouses={warehouses}
          suppliers={suppliers}
          purchaseOrders={purchaseOrders}
          actorName={actorName}
          autoPrefillLowStockKey={poPrefillKey}
          onAddPurchaseOrder={onAddPurchaseOrder}
          onUpdateStatus={onUpdatePurchaseOrderStatus}
          onReceivePartial={onReceivePurchaseOrderPartial}
          onReturnPurchaseOrder={onReturnPurchaseOrder}
          onDeletePurchaseOrder={onDeletePurchaseOrder}
          canEdit={canEdit}
          canExport={canExport}
        />
      ) : activeTab === 'opname' && onSubmitStockOpname ? (
        <InventoryStockOpnamePanel
          companyName={companyName}
          items={items}
          warehouses={warehouses}
          stockOpnames={stockOpnames}
          onSubmitOpname={onSubmitStockOpname}
          canEdit={canEdit}
          canExport={canExport}
        />
      ) : activeTab === 'loans' ? (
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
          employees={employees}
          actorName={actorName}
          onUpdateItem={onUpdateItem}
          onOpenSerials={(id) => setSerialItemId(id)}
          canEdit={canEdit}
          canExport={canExport}
        />
      ) : activeTab === 'hpp' ? (
        <InventoryCostReportPanel
          requests={taskToolRequests}
          catalog={items}
          purchaseOrders={purchaseOrders}
          stockMovements={stockMovements}
          canExport={canExport}
        />
      ) : activeTab === 'restock' ? (
        <InventoryRestockPanel
          items={items}
          stockMovements={stockMovements}
          suppliers={suppliers}
          warehouses={warehouses}
          canEdit={canEdit}
          onCreateDraftPo={onAddPurchaseOrder}
          onGoToPoTab={() => setActiveTab('po')}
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
          <strong className="font-semibold text-[#163A6C] tabular-nums">{allTypes.length}</strong>{' '}
          jenis kategori ({stats.activeTypesCount} terpakai)
        </span>
        <span aria-hidden="true" className="text-slate-300">·</span>
        <span>
          Nilai Persediaan:{' '}
          <strong className="font-mono font-bold text-emerald-700 tabular-nums">
            {formatRupiah(stats.totalValue)}
          </strong>
        </span>
        {(stats.lowStock > 0 || stats.outOfStock > 0) && (
          <>
            <span aria-hidden="true" className="text-slate-300">·</span>
            <span className="font-semibold text-red-700 tabular-nums">
              {stats.outOfStock > 0 ? `${stats.outOfStock} habis` : ''}
              {stats.outOfStock > 0 && stats.lowStock > 0 ? ', ' : ''}
              {stats.lowStock > 0 ? `${stats.lowStock} menipis` : ''}
            </span>
            {canEdit && onAddPurchaseOrder && (
              <button
                type="button"
                onClick={() => {
                  setActiveTab('po');
                  setPoPrefillKey((k) => k + 1);
                }}
                className="ml-auto inline-flex h-7 items-center gap-1 rounded-md border border-amber-300 bg-amber-50 px-2.5 text-[11px] font-bold text-amber-900 hover:bg-amber-100 cursor-pointer"
              >
                <AlertTriangle className="h-3 w-3" />
                Buat PO Stok Menipis
              </button>
            )}
          </>
        )}
      </div>

      {/* Recharts Monthly Incoming/Outgoing Trend */}
      <InventoryTrendChart
        stockMovements={stockMovements}
        items={items}
        inventoryTypes={allTypes}
      />

      {/* Controls Bar */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3.5">
        <div className="flex flex-1 flex-wrap items-center gap-2">
          <div className="relative min-w-[200px] flex-1 sm:max-w-[300px]">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari kode, barcode, SN, nama, atau gudang..."
              className="h-9 w-full rounded-lg border border-slate-200 bg-white pl-8 pr-3 text-xs text-slate-900 focus:border-[#163A6C] focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-1.5">
            <select
              value={filterType}
              onChange={(e) => setFilterType(e.target.value)}
              aria-label="Filter Jenis Item"
              className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 focus:border-[#163A6C] focus:outline-none"
            >
              <option value="all">Semua Jenis ({items.length})</option>
              {allTypes.map((t) => (
                <option key={t} value={t}>
                  {t} ({typeCounts.get(t) ?? 0})
                </option>
              ))}
            </select>
            {canEdit && onAddInventoryType && (
              <button
                type="button"
                onClick={() => {
                  setNewTypeName('');
                  setEditingTypeOld(null);
                  setTypesModalOpen(true);
                }}
                title="Tambah atau kelola jenis kategori ISP / custom"
                className="inline-flex h-9 shrink-0 items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs font-semibold text-[#163A6C] hover:bg-blue-50 whitespace-nowrap cursor-pointer"
              >
                <Tags className="h-3.5 w-3.5" />
                Kelola Jenis
              </button>
            )}
          </div>

          {warehouses.length > 0 && (
            <select
              value={filterWarehouse}
              onChange={(e) => setFilterWarehouse(e.target.value)}
              aria-label="Filter Gudang"
              className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 focus:border-[#163A6C] focus:outline-none"
            >
              <option value="all">Semua Gudang</option>
              {warehouses.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.code} · {w.name}
                </option>
              ))}
            </select>
          )}
          <select
            value={filterStockStatus}
            onChange={(e) =>
              setFilterStockStatus(e.target.value as 'all' | 'ok' | 'low' | 'out')
            }
            aria-label="Filter Status Stok"
            className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 focus:border-[#163A6C] focus:outline-none"
          >
            <option value="all">Semua Status Stok</option>
            <option value="ok">Stok Aman</option>
            <option value="low">Stok Menipis</option>
            <option value="out">Stok Habis</option>
          </select>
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
            onClick={() => exportToolsToExcel(filteredItems, warehouses)}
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
            MASTER DATA INVENTORY &amp; ASET
          </h2>
          <p className="text-[11px] text-slate-500">
            Isi baris paling bawah untuk tambah cepat. Seluruh item di sini terhubung ke <strong>Gudang</strong>, <strong>PO</strong>, <strong>Stock Opname</strong>, dan <strong>Jadwal Pekerjaan</strong>.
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
                      <td className="border border-black px-3 py-2 break-words whitespace-normal">
                        <p className="font-bold text-slate-900">{item.name}</p>
                        <div className="mt-0.5 flex flex-wrap gap-x-2.5 gap-y-0.5 text-[10px] font-medium text-slate-500">
                          {item.warehouseId && warehouseMap.get(item.warehouseId) && (
                            <span className="text-[#163A6C]">
                              {warehouseMap.get(item.warehouseId)?.name}
                            </span>
                          )}
                          {item.serialUnits && item.serialUnits.length > 0 ? (
                            <button
                              type="button"
                              onClick={() => setSerialItemId(item.id)}
                              title="Kelola daftar Serial Number per unit (1/1)"
                              className="inline-flex items-center gap-0.5 rounded border border-blue-200 bg-blue-50 px-1.5 py-0 font-mono text-[10px] font-bold text-[#163A6C] hover:bg-blue-100 cursor-pointer"
                            >
                              <Hash className="h-2.5 w-2.5" />
                              {item.serialUnits.length} SN
                              {' · '}
                              {item.serialUnits.filter((u) => u.status === 'Tersedia').length} siap
                            </button>
                          ) : item.serialNumber ? (
                            <button
                              type="button"
                              onClick={() => setSerialItemId(item.id)}
                              title="Kelola Serial Number per unit (1/1)"
                              className="font-mono hover:text-[#163A6C] hover:underline cursor-pointer"
                            >
                              SN: {item.serialNumber}
                            </button>
                          ) : null}
                          {item.barcode && (
                            <span className="font-mono">BC: {item.barcode}</span>
                          )}
                          {typeof item.unitPrice === 'number' && item.unitPrice > 0 && (
                            <span className="font-mono text-emerald-700">
                              {formatRupiah(item.unitPrice)} · Total {formatRupiah(item.unitPrice * item.stock)}
                            </span>
                          )}
                          {formatStructuredLocation(item) && (
                            <span className="rounded border border-slate-200 bg-slate-100 px-1.5 py-0 font-mono text-[9px] text-slate-700">
                              Rak: {formatStructuredLocation(item)}
                            </span>
                          )}
                          {(() => {
                            const bsum = getBatchExpirySummary(item, todayISO);
                            if (bsum.totalBatches === 0) return null;
                            return (
                              <button
                                type="button"
                                onClick={() => setBatchItemId(item.id)}
                                className={`inline-flex items-center gap-0.5 rounded border px-1.5 py-0 font-mono text-[9px] font-bold cursor-pointer ${
                                  bsum.expiredCount > 0
                                    ? 'border-rose-300 bg-rose-50 text-rose-700'
                                    : bsum.expiringSoonCount > 0
                                      ? 'border-amber-300 bg-amber-50 text-amber-800'
                                      : 'border-indigo-200 bg-indigo-50 text-indigo-700'
                                }`}
                              >
                                <Layers className="h-2.5 w-2.5" />
                                {bsum.totalBatches} batch
                                {bsum.expiredCount > 0
                                  ? ` · ${bsum.expiredCount} exp`
                                  : bsum.expiringSoonCount > 0
                                    ? ` · ${bsum.expiringSoonCount} ≤30hr`
                                    : ''}
                              </button>
                            );
                          })()}
                        </div>
                      </td>
                      <td className="border border-black px-2 py-2 text-center">
                        <span
                          className={`inline-block rounded border px-2 py-0.5 text-[11px] font-semibold ${getInventoryTypeStyle(item.type)}`}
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
                            {canEdit && onTransferWarehouse && warehouses.length > 1 && (
                              <button
                                type="button"
                                onClick={() => openTransferModal(item)}
                                title={`Transfer gudang ${item.name}`}
                                className="rounded p-1 text-indigo-700 hover:bg-indigo-50 cursor-pointer"
                              >
                                <ArrowLeftRight className="h-3.5 w-3.5" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setSerialItemId(item.id)}
                              title={`Kelola Serial Number (1/1) ${item.name}`}
                              className="rounded p-1 text-slate-600 hover:bg-blue-50 hover:text-[#163A6C] cursor-pointer"
                            >
                              <Hash className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setBatchItemId(item.id)}
                              title={`Kelola Batch / Lot & Kedaluwarsa ${item.name}`}
                              className="rounded p-1 text-indigo-600 hover:bg-indigo-50 cursor-pointer"
                            >
                              <Layers className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setLabelItem(item)}
                              title={`Label QR & Barcode ${item.name}`}
                              className="rounded p-1 text-[#163A6C] hover:bg-slate-100 cursor-pointer"
                            >
                              <QrCode className="h-3.5 w-3.5" />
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
                      onChange={(e) => {
                        const next = e.target.value;
                        setQuickType(next);
                        setQuickUnit(getSuggestedUnitForType(next));
                      }}
                      aria-label="Jenis"
                      className="h-8 w-full rounded border border-slate-300 bg-white px-1.5 text-[11px] text-slate-800 focus:border-[#163A6C] focus:outline-none cursor-pointer"
                    >
                      {allTypes.map((t) => (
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
              {filteredItems.length > 0 && (
                <tfoot>
                  <tr className="bg-slate-100 text-[11px] font-bold text-slate-800">
                    <td colSpan={6} className="border border-black px-3 py-2 text-right">
                      Total Nilai Persediaan ({filteredItems.length} item ditampilkan):
                    </td>
                    <td colSpan={2} className="border border-black px-3 py-2 font-mono text-emerald-800">
                      {formatRupiah(filteredTotalValue)}
                    </td>
                  </tr>
                </tfoot>
              )}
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
                  {editingItem ? 'Edit Item Inventory & Aset' : 'Tambah Item Inventory & Aset'}
                </h3>
                <p className="text-xs text-slate-500">
                  Item yang disimpan langsung muncul di Gudang, PO, Stock Opname, dan Jadwal Pekerjaan.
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
                  <label className="mb-1 flex items-center justify-between text-xs font-semibold text-slate-700">
                    <span>Jenis</span>
                    {onAddInventoryType && (
                      <button
                        type="button"
                        onClick={() => setInlineCustomTypeOpen((v) => !v)}
                        className="text-[10px] font-bold text-[#163A6C] hover:underline cursor-pointer"
                      >
                        {inlineCustomTypeOpen ? 'Tutup' : '+ Jenis Custom'}
                      </button>
                    )}
                  </label>
                  {inlineCustomTypeOpen ? (
                    <div className="flex gap-1.5">
                      <input
                        type="text"
                        value={inlineCustomTypeVal}
                        onChange={(e) => setInlineCustomTypeVal(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleAddCustomTypeInline();
                          }
                        }}
                        placeholder="Nama jenis baru..."
                        className="h-9 flex-1 rounded-lg border border-slate-200 px-2.5 text-xs focus:border-[#163A6C] focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={handleAddCustomTypeInline}
                        className="h-9 shrink-0 rounded-lg bg-[#163A6C] px-2.5 text-[11px] font-bold text-white cursor-pointer"
                      >
                        Pakai
                      </button>
                    </div>
                  ) : (
                    <select
                      value={formType}
                      onChange={(e) => setFormType(e.target.value)}
                      className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-800 focus:border-[#163A6C] focus:outline-none cursor-pointer"
                    >
                      {allTypes.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  )}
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

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Gudang / Lokasi
                  </label>
                  <select
                    value={formWarehouseId}
                    onChange={(e) => setFormWarehouseId(e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-800 focus:border-[#163A6C] focus:outline-none"
                  >
                    <option value="">-- Belum dipilih --</option>
                    {warehouses.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.code} - {w.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Harga Satuan (Rp)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={formUnitPrice}
                    onChange={(e) => setFormUnitPrice(e.target.value)}
                    placeholder="0"
                    className="h-9 w-full rounded-lg border border-slate-200 px-3 font-mono text-xs tabular-nums text-slate-900 focus:border-[#163A6C] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Nomor Seri (SN)
                  </label>
                  <input
                    type="text"
                    value={formSerialNumber}
                    onChange={(e) => setFormSerialNumber(e.target.value)}
                    placeholder="Opsional"
                    className="h-9 w-full rounded-lg border border-slate-200 px-3 font-mono text-xs text-slate-900 focus:border-[#163A6C] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Barcode / Kode QR
                  </label>
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={formBarcode}
                      onChange={(e) => setFormBarcode(e.target.value)}
                      placeholder="Kosongkan = pakai kode item"
                      className="h-9 flex-1 rounded-lg border border-slate-200 px-3 font-mono text-xs text-slate-900 focus:border-[#163A6C] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={handleGenerateBarcode}
                      title="Buat kode barcode otomatis"
                      className="inline-flex h-9 shrink-0 items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-[11px] font-semibold text-[#163A6C] hover:bg-blue-50 cursor-pointer"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      Auto
                    </button>
                  </div>
                </div>
              </div>

              {/* Structured Rack / Bin */}
              <div className="grid grid-cols-3 gap-2 rounded-lg border border-slate-200 bg-slate-50 p-2.5">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-700">Zona / Area</label>
                  <input
                    type="text"
                    value={formRackZone}
                    onChange={(e) => setFormRackZone(e.target.value)}
                    placeholder="Zona A"
                    className="h-8 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs focus:border-[#163A6C] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-700">Kode Rak</label>
                  <input
                    type="text"
                    value={formRackCode}
                    onChange={(e) => setFormRackCode(e.target.value)}
                    placeholder="RAK-02"
                    className="h-8 w-full rounded-lg border border-slate-200 bg-white px-2.5 font-mono text-xs focus:border-[#163A6C] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-700">Kode Bin</label>
                  <input
                    type="text"
                    value={formBinCode}
                    onChange={(e) => setFormBinCode(e.target.value)}
                    placeholder="BIN-B3"
                    className="h-8 w-full rounded-lg border border-slate-200 bg-white px-2.5 font-mono text-xs focus:border-[#163A6C] focus:outline-none"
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
                  placeholder="Spesifikasi, merek, atau catatan penyimpanan..."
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
        <InventoryImportModal
          importInputRef={importInputRef}
          importFileName={importFileName}
          importError={importError}
          importItems={importItems}
          importSkipped={importSkipped}
          importMode={importMode}
          onSelectExcelFile={handleSelectExcelFile}
          onChangeMode={setImportMode}
          onConfirmImport={handleConfirmImport}
          onClose={() => setImportOpen(false)}
        />
      )}

      {/* Restock / Adjust Stock Modal */}
      {adjustItem && (
        <StockAdjustModal
          item={adjustItem}
          adjustDirection={adjustDirection}
          adjustQty={adjustQty}
          adjustDate={adjustDate}
          adjustSource={adjustSource}
          adjustNote={adjustNote}
          adjustError={adjustError}
          onChangeDirection={setAdjustDirection}
          onChangeQty={setAdjustQty}
          onChangeDate={setAdjustDate}
          onChangeSource={setAdjustSource}
          onChangeNote={setAdjustNote}
          onSubmit={handleSubmitAdjust}
          onClose={() => setAdjustItem(null)}
        />
      )}

      {/* Kartu Stok / Movement History Modal */}
      {cardOpen && (
        <StockCardModal
          items={items}
          totalMovements={stockMovements.length}
          filteredMovements={filteredMovements}
          cardItemId={cardItemId}
          cardTypeFilter={cardTypeFilter}
          onChangeItemId={setCardItemId}
          onChangeTypeFilter={setCardTypeFilter}
          onClose={() => setCardOpen(false)}
        />
      )}

      {transferItem && (
        <WarehouseTransferModal
          item={transferItem}
          warehouses={warehouses}
          warehouseMap={warehouseMap}
          transferTargetWhId={transferTargetWhId}
          transferQty={transferQty}
          transferDate={transferDate}
          transferNote={transferNote}
          transferError={transferError}
          selectedSerials={transferSelectedSerials}
          onToggleSerial={toggleTransferSerial}
          onChangeTargetWhId={setTransferTargetWhId}
          onChangeQty={setTransferQty}
          onChangeDate={setTransferDate}
          onChangeNote={setTransferNote}
          onSubmit={handleSubmitTransfer}
          onClose={() => {
            setTransferItem(null);
            setTransferSelectedSerials([]);
          }}
        />
      )}

      {typesModalOpen && (
        <InventoryTypesModal
          allTypes={allTypes}
          typeCounts={typeCounts}
          newTypeName={newTypeName}
          editingTypeOld={editingTypeOld}
          editingTypeVal={editingTypeVal}
          onChangeNewTypeName={setNewTypeName}
          onStartEditType={(typeName) => {
            setEditingTypeOld(typeName);
            setEditingTypeVal(typeName);
          }}
          onChangeEditingTypeVal={setEditingTypeVal}
          onCancelEditType={() => setEditingTypeOld(null)}
          onAddInventoryType={onAddInventoryType}
          onRenameInventoryType={onRenameInventoryType}
          onDeleteInventoryType={onDeleteInventoryType}
          onResetInventoryTypes={onResetInventoryTypes}
          onClose={() => setTypesModalOpen(false)}
        />
      )}
      {labelItem && (
        <InventoryLabelModal
          item={labelItem}
          warehouse={labelItem.warehouseId ? warehouseMap.get(labelItem.warehouseId) : undefined}
          onClose={() => setLabelItem(null)}
        />
      )}
      {serialItemId && (() => {
        const activeSerialItem = items.find((it) => it.id === serialItemId);
        if (!activeSerialItem) return null;
        return (
          <ItemSerialNumbersModal
            item={activeSerialItem}
            allItems={items}
            warehouses={warehouses}
            canEdit={canEdit}
            onUpdateItem={onUpdateItem}
            onClose={() => setSerialItemId(null)}
          />
        );
      })()}
      {batchItemId && (() => {
        const activeBatchItem = items.find((it) => it.id === batchItemId);
        if (!activeBatchItem) return null;
        return (
          <ItemBatchesModal
            item={activeBatchItem}
            todayISO={todayISO}
            canEdit={canEdit}
            onUpdateItem={onUpdateItem}
            onClose={() => setBatchItemId(null)}
          />
        );
      })()}
    </div>
  );
};
