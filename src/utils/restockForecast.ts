import { StockMovement, ToolMaterialItem } from '../types';
import { getMinStockThreshold } from './toolUsage';

export type RestockUrgency = 'Kritis' | 'Segera PO' | 'Pantau' | 'Aman';

export interface RestockRecommendation {
  item: ToolMaterialItem;
  currentStock: number;
  minStock: number;
  totalOutInWindow: number;
  avgDailyOut: number;
  daysUntilStockout: number | null; // null if no outbound usage
  reorderPoint: number;
  recommendedOrderQty: number;
  estimatedOrderCost: number;
  urgency: RestockUrgency;
  reason: string;
}

export interface RestockForecastOptions {
  lookbackDays: number; // 0 = semua riwayat
  leadTimeDays: number;
  targetCoverDays: number;
}

function daysBetweenISO(startISO: string, endISO: string): number {
  const s = new Date(`${startISO}T00:00:00`).getTime();
  const e = new Date(`${endISO}T00:00:00`).getTime();
  if (!Number.isFinite(s) || !Number.isFinite(e)) return 1;
  return Math.max(1, Math.round((e - s) / 86_400_000) + 1);
}

function subtractDaysISO(baseISO: string, days: number): string {
  const d = new Date(`${baseISO}T00:00:00`);
  if (Number.isNaN(d.getTime())) return baseISO;
  d.setDate(d.getDate() - Math.max(0, days - 1));
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function computeRestockRecommendations(
  items: ToolMaterialItem[],
  movements: StockMovement[],
  options: RestockForecastOptions,
): {
  anchorDate: string;
  windowDays: number;
  rows: RestockRecommendation[];
} {
  const todayISO = new Date().toISOString().slice(0, 10);
  const outMovements = movements.filter(
    (m) => m.type === 'out' && m.qtyChange < 0 && /^\d{4}-\d{2}-\d{2}$/.test(m.date),
  );

  // Anchor to the latest movement date if it is newer than today (supports future-dated schedules)
  let anchorDate = todayISO;
  for (const m of outMovements) {
    if (m.date > anchorDate) anchorDate = m.date;
  }

  let windowStart = anchorDate;
  let effectiveWindowDays = Math.max(1, options.lookbackDays || 30);

  if (options.lookbackDays > 0) {
    windowStart = subtractDaysISO(anchorDate, options.lookbackDays);
    effectiveWindowDays = options.lookbackDays;
  } else if (outMovements.length > 0) {
    let earliest = outMovements[0].date;
    for (const m of outMovements) {
      if (m.date < earliest) earliest = m.date;
    }
    windowStart = earliest;
    effectiveWindowDays = Math.max(1, daysBetweenISO(earliest, anchorDate));
  }

  const outByItem = new Map<string, number>();
  for (const m of outMovements) {
    if (options.lookbackDays > 0 && (m.date < windowStart || m.date > anchorDate)) {
      continue;
    }
    const prev = outByItem.get(m.itemId) ?? 0;
    outByItem.set(m.itemId, prev + Math.abs(m.qtyChange));
  }

  const leadTime = Math.max(1, options.leadTimeDays);
  const targetCover = Math.max(leadTime, options.targetCoverDays);

  const rows: RestockRecommendation[] = items.map((item) => {
    const currentStock = Math.max(0, Number(item.stock) || 0);
    const minStock = getMinStockThreshold(item);
    const totalOutInWindow = Math.round((outByItem.get(item.id) ?? 0) * 100) / 100;
    const avgDailyOut = totalOutInWindow / effectiveWindowDays;
    const daysUntilStockout =
      avgDailyOut > 0 ? Math.round((currentStock / avgDailyOut) * 10) / 10 : null;

    // Reorder point = max(minStock, usage during lead time)
    const leadTimeDemand = avgDailyOut * leadTime;
    const reorderPoint = Math.ceil(Math.max(minStock, leadTimeDemand));

    // Target stock = max(minStock * 2, usage during targetCoverDays)
    const targetStock = Math.ceil(Math.max(minStock * 2, avgDailyOut * targetCover));

    let urgency: RestockUrgency = 'Aman';
    let reason = 'Stok masih mencukupi';

    if (currentStock <= 0) {
      urgency = 'Kritis';
      reason = 'Stok kosong (0)';
    } else if (daysUntilStockout !== null && daysUntilStockout <= leadTime) {
      urgency = 'Kritis';
      reason = `Diproyeksikan habis ±${Math.max(1, Math.round(daysUntilStockout))} hari (≤ lead time ${leadTime} hr)`;
    } else if (currentStock <= minStock) {
      urgency = 'Kritis';
      reason = `Di bawah stok minimum (${minStock} ${item.unit})`;
    } else if (
      (daysUntilStockout !== null && daysUntilStockout <= leadTime * 2) ||
      currentStock <= reorderPoint
    ) {
      urgency = 'Segera PO';
      reason =
        daysUntilStockout !== null
          ? `Perlu dipesan — estimasi cukup ±${Math.round(daysUntilStockout)} hari`
          : `Mendekati titik pesan ulang (${reorderPoint} ${item.unit})`;
    } else if (
      (daysUntilStockout !== null && daysUntilStockout <= targetCover) ||
      currentStock <= Math.ceil(minStock * 1.5)
    ) {
      urgency = 'Pantau';
      reason =
        daysUntilStockout !== null
          ? `Cukup ±${Math.round(daysUntilStockout)} hari ke depan`
          : 'Pantau ketersediaan stok';
    }

    const recommendedOrderQty =
      urgency === 'Aman'
        ? 0
        : Math.max(1, Math.ceil(targetStock - currentStock));
    const unitPrice = Math.max(0, Number(item.unitPrice) || 0);
    const estimatedOrderCost = Math.round(recommendedOrderQty * unitPrice);

    return {
      item,
      currentStock,
      minStock,
      totalOutInWindow,
      avgDailyOut,
      daysUntilStockout,
      reorderPoint,
      recommendedOrderQty,
      estimatedOrderCost,
      urgency,
      reason,
    };
  });

  const urgencyRank: Record<RestockUrgency, number> = {
    Kritis: 0,
    'Segera PO': 1,
    Pantau: 2,
    Aman: 3,
  };

  rows.sort((a, b) => {
    const r = urgencyRank[a.urgency] - urgencyRank[b.urgency];
    if (r !== 0) return r;
    const da = a.daysUntilStockout ?? 999999;
    const db = b.daysUntilStockout ?? 999999;
    if (da !== db) return da - db;
    return b.recommendedOrderQty - a.recommendedOrderQty;
  });

  return {
    anchorDate,
    windowDays: effectiveWindowDays,
    rows,
  };
}
