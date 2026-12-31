import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Cpu,
  History,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  CustomerInstalledAsset,
  CustomerItem,
  InstalledAssetStatus,
  ToolMaterialItem,
} from '../types';
import { formatDateISO, formatDisplayDateID } from '../utils/date';
import { diffDaysISO } from '../utils/sales';

interface CustomerAssetsPanelProps {
  assets: CustomerInstalledAsset[];
  customersCatalog: CustomerItem[];
  toolsCatalog?: ToolMaterialItem[];
  onAddAsset: (asset: Omit<CustomerInstalledAsset, 'id' | 'createdAt'>) => void;
  onUpdateAsset: (asset: CustomerInstalledAsset) => void;
  onDeleteAsset: (assetId: string) => void;
}

const ASSET_STATUSES: InstalledAssetStatus[] = [
  'Terpasang',
  'Perlu Servis',
  'Ditarik',
  'Rusak',
];

const ASSET_STATUS_STYLE: Record<InstalledAssetStatus, string> = {
  Terpasang: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  'Perlu Servis': 'border-amber-200 bg-amber-50 text-amber-800',
  Ditarik: 'border-slate-200 bg-slate-100 text-slate-600',
  Rusak: 'border-rose-200 bg-rose-50 text-rose-700',
};

const DEVICE_TYPES = [
  'Router',
  'ONT / Modem',
  'Switch',
  'OLT',
  'Access Point',
  'Media Converter',
  'UPS',
  'Server / Mini PC',
  'Antena / Radio',
  'Lainnya',
];

const HISTORY_ACTIONS = [
  'Instalasi Awal',
  'Preventive Maintenance',
  'Perbaikan / Konfigurasi',
  'Penggantian Unit (RMA)',
  'Penarikan Unit',
];

interface AssetFormState {
  customerId: string;
  customerName: string;
  siteLocation: string;
  deviceType: string;
  brandModel: string;
  serialNumber: string;
  catalogItemId: string;
  installedDate: string;
  warrantyEndDate: string;
  ipAddress: string;
  status: InstalledAssetStatus;
  notes: string;
}

function getTodayISO(): string {
  const d = new Date();
  return formatDateISO(d.getFullYear(), d.getMonth(), d.getDate());
}

const EMPTY_FORM: AssetFormState = {
  customerId: '',
  customerName: '',
  siteLocation: '',
  deviceType: 'Router',
  brandModel: '',
  serialNumber: '',
  catalogItemId: '',
  installedDate: getTodayISO(),
  warrantyEndDate: '',
  ipAddress: '',
  status: 'Terpasang',
  notes: '',
};

