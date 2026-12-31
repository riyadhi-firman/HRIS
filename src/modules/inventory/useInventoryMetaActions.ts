import { Supplier, Warehouse } from '../../types';
import {
  DEFAULT_INVENTORY_TYPES,
  resolveInventoryTypes,
} from '../../utils/inventoryTypes';
import { ModuleActionDeps } from '../shared/types';

export interface UseInventoryMetaActionsDeps extends ModuleActionDeps {
  resolvedInventoryTypes: string[];
}

export function useInventoryMetaActions({
  state,
  setState,
  appendAudit,
  showToast,
  resolvedInventoryTypes,
}: UseInventoryMetaActionsDeps) {
  // Multi-warehouse handlers
  const handleAddWarehouse = (wh: Omit<Warehouse, 'id'>) => {
    const newWh: Warehouse = {
      ...wh,
      id: `wh-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    };
    setState((prev) => ({
      ...prev,
      warehouses: [...(prev.warehouses ?? []), newWh],
      auditLogs: appendAudit(prev, 'Stok & Alat', 'Tambah Gudang', `${newWh.code} - ${newWh.name}`),
    }));
    showToast(`Gudang "${newWh.name}" ditambahkan.`);
  };

  const handleUpdateWarehouse = (wh: Warehouse) => {
    setState((prev) => ({
      ...prev,
      warehouses: (prev.warehouses ?? []).map((w) => (w.id === wh.id ? wh : w)),
      auditLogs: appendAudit(prev, 'Stok & Alat', 'Edit Gudang', `${wh.code} - ${wh.name}`),
    }));
    showToast(`Gudang "${wh.name}" diperbarui.`);
  };

  const handleDeleteWarehouse = (whId: string) => {
    const current = state.warehouses ?? [];
    if (current.length <= 1) {
      showToast('Minimal harus ada 1 gudang aktif.');
      return;
    }
    const target = current.find((w) => w.id === whId);
    setState((prev) => ({
      ...prev,
      warehouses: (prev.warehouses ?? []).filter((w) => w.id !== whId),
      toolsMaterialsCatalog: prev.toolsMaterialsCatalog.map((it) =>
        it.warehouseId === whId ? { ...it, warehouseId: undefined } : it,
      ),
      auditLogs: appendAudit(prev, 'Stok & Alat', 'Hapus Gudang', target?.name ?? whId),
    }));
    showToast('Gudang dihapus.');
  };

  // Supplier handlers
  const handleAddSupplier = (sup: Omit<Supplier, 'id'>) => {
    const newSup: Supplier = {
      ...sup,
      id: `sup-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    };
    setState((prev) => ({
      ...prev,
      suppliers: [...(prev.suppliers ?? []), newSup],
      auditLogs: appendAudit(prev, 'Stok & Alat', 'Tambah Supplier', `${newSup.code} - ${newSup.name}`),
    }));
    showToast(`Supplier "${newSup.name}" ditambahkan.`);
  };

  const handleUpdateSupplier = (sup: Supplier) => {
    setState((prev) => ({
      ...prev,
      suppliers: (prev.suppliers ?? []).map((s) => (s.id === sup.id ? sup : s)),
      auditLogs: appendAudit(prev, 'Stok & Alat', 'Edit Supplier', `${sup.code} - ${sup.name}`),
    }));
    showToast(`Supplier "${sup.name}" diperbarui.`);
  };

  const handleDeleteSupplier = (supId: string) => {
    const target = (state.suppliers ?? []).find((s) => s.id === supId);
    setState((prev) => ({
      ...prev,
      suppliers: (prev.suppliers ?? []).filter((s) => s.id !== supId),
      auditLogs: appendAudit(prev, 'Stok & Alat', 'Hapus Supplier', target?.name ?? supId),
    }));
    showToast('Supplier dihapus.');
  };

  // Inventory Item Types handlers
  const handleAddInventoryType = (label: string) => {
    const clean = label.trim();
    if (!clean) return;
    if (resolvedInventoryTypes.some((t) => t.toLowerCase() === clean.toLowerCase())) {
      showToast(`Jenis "${clean}" sudah ada.`);
      return;
    }
    setState((prev) => {
      const current = resolveInventoryTypes(prev.inventoryItemTypes, prev.toolsMaterialsCatalog);
      return {
        ...prev,
        inventoryItemTypes: [...current, clean],
        auditLogs: appendAudit(prev, 'Stok & Alat', 'Tambah Jenis Inventory', clean),
      };
    });
    showToast(`Jenis "${clean}" berhasil ditambahkan.`);
  };

  const handleRenameInventoryType = (oldLabel: string, newLabel: string) => {
    const clean = newLabel.trim();
    if (!clean || clean === oldLabel) return;
    const conflict = resolvedInventoryTypes.some(
      (t) => t.toLowerCase() === clean.toLowerCase() && t.toLowerCase() !== oldLabel.toLowerCase(),
    );
    if (conflict) {
      showToast(`Jenis "${clean}" sudah digunakan.`);
      return;
    }
    setState((prev) => {
      const current = resolveInventoryTypes(prev.inventoryItemTypes, prev.toolsMaterialsCatalog);
      return {
        ...prev,
        inventoryItemTypes: current.map((t) => (t === oldLabel ? clean : t)),
        toolsMaterialsCatalog: prev.toolsMaterialsCatalog.map((it) =>
          it.type === oldLabel ? { ...it, type: clean } : it,
        ),
        auditLogs: appendAudit(
          prev,
          'Stok & Alat',
          'Ubah Jenis Inventory',
          `${oldLabel} → ${clean}`,
        ),
      };
    });
    showToast(`Jenis "${oldLabel}" diubah menjadi "${clean}".`);
  };

  const handleDeleteInventoryType = (label: string) => {
    const usedCount = state.toolsMaterialsCatalog.filter((it) => it.type === label).length;
    if (usedCount > 0) {
      showToast(`Tidak bisa menghapus "${label}" karena masih dipakai oleh ${usedCount} item.`);
      return;
    }
    if (resolvedInventoryTypes.length <= 1) {
      showToast('Minimal harus ada 1 jenis item.');
      return;
    }
    setState((prev) => {
      const current = resolveInventoryTypes(prev.inventoryItemTypes, prev.toolsMaterialsCatalog);
      return {
        ...prev,
        inventoryItemTypes: current.filter((t) => t !== label),
        auditLogs: appendAudit(prev, 'Stok & Alat', 'Hapus Jenis Inventory', label),
      };
    });
    showToast(`Jenis "${label}" dihapus.`);
  };

  const handleResetInventoryTypes = () => {
    setState((prev) => {
      const merged = resolveInventoryTypes(DEFAULT_INVENTORY_TYPES, prev.toolsMaterialsCatalog);
      return {
        ...prev,
        inventoryItemTypes: merged,
        auditLogs: appendAudit(
          prev,
          'Stok & Alat',
          'Reset Jenis Inventory ISP',
          `${merged.length} jenis aktif`,
        ),
      };
    });
    showToast('Daftar jenis default ISP dipulihkan (jenis yang sedang dipakai tetap aman).');
  };

  return {
    handleAddWarehouse,
    handleUpdateWarehouse,
    handleDeleteWarehouse,
    handleAddSupplier,
    handleUpdateSupplier,
    handleDeleteSupplier,
    handleAddInventoryType,
    handleRenameInventoryType,
    handleDeleteInventoryType,
    handleResetInventoryTypes,
  };
}
