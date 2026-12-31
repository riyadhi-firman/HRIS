import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Hash,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  SerializedUnit,
  SerializedUnitStatus,
  ToolMaterialItem,
  Warehouse,
} from '../types';
import { formatDisplayDateID } from '../utils/date';
import {
  collectExistingSerialKeys,
  deriveSerialPrefix,
  generateUniqueSerials,
} from '../utils/serial';

interface ItemSerialNumbersModalProps {
  item: ToolMaterialItem;
  allItems: ToolMaterialItem[];
  warehouses: Warehouse[];
  canEdit?: boolean;
  onUpdateItem: (item: ToolMaterialItem) => void;
  onClose: () => void;
}

const UNIT_STATUSES: SerializedUnitStatus[] = [
  'Tersedia',
  'Terpakai',
  'Dipinjam',
  'Servis',
  'Rusak',
];

const STATUS_STYLE: Record<SerializedUnitStatus, string> = {
  Tersedia: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  Terpakai: 'border-blue-200 bg-blue-50 text-[#163A6C]',
  Dipinjam: 'border-indigo-200 bg-indigo-50 text-indigo-700',
  Servis: 'border-amber-200 bg-amber-50 text-amber-800',
  Rusak: 'border-rose-200 bg-rose-50 text-rose-700',
};

