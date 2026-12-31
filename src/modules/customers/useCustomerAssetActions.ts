import { CustomerInstalledAsset } from '../../types';
import { ModuleActionDeps } from '../shared/types';

export function useCustomerAssetActions({
  setState,
  appendAudit,
  showToast,
}: Omit<ModuleActionDeps, 'state'>) {
  const handleAddCustomerAsset = (
    asset: Omit<CustomerInstalledAsset, 'id' | 'createdAt'>,
  ) => {
    const nowISO = new Date().toISOString();
    const newAsset: CustomerInstalledAsset = {
      ...asset,
      id: `cmdb-${Date.now()}`,
      createdAt: nowISO,
    };
    setState((prev) => ({
      ...prev,
      customerAssets: [newAsset, ...(prev.customerAssets ?? [])],
      auditLogs: appendAudit(
        prev,
        'Pelanggan',
        'Catat Perangkat Terpasang',
        `${newAsset.customerName} · ${newAsset.brandModel} (SN: ${newAsset.serialNumber})`,
      ),
    }));
    showToast(`Perangkat "${newAsset.brandModel}" dicatat.`);
  };

  const handleUpdateCustomerAsset = (asset: CustomerInstalledAsset) => {
    setState((prev) => ({
      ...prev,
      customerAssets: (prev.customerAssets ?? []).map((a) =>
        a.id === asset.id ? asset : a,
      ),
      auditLogs: appendAudit(
        prev,
        'Pelanggan',
        'Ubah Perangkat Terpasang',
        `${asset.customerName} · ${asset.brandModel} (SN: ${asset.serialNumber})`,
      ),
    }));
    showToast(`Perangkat "${asset.brandModel}" diperbarui.`);
  };

  const handleDeleteCustomerAsset = (assetId: string) => {
    setState((prev) => {
      const target = (prev.customerAssets ?? []).find((a) => a.id === assetId);
      return {
        ...prev,
        customerAssets: (prev.customerAssets ?? []).filter((a) => a.id !== assetId),
        auditLogs: appendAudit(
          prev,
          'Pelanggan',
          'Hapus Perangkat Terpasang',
          target
            ? `${target.customerName} · ${target.brandModel} (SN: ${target.serialNumber})`
            : assetId,
        ),
      };
    });
    showToast('Perangkat terpasang dihapus.');
  };

  return {
    handleAddCustomerAsset,
    handleUpdateCustomerAsset,
    handleDeleteCustomerAsset,
  };
}
