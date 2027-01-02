import React, { lazy } from 'react';
import { AppState, NavPage } from '../../types';
import { CanDoFn, GuardActionFn } from '../shared/types';
import { IspOpsActions } from './useIspOpsActions';

const FleetVehiclesView = lazy(() =>
  import('../../components/FleetVehiclesView').then((m) => ({ default: m.FleetVehiclesView })),
);
const NetworkInfraView = lazy(() =>
  import('../../components/NetworkInfraView').then((m) => ({ default: m.NetworkInfraView })),
);
const IpamView = lazy(() =>
  import('../../components/IpamView').then((m) => ({ default: m.IpamView })),
);
const RmaWarrantyView = lazy(() =>
  import('../../components/RmaWarrantyView').then((m) => ({ default: m.RmaWarrantyView })),
);
const CashflowView = lazy(() =>
  import('../../components/CashflowView').then((m) => ({ default: m.CashflowView })),
);
const AccountingView = lazy(() =>
  import('../../components/AccountingView').then((m) => ({ default: m.AccountingView })),
);
const UpstreamVendorsView = lazy(() =>
  import('../../components/UpstreamVendorsView').then((m) => ({ default: m.UpstreamVendorsView })),
);
const HsePermitView = lazy(() =>
  import('../../components/HsePermitView').then((m) => ({ default: m.HsePermitView })),
);

interface IspOpsModulePagesProps {
  activePage: NavPage;
  state: AppState;
  actorName: string;
  actions: IspOpsActions;
  canDo: CanDoFn;
  guardAction: GuardActionFn;
}

