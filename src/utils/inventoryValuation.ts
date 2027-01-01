import { PurchaseOrder, StockMovement, ToolMaterialItem } from '../types';

export type ValuationMethod = 'static' | 'moving_avg' | 'fifo' | 'lifo';

export const VALUATION_METHOD_LABELS: Record<ValuationMethod, string> = {
  static: 'Harga Katalog (Statis)',
  moving_avg: 'Rata-rata Tertimbang (Moving Avg)',
  fifo: 'FIFO (Masuk Pertama Keluar Pertama)',
  lifo: 'LIFO (Masuk Terakhir Keluar Pertama)',
};

export interface CostLayer {
  date: string; // YYYY-MM-DD
  qty: number;
  unitCost: number;
  source: string;
}

/**
 * Builds chronological cost layers for an inventory item from received POs
 * (using partial GRN receipts when available, or full PO lines for legacy 'Diterima' POs)
 * and stock-in movements carrying unitCost metadata.
 */
export function buildItemCostLayers(
  item: ToolMaterialItem,
  purchaseOrders: PurchaseOrder[],
  stockMovements: StockMovement[] = [],
): CostLayer[] {
  const layers: CostLayer[] = [];
  const itemId = item.id;
  const itemCode = (item.code || '').trim().toUpperCase();
  const itemName = (item.name || '').trim().toLowerCase();

  for (const po of purchaseOrders) {
    if (po.status === 'Draft' || po.status === 'Dipesan' || po.status === 'Dibatalkan') continue;

    if (po.receipts && po.receipts.length > 0) {
      for (const rec of po.receipts) {
        for (const line of rec.lines) {
          const matches =
            (line.itemId && line.itemId === itemId) ||
            (line.itemName || '').trim().toLowerCase() === itemName;
          if (!matches) continue;
          const qty = Math.max(0, Number(line.qtyReceived) || 0);
          const unitCost = Math.max(0, Number(line.unitPrice) || 0);
          if (qty > 0 && unitCost > 0) {
            layers.push({
              date: rec.date || po.date,
              qty,
              unitCost,
              source: `${po.poNumber} / ${rec.grnNumber}`,
            });
          }
        }
      }
    } else if (po.status === 'Diterima') {
      for (const line of po.items) {
        const matches =
          (line.itemId && line.itemId === itemId) ||
          (itemCode && (line.itemCode || '').trim().toUpperCase() === itemCode) ||
          (line.itemName || '').trim().toLowerCase() === itemName;
        if (!matches) continue;
        const netQty = Math.max(
          0,
          (Number(line.receivedQty ?? line.qty) || 0) - (Number(line.returnedQty) || 0),
        );
        const unitCost = Math.max(0, Number(line.unitPrice) || 0);
        if (netQty > 0 && unitCost > 0) {
          layers.push({
            date: po.receivedAt ? po.receivedAt.slice(0, 10) : po.date,
            qty: netQty,
            unitCost,
            source: po.poNumber,
          });
        }
      }
    }

    // Deduct purchase returns from latest matching cost layers (simple reduction)
    if (po.returns && po.returns.length > 0 && !po.receipts?.length) {
      // handled above when !po.receipts
    } else if (po.returns && po.returns.length > 0) {
      for (const ret of po.returns) {
        for (const rl of ret.lines) {
          const matches =
            (rl.itemId && rl.itemId === itemId) ||
            (rl.itemName || '').trim().toLowerCase() === itemName;
          if (!matches) continue;
          let remain = Math.max(0, Number(rl.qtyReturned) || 0);
          for (let i = layers.length - 1; i >= 0 && remain > 0; i -= 1) {
            if (!layers[i].source.startsWith(po.poNumber)) continue;
            const take = Math.min(layers[i].qty, remain);
            layers[i].qty -= take;
            remain -= take;
          }
        }
      }
    }
  }

  // Include explicit stock-in movements with unitCost (not already from PO)
  for (const m of stockMovements) {
    if (m.itemId !== itemId || m.type !== 'in' || !m.unitCost || m.unitCost <= 0) continue;
    if (m.source.startsWith('PO ') || m.source.startsWith('GRN ')) continue;
    layers.push({
      date: m.date,
      qty: Math.max(0, Number(m.qtyChange) || 0),
      unitCost: Math.max(0, Number(m.unitCost) || 0),
      source: m.source,
    });
  }

  return layers
    .filter((l) => l.qty > 0 && l.unitCost > 0)
    .sort((a, b) => a.date.localeCompare(b.date));
}

