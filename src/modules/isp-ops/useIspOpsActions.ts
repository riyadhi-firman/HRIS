import {
  CashTransaction,
  FleetFuelLog,
  FleetVehicle,
  HseIncident,
  HsePermitStatus,
  HseWorkPermit,
  IpAllocation,
  IpSubnet,
  NetworkInfraNode,
  RmaClaim,
  UpstreamOutage,
  UpstreamVendor,
} from '../../types';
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

  // 4. RMA & Garansi Vendor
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
    setState((prev) => ({
      ...prev,
      rmaClaims: [newClaim, ...(prev.rmaClaims ?? [])],
      auditLogs: appendAudit(prev, 'RMA & Garansi', 'Ajukan RMA', `${newClaim.rmaNumber} · ${newClaim.deviceName}`),
    }));
    showToast(`Klaim ${newClaim.rmaNumber} dibuat.`);
  };

  const handleUpdateRma = (c: RmaClaim) => {
    setState((prev) => ({
      ...prev,
      rmaClaims: (prev.rmaClaims ?? []).map((x) => (x.id === c.id ? c : x)),
      auditLogs: appendAudit(prev, 'RMA & Garansi', 'Ubah Klaim RMA', `${c.rmaNumber} · ${c.status}`),
    }));
    showToast(`Klaim ${c.rmaNumber} diperbarui.`);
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
  };
}

export type IspOpsActions = ReturnType<typeof useIspOpsActions>;
