import { ToolMaterialItem } from '../types';

export interface DepreciationResult {
  hasAccountingData: boolean;
  isDisposed: boolean;
  qtyBasis: number;
  unitCost: number;
  totalAcquisitionCost: number;
  residualTotal: number;
  usefulLifeMonths: number;
  elapsedMonths: number;
  remainingMonths: number;
  monthlyDepreciation: number;
  accumulatedDepreciation: number;
  bookValue: number;
  depreciatedPercent: number;
  status: 'Aktif' | 'Susut Penuh' | 'Dihapusbukukan' | 'Belum Diatur';
  disposalGainLoss?: number; // positive = laba, negative = rugi
}

function monthsBetweenISO(startISO: string, endISO: string): number {
  const s = /^(\d{4})-(\d{2})-(\d{2})$/.exec(startISO);
  const e = /^(\d{4})-(\d{2})-(\d{2})$/.exec(endISO);
  if (!s || !e) return 0;
  const startY = Number(s[1]);
  const startM = Number(s[2]);
  const startD = Number(s[3]);
  const endY = Number(e[1]);
  const endM = Number(e[2]);
  const endD = Number(e[3]);
  let diff = (endY - startY) * 12 + (endM - startM);
  if (endD < startD) diff -= 1;
  return Math.max(0, diff);
}