export const CustomerAssetsPanel: React.FC<CustomerAssetsPanelProps> = ({
  assets,
  customersCatalog,
  toolsCatalog = [],
  onAddAsset,
  onUpdateAsset,
  onDeleteAsset,
}) => {
  const todayISO = useMemo(() => getTodayISO(), []);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterCustomer, setFilterCustomer] = useState('all');
  const [filterStatus, setFilterStatus] = useState<InstalledAssetStatus | 'all'>('all');
  const [filterWarranty, setFilterWarranty] = useState<'all' | 'expiring' | 'expired'>('all');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingAsset, setEditingAsset] = useState<CustomerInstalledAsset | null>(null);
  const [form, setForm] = useState<AssetFormState>(EMPTY_FORM);
  const [formError, setFormError] = useState('');

  const [historyAssetId, setHistoryAssetId] = useState<string | null>(null);
  const [newLogDate, setNewLogDate] = useState(todayISO);
  const [newLogAction, setNewLogAction] = useState(HISTORY_ACTIONS[1]);
  const [newLogNote, setNewLogNote] = useState('');

  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const historyAsset = useMemo(
    () => assets.find((a) => a.id === historyAssetId) ?? null,
    [assets, historyAssetId],
  );

  // Build available serial number suggestions from inventory catalog
  const serialSuggestions = useMemo(() => {
    const out: Array<{
      sn: string;
      itemId: string;
      itemName: string;
      status: string;
    }> = [];
    for (const item of toolsCatalog) {
      if (item.serialUnits && item.serialUnits.length > 0) {
        for (const u of item.serialUnits) {
          if (u.serialNumber.trim()) {
            out.push({
              sn: u.serialNumber.trim(),
              itemId: item.id,
              itemName: item.name,
              status: u.status,
            });
          }
        }
      }
    }
    return out;
  }, [toolsCatalog]);

  const customerOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of customersCatalog) {
      const k = c.name.trim().toLowerCase();
      if (k && !map.has(k)) map.set(k, c.name);
    }
    for (const a of assets) {
      const k = a.customerName.trim().toLowerCase();
      if (k && !map.has(k)) map.set(k, a.customerName);
    }
    return Array.from(map.values()).sort((a, b) => a.localeCompare(b, 'id'));
  }, [customersCatalog, assets]);

  const enrichedAssets = useMemo(() => {
    return assets.map((a) => {
      const warrantyDays = a.warrantyEndDate
        ? diffDaysISO(todayISO, a.warrantyEndDate)
        : null;
      return { asset: a, warrantyDays };
    });
  }, [assets, todayISO]);

  const summary = useMemo(() => {
    let active = 0;
    let service = 0;
    let expiring = 0;
    let expired = 0;
    for (const { asset, warrantyDays } of enrichedAssets) {
      if (asset.status === 'Terpasang') active += 1;
      if (asset.status === 'Perlu Servis' || asset.status === 'Rusak') service += 1;
      if (warrantyDays !== null) {
        if (warrantyDays < 0) expired += 1;
        else if (warrantyDays <= 30) expiring += 1;
      }
    }
    return { total: assets.length, active, service, expiring, expired };
  }, [enrichedAssets, assets.length]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return enrichedAssets.filter(({ asset, warrantyDays }) => {
      if (filterCustomer !== 'all' && asset.customerName !== filterCustomer) return false;
      if (filterStatus !== 'all' && asset.status !== filterStatus) return false;
      if (filterWarranty === 'expiring' && !(warrantyDays !== null && warrantyDays >= 0 && warrantyDays <= 30)) {
        return false;
      }
      if (filterWarranty === 'expired' && !(warrantyDays !== null && warrantyDays < 0)) {
        return false;
      }
      if (!q) return true;
      const hay = [
        asset.customerName,
        asset.siteLocation,
        asset.deviceType,
        asset.brandModel,
        asset.serialNumber,
        asset.ipAddress ?? '',
        asset.notes,
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [enrichedAssets, searchQuery, filterCustomer, filterStatus, filterWarranty]);

  const openAddModal = () => {
    setEditingAsset(null);
    setForm({ ...EMPTY_FORM, installedDate: todayISO });
    setFormError('');
    setModalOpen(true);
  };

  const openEditModal = (asset: CustomerInstalledAsset) => {
    setEditingAsset(asset);
    setForm({
      customerId: asset.customerId ?? '',
      customerName: asset.customerName,
      siteLocation: asset.siteLocation,
      deviceType: asset.deviceType,
      brandModel: asset.brandModel,
      serialNumber: asset.serialNumber,
      catalogItemId: asset.catalogItemId ?? '',
      installedDate: asset.installedDate,
      warrantyEndDate: asset.warrantyEndDate ?? '',
      ipAddress: asset.ipAddress ?? '',
      status: asset.status,
      notes: asset.notes,
    });
    setFormError('');
    setModalOpen(true);
  };

  const handleCustomerPick = (name: string) => {
    const matched = customersCatalog.find(
      (c) => c.name.trim().toLowerCase() === name.trim().toLowerCase(),
    );
    setForm((prev) => ({
      ...prev,
      customerName: name,
      customerId: matched?.id ?? prev.customerId,
      siteLocation: prev.siteLocation || matched?.address || '',
    }));
  };

  const handleSerialChange = (val: string) => {
    const matched = serialSuggestions.find(
      (s) => s.sn.toLowerCase() === val.trim().toLowerCase(),
    );
    setForm((prev) => ({
      ...prev,
      serialNumber: val,
      catalogItemId: matched ? matched.itemId : prev.catalogItemId,
      brandModel: !prev.brandModel && matched ? matched.itemName : prev.brandModel,
    }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.customerName.trim()) {
      setFormError('Nama pelanggan wajib diisi.');
      return;
    }
    if (!form.brandModel.trim()) {
      setFormError('Merek / model perangkat wajib diisi.');
      return;
    }
    if (!form.serialNumber.trim()) {
      setFormError('Nomor seri (SN) wajib diisi.');
      return;
    }
    const payload = {
      customerId: form.customerId || undefined,
      customerName: form.customerName.trim(),
      siteLocation: form.siteLocation.trim() || '-',
      deviceType: form.deviceType.trim() || 'Lainnya',
      brandModel: form.brandModel.trim(),
      serialNumber: form.serialNumber.trim(),
      catalogItemId: form.catalogItemId || undefined,
      installedDate: form.installedDate || todayISO,
      warrantyEndDate: form.warrantyEndDate || undefined,
      ipAddress: form.ipAddress.trim() || undefined,
      status: form.status,
      notes: form.notes.trim(),
    };
    if (editingAsset) {
      onUpdateAsset({
        ...editingAsset,
        ...payload,
        updatedAt: new Date().toISOString(),
      });
    } else {
      onAddAsset({
        ...payload,
        history: [
          {
            id: `hist-${Date.now()}`,
            date: payload.installedDate,
            action: 'Instalasi Awal',
            note: payload.notes || `Unit terpasang di ${payload.siteLocation}`,
          },
        ],
      });
    }
    setModalOpen(false);
  };

  const handleAppendHistory = (e: React.FormEvent) => {
    e.preventDefault();
    if (!historyAsset) return;
    if (!newLogNote.trim()) return;
    const entry = {
      id: `hist-${Date.now()}`,
      date: newLogDate || todayISO,
      action: newLogAction,
      note: newLogNote.trim(),
    };
    onUpdateAsset({
      ...historyAsset,
      history: [entry, ...(historyAsset.history ?? [])],
      updatedAt: new Date().toISOString(),
    });
    setNewLogNote('');
  };

  return (
    <div className="space-y-4">
      {/* Compact Summary Strip */}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 rounded-xl border border-slate-200 bg-white px-5 py-3 text-xs text-slate-600">
        <span>
          <strong className="font-bold text-slate-900 tabular-nums">{summary.total}</strong>{' '}
          unit perangkat terdaftar
        </span>
        <span aria-hidden="true" className="text-slate-300">·</span>
        <span>
          <strong className="font-semibold text-emerald-700 tabular-nums">{summary.active}</strong>{' '}
          terpasang aktif
        </span>
        {summary.service > 0 && (
          <>
            <span aria-hidden="true" className="text-slate-300">·</span>
            <span className="font-semibold text-amber-700 tabular-nums">
              {summary.service} perlu servis / rusak
            </span>
          </>
        )}
        {summary.expiring > 0 && (
          <>
            <span aria-hidden="true" className="text-slate-300">·</span>
            <span className="font-semibold text-amber-700 tabular-nums">
              {summary.expiring} garansi ≤30 hari
            </span>
          </>
        )}
        {summary.expired > 0 && (
          <>
            <span aria-hidden="true" className="text-slate-300">·</span>
            <span className="font-semibold text-rose-700 tabular-nums">
              {summary.expired} garansi habis
            </span>
          </>
        )}
      </div>

      {/* Controls Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3.5">
        <div className="flex min-w-[240px] flex-1 flex-wrap items-center gap-2">
          <div className="relative min-w-[200px] flex-1 sm:max-w-[300px]">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari pelanggan, site, SN, model, IP..."
              className="h-9 w-full rounded-lg border border-slate-200 bg-white pl-8 pr-3 text-xs text-slate-900 focus:border-[#163A6C] focus:outline-none"
            />
          </div>
          <select
            value={filterCustomer}
            onChange={(e) => setFilterCustomer(e.target.value)}
            aria-label="Filter pelanggan perangkat"
            className="h-9 max-w-[220px] rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-[#163A6C] focus:outline-none"
          >
            <option value="all">Semua Pelanggan</option>
            {customerOptions.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value as InstalledAssetStatus | 'all')}
            aria-label="Filter status perangkat"
            className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-[#163A6C] focus:outline-none"
          >
            <option value="all">Semua Status</option>
            {ASSET_STATUSES.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
          <select
            value={filterWarranty}
            onChange={(e) => setFilterWarranty(e.target.value as 'all' | 'expiring' | 'expired')}
            aria-label="Filter garansi perangkat"
            className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-[#163A6C] focus:outline-none"
          >
            <option value="all">Semua Garansi</option>
            <option value="expiring">Garansi ≤30 Hari</option>
            <option value="expired">Garansi Habis</option>
          </select>
        </div>

        <button
          type="button"
          onClick={openAddModal}
          className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg bg-[#163A6C] px-3.5 text-xs font-semibold text-white hover:bg-[#0F2A50] whitespace-nowrap cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" />
          Catat Perangkat
        </button>
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[920px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase tracking-wide text-slate-600">
                <th className="w-10 px-3 py-2.5 text-center">No</th>
                <th className="px-3 py-2.5">Pelanggan / Site</th>
                <th className="px-3 py-2.5">Perangkat &amp; Model</th>
                <th className="px-3 py-2.5">Serial Number / IP</th>
                <th className="px-3 py-2.5">Tgl Pasang &amp; Garansi</th>
                <th className="px-3 py-2.5 text-center">Status</th>
                <th className="px-3 py-2.5 text-center">Riwayat</th>
                <th className="w-28 px-3 py-2.5 text-center">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-12 text-center text-slate-500">
                    <div className="mx-auto flex max-w-md flex-col items-center gap-2">
                      <Cpu className="h-6 w-6 text-slate-400" />
                      <p className="text-xs font-semibold text-slate-700">
                        {assets.length === 0
                          ? 'Belum ada perangkat terpasang yang dicatat'
                          : 'Tidak ada perangkat sesuai filter'}
                      </p>
                      <p className="text-[11px] leading-relaxed">
                        Catat Router, ONT, Switch, OLT, atau perangkat milik pelanggan lengkap dengan nomor seri, IP, masa garansi, dan riwayat servis.
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                filtered.map(({ asset, warrantyDays }, idx) => {
                  const warrantyExpired = warrantyDays !== null && warrantyDays < 0;
                  const warrantyExpiring =
                    warrantyDays !== null && warrantyDays >= 0 && warrantyDays <= 30;
                  return (
                    <tr key={asset.id} className="align-top transition-colors hover:bg-slate-50/70">
                      <td className="px-3 py-2.5 text-center font-mono tabular-nums text-slate-500">
                        {idx + 1}
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="font-semibold text-slate-900">{asset.customerName}</div>
                        <div className="mt-0.5 text-[11px] text-slate-500">{asset.siteLocation}</div>
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="font-semibold text-slate-800">{asset.brandModel}</div>
                        <span className="mt-0.5 inline-block rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                          {asset.deviceType}
                        </span>
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="font-mono text-[11px] font-semibold text-slate-800">
                          {asset.serialNumber}
                        </div>
                        {asset.ipAddress && (
                          <div className="mt-0.5 font-mono text-[10px] text-slate-500">
                            IP: {asset.ipAddress}
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-2.5 tabular-nums">
                        <div className="text-slate-700">
                          Pasang: {formatDisplayDateID(asset.installedDate)}
                        </div>
                        {asset.warrantyEndDate ? (
                          <div
                            className={`mt-0.5 inline-flex items-center gap-1 text-[11px] ${
                              warrantyExpired
                                ? 'font-semibold text-rose-700'
                                : warrantyExpiring
                                  ? 'font-semibold text-amber-700'
                                  : 'text-slate-500'
                            }`}
                          >
                            {(warrantyExpired || warrantyExpiring) && (
                              <AlertTriangle className="h-3 w-3 shrink-0" />
                            )}
                            <span>
                              Garansi: {formatDisplayDateID(asset.warrantyEndDate)}
                              {warrantyExpired
                                ? ' (Habis)'
                                : warrantyExpiring
                                  ? ` (${warrantyDays} hr)`
                                  : ''}
                            </span>
                          </div>
                        ) : (
                          <div className="mt-0.5 text-[10px] text-slate-400">Tanpa data garansi</div>
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-center">
                        <span
                          className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[10px] font-semibold ${ASSET_STATUS_STYLE[asset.status]}`}
                        >
                          {asset.status}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-center">
                        <button
                          type="button"
                          onClick={() => setHistoryAssetId(asset.id)}
                          className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-[#163A6C] hover:bg-slate-50 cursor-pointer"
                        >
                          <History className="h-3 w-3" />
                          {(asset.history ?? []).length} log
                        </button>
                      </td>
                      <td className="px-3 py-2.5 text-center">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditModal(asset)}
                            title="Edit perangkat"
                            className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 hover:text-[#163A6C] cursor-pointer"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(asset.id)}
                            title="Hapus perangkat"
                            className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-500 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-xl rounded-2xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
              <div className="flex items-center gap-2">
                <Cpu className="h-4 w-4 text-[#163A6C]" />
                <h3 className="text-sm font-bold text-slate-900">
                  {editingAsset ? 'Edit Perangkat Terpasang' : 'Catat Perangkat Terpasang'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="max-h-[80vh] space-y-3.5 overflow-y-auto p-5 text-xs">
              {formError && (
                <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
                  {formError}
                </div>
              )}
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">
                    Nama Pelanggan <span className="text-rose-500">*</span>
                  </label>
                  <input
                    list="cmdb-customers-list"
                    value={form.customerName}
                    onChange={(e) => handleCustomerPick(e.target.value)}
                    placeholder="Pilih / ketik pelanggan"
                    className="h-9 w-full rounded-lg border border-slate-300 px-2.5 text-slate-900 focus:border-[#163A6C] focus:outline-none"
                  />
                  <datalist id="cmdb-customers-list">
                    {customerOptions.map((c) => (
                      <option key={c} value={c} />
                    ))}
                  </datalist>
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">
                    Lokasi / Site
                  </label>
                  <input
                    value={form.siteLocation}
                    onChange={(e) => setForm((p) => ({ ...p, siteLocation: e.target.value }))}
                    placeholder="Mis. Ruang Server Lt. 2 / Site Bandung"
                    className="h-9 w-full rounded-lg border border-slate-300 px-2.5 text-slate-900 focus:border-[#163A6C] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">
                    Jenis Perangkat
                  </label>
                  <select
                    value={form.deviceType}
                    onChange={(e) => setForm((p) => ({ ...p, deviceType: e.target.value }))}
                    className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-slate-900 focus:border-[#163A6C] focus:outline-none"
                  >
                    {DEVICE_TYPES.map((t) => (
                      <option key={t} value={t}>{t}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">
                    Merek / Model <span className="text-rose-500">*</span>
                  </label>
                  <input
                    value={form.brandModel}
                    onChange={(e) => setForm((p) => ({ ...p, brandModel: e.target.value }))}
                    placeholder="Mis. MikroTik CCR2004 / ZTE F670L"
                    className="h-9 w-full rounded-lg border border-slate-300 px-2.5 text-slate-900 focus:border-[#163A6C] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">
                    Serial Number (SN) <span className="text-rose-500">*</span>
                  </label>
                  <input
                    list="cmdb-serials-list"
                    value={form.serialNumber}
                    onChange={(e) => handleSerialChange(e.target.value)}
                    placeholder="Ketik atau pilih dari stok gudang"
                    className="h-9 w-full rounded-lg border border-slate-300 px-2.5 font-mono text-slate-900 focus:border-[#163A6C] focus:outline-none"
                  />
                  <datalist id="cmdb-serials-list">
                    {serialSuggestions.map((s) => (
                      <option key={`${s.itemId}-${s.sn}`} value={s.sn}>
                        {s.itemName} ({s.status})
                      </option>
                    ))}
                  </datalist>
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">
                    IP Manajemen / Host
                  </label>
                  <input
                    value={form.ipAddress}
                    onChange={(e) => setForm((p) => ({ ...p, ipAddress: e.target.value }))}
                    placeholder="Mis. 10.20.30.1"
                    className="h-9 w-full rounded-lg border border-slate-300 px-2.5 font-mono text-slate-900 focus:border-[#163A6C] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">
                    Tgl Pasang
                  </label>
                  <input
                    type="date"
                    value={form.installedDate}
                    onChange={(e) => setForm((p) => ({ ...p, installedDate: e.target.value }))}
                    className="h-9 w-full rounded-lg border border-slate-300 px-2.5 text-slate-900 focus:border-[#163A6C] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">
                    Akhir Garansi
                  </label>
                  <input
                    type="date"
                    value={form.warrantyEndDate}
                    onChange={(e) => setForm((p) => ({ ...p, warrantyEndDate: e.target.value }))}
                    className="h-9 w-full rounded-lg border border-slate-300 px-2.5 text-slate-900 focus:border-[#163A6C] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">
                    Status
                  </label>
                  <select
                    value={form.status}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, status: e.target.value as InstalledAssetStatus }))
                    }
                    className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-slate-900 focus:border-[#163A6C] focus:outline-none"
                  >
                    {ASSET_STATUSES.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1 block font-semibold text-slate-700">
                  Catatan / Kredensial Non-Sensitif / Posisi Rack
                </label>
                <textarea
                  rows={2}
                  value={form.notes}
                  onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
                  placeholder="Catatan tambahan (jangan simpan password plaintext)..."
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-slate-900 focus:border-[#163A6C] focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-3">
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
                  {editingAsset ? 'Simpan Perubahan' : 'Simpan Perangkat'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* History Modal */}
      {historyAsset && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Riwayat Perangkat · {historyAsset.brandModel}
                </h3>
                <p className="font-mono text-[11px] text-slate-500">
                  SN: {historyAsset.serialNumber} · {historyAsset.customerName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setHistoryAssetId(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="max-h-[75vh] space-y-4 overflow-y-auto p-5 text-xs">
              <form onSubmit={handleAppendHistory} className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3">
                <div className="font-bold text-slate-700">Tambah Log Servis / Pergantian</div>
                <div className="grid gap-2 sm:grid-cols-2">
                  <input
                    type="date"
                    value={newLogDate}
                    onChange={(e) => setNewLogDate(e.target.value)}
                    className="h-8 rounded-lg border border-slate-300 bg-white px-2 text-xs text-slate-900 focus:border-[#163A6C] focus:outline-none"
                  />
                  <select
                    value={newLogAction}
                    onChange={(e) => setNewLogAction(e.target.value)}
                    className="h-8 rounded-lg border border-slate-300 bg-white px-2 text-xs text-slate-900 focus:border-[#163A6C] focus:outline-none"
                  >
                    {HISTORY_ACTIONS.map((a) => (
                      <option key={a} value={a}>{a}</option>
                    ))}
                  </select>
                </div>
                <textarea
                  rows={2}
                  value={newLogNote}
                  onChange={(e) => setNewLogNote(e.target.value)}
                  placeholder="Rincian tindakan, hasil pengecekan, atau SN pengganti..."
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-[#163A6C] focus:outline-none"
                />
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={!newLogNote.trim()}
                    className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#163A6C] px-3 text-xs font-semibold text-white hover:bg-[#0F2A50] disabled:opacity-40 cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Catat Log
                  </button>
                </div>
              </form>

              <div className="space-y-2">
                {(historyAsset.history ?? []).length === 0 ? (
                  <p className="py-4 text-center text-slate-400">Belum ada riwayat servis.</p>
                ) : (
                  (historyAsset.history ?? []).map((h) => (
                    <div
                      key={h.id}
                      className="rounded-lg border border-slate-200 bg-white px-3 py-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-[#163A6C]">{h.action}</span>
                        <span className="font-mono text-[10px] text-slate-500">
                          {formatDisplayDateID(h.date)}
                        </span>
                      </div>
                      <p className="mt-1 whitespace-pre-line text-slate-600">{h.note}</p>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirm Modal */}
      {confirmDeleteId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-5 shadow-xl">
            <h3 className="text-sm font-bold text-slate-900">Hapus Perangkat?</h3>
            <p className="mt-1.5 text-xs text-slate-600">
              Data perangkat beserta riwayat servisnya akan dihapus dari daftar pelanggan.
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteId(null)}
                className="h-8 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteAsset(confirmDeleteId);
                  setConfirmDeleteId(null);
                }}
                className="h-8 rounded-lg bg-rose-600 px-3 text-xs font-semibold text-white hover:bg-rose-700 cursor-pointer"
              >
                Hapus
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