export const IspOpsModulePages: React.FC<IspOpsModulePagesProps> = ({
  activePage,
  state,
  actorName,
  actions,
  canDo,
  guardAction,
}) => {
  switch (activePage) {
    case 'armada':
      return (
        <FleetVehiclesView
          vehicles={state.fleetVehicles ?? []}
          logs={state.fleetLogs ?? []}
          employees={state.employees}
          divisions={state.divisions}
          onAddVehicle={guardAction('armada', 'create', actions.handleAddVehicle, 'menambah kendaraan')}
          onUpdateVehicle={guardAction('armada', 'edit', actions.handleUpdateVehicle, 'mengubah kendaraan')}
          onDeleteVehicle={guardAction('armada', 'delete', actions.handleDeleteVehicle, 'menghapus kendaraan')}
          onAddLog={guardAction('armada', 'create', actions.handleAddFleetLog, 'mencatat log BBM')}
          onDeleteLog={guardAction('armada', 'delete', actions.handleDeleteFleetLog, 'menghapus log BBM')}
          canCreate={canDo('armada', 'create')}
          canEdit={canDo('armada', 'edit')}
          canDelete={canDo('armada', 'delete')}
          canExport={canDo('armada', 'export')}
        />
      );
    case 'infrastruktur':
      return (
        <NetworkInfraView
          nodes={state.networkNodes ?? []}
          onAddNode={guardAction('infrastruktur', 'create', actions.handleAddInfraNode, 'menambah node jaringan')}
          onUpdateNode={guardAction('infrastruktur', 'edit', actions.handleUpdateInfraNode, 'mengubah node jaringan')}
          onDeleteNode={guardAction('infrastruktur', 'delete', actions.handleDeleteInfraNode, 'menghapus node jaringan')}
          canCreate={canDo('infrastruktur', 'create')}
          canEdit={canDo('infrastruktur', 'edit')}
          canDelete={canDo('infrastruktur', 'delete')}
          canExport={canDo('infrastruktur', 'export')}
        />
      );
    case 'ipam':
      return (
        <IpamView
          subnets={state.ipSubnets ?? []}
          allocations={state.ipAllocations ?? []}
          customersCatalog={state.customersCatalog}
          onAddSubnet={guardAction('ipam', 'create', actions.handleAddSubnet, 'menambah subnet IP')}
          onUpdateSubnet={guardAction('ipam', 'edit', actions.handleUpdateSubnet, 'mengubah subnet IP')}
          onDeleteSubnet={guardAction('ipam', 'delete', actions.handleDeleteSubnet, 'menghapus subnet IP')}
          onAddAllocation={guardAction('ipam', 'create', actions.handleAddIpAllocation, 'mengalokasikan IP')}
          onUpdateAllocation={guardAction('ipam', 'edit', actions.handleUpdateIpAllocation, 'mengubah alokasi IP')}
          onDeleteAllocation={guardAction('ipam', 'delete', actions.handleDeleteIpAllocation, 'menghapus alokasi IP')}
          canCreate={canDo('ipam', 'create')}
          canEdit={canDo('ipam', 'edit')}
          canDelete={canDo('ipam', 'delete')}
          canExport={canDo('ipam', 'export')}
        />
      );
    case 'rma':
      return (
        <RmaWarrantyView
          claims={state.rmaClaims ?? []}
          customersCatalog={state.customersCatalog}
          onAddClaim={guardAction('rma', 'create', actions.handleAddRma, 'mengajukan RMA')}
          onUpdateClaim={guardAction('rma', 'edit', actions.handleUpdateRma, 'mengubah klaim RMA')}
          onDeleteClaim={guardAction('rma', 'delete', actions.handleDeleteRma, 'menghapus klaim RMA')}
          canCreate={canDo('rma', 'create')}
          canEdit={canDo('rma', 'edit')}
          canDelete={canDo('rma', 'delete')}
          canExport={canDo('rma', 'export')}
        />
      );
    case 'kas':
      return (
        <CashflowView
          transactions={state.cashTransactions ?? []}
          actorName={actorName}
          onAddTx={guardAction('kas', 'create', actions.handleAddCashTx, 'mencatat transaksi kas')}
          onDeleteTx={guardAction('kas', 'delete', actions.handleDeleteCashTx, 'menghapus transaksi kas')}
          canCreate={canDo('kas', 'create')}
          canDelete={canDo('kas', 'delete')}
          canExport={canDo('kas', 'export')}
        />
      );
    case 'akuntansi':
      return (
        <AccountingView
          state={state}
          actorName={actorName}
          onAddAccount={guardAction('akuntansi', 'create', actions.handleAddAccount, 'menambah akun COA')}
          onUpdateAccount={guardAction('akuntansi', 'edit', actions.handleUpdateAccount, 'mengubah akun COA')}
          onDeleteAccount={guardAction('akuntansi', 'delete', actions.handleDeleteAccount, 'menghapus akun COA')}
          onAddJournal={guardAction('akuntansi', 'create', actions.handleAddJournal, 'menambah jurnal akuntansi')}
          onUpdateJournal={guardAction('akuntansi', 'edit', actions.handleUpdateJournal, 'mengubah jurnal akuntansi')}
          onDeleteJournal={guardAction('akuntansi', 'delete', actions.handleDeleteJournal, 'menghapus jurnal akuntansi')}
          onSyncJournals={guardAction('akuntansi', 'create', actions.handleSyncJournals, 'menyinkronkan jurnal otomatis')}
          onClosePeriod={guardAction('akuntansi', 'approve', actions.handleClosePeriod, 'menutup buku periode akuntansi')}
          onReopenPeriod={guardAction('akuntansi', 'approve', actions.handleReopenPeriod, 'membuka kembali periode akuntansi')}
          onImportBankStatements={guardAction('akuntansi', 'create', actions.handleImportBankStatements, 'mengimpor mutasi bank')}
          onReplaceBankStatements={guardAction('akuntansi', 'edit', actions.handleReplaceBankStatements, 'memperbarui rekonsiliasi bank')}
          onDeleteBankStatement={guardAction('akuntansi', 'delete', actions.handleDeleteBankStatement, 'menghapus baris mutasi bank')}
          onSaveMonthBudget={guardAction('akuntansi', 'edit', actions.handleSaveMonthBudget, 'menyimpan anggaran bulanan')}
          canCreate={canDo('akuntansi', 'create')}
          canEdit={canDo('akuntansi', 'edit')}
          canDelete={canDo('akuntansi', 'delete')}
          canApprove={canDo('akuntansi', 'approve')}
          canExport={canDo('akuntansi', 'export')}
        />
      );
    case 'upstream':
      return (
        <UpstreamVendorsView
          vendors={state.upstreamVendors ?? []}
          outages={state.upstreamOutages ?? []}
          onAddVendor={guardAction('upstream', 'create', actions.handleAddUpstreamVendor, 'menambah vendor upstream')}
          onUpdateVendor={guardAction('upstream', 'edit', actions.handleUpdateUpstreamVendor, 'mengubah vendor upstream')}
          onDeleteVendor={guardAction('upstream', 'delete', actions.handleDeleteUpstreamVendor, 'menghapus vendor upstream')}
          onAddOutage={guardAction('upstream', 'create', actions.handleAddUpstreamOutage, 'mencatat gangguan upstream')}
          onDeleteOutage={guardAction('upstream', 'delete', actions.handleDeleteUpstreamOutage, 'menghapus log gangguan')}
          canCreate={canDo('upstream', 'create')}
          canEdit={canDo('upstream', 'edit')}
          canDelete={canDo('upstream', 'delete')}
          canExport={canDo('upstream', 'export')}
        />
      );
    case 'k3':
      return (
        <HsePermitView
          permits={state.hsePermits ?? []}
          incidents={state.hseIncidents ?? []}
          divisions={state.divisions}
          actorName={actorName}
          onAddPermit={guardAction('k3', 'create', actions.handleAddHsePermit, 'mengajukan izin kerja K3')}
          onUpdatePermitStatus={guardAction('k3', 'approve', actions.handleUpdateHsePermitStatus, 'memproses izin kerja K3')}
          onDeletePermit={guardAction('k3', 'delete', actions.handleDeleteHsePermit, 'menghapus izin kerja K3')}
          onAddIncident={guardAction('k3', 'create', actions.handleAddHseIncident, 'melaporkan insiden K3')}
          onUpdateIncidentStatus={guardAction('k3', 'edit', actions.handleUpdateHseIncidentStatus, 'memperbarui status insiden K3')}
          onDeleteIncident={guardAction('k3', 'delete', actions.handleDeleteHseIncident, 'menghapus laporan insiden K3')}
          canCreate={canDo('k3', 'create')}
          canApprove={canDo('k3', 'approve')}
          canDelete={canDo('k3', 'delete')}
          canExport={canDo('k3', 'export')}
        />
      );
    default:
      return null;
  }
};
