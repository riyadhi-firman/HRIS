import {
  AccountingPeriodClose,
  BankStatementLine,
  CashTransaction,
  ChartOfAccount,
  FleetFuelLog,
  FleetVehicle,
  HseIncident,
  HsePermitStatus,
  HseWorkPermit,
  IpAllocation,
  IpSubnet,
  JournalEntry,
  NetworkInfraNode,
  RmaClaim,
  UpstreamOutage,
  UpstreamVendor,
} from '../../types';
import {
  buildClosingJournalEntry,
  isPeriodLocked,
  resolveAccounts,
} from '../../utils/accounting';
import { ModuleActionDeps } from '../shared/types';

export function useIspOpsActions({
  state,
  setState,
  appendAudit,
  showToast,
}: ModuleActionDeps) {
  // 1. Armada & BBM
  const handleAddVehicle = (v: Omit<FleetVehicle, 'id' | 'createdAt'>) => {
    const newV: FleetVehicle = {
      ...v,
      id: `veh-${Date.now()}`,
      createdAt: new Date().toISOString(),
    };
    setState((prev) => ({
      ...prev,
      fleetVehicles: [newV, ...(prev.fleetVehicles ?? [])],
      auditLogs: appendAudit(prev, 'Armada & BBM', 'Tambah Kendaraan', `${newV.plateNumber} · ${newV.name}`),
    }));
    showToast(`Kendaraan ${newV.plateNumber} ditambahkan.`);
  };

  const handleUpdateVehicle = (v: FleetVehicle) => {
    setState((prev) => ({
      ...prev,
      fleetVehicles: (prev.fleetVehicles ?? []).map((x) => (x.id === v.id ? v : x)),
      auditLogs: appendAudit(prev, 'Armada & BBM', 'Ubah Kendaraan', `${v.plateNumber} · ${v.name}`),
    }));
    showToast(`Kendaraan ${v.plateNumber} diperbarui.`);
  };

  const handleDeleteVehicle = (id: string) => {
    setState((prev) => ({
      ...prev,
      fleetVehicles: (prev.fleetVehicles ?? []).filter((x) => x.id !== id),
      fleetLogs: (prev.fleetLogs ?? []).filter((l) => l.vehicleId !== id),
      auditLogs: appendAudit(prev, 'Armada & BBM', 'Hapus Kendaraan', id),
    }));
    showToast('Kendaraan dihapus.');
  };

  const handleAddFleetLog = (log: Omit<FleetFuelLog, 'id' | 'createdAt'>) => {
    const newLog: FleetFuelLog = {
      ...log,
      id: `flog-${Date.now()}`,
      createdAt: new Date().toISOString(),
    };
    setState((prev) => ({
      ...prev,
      fleetLogs: [newLog, ...(prev.fleetLogs ?? [])],
      fleetVehicles: (prev.fleetVehicles ?? []).map((v) =>
        v.id === newLog.vehicleId
          ? { ...v, odometerKm: Math.max(v.odometerKm, newLog.odometerEnd) }
          : v,
      ),
      auditLogs: appendAudit(prev, 'Armada & BBM', 'Catat Log BBM', `${newLog.driverName} · ${newLog.fuelLiters}L`),
    }));
    showToast('Log pemakaian & BBM dicatat.');
  };

  const handleDeleteFleetLog = (id: string) => {
    setState((prev) => ({
      ...prev,
      fleetLogs: (prev.fleetLogs ?? []).filter((l) => l.id !== id),
      auditLogs: appendAudit(prev, 'Armada & BBM', 'Hapus Log BBM', id),
    }));
    showToast('Log BBM dihapus.');
  };

  // 2. Aset Infrastruktur (POP / ODC / ODP / Tower)
  const handleAddInfraNode = (node: Omit<NetworkInfraNode, 'id' | 'createdAt'>) => {
    const newNode: NetworkInfraNode = {
      ...node,
      id: `node-${Date.now()}`,
      createdAt: new Date().toISOString(),
    };
    setState((prev) => ({
      ...prev,
      networkNodes: [newNode, ...(prev.networkNodes ?? [])],
      auditLogs: appendAudit(prev, 'Infrastruktur', 'Tambah Node Jaringan', `${newNode.code} · ${newNode.name}`),
    }));
    showToast(`Node ${newNode.code} ditambahkan.`);
  };

  const handleUpdateInfraNode = (node: NetworkInfraNode) => {
    setState((prev) => ({
      ...prev,
      networkNodes: (prev.networkNodes ?? []).map((x) => (x.id === node.id ? node : x)),
      auditLogs: appendAudit(prev, 'Infrastruktur', 'Ubah Node Jaringan', `${node.code} · ${node.name}`),
    }));
    showToast(`Node ${node.code} diperbarui.`);
  };

  const handleDeleteInfraNode = (id: string) => {
    setState((prev) => ({
      ...prev,
      networkNodes: (prev.networkNodes ?? []).filter((x) => x.id !== id),
      auditLogs: appendAudit(prev, 'Infrastruktur', 'Hapus Node Jaringan', id),
    }));
    showToast('Node jaringan dihapus.');
  };

  // 3. IPAM & VLAN
  const handleAddSubnet = (s: Omit<IpSubnet, 'id' | 'createdAt'>) => {
    const newS: IpSubnet = {
      ...s,
      id: `sub-${Date.now()}`,
      createdAt: new Date().toISOString(),
    };
    setState((prev) => ({
      ...prev,
      ipSubnets: [newS, ...(prev.ipSubnets ?? [])],
      auditLogs: appendAudit(prev, 'IPAM', 'Tambah Subnet', `${newS.cidr} · ${newS.name}`),
    }));
    showToast(`Subnet ${newS.cidr} ditambahkan.`);
  };

  const handleUpdateSubnet = (s: IpSubnet) => {
    setState((prev) => ({
      ...prev,
      ipSubnets: (prev.ipSubnets ?? []).map((x) => (x.id === s.id ? s : x)),
      auditLogs: appendAudit(prev, 'IPAM', 'Ubah Subnet', `${s.cidr} · ${s.name}`),
    }));
    showToast(`Subnet ${s.cidr} diperbarui.`);
  };

  const handleDeleteSubnet = (id: string) => {
    setState((prev) => ({
      ...prev,
      ipSubnets: (prev.ipSubnets ?? []).filter((x) => x.id !== id),
      ipAllocations: (prev.ipAllocations ?? []).filter((a) => a.subnetId !== id),
      auditLogs: appendAudit(prev, 'IPAM', 'Hapus Subnet', id),
    }));
    showToast('Subnet & alokasi terkait dihapus.');
  };

  const handleAddIpAllocation = (a: Omit<IpAllocation, 'id' | 'createdAt'>) => {
    const newA: IpAllocation = {
      ...a,
      id: `ip-${Date.now()}`,
      createdAt: new Date().toISOString(),
    };
    setState((prev) => ({
      ...prev,
      ipAllocations: [newA, ...(prev.ipAllocations ?? [])],
      auditLogs: appendAudit(prev, 'IPAM', 'Alokasi IP', `${newA.ipAddress} → ${newA.assignedTo}`),
    }));
    showToast(`IP ${newA.ipAddress} dialokasikan.`);
  };

  const handleUpdateIpAllocation = (a: IpAllocation) => {
    setState((prev) => ({
      ...prev,
      ipAllocations: (prev.ipAllocations ?? []).map((x) => (x.id === a.id ? a : x)),
      auditLogs: appendAudit(prev, 'IPAM', 'Ubah Alokasi IP', `${a.ipAddress} → ${a.assignedTo}`),
    }));
    showToast(`Alokasi IP ${a.ipAddress} diperbarui.`);
  };

  const handleDeleteIpAllocation = (id: string) => {
    setState((prev) => ({
      ...prev,
      ipAllocations: (prev.ipAllocations ?? []).filter((x) => x.id !== id),
      auditLogs: appendAudit(prev, 'IPAM', 'Hapus Alokasi IP', id),
    }));
    showToast('Alokasi IP dihapus.');
  };

  // 4. RMA & Garansi Vendor (with cross-module SN & CMDB asset sync)
  const syncRmaAcrossModules = (
    prev: typeof state,
    claim: RmaClaim,
  ): {
    toolsMaterialsCatalog: typeof prev.toolsMaterialsCatalog;
    customerAssets: typeof prev.customerAssets;
    syncedCount: number;
  } => {
    const snKey = (claim.serialNumber || '').trim().toUpperCase();
    const loanerKey = (claim.loanerSerialNumber || '').trim().toUpperCase();
    const replacementSn = (claim.replacementSerialNumber || '').trim();
    const replacementKey = replacementSn.toUpperCase();
    const todayStr = new Date().toISOString().slice(0, 10);
    let syncedCount = 0;

    const targetUnitStatus: 'Servis' | 'Tersedia' | 'Rusak' =
      claim.status === 'Menunggu Kirim' || claim.status === 'Diproses Vendor'
        ? 'Servis'
        : claim.status === 'Diperbaiki / Selesai'
          ? 'Tersedia'
          : 'Rusak';

    const targetLoanerStatus: 'Dipinjam' | 'Tersedia' =
      claim.status === 'Menunggu Kirim' || claim.status === 'Diproses Vendor'
        ? 'Dipinjam'
        : 'Tersedia';

    const nextCatalog = prev.toolsMaterialsCatalog.map((item) => {
      if (!item.serialUnits || item.serialUnits.length === 0) return item;
      let changed = false;
      const nextUnits = item.serialUnits.map((u) => {
        const uk = u.serialNumber.trim().toUpperCase();
        if (snKey && uk === snKey && u.status !== targetUnitStatus) {
          changed = true;
          syncedCount += 1;
          return {
            ...u,
            status: targetUnitStatus,
            note: `Sinkron ${claim.rmaNumber} (${claim.status})`,
          };
        }
        if (loanerKey && uk === loanerKey && u.status !== targetLoanerStatus) {
          changed = true;
          syncedCount += 1;
          return {
            ...u,
            status: targetLoanerStatus,
            note: `Unit pinjaman ${claim.rmaNumber} (${claim.status})`,
          };
        }
        return u;
      });

      // When replaced, register replacement SN into the same catalog item if not already present
      if (
        claim.status === 'Diganti / Selesai' &&
        replacementSn &&
        snKey &&
        item.serialUnits.some((u) => u.serialNumber.trim().toUpperCase() === snKey) &&
        !nextUnits.some((u) => u.serialNumber.trim().toUpperCase() === replacementKey)
      ) {
        changed = true;
        syncedCount += 1;
        nextUnits.push({
          id: `sn-rma-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          serialNumber: replacementSn,
          status: claim.source === 'Pelanggan (CMDB)' ? 'Terpakai' : 'Tersedia',
          warehouseId: item.warehouseId,
          receivedAt: new Date().toISOString(),
          note: `Pengganti RMA ${claim.rmaNumber} (eks ${claim.serialNumber})`,
        });
      }

      return changed ? { ...item, serialUnits: nextUnits } : item;
    });

    const nextCustomerAssets = (prev.customerAssets ?? []).map((asset) => {
      const ak = (asset.serialNumber || '').trim().toUpperCase();
      if (!snKey || ak !== snKey) return asset;

      const nextAssetStatus =
        claim.status === 'Menunggu Kirim' || claim.status === 'Diproses Vendor'
          ? ('Perlu Servis' as const)
          : claim.status === 'Diperbaiki / Selesai' || claim.status === 'Diganti / Selesai'
            ? ('Terpasang' as const)
            : ('Rusak' as const);
      const nextSn =
        claim.status === 'Diganti / Selesai' && replacementSn
          ? replacementSn
          : asset.serialNumber;

      if (asset.status === nextAssetStatus && asset.serialNumber === nextSn) return asset;
      syncedCount += 1;
      return {
        ...asset,
        serialNumber: nextSn,
        status: nextAssetStatus,
        updatedAt: new Date().toISOString(),
        history: [
          ...(asset.history ?? []),
          {
            id: `hist-rma-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
            date: claim.completedDate || todayStr,
            action:
              claim.status === 'Diganti / Selesai'
                ? 'Penggantian Unit (RMA)'
                : 'Perbaikan / Konfigurasi',
            note: `${claim.rmaNumber}: ${claim.status}${replacementSn ? ` · SN baru: ${replacementSn}` : ''}`,
          },
        ],
      };
    });

    return {
      toolsMaterialsCatalog: nextCatalog,
      customerAssets: nextCustomerAssets,
      syncedCount,
    };
  };

  const handleAddRma = (c: Omit<RmaClaim, 'id' | 'rmaNumber' | 'createdAt'>) => {
    const now = new Date();
    const ym = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}`;
    const seq = String((state.rmaClaims ?? []).length + 1).padStart(3, '0');
    const newClaim: RmaClaim = {
      ...c,
      id: `rma-${Date.now()}`,
      rmaNumber: `RMA-${ym}-${seq}`,
      createdAt: now.toISOString(),
    };
    let synced = 0;
    setState((prev) => {
      const res = syncRmaAcrossModules(prev, newClaim);
      synced = res.syncedCount;
      return {
        ...prev,
        toolsMaterialsCatalog: res.toolsMaterialsCatalog,
        customerAssets: res.customerAssets,
        rmaClaims: [newClaim, ...(prev.rmaClaims ?? [])],
        auditLogs: appendAudit(
          prev,
          'RMA & Garansi',
          'Ajukan RMA',
          `${newClaim.rmaNumber} · ${newClaim.deviceName}${synced > 0 ? ` (sinkron ${synced} SN/aset)` : ''}`,
        ),
      };
    });
    showToast(
      synced > 0
        ? `Klaim ${newClaim.rmaNumber} dibuat & ${synced} SN/aset otomatis disinkronkan.`
        : `Klaim ${newClaim.rmaNumber} dibuat.`,
    );
  };

  const handleUpdateRma = (c: RmaClaim) => {
    let synced = 0;
    setState((prev) => {
      const res = syncRmaAcrossModules(prev, c);
      synced = res.syncedCount;
      return {
        ...prev,
        toolsMaterialsCatalog: res.toolsMaterialsCatalog,
        customerAssets: res.customerAssets,
        rmaClaims: (prev.rmaClaims ?? []).map((x) => (x.id === c.id ? c : x)),
        auditLogs: appendAudit(
          prev,
          'RMA & Garansi',
          'Ubah Klaim RMA',
          `${c.rmaNumber} · ${c.status}${synced > 0 ? ` (sinkron ${synced} SN/aset)` : ''}`,
        ),
      };
    });
    showToast(
      synced > 0
        ? `Klaim ${c.rmaNumber} diperbarui & ${synced} SN/aset otomatis disinkronkan.`
        : `Klaim ${c.rmaNumber} diperbarui.`,
    );
  };

  const handleDeleteRma = (id: string) => {
    setState((prev) => ({
      ...prev,
      rmaClaims: (prev.rmaClaims ?? []).filter((x) => x.id !== id),
      auditLogs: appendAudit(prev, 'RMA & Garansi', 'Hapus Klaim RMA', id),
    }));
    showToast('Klaim RMA dihapus.');
  };

  // 5. Kas Operasional
  const handleAddCashTx = (tx: Omit<CashTransaction, 'id' | 'createdAt'>) => {
    const newTx: CashTransaction = {
      ...tx,
      id: `cash-${Date.now()}`,
      createdAt: new Date().toISOString(),
    };
    setState((prev) => ({
      ...prev,
      cashTransactions: [newTx, ...(prev.cashTransactions ?? [])],
      auditLogs: appendAudit(prev, 'Kas Operasional', `Kas ${newTx.type}`, `${newTx.category} · ${newTx.description}`),
    }));
    showToast(`Transaksi kas ${newTx.type.toLowerCase()} dicatat.`);
  };

  const handleDeleteCashTx = (id: string) => {
    setState((prev) => ({
      ...prev,
      cashTransactions: (prev.cashTransactions ?? []).filter((x) => x.id !== id),
      auditLogs: appendAudit(prev, 'Kas Operasional', 'Hapus Transaksi Kas', id),
    }));
    showToast('Transaksi kas dihapus.');
  };

  // 6. Vendor & Sewa Link Upstream
  const handleAddUpstreamVendor = (v: Omit<UpstreamVendor, 'id' | 'createdAt'>) => {
    const newV: UpstreamVendor = {
      ...v,
      id: `up-${Date.now()}`,
      createdAt: new Date().toISOString(),
    };
    setState((prev) => ({
      ...prev,
      upstreamVendors: [newV, ...(prev.upstreamVendors ?? [])],
      auditLogs: appendAudit(prev, 'Vendor Upstream', 'Tambah Vendor Upstream', `${newV.name} · ${newV.capacity}`),
    }));
    showToast(`Vendor ${newV.name} ditambahkan.`);
  };

  const handleUpdateUpstreamVendor = (v: UpstreamVendor) => {
    setState((prev) => ({
      ...prev,
      upstreamVendors: (prev.upstreamVendors ?? []).map((x) => (x.id === v.id ? v : x)),
      auditLogs: appendAudit(prev, 'Vendor Upstream', 'Ubah Vendor Upstream', `${v.name} · ${v.capacity}`),
    }));
    showToast(`Vendor ${v.name} diperbarui.`);
  };

  const handleDeleteUpstreamVendor = (id: string) => {
    setState((prev) => ({
      ...prev,
      upstreamVendors: (prev.upstreamVendors ?? []).filter((x) => x.id !== id),
      upstreamOutages: (prev.upstreamOutages ?? []).filter((o) => o.vendorId !== id),
      auditLogs: appendAudit(prev, 'Vendor Upstream', 'Hapus Vendor Upstream', id),
    }));
    showToast('Vendor upstream dihapus.');
  };

  const handleAddUpstreamOutage = (o: Omit<UpstreamOutage, 'id' | 'createdAt'>) => {
    const newO: UpstreamOutage = {
      ...o,
      id: `out-${Date.now()}`,
      createdAt: new Date().toISOString(),
    };
    setState((prev) => ({
      ...prev,
      upstreamOutages: [newO, ...(prev.upstreamOutages ?? [])],
      auditLogs: appendAudit(prev, 'Vendor Upstream', 'Catat Gangguan Upstream', `${newO.durationMinutes} mnt · ${newO.impact}`),
    }));
    showToast('Log gangguan upstream dicatat.');
  };

  const handleDeleteUpstreamOutage = (id: string) => {
    setState((prev) => ({
      ...prev,
      upstreamOutages: (prev.upstreamOutages ?? []).filter((x) => x.id !== id),
      auditLogs: appendAudit(prev, 'Vendor Upstream', 'Hapus Log Gangguan', id),
    }));
    showToast('Log gangguan dihapus.');
  };

  // 7. K3 & Izin Kerja (HSE)
  const handleAddHsePermit = (
    p: Omit<HseWorkPermit, 'id' | 'permitNumber' | 'createdAt'>,
  ) => {
    const now = new Date();
    const ym = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}`;
    const seq = String((state.hsePermits ?? []).length + 1).padStart(3, '0');
    const newP: HseWorkPermit = {
      ...p,
      id: `ptw-${Date.now()}`,
      permitNumber: `PTW-${ym}-${seq}`,
      createdAt: now.toISOString(),
    };
    setState((prev) => ({
      ...prev,
      hsePermits: [newP, ...(prev.hsePermits ?? [])],
      auditLogs: appendAudit(prev, 'K3 & HSE', 'Ajukan Izin Kerja', `${newP.permitNumber} · ${newP.title}`),
    }));
    showToast(`Izin kerja ${newP.permitNumber} diajukan.`);
  };

  const handleUpdateHsePermitStatus = (id: string, status: HsePermitStatus) => {
    setState((prev) => ({
      ...prev,
      hsePermits: (prev.hsePermits ?? []).map((p) => (p.id === id ? { ...p, status } : p)),
      auditLogs: appendAudit(prev, 'K3 & HSE', 'Status Izin Kerja', `${id} → ${status}`),
    }));
    showToast(`Status izin kerja diubah menjadi ${status}.`);
  };

  const handleDeleteHsePermit = (id: string) => {
    setState((prev) => ({
      ...prev,
      hsePermits: (prev.hsePermits ?? []).filter((p) => p.id !== id),
      auditLogs: appendAudit(prev, 'K3 & HSE', 'Hapus Izin Kerja', id),
    }));
    showToast('Izin kerja dihapus.');
  };

  const handleAddHseIncident = (inc: Omit<HseIncident, 'id' | 'createdAt'>) => {
    const newI: HseIncident = {
      ...inc,
      id: `hsei-${Date.now()}`,
      createdAt: new Date().toISOString(),
    };
    setState((prev) => ({
      ...prev,
      hseIncidents: [newI, ...(prev.hseIncidents ?? [])],
      auditLogs: appendAudit(prev, 'K3 & HSE', 'Laporan Insiden K3', `${newI.severity} · ${newI.location}`),
    }));
    showToast('Laporan insiden K3 dicatat.');
  };

  const handleUpdateHseIncidentStatus = (
    id: string,
    status: HseIncident['status'],
  ) => {
    setState((prev) => ({
      ...prev,
      hseIncidents: (prev.hseIncidents ?? []).map((i) => (i.id === id ? { ...i, status } : i)),
      auditLogs: appendAudit(prev, 'K3 & HSE', 'Status Insiden K3', `${id} → ${status}`),
    }));
    showToast(`Status insiden diperbarui: ${status}.`);
  };

  const handleDeleteHseIncident = (id: string) => {
    setState((prev) => ({
      ...prev,
      hseIncidents: (prev.hseIncidents ?? []).filter((i) => i.id !== id),
      auditLogs: appendAudit(prev, 'K3 & HSE', 'Hapus Insiden K3', id),
    }));
    showToast('Laporan insiden dihapus.');
  };

  // 8. Akuntansi (Double-Entry: COA & Jurnal Umum)
  const handleAddAccount = (acc: Omit<ChartOfAccount, 'id'>) => {
    const newAcc: ChartOfAccount = {
      ...acc,
      id: `acc-${acc.code}-${Date.now()}`,
    };
    setState((prev) => ({
      ...prev,
      accountingAccounts: [...resolveAccounts(prev.accountingAccounts), newAcc].sort((a, b) =>
        a.code.localeCompare(b.code),
      ),
      auditLogs: appendAudit(prev, 'Akuntansi', 'Tambah Akun COA', `${newAcc.code} · ${newAcc.name}`),
    }));
    showToast(`Akun ${newAcc.code} — ${newAcc.name} ditambahkan.`);
  };

  const handleUpdateAccount = (acc: ChartOfAccount) => {
    setState((prev) => ({
      ...prev,
      accountingAccounts: resolveAccounts(prev.accountingAccounts)
        .map((a) => (a.id === acc.id ? acc : a))
        .sort((a, b) => a.code.localeCompare(b.code)),
      auditLogs: appendAudit(prev, 'Akuntansi', 'Ubah Akun COA', `${acc.code} · ${acc.name}`),
    }));
    showToast(`Akun ${acc.code} diperbarui.`);
  };

  const handleDeleteAccount = (id: string) => {
    setState((prev) => {
      const target = resolveAccounts(prev.accountingAccounts).find((a) => a.id === id);
      if (!target || target.isSystem) return prev;
      return {
        ...prev,
        accountingAccounts: resolveAccounts(prev.accountingAccounts).filter((a) => a.id !== id),
        auditLogs: appendAudit(prev, 'Akuntansi', 'Hapus Akun COA', `${target.code} · ${target.name}`),
      };
    });
    showToast('Akun kustom dihapus.');
  };

  const handleAddJournal = (entry: Omit<JournalEntry, 'id' | 'createdAt' | 'updatedAt'>) => {
    if (isPeriodLocked(state.accountingClosedPeriods, entry.date)) {
      showToast(`Periode ${entry.date.slice(0, 7)} sudah ditutup / dikunci. Buka periode terlebih dahulu.`);
      return;
    }
    const newEntry: JournalEntry = {
      ...entry,
      id: `jrn-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      createdAt: new Date().toISOString(),
    };
    setState((prev) => ({
      ...prev,
      journalEntries: [newEntry, ...(prev.journalEntries ?? [])],
      auditLogs: appendAudit(prev, 'Akuntansi', 'Tambah Jurnal', `${newEntry.entryNumber} · ${newEntry.description}`),
    }));
    showToast(`Jurnal ${newEntry.entryNumber} disimpan.`);
  };

  const handleUpdateJournal = (entry: JournalEntry) => {
    if (isPeriodLocked(state.accountingClosedPeriods, entry.date)) {
      showToast(`Periode ${entry.date.slice(0, 7)} sudah ditutup / dikunci.`);
      return;
    }
    setState((prev) => {
      const existing = (prev.journalEntries ?? []).find((j) => j.id === entry.id);
      if (existing && isPeriodLocked(prev.accountingClosedPeriods, existing.date)) {
        return prev;
      }
      return {
        ...prev,
        journalEntries: (prev.journalEntries ?? []).map((j) => (j.id === entry.id ? entry : j)),
        auditLogs: appendAudit(prev, 'Akuntansi', 'Ubah Jurnal', `${entry.entryNumber} · ${entry.status}`),
      };
    });
    showToast(`Jurnal ${entry.entryNumber} diperbarui.`);
  };

  const handleDeleteJournal = (id: string) => {
    const existing = (state.journalEntries ?? []).find((j) => j.id === id);
    if (existing && isPeriodLocked(state.accountingClosedPeriods, existing.date)) {
      showToast(`Jurnal di periode ${existing.date.slice(0, 7)} tidak dapat dihapus karena periode sudah dikunci.`);
      return;
    }
    setState((prev) => {
      const target = (prev.journalEntries ?? []).find((j) => j.id === id);
      if (target && isPeriodLocked(prev.accountingClosedPeriods, target.date)) return prev;
      return {
        ...prev,
        journalEntries: (prev.journalEntries ?? []).filter((j) => j.id !== id),
        auditLogs: appendAudit(prev, 'Akuntansi', 'Hapus Jurnal', target?.entryNumber ?? id),
      };
    });
    showToast('Jurnal dihapus.');
  };

  const handleSyncJournals = (newEntries: JournalEntry[], summaryText: string) => {
    const allowed = newEntries.filter((e) => !isPeriodLocked(state.accountingClosedPeriods, e.date));
    if (allowed.length === 0) {
      showToast('Tidak ada jurnal baru yang dapat disinkronkan (mungkin periode sudah dikunci).');
      return;
    }
    setState((prev) => ({
      ...prev,
      journalEntries: [...allowed, ...(prev.journalEntries ?? [])],
      auditLogs: appendAudit(
        prev,
        'Akuntansi',
        'Sinkron Jurnal Otomatis',
        `${allowed.length} jurnal baru (${summaryText})`,
      ),
    }));
    showToast(`${allowed.length} jurnal berhasil disinkronkan.`);
  };

  const handleClosePeriod = (monthKey: string, note?: string, closedBy = 'Admin') => {
    if (!/^\d{4}-\d{2}$/.test(monthKey)) return;
    if (state.accountingClosedPeriods?.[monthKey]) {
      showToast(`Periode ${monthKey} sudah ditutup.`);
      return;
    }
    setState((prev) => {
      const accounts = resolveAccounts(prev.accountingAccounts);
      const entries = prev.journalEntries ?? [];
      const built = buildClosingJournalEntry(accounts, entries, monthKey, closedBy);
      const record: AccountingPeriodClose = {
        monthKey,
        closedAt: new Date().toISOString(),
        closedBy,
        closingJournalId: built.entry?.id,
        closingEntryNumber: built.entry?.entryNumber,
        totalRevenue: built.totalRevenue,
        totalExpense: built.totalExpense,
        netIncome: built.netIncome,
        note: note?.trim() || undefined,
      };
      return {
        ...prev,
        journalEntries: built.entry ? [built.entry, ...entries] : entries,
        accountingClosedPeriods: {
          ...(prev.accountingClosedPeriods ?? {}),
          [monthKey]: record,
        },
        auditLogs: appendAudit(
          prev,
          'Akuntansi',
          'Tutup Buku Periode',
          `${monthKey} · Laba/Rugi ${built.netIncome}${built.entry ? ` · ${built.entry.entryNumber}` : ''}`,
        ),
      };
    });
    showToast(`Periode ${monthKey} berhasil ditutup & dikunci.`);
  };

  const handleReopenPeriod = (monthKey: string) => {
    const existing = state.accountingClosedPeriods?.[monthKey];
    if (!existing) return;
    setState((prev) => {
      const nextClosed = { ...(prev.accountingClosedPeriods ?? {}) };
      const info = nextClosed[monthKey];
      delete nextClosed[monthKey];
      const nextEntries = info?.closingJournalId
        ? (prev.journalEntries ?? []).filter((j) => j.id !== info.closingJournalId)
        : prev.journalEntries ?? [];
      return {
        ...prev,
        journalEntries: nextEntries,
        accountingClosedPeriods: nextClosed,
        auditLogs: appendAudit(
          prev,
          'Akuntansi',
          'Buka Kembali Periode',
          `${monthKey}${info?.closingEntryNumber ? ` (hapus jurnal penutup ${info.closingEntryNumber})` : ''}`,
        ),
      };
    });
    showToast(`Periode ${monthKey} dibuka kembali.`);
  };

  const handleImportBankStatements = (rows: BankStatementLine[]) => {
    if (rows.length === 0) return;
    setState((prev) => ({
      ...prev,
      accountingBankStatements: [...rows, ...(prev.accountingBankStatements ?? [])],
      auditLogs: appendAudit(
        prev,
        'Akuntansi',
        'Impor Mutasi Bank',
        `${rows.length} baris mutasi (${rows[0].bankAccountCode})`,
      ),
    }));
    showToast(`${rows.length} baris mutasi bank diimpor.`);
  };

  const handleReplaceBankStatements = (rows: BankStatementLine[], summary: string) => {
    setState((prev) => ({
      ...prev,
      accountingBankStatements: rows,
      auditLogs: appendAudit(prev, 'Akuntansi', 'Rekonsiliasi Bank', summary),
    }));
    showToast(summary);
  };

  const handleDeleteBankStatement = (id: string) => {
    setState((prev) => ({
      ...prev,
      accountingBankStatements: (prev.accountingBankStatements ?? []).filter((r) => r.id !== id),
      auditLogs: appendAudit(prev, 'Akuntansi', 'Hapus Mutasi Bank', id),
    }));
    showToast('Baris mutasi bank dihapus.');
  };

  const handleSaveMonthBudget = (monthKey: string, values: Record<string, number>) => {
    if (!/^\d{4}-\d{2}$/.test(monthKey)) return;
    setState((prev) => ({
      ...prev,
      accountingBudgets: {
        ...(prev.accountingBudgets ?? {}),
        [monthKey]: values,
      },
      auditLogs: appendAudit(
        prev,
        'Akuntansi',
        'Simpan Anggaran Bulanan',
        `${monthKey} (${Object.keys(values).length} akun)`,
      ),
    }));
    showToast(`Anggaran periode ${monthKey} disimpan.`);
  };

  return {
    handleAddVehicle,
    handleUpdateVehicle,
    handleDeleteVehicle,
    handleAddFleetLog,
    handleDeleteFleetLog,
    handleAddInfraNode,
    handleUpdateInfraNode,
    handleDeleteInfraNode,
    handleAddSubnet,
    handleUpdateSubnet,
    handleDeleteSubnet,
    handleAddIpAllocation,
    handleUpdateIpAllocation,
    handleDeleteIpAllocation,
    handleAddRma,
    handleUpdateRma,
    handleDeleteRma,
    handleAddCashTx,
    handleDeleteCashTx,
    handleAddUpstreamVendor,
    handleUpdateUpstreamVendor,
    handleDeleteUpstreamVendor,
    handleAddUpstreamOutage,
    handleDeleteUpstreamOutage,
    handleAddHsePermit,
    handleUpdateHsePermitStatus,
    handleDeleteHsePermit,
    handleAddHseIncident,
    handleUpdateHseIncidentStatus,
    handleDeleteHseIncident,
    handleAddAccount,
    handleUpdateAccount,
    handleDeleteAccount,
    handleAddJournal,
    handleUpdateJournal,
    handleDeleteJournal,
    handleSyncJournals,
    handleClosePeriod,
    handleReopenPeriod,
    handleImportBankStatements,
    handleReplaceBankStatements,
    handleDeleteBankStatement,
    handleSaveMonthBudget,
  };
}

export type IspOpsActions = ReturnType<typeof useIspOpsActions>;