function getTodayISO(): string {
  const n = new Date();
  return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}-${String(n.getDate()).padStart(2, '0')}`;
}

/**
 * Straight-line (garis lurus) fixed asset depreciation calculator.
 */
export function computeAssetDepreciation(
  item: ToolMaterialItem,
  asOfDateISO?: string,
): DepreciationResult {
  const refDate = item.disposal?.date || asOfDateISO || getTodayISO();
  const unitCost = Math.max(
    0,
    Number(item.purchasePrice ?? item.unitPrice ?? 0) || 0,
  );
  const qtyBasis = item.disposal
    ? Math.max(1, item.stock || (item.serialUnits?.length ?? 1) || 1)
    : Math.max(1, item.stock || (item.serialUnits?.length ?? 0) || 1);
  const totalAcquisitionCost = Math.round(unitCost * qtyBasis);
  const usefulLifeMonths = Math.max(0, Math.floor(Number(item.usefulLifeMonths) || 0));
  const unitResidual = Math.max(0, Math.min(unitCost, Number(item.residualValue) || 0));
  const residualTotal = Math.round(unitResidual * qtyBasis);

  if (!item.purchaseDate || usefulLifeMonths <= 0 || unitCost <= 0) {
    return {
      hasAccountingData: false,
      isDisposed: Boolean(item.disposal),
      qtyBasis,
      unitCost,
      totalAcquisitionCost,
      residualTotal,
      usefulLifeMonths,
      elapsedMonths: 0,
      remainingMonths: usefulLifeMonths,
      monthlyDepreciation: 0,
      accumulatedDepreciation: 0,
      bookValue: totalAcquisitionCost,
      depreciatedPercent: 0,
      status: item.disposal ? 'Dihapusbukukan' : 'Belum Diatur',
      disposalGainLoss: item.disposal
        ? Math.round((Number(item.disposal.proceedsAmount) || 0) - totalAcquisitionCost)
        : undefined,
    };
  }

  const depreciableBase = Math.max(0, totalAcquisitionCost - residualTotal);
  const monthlyDepreciation = depreciableBase / usefulLifeMonths;
  const rawElapsed = monthsBetweenISO(item.purchaseDate, refDate);
  const elapsedMonths = Math.min(usefulLifeMonths, rawElapsed);
  const remainingMonths = Math.max(0, usefulLifeMonths - elapsedMonths);
  const accumulatedDepreciation = Math.min(
    depreciableBase,
    Math.round(monthlyDepreciation * elapsedMonths),
  );
  const bookValue = Math.max(
    residualTotal,
    Math.round(totalAcquisitionCost - accumulatedDepreciation),
  );
  const depreciatedPercent =
    depreciableBase > 0
      ? Math.min(100, Math.round((accumulatedDepreciation / depreciableBase) * 1000) / 10)
      : 100;

  if (item.disposal) {
    const bvAtDisposal =
      typeof item.disposal.bookValueAtDisposal === 'number'
        ? item.disposal.bookValueAtDisposal
        : bookValue;
    return {
      hasAccountingData: true,
      isDisposed: true,
      qtyBasis,
      unitCost,
      totalAcquisitionCost,
      residualTotal,
      usefulLifeMonths,
      elapsedMonths,
      remainingMonths,
      monthlyDepreciation: Math.round(monthlyDepreciation),
      accumulatedDepreciation,
      bookValue: 0,
      depreciatedPercent,
      status: 'Dihapusbukukan',
      disposalGainLoss: Math.round((Number(item.disposal.proceedsAmount) || 0) - bvAtDisposal),
    };
  }

  return {
    hasAccountingData: true,
    isDisposed: false,
    qtyBasis,
    unitCost,
    totalAcquisitionCost,
    residualTotal,
    usefulLifeMonths,
    elapsedMonths,
    remainingMonths,
    monthlyDepreciation: Math.round(monthlyDepreciation),
    accumulatedDepreciation,
    bookValue,
    depreciatedPercent,
    status: remainingMonths === 0 ? 'Susut Penuh' : 'Aktif',
  };
}

/**
 * Formats structured rack/bin location (Zone / Rack / Bin), falling back to legacy free-text `location`.
 */
export function formatStructuredLocation(item: Pick<ToolMaterialItem, 'rackZone' | 'rackCode' | 'binCode' | 'location'>): string {
  const parts = [item.rackZone?.trim(), item.rackCode?.trim(), item.binCode?.trim()].filter(Boolean);
  if (parts.length > 0) return parts.join(' / ');
  return item.location?.trim() || '';
}

export interface BatchExpirySummary {
  totalBatches: number;
  totalBatchQty: number;
  expiredCount: number;
  expiringSoonCount: number; // within 30 days
  nearestExpiryDate: string | null;
}

export function getDaysUntilISO(dateISO?: string, todayISO?: string): number | null {
  if (!dateISO || !/^\d{4}-\d{2}-\d{2}$/.test(dateISO)) return null;
  const base = todayISO && /^\d{4}-\d{2}-\d{2}$/.test(todayISO) ? todayISO : getTodayISO();
  const [by, bm, bd] = base.split('-').map(Number);
  const [ty, tm, td] = dateISO.split('-').map(Number);
  const baseMs = new Date(by, (bm || 1) - 1, bd || 1).getTime();
  const targetMs = new Date(ty, (tm || 1) - 1, td || 1).getTime();
  return Math.round((targetMs - baseMs) / (1000 * 60 * 60 * 24));
}

export function getBatchExpirySummary(
  item: ToolMaterialItem,
  todayISO?: string,
): BatchExpirySummary {
  const batches = (item.batches ?? []).filter((b) => (Number(b.qty) || 0) > 0);
  if (batches.length === 0) {
    return {
      totalBatches: 0,
      totalBatchQty: 0,
      expiredCount: 0,
      expiringSoonCount: 0,
      nearestExpiryDate: null,
    };
  }
  let expiredCount = 0;
  let expiringSoonCount = 0;
  let nearestExpiryDate: string | null = null;
  let totalBatchQty = 0;

  for (const b of batches) {
    totalBatchQty += Math.max(0, Number(b.qty) || 0);
    if (!b.expiryDate) continue;
    const days = getDaysUntilISO(b.expiryDate, todayISO);
    if (days !== null) {
      if (days < 0) expiredCount += 1;
      else if (days <= 30) expiringSoonCount += 1;
    }
    if (!nearestExpiryDate || b.expiryDate < nearestExpiryDate) {
      nearestExpiryDate = b.expiryDate;
    }
  }

  return {
    totalBatches: batches.length,
    totalBatchQty: Math.round(totalBatchQty * 100) / 100,
    expiredCount,
    expiringSoonCount,
    nearestExpiryDate,
  };
}