export const ItemSerialNumbersModal: React.FC<ItemSerialNumbersModalProps> = ({
  item,
  allItems,
  warehouses,
  canEdit = true,
  onUpdateItem,
  onClose,
}) => {
  const [newSn, setNewSn] = useState('');
  const [newLocation, setNewLocation] = useState('');
  const [batchOpen, setBatchOpen] = useState(false);
  const [batchText, setBatchText] = useState('');
  const [genOpen, setGenOpen] = useState(false);
  const [genPrefix, setGenPrefix] = useState(() => deriveSerialPrefix(item.code, item.name));
  const [genCount, setGenCount] = useState(() => {
    const missing = Math.floor(item.stock - (item.serialUnits?.length ?? 0));
    return String(missing > 0 ? Math.min(missing, 200) : 1);
  });
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | SerializedUnitStatus>('all');
  const [error, setError] = useState('');

  const warehouseMap = useMemo(() => {
    const m = new Map<string, Warehouse>();
    warehouses.forEach((w) => m.set(w.id, w));
    return m;
  }, [warehouses]);

  const units: SerializedUnit[] = useMemo(() => item.serialUnits ?? [], [item.serialUnits]);

  const existingSnMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const it of allItems) {
      if (it.serialUnits) {
        for (const u of it.serialUnits) {
          map.set(u.serialNumber.trim().toUpperCase(), `${it.name} (${it.code})`);
        }
      } else if (it.serialNumber?.trim()) {
        map.set(it.serialNumber.trim().toUpperCase(), `${it.name} (${it.code})`);
      }
    }
    return map;
  }, [allItems]);

  const stats = useMemo(() => {
    const counts: Record<SerializedUnitStatus, number> = {
      Tersedia: 0,
      Terpakai: 0,
      Dipinjam: 0,
      Servis: 0,
      Rusak: 0,
    };
    for (const u of units) counts[u.status] += 1;
    return counts;
  }, [units]);

  const filteredUnits = useMemo(() => {
    const q = search.trim().toLowerCase();
    return units.filter((u) => {
      if (statusFilter !== 'all' && u.status !== statusFilter) return false;
      if (!q) return true;
      return (
        u.serialNumber.toLowerCase().includes(q) ||
        (u.location ?? '').toLowerCase().includes(q) ||
        (u.note ?? '').toLowerCase().includes(q) ||
        (u.sourcePoNumber ?? '').toLowerCase().includes(q)
      );
    });
  }, [units, search, statusFilter]);

  const commitUnits = (nextUnits: SerializedUnit[]) => {
    onUpdateItem({
      ...item,
      serialUnits: nextUnits,
      serialNumber: item.serialNumber || nextUnits[0]?.serialNumber,
    });
  };

  const handleAddSingle = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const cleaned = newSn.trim();
    if (!cleaned) {
      setError('Serial number wajib diisi.');
      return;
    }
    const key = cleaned.toUpperCase();
    const conflict = existingSnMap.get(key);
    if (conflict) {
      setError(`Serial number "${cleaned}" sudah terdaftar pada ${conflict}.`);
      return;
    }
    const nowISO = new Date().toISOString();
    const created: SerializedUnit = {
      id: `sn-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      serialNumber: cleaned,
      status: 'Tersedia',
      warehouseId: item.warehouseId,
      location: newLocation.trim() || undefined,
      receivedAt: nowISO,
    };
    commitUnits([...units, created]);
    setNewSn('');
    setNewLocation('');
  };

  const handleAddBatch = () => {
    setError('');
    const tokens = batchText
      .split(/[\r\n,;]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (tokens.length === 0) {
      setError('Masukkan minimal satu serial number (pisahkan dengan baris baru atau koma).');
      return;
    }
    const seen = new Set<string>();
    const duplicates: string[] = [];
    const toAdd: SerializedUnit[] = [];
    const nowISO = new Date().toISOString();

    for (let i = 0; i < tokens.length; i += 1) {
      const sn = tokens[i];
      const key = sn.toUpperCase();
      if (seen.has(key) || existingSnMap.has(key)) {
        duplicates.push(sn);
        continue;
      }
      seen.add(key);
      toAdd.push({
        id: `sn-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 6)}`,
        serialNumber: sn,
        status: 'Tersedia',
        warehouseId: item.warehouseId,
        receivedAt: nowISO,
      });
    }

    if (toAdd.length === 0) {
      setError(
        `Tidak ada SN baru yang ditambahkan. Duplikat terdeteksi: ${duplicates.slice(0, 5).join(', ')}${duplicates.length > 5 ? '...' : ''}.`,
      );
      return;
    }

    commitUnits([...units, ...toAdd]);
    setBatchText('');
    setBatchOpen(false);
    if (duplicates.length > 0) {
      setError(
        `${toAdd.length} SN berhasil ditambahkan. ${duplicates.length} duplikat dilewati (${duplicates.slice(0, 3).join(', ')}).`,
      );
    }
  };

  const handleFillOneGenerated = () => {
    const existingKeys = collectExistingSerialKeys(allItems);
    const [sn] = generateUniqueSerials({
      prefix: deriveSerialPrefix(item.code, item.name),
      count: 1,
      existingKeys,
    });
    if (sn) {
      setNewSn(sn);
      setError('');
    }
  };

  const handleGenerateUnits = () => {
    setError('');
    const count = Math.floor(Number(genCount) || 0);
    if (count < 1 || count > 200) {
      setError('Jumlah serial number yang di-generate harus antara 1 sampai 200 unit.');
      return;
    }
    const prefix = genPrefix.trim() || deriveSerialPrefix(item.code, item.name);
    const existingKeys = collectExistingSerialKeys(allItems);
    const generated = generateUniqueSerials({
      prefix,
      count,
      existingKeys,
    });
    const nowISO = new Date().toISOString();
    const toAdd: SerializedUnit[] = generated.map((sn, i) => ({
      id: `sn-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 6)}`,
      serialNumber: sn,
      status: 'Tersedia',
      warehouseId: item.warehouseId,
      receivedAt: nowISO,
      note: 'Generated otomatis',
    }));
    commitUnits([...units, ...toAdd]);
    setGenOpen(false);
    const nextMissing = Math.floor(item.stock - (units.length + toAdd.length));
    setGenCount(String(nextMissing > 0 ? Math.min(nextMissing, 200) : 1));
  };

  const previewNextSn = useMemo(() => {
    const existingKeys = collectExistingSerialKeys(allItems);
    const [sn] = generateUniqueSerials({
      prefix: genPrefix.trim() || deriveSerialPrefix(item.code, item.name),
      count: 1,
      existingKeys,
    });
    return sn ?? '';
  }, [allItems, genPrefix, item.code, item.name]);

  const handleStatusChange = (unitId: string, status: SerializedUnitStatus) => {
    commitUnits(units.map((u) => (u.id === unitId ? { ...u, status } : u)));
  };

  const handleFieldChange = (unitId: string, patch: Partial<SerializedUnit>) => {
    commitUnits(units.map((u) => (u.id === unitId ? { ...u, ...patch } : u)));
  };

  const handleDeleteUnit = (unitId: string) => {
    const nextUnits = units.filter((u) => u.id !== unitId);
    onUpdateItem({
      ...item,
      serialUnits: nextUnits,
      serialNumber: nextUnits[0]?.serialNumber,
    });
  };

  const stockDiff = Math.round((item.stock - units.length) * 100) / 100;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-3xl flex-col rounded-2xl border border-slate-200 bg-white shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between border-b border-slate-200 px-5 py-4">
          <div className="flex items-start gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#163A6C]/10 text-[#163A6C]">
              <Hash className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Serial Number per Unit (1/1)
              </h3>
              <p className="mt-0.5 text-xs text-slate-600">
                <span className="font-mono font-semibold text-[#163A6C]">{item.code}</span> ·{' '}
                <strong className="text-slate-900">{item.name}</strong>
              </p>
              <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[11px]">
                <span className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 font-semibold text-slate-700">
                  Stok Master: <span className="font-mono">{item.stock}</span> {item.unit}
                </span>
                <span className="rounded border border-blue-200 bg-blue-50 px-2 py-0.5 font-semibold text-[#163A6C]">
                  SN Terdaftar: <span className="font-mono">{units.length}</span> unit
                </span>
                {stockDiff > 0 && (
                  <span className="inline-flex items-center gap-1 rounded border border-amber-200 bg-amber-50 px-2 py-0.5 font-semibold text-amber-800">
                    <AlertTriangle className="h-3 w-3" />
                    {stockDiff} {item.unit} belum ber-SN
                  </span>
                )}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Status pills */}
        <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-100 bg-slate-50/60 px-5 py-2.5 text-[11px]">
          <button
            type="button"
            onClick={() => setStatusFilter('all')}
            className={`rounded-md border px-2 py-1 font-semibold cursor-pointer ${
              statusFilter === 'all'
                ? 'border-[#163A6C] bg-[#163A6C] text-white'
                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-100'
            }`}
          >
            Semua ({units.length})
          </button>
          {UNIT_STATUSES.map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`rounded-md border px-2 py-1 font-semibold cursor-pointer ${
                statusFilter === st
                  ? 'border-[#163A6C] bg-[#163A6C] text-white'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-100'
              }`}
            >
              {st} ({stats[st]})
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3">
          {error && (
            <div className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {canEdit && (
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-800">
                  Tambah Serial Number
                </span>
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      const next = !genOpen;
                      setGenOpen(next);
                      if (next) {
                        setBatchOpen(false);
                        const missing = Math.floor(item.stock - units.length);
                        setGenCount(String(missing > 0 ? Math.min(missing, 200) : 1));
                      }
                      setError('');
                    }}
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 hover:underline cursor-pointer"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    {genOpen ? 'Tutup Generate' : 'Generate Otomatis'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setBatchOpen((v) => !v);
                      setGenOpen(false);
                      setError('');
                    }}
                    className="text-[11px] font-semibold text-[#163A6C] hover:underline cursor-pointer"
                  >
                    {batchOpen ? 'Kembali ke input 1/1' : 'Tempel massal'}
                  </button>
                </div>
              </div>

              {genOpen ? (
                <div className="rounded-lg border border-emerald-200 bg-emerald-50/50 p-3 space-y-2.5">
                  <div className="grid gap-2 sm:grid-cols-[1.2fr_0.7fr_auto] sm:items-end">
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-slate-700">
                        Prefix Kode SN
                      </label>
                      <input
                        type="text"
                        value={genPrefix}
                        onChange={(e) => setGenPrefix(e.target.value.toUpperCase())}
                        placeholder="Mis. RTR01"
                        className="h-9 w-full rounded-lg border border-slate-300 bg-white px-3 font-mono text-xs text-slate-900 focus:border-[#163A6C] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-slate-700">
                        Jumlah Unit
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={200}
                        value={genCount}
                        onChange={(e) => setGenCount(e.target.value)}
                        className="h-9 w-full rounded-lg border border-slate-300 bg-white px-3 font-mono text-xs text-slate-900 focus:border-[#163A6C] focus:outline-none"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={handleGenerateUnits}
                      className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 text-xs font-bold text-white hover:bg-emerald-700 cursor-pointer"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      Generate &amp; Simpan
                    </button>
                  </div>
                  {previewNextSn && (
                    <p className="text-[11px] text-slate-600">
                      Format berikutnya:{' '}
                      <span className="rounded bg-white px-1.5 py-0.5 font-mono font-bold text-[#163A6C] border border-slate-200">
                        {previewNextSn}
                      </span>{' '}
                      (otomatis melewati SN yang sudah terpakai)
                    </p>
                  )}
                </div>
              ) : batchOpen ? (
                <div className="space-y-2">
                  <textarea
                    rows={3}
                    value={batchText}
                    onChange={(e) => setBatchText(e.target.value)}
                    placeholder="Tempel satu SN per baris atau pisahkan dengan koma. Contoh:&#10;SN-HW-0001&#10;SN-HW-0002&#10;SN-HW-0003"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-slate-900 focus:border-[#163A6C] focus:outline-none"
                  />
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={handleAddBatch}
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#163A6C] px-3 text-xs font-bold text-white hover:bg-[#112e57] cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Tambahkan Semua SN
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleAddSingle} className="grid gap-2 sm:grid-cols-[1.4fr_1fr_auto]">
                  <div className="flex gap-1">
                    <input
                      type="text"
                      value={newSn}
                      onChange={(e) => setNewSn(e.target.value)}
                      placeholder="Scan / ketik Serial Number (mis. HWTC1234ABCD)"
                      className="h-9 flex-1 rounded-lg border border-slate-300 bg-white px-3 font-mono text-xs text-slate-900 focus:border-[#163A6C] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={handleFillOneGenerated}
                      title="Generate 1 Serial Number otomatis"
                      className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 cursor-pointer"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <input
                    type="text"
                    value={newLocation}
                    onChange={(e) => setNewLocation(e.target.value)}
                    placeholder="Lokasi / Rack / Pelanggan (opsional)"
                    className="h-9 rounded-lg border border-slate-300 bg-white px-3 text-xs text-slate-900 focus:border-[#163A6C] focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="inline-flex h-9 items-center justify-center gap-1 rounded-lg bg-[#163A6C] px-3.5 text-xs font-bold text-white hover:bg-[#112e57] cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Tambah
                  </button>
                </form>
              )}
            </div>
          )}

          {/* Search */}
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari serial number, lokasi, no PO, atau catatan..."
              className="h-8 w-full rounded-lg border border-slate-200 bg-white pl-8 pr-3 text-xs text-slate-800 focus:border-[#163A6C] focus:outline-none"
            />
          </div>

          {/* List */}
          <div className="overflow-x-auto rounded-lg border border-slate-200">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-[11px] font-semibold text-slate-600">
                <tr>
                  <th className="w-12 px-3 py-2 text-center">#</th>
                  <th className="px-3 py-2">Serial Number</th>
                  <th className="w-32 px-3 py-2">Status</th>
                  <th className="px-3 py-2">Lokasi / Catatan</th>
                  <th className="w-36 px-3 py-2">Asal / Masuk</th>
                  {canEdit && <th className="w-12 px-2 py-2 text-center">Aksi</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredUnits.length === 0 ? (
                  <tr>
                    <td
                      colSpan={canEdit ? 6 : 5}
                      className="px-4 py-8 text-center text-xs text-slate-500"
                    >
                      {units.length === 0
                        ? 'Belum ada serial number tercatat untuk perangkat ini. Tambahkan 1/1 di atas atau saat menerima barang PO.'
                        : 'Tidak ada serial number yang cocok dengan filter.'}
                    </td>
                  </tr>
                ) : (
                  filteredUnits.map((unit, idx) => {
                    const wh = unit.warehouseId ? warehouseMap.get(unit.warehouseId) : undefined;
                    return (
                      <tr key={unit.id} className="hover:bg-slate-50/70 align-middle">
                        <td className="px-3 py-2 text-center font-mono text-[11px] text-slate-500">
                          {idx + 1}/{filteredUnits.length}
                        </td>
                        <td className="px-3 py-2 font-mono font-bold text-slate-900">
                          {unit.serialNumber}
                        </td>
                        <td className="px-3 py-2">
                          {canEdit ? (
                            <select
                              value={unit.status}
                              onChange={(e) =>
                                handleStatusChange(unit.id, e.target.value as SerializedUnitStatus)
                              }
                              className={`h-7 w-full rounded border px-1.5 text-[11px] font-bold focus:outline-none ${STATUS_STYLE[unit.status]}`}
                            >
                              {UNIT_STATUSES.map((st) => (
                                <option key={st} value={st}>
                                  {st}
                                </option>
                              ))}
                            </select>
                          ) : (
                            <span
                              className={`inline-block rounded border px-2 py-0.5 text-[10px] font-bold ${STATUS_STYLE[unit.status]}`}
                            >
                              {unit.status}
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-2">
                          {canEdit ? (
                            <input
                              type="text"
                              defaultValue={unit.location ?? ''}
                              onBlur={(e) => {
                                const val = e.target.value.trim();
                                if (val !== (unit.location ?? '')) {
                                  handleFieldChange(unit.id, { location: val || undefined });
                                }
                              }}
                              placeholder={wh ? `Gudang ${wh.name}` : 'Isi lokasi / catatan...'}
                              className="h-7 w-full rounded border border-transparent bg-transparent px-1.5 text-[11px] text-slate-700 hover:border-slate-200 focus:border-[#163A6C] focus:bg-white focus:outline-none"
                            />
                          ) : (
                            <span className="text-[11px] text-slate-600">
                              {unit.location || unit.note || (wh ? wh.name : '-')}
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-2 text-[10px] text-slate-500 whitespace-nowrap">
                          {unit.sourcePoNumber ? (
                            <p className="font-mono font-semibold text-[#163A6C]">
                              {unit.sourcePoNumber}
                            </p>
                          ) : (
                            <p>Input manual</p>
                          )}
                          {unit.receivedAt && (
                            <p>{formatDisplayDateID(unit.receivedAt.slice(0, 10))}</p>
                          )}
                        </td>
                        {canEdit && (
                          <td className="px-2 py-2 text-center">
                            <button
                              type="button"
                              onClick={() => handleDeleteUnit(unit.id)}
                              title={`Hapus SN ${unit.serialNumber}`}
                              className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </td>
                        )}
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-slate-200 px-5 py-3">
          <p className="text-[11px] text-slate-500">
            Setiap perubahan serial number langsung tersimpan ke data master inventory.
          </p>
          <button
            type="button"
            onClick={onClose}
            className="h-8 rounded-lg bg-[#163A6C] px-4 text-xs font-bold text-white hover:bg-[#112e57] cursor-pointer"
          >
            Selesai
          </button>
        </div>
      </div>
    </div>
  );
};
