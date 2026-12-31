import React, { useMemo, useState } from 'react';
import { ArrowRight, Building2, Pencil, Plus, Trash2, Truck, X } from 'lucide-react';
import { PurchaseOrder, Supplier, ToolMaterialItem, Warehouse } from '../types';
import { formatRupiah } from '../utils/payroll';

interface InventoryWarehousesSuppliersPanelProps {
  items: ToolMaterialItem[];
  warehouses: Warehouse[];
  suppliers: Supplier[];
  purchaseOrders?: PurchaseOrder[];
  onAddWarehouse: (wh: Omit<Warehouse, 'id'>) => void;
  onUpdateWarehouse: (wh: Warehouse) => void;
  onDeleteWarehouse: (id: string) => void;
  onAddSupplier: (sup: Omit<Supplier, 'id'>) => void;
  onUpdateSupplier: (sup: Supplier) => void;
  onDeleteSupplier: (id: string) => void;
  onViewWarehouseInCatalog?: (warehouseId: string) => void;
  canEdit?: boolean;
}

export const InventoryWarehousesSuppliersPanel: React.FC<
  InventoryWarehousesSuppliersPanelProps
> = ({
  items,
  warehouses,
  suppliers,
  purchaseOrders = [],
  onAddWarehouse,
  onUpdateWarehouse,
  onDeleteWarehouse,
  onAddSupplier,
  onUpdateSupplier,
  onDeleteSupplier,
  onViewWarehouseInCatalog,
  canEdit = true,
}) => {
  // Warehouse modal
  const [whOpen, setWhOpen] = useState(false);
  const [editingWh, setEditingWh] = useState<Warehouse | null>(null);
  const [whCode, setWhCode] = useState('');
  const [whName, setWhName] = useState('');
  const [whAddress, setWhAddress] = useState('');
  const [whPic, setWhPic] = useState('');
  const [whNote, setWhNote] = useState('');
  const [confirmDeleteWhId, setConfirmDeleteWhId] = useState<string | null>(null);

  // Supplier modal
  const [supOpen, setSupOpen] = useState(false);
  const [editingSup, setEditingSup] = useState<Supplier | null>(null);
  const [supCode, setSupCode] = useState('');
  const [supName, setSupName] = useState('');
  const [supPic, setSupPic] = useState('');
  const [supPhone, setSupPhone] = useState('');
  const [supEmail, setSupEmail] = useState('');
  const [supAddress, setSupAddress] = useState('');
  const [supNote, setSupNote] = useState('');
  const [confirmDeleteSupId, setConfirmDeleteSupId] = useState<string | null>(null);

  const warehouseStats = useMemo(() => {
    const map = new Map<string, { itemCount: number; totalQty: number; totalValue: number }>();
    for (const w of warehouses) {
      map.set(w.id, { itemCount: 0, totalQty: 0, totalValue: 0 });
    }
    const unassigned = { itemCount: 0, totalQty: 0, totalValue: 0 };
    for (const it of items) {
      const target = (it.warehouseId && map.get(it.warehouseId)) || unassigned;
      target.itemCount += 1;
      target.totalQty += Number(it.stock) || 0;
      target.totalValue += (Number(it.stock) || 0) * (Number(it.unitPrice) || 0);
    }
    return { map, unassigned };
  }, [items, warehouses]);

  const supplierStats = useMemo(() => {
    const map = new Map<string, { poCount: number; receivedValue: number }>();
    for (const po of purchaseOrders) {
      const cur = map.get(po.supplierId) ?? { poCount: 0, receivedValue: 0 };
      cur.poCount += 1;
      if (po.status === 'Diterima') {
        cur.receivedValue += Number(po.totalAmount) || 0;
      }
      map.set(po.supplierId, cur);
    }
    return map;
  }, [purchaseOrders]);

  const openNewWh = () => {
    setEditingWh(null);
    setWhCode(`GD-${String(warehouses.length + 1).padStart(2, '0')}`);
    setWhName('');
    setWhAddress('');
    setWhPic('');
    setWhNote('');
    setWhOpen(true);
  };

  const openEditWh = (w: Warehouse) => {
    setEditingWh(w);
    setWhCode(w.code);
    setWhName(w.name);
    setWhAddress(w.address);
    setWhPic(w.picName);
    setWhNote(w.note);
    setWhOpen(true);
  };

  const handleSaveWh = (e: React.FormEvent) => {
    e.preventDefault();
    if (!whName.trim()) return;
    const payload = {
      code: whCode.trim().toUpperCase() || `GD-${String(warehouses.length + 1).padStart(2, '0')}`,
      name: whName.trim(),
      address: whAddress.trim(),
      picName: whPic.trim(),
      note: whNote.trim(),
    };
    if (editingWh) onUpdateWarehouse({ ...editingWh, ...payload });
    else onAddWarehouse(payload);
    setWhOpen(false);
  };

  const openNewSup = () => {
    setEditingSup(null);
    setSupCode(`SUP-${String(suppliers.length + 1).padStart(2, '0')}`);
    setSupName('');
    setSupPic('');
    setSupPhone('');
    setSupEmail('');
    setSupAddress('');
    setSupNote('');
    setSupOpen(true);
  };

  const openEditSup = (s: Supplier) => {
    setEditingSup(s);
    setSupCode(s.code);
    setSupName(s.name);
    setSupPic(s.contactPerson);
    setSupPhone(s.phone);
    setSupEmail(s.email);
    setSupAddress(s.address);
    setSupNote(s.note);
    setSupOpen(true);
  };

  const handleSaveSup = (e: React.FormEvent) => {
    e.preventDefault();
    if (!supName.trim()) return;
    const payload = {
      code: supCode.trim().toUpperCase() || `SUP-${String(suppliers.length + 1).padStart(2, '0')}`,
      name: supName.trim(),
      contactPerson: supPic.trim(),
      phone: supPhone.trim(),
      email: supEmail.trim(),
      address: supAddress.trim(),
      note: supNote.trim(),
    };
    if (editingSup) onUpdateSupplier({ ...editingSup, ...payload });
    else onAddSupplier(payload);
    setSupOpen(false);
  };

  return (
    <div className="space-y-5">
      {/* Warehouses */}
      <section className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Building2 className="h-4 w-4 text-[#163A6C]" />
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Multi-Gudang &amp; Lokasi Penyimpanan ({warehouses.length})
              </h3>
              <p className="text-[11px] text-slate-500">
                Kelola cabang gudang, rak utama, atau mobil operasional beserta nilai persediaan per lokasi.
              </p>
            </div>
          </div>
          {canEdit && (
            <button
              type="button"
              onClick={openNewWh}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#163A6C] px-3 text-xs font-semibold text-white hover:bg-[#0F2A50] cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              Tambah Gudang
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {warehouses.map((w) => {
            const st = warehouseStats.map.get(w.id) ?? { itemCount: 0, totalQty: 0, totalValue: 0 };
            return (
              <div
                key={w.id}
                className="flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/50 p-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="inline-block rounded bg-[#163A6C]/10 px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#163A6C]">
                        {w.code}
                      </span>
                      <h4 className="mt-1 text-sm font-bold text-slate-900">{w.name}</h4>
                    </div>
                    {canEdit && (
                      <div className="flex items-center gap-1">
                        {confirmDeleteWhId === w.id ? (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                onDeleteWarehouse(w.id);
                                setConfirmDeleteWhId(null);
                              }}
                              className="rounded bg-red-600 px-2 py-0.5 text-[10px] font-bold text-white hover:bg-red-700 cursor-pointer"
                            >
                              Hapus
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteWhId(null)}
                              className="rounded border border-slate-300 bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-600 cursor-pointer"
                            >
                              Batal
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => openEditWh(w)}
                              title={`Edit ${w.name}`}
                              className="rounded p-1 text-slate-500 hover:bg-slate-200 hover:text-slate-900 cursor-pointer"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            {warehouses.length > 1 && (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteWhId(w.id)}
                                title={`Hapus ${w.name}`}
                                className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </>
                        )}
                      </div>
                    )}
                  </div>
                  {(w.picName || w.address) && (
                    <p className="mt-1.5 text-[11px] text-slate-600">
                      {w.picName ? `PIC: ${w.picName}` : ''}
                      {w.picName && w.address ? ' · ' : ''}
                      {w.address}
                    </p>
                  )}
                  {w.note && <p className="mt-1 text-[11px] text-slate-500">{w.note}</p>}
                </div>

                <div className="mt-3 border-t border-slate-200 pt-2.5">
                  <div className="grid grid-cols-3 gap-2 text-center text-[11px]">
                    <div>
                      <p className="text-[10px] text-slate-500">Item</p>
                      <p className="font-mono font-bold text-slate-900">{st.itemCount}</p>
                    </div>
                    <div>
                      <p className="text-[10px] text-slate-500">Total Qty</p>
                      <p className="font-mono font-bold text-slate-900">{st.totalQty}</p>
                    </div>
                    <div>
                      <p className="text-[10px] text-slate-500">Nilai</p>
                      <p className="font-mono text-[10px] font-bold text-emerald-700">
                        {formatRupiah(st.totalValue)}
                      </p>
                    </div>
                  </div>
                  {onViewWarehouseInCatalog && (
                    <button
                      type="button"
                      onClick={() => onViewWarehouseInCatalog(w.id)}
                      className="mt-2.5 inline-flex w-full items-center justify-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#163A6C] hover:bg-blue-50 cursor-pointer"
                    >
                      Lihat item di gudang ini
                      <ArrowRight className="h-3 w-3" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {warehouseStats.unassigned.itemCount > 0 && (
          <p className="mt-3 text-[11px] text-amber-800">
            Catatan: {warehouseStats.unassigned.itemCount} item belum ditetapkan ke gudang tertentu
            (nilai {formatRupiah(warehouseStats.unassigned.totalValue)}). Edit item di tab Katalog untuk menetapkan lokasi.
          </p>
        )}
      </section>

      {/* Suppliers */}
      <section className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Truck className="h-4 w-4 text-[#163A6C]" />
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Data Supplier / Vendor ({suppliers.length})
              </h3>
              <p className="text-[11px] text-slate-500">
                Daftar pemasok untuk transaksi Purchase Order (PO), riwayat pembelian, &amp; barang masuk.
              </p>
            </div>
          </div>
          {canEdit && (
            <button
              type="button"
              onClick={openNewSup}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#163A6C] px-3 text-xs font-semibold text-white hover:bg-[#0F2A50] cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              Tambah Supplier
            </button>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] border-collapse border border-slate-200 text-left text-xs">
            <thead>
              <tr className="bg-slate-50 text-[11px] font-bold uppercase text-slate-600">
                <th className="border border-slate-200 px-3 py-2">Kode</th>
                <th className="border border-slate-200 px-3 py-2">Nama Supplier</th>
                <th className="border border-slate-200 px-3 py-2">Kontak / PIC</th>
                <th className="border border-slate-200 px-3 py-2">Telepon / Email</th>
                <th className="border border-slate-200 px-3 py-2">Alamat</th>
                <th className="border border-slate-200 px-3 py-2 text-right">Riwayat PO</th>
                {canEdit && <th className="w-24 border border-slate-200 px-2 py-2 text-center">Aksi</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {suppliers.length === 0 ? (
                <tr>
                  <td colSpan={canEdit ? 7 : 6} className="px-4 py-8 text-center text-slate-500">
                    Belum ada data supplier. Klik <strong>Tambah Supplier</strong> untuk mulai mencatat vendor pembelian.
                  </td>
                </tr>
              ) : (
                suppliers.map((s) => {
                  const st = supplierStats.get(s.id) ?? { poCount: 0, receivedValue: 0 };
                  return (
                    <tr key={s.id} className="hover:bg-slate-50">
                      <td className="border border-slate-200 px-3 py-2 font-mono font-semibold text-slate-700">
                        {s.code}
                      </td>
                      <td className="border border-slate-200 px-3 py-2 font-bold text-slate-900">
                        {s.name}
                        {s.note && <p className="font-normal text-[11px] text-slate-500">{s.note}</p>}
                      </td>
                      <td className="border border-slate-200 px-3 py-2 text-slate-700">
                        {s.contactPerson || '-'}
                      </td>
                      <td className="border border-slate-200 px-3 py-2 text-slate-700">
                        <p>{s.phone || '-'}</p>
                        {s.email && <p className="text-[11px] text-slate-500">{s.email}</p>}
                      </td>
                      <td className="border border-slate-200 px-3 py-2 text-slate-600">
                        {s.address || '-'}
                      </td>
                      <td className="border border-slate-200 px-3 py-2 text-right">
                        <p className="font-mono font-semibold text-slate-800">{st.poCount} PO</p>
                        {st.receivedValue > 0 && (
                          <p className="font-mono text-[10px] font-semibold text-emerald-700">
                            {formatRupiah(st.receivedValue)}
                          </p>
                        )}
                      </td>
                      {canEdit && (
                        <td className="border border-slate-200 px-2 py-2 text-center">
                          {confirmDeleteSupId === s.id ? (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  onDeleteSupplier(s.id);
                                  setConfirmDeleteSupId(null);
                                }}
                                className="rounded bg-red-600 px-1.5 py-0.5 text-[10px] font-bold text-white cursor-pointer"
                              >
                                Hapus
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteSupId(null)}
                                className="rounded border border-slate-300 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600 cursor-pointer"
                              >
                                Batal
                              </button>
                            </div>
                          ) : (
                            <div className="inline-flex items-center gap-0.5">
                              <button
                                type="button"
                                onClick={() => openEditSup(s)}
                                title={`Edit ${s.name}`}
                                className="rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteSupId(s.id)}
                                title={`Hapus ${s.name}`}
                                className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Warehouse Modal */}
      {whOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px]">
          <form
            onSubmit={handleSaveWh}
            className="w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
          >
            <div className="flex items-center justify-between bg-[#163A6C] px-5 py-3.5 text-white">
              <h3 className="text-sm font-bold">{editingWh ? 'Edit Gudang' : 'Tambah Gudang Baru'}</h3>
              <button type="button" onClick={() => setWhOpen(false)} className="rounded p-1 hover:bg-white/15 cursor-pointer">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-3 p-5 text-xs">
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Kode</label>
                  <input value={whCode} onChange={(e) => setWhCode(e.target.value)} className="h-9 w-full rounded-lg border border-slate-200 px-2.5 font-mono uppercase focus:border-[#163A6C] focus:outline-none" />
                </div>
                <div className="col-span-2">
                  <label className="mb-1 block font-semibold text-slate-700">Nama Gudang *</label>
                  <input required value={whName} onChange={(e) => setWhName(e.target.value)} placeholder="Mis. Gudang Cabang Barat" className="h-9 w-full rounded-lg border border-slate-200 px-2.5 focus:border-[#163A6C] focus:outline-none" />
                </div>
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-700">Penanggung Jawab (PIC)</label>
                <input value={whPic} onChange={(e) => setWhPic(e.target.value)} className="h-9 w-full rounded-lg border border-slate-200 px-2.5 focus:border-[#163A6C] focus:outline-none" />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-700">Alamat / Lokasi</label>
                <input value={whAddress} onChange={(e) => setWhAddress(e.target.value)} className="h-9 w-full rounded-lg border border-slate-200 px-2.5 focus:border-[#163A6C] focus:outline-none" />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-700">Catatan</label>
                <textarea rows={2} value={whNote} onChange={(e) => setWhNote(e.target.value)} className="w-full rounded-lg border border-slate-200 px-2.5 py-2 focus:border-[#163A6C] focus:outline-none" />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setWhOpen(false)} className="h-9 rounded-lg border border-slate-200 px-3 font-semibold text-slate-600 cursor-pointer">Batal</button>
                <button type="submit" className="h-9 rounded-lg bg-[#163A6C] px-4 font-bold text-white cursor-pointer">Simpan</button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* Supplier Modal */}
      {supOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px]">
          <form
            onSubmit={handleSaveSup}
            className="w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
          >
            <div className="flex items-center justify-between bg-[#163A6C] px-5 py-3.5 text-white">
              <h3 className="text-sm font-bold">{editingSup ? 'Edit Supplier' : 'Tambah Supplier Baru'}</h3>
              <button type="button" onClick={() => setSupOpen(false)} className="rounded p-1 hover:bg-white/15 cursor-pointer">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-3 p-5 text-xs">
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Kode</label>
                  <input value={supCode} onChange={(e) => setSupCode(e.target.value)} className="h-9 w-full rounded-lg border border-slate-200 px-2.5 font-mono uppercase focus:border-[#163A6C] focus:outline-none" />
                </div>
                <div className="col-span-2">
                  <label className="mb-1 block font-semibold text-slate-700">Nama Supplier *</label>
                  <input required value={supName} onChange={(e) => setSupName(e.target.value)} placeholder="Mis. PT Sumber Jaya Kabel" className="h-9 w-full rounded-lg border border-slate-200 px-2.5 focus:border-[#163A6C] focus:outline-none" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Nama Kontak / PIC</label>
                  <input value={supPic} onChange={(e) => setSupPic(e.target.value)} className="h-9 w-full rounded-lg border border-slate-200 px-2.5 focus:border-[#163A6C] focus:outline-none" />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">No. Telepon / WA</label>
                  <input value={supPhone} onChange={(e) => setSupPhone(e.target.value)} className="h-9 w-full rounded-lg border border-slate-200 px-2.5 focus:border-[#163A6C] focus:outline-none" />
                </div>
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-700">Email</label>
                <input type="email" value={supEmail} onChange={(e) => setSupEmail(e.target.value)} className="h-9 w-full rounded-lg border border-slate-200 px-2.5 focus:border-[#163A6C] focus:outline-none" />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-700">Alamat</label>
                <input value={supAddress} onChange={(e) => setSupAddress(e.target.value)} className="h-9 w-full rounded-lg border border-slate-200 px-2.5 focus:border-[#163A6C] focus:outline-none" />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-700">Catatan</label>
                <textarea rows={2} value={supNote} onChange={(e) => setSupNote(e.target.value)} className="w-full rounded-lg border border-slate-200 px-2.5 py-2 focus:border-[#163A6C] focus:outline-none" />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setSupOpen(false)} className="h-9 rounded-lg border border-slate-200 px-3 font-semibold text-slate-600 cursor-pointer">Batal</button>
                <button type="submit" className="h-9 rounded-lg bg-[#163A6C] px-4 font-bold text-white cursor-pointer">Simpan</button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