export function getMovingAverageUnitCost(
  item: ToolMaterialItem | undefined,
  purchaseOrders: PurchaseOrder[],
  stockMovements: StockMovement[] = [],
): number {
  if (!item) return 0;
  const fallback = Math.max(0, Number(item.unitPrice) || 0);
  const layers = buildItemCostLayers(item, purchaseOrders, stockMovements);
  if (layers.length === 0) return fallback;
  const totalQty = layers.reduce((s, l) => s + l.qty, 0);
  const totalVal = layers.reduce((s, l) => s + l.qty * l.unitCost, 0);
  return totalQty > 0 ? Math.round(totalVal / totalQty) : fallback;
}

/**
 * Computes unit cost & total cost for consuming `qty` units using FIFO, LIFO, Moving Average, or Static.
 * For FIFO/LIFO, pass a mutable queue (`layerPool`) so consecutive lines in a report consume layers sequentially.
 */
export function consumeFromCostPool(
  qty: number,
  method: ValuationMethod,
  fallbackUnitPrice: number,
  movingAvgUnitPrice: number,
  layerPool: CostLayer[],
): { unitCost: number; totalCost: number } {
  const safeQty = Math.max(0, Number(qty) || 0);
  if (safeQty <= 0) return { unitCost: 0, totalCost: 0 };

  if (method === 'static') {
    const u = Math.max(0, fallbackUnitPrice);
    return { unitCost: u, totalCost: Math.round(safeQty * u) };
  }

  if (method === 'moving_avg') {
    const u = movingAvgUnitPrice > 0 ? movingAvgUnitPrice : Math.max(0, fallbackUnitPrice);
    return { unitCost: u, totalCost: Math.round(safeQty * u) };
  }

  // FIFO or LIFO layer consumption
  let remaining = safeQty;
  let totalCost = 0;

  while (remaining > 0 && layerPool.length > 0) {
    const idx = method === 'fifo' ? 0 : layerPool.length - 1;
    const layer = layerPool[idx];
    const take = Math.min(layer.qty, remaining);
    totalCost += take * layer.unitCost;
    layer.qty = Math.round((layer.qty - take) * 10000) / 10000;
    remaining = Math.round((remaining - take) * 10000) / 10000;
    if (layer.qty <= 0) {
      layerPool.splice(idx, 1);
    }
  }

  // If usage exceeds tracked PO layers, value remainder using moving avg or static fallback
  if (remaining > 0) {
    const remUnit = movingAvgUnitPrice > 0 ? movingAvgUnitPrice : Math.max(0, fallbackUnitPrice);
    totalCost += remaining * remUnit;
  }

  const roundedTotal = Math.round(totalCost);
  const effUnitCost = safeQty > 0 ? Math.round(roundedTotal / safeQty) : 0;
  return { unitCost: effUnitCost, totalCost: roundedTotal };
}

export function computeEndingInventoryValue(
  item: ToolMaterialItem,
  method: ValuationMethod,
  purchaseOrders: PurchaseOrder[],
  stockMovements: StockMovement[] = [],
): number {
  const stock = Math.max(0, Number(item.stock) || 0);
  if (stock <= 0) return 0;
  const fallback = Math.max(0, Number(item.unitPrice) || 0);
  if (method === 'static') return Math.round(stock * fallback);
  const avg = getMovingAverageUnitCost(item, purchaseOrders, stockMovements);
  if (method === 'moving_avg') return Math.round(stock * avg);

  const layers = buildItemCostLayers(item, purchaseOrders, stockMovements).map((l) => ({ ...l }));
  // Value remaining ending stock: for FIFO, ending stock comes from NEWEST layers; for LIFO, from OLDEST layers
  const ordered = method === 'fifo' ? [...layers].reverse() : [...layers];
  let remaining = stock;
  let value = 0;
  for (const layer of ordered) {
    if (remaining <= 0) break;
    const take = Math.min(layer.qty, remaining);
    value += take * layer.unitCost;
    remaining -= take;
  }
  if (remaining > 0) value += remaining * avg;
  return Math.round(value);
}
