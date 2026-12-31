import { StockMovement, ToolMaterialItem, WorkTaskStatus } from '../types';

export interface ParsedToolLine {
  raw: string;
  name: string;
  qty: number;
}

const ACTIVE_DEDUCT_STATUSES = new Set<WorkTaskStatus>([
  'Berjalan',
  'Menunggu Review',
  'Selesai',
]);

export function shouldDeductStock(status: WorkTaskStatus): boolean {
  return ACTIVE_DEDUCT_STATUSES.has(status);
}

/**
 * Splits a multiline toolsMaterials field into clean individual entries.
 */
export function splitToolLines(raw: string): string[] {
  return raw
    .split(/[\r\n,;]+/)
    .map((line) => line.trim())
    .filter(Boolean);
}

/**
 * Parses a single tool/material line such as:
 * - "Kabel NYM x10" -> { name: "Kabel NYM", qty: 10 }
 * - "Kabel NYM (10)" -> { name: "Kabel NYM", qty: 10 }
 * - "Kabel NYM" -> { name: "Kabel NYM", qty: 1 }
 */
export function parseToolLine(line: string): ParsedToolLine {
  const trimmed = line.trim();
  const suffixX = trimmed.match(/^(.+?)\s*[x×]\s*(\d+(?:\.\d+)?)\s*$/i);
  if (suffixX) {
    const qty = Math.max(1, Number(suffixX[2]) || 1);
    return { raw: trimmed, name: suffixX[1].trim(), qty };
  }
  const suffixParen = trimmed.match(/^(.+?)\s*\(\s*(\d+(?:\.\d+)?)(?:\s*[a-zA-Z]+)?\s*\)\s*$/);
  if (suffixParen) {
    const qty = Math.max(1, Number(suffixParen[2]) || 1);
    return { raw: trimmed, name: suffixParen[1].trim(), qty };
  }
  return { raw: trimmed, name: trimmed, qty: 1 };
}

export function formatToolLine(name: string, qty: number): string {
  const cleanName = name.trim();
  const cleanQty = Math.max(1, Math.round(qty * 100) / 100);
  if (cleanQty <= 1) return cleanName;
  return `${cleanName} x${cleanQty}`;
}

export function findToolLineQty(currentRaw: string, itemName: string): number | null {
  const target = itemName.trim().toLowerCase();
  const lines = splitToolLines(currentRaw);
  for (const line of lines) {
    const parsed = parseToolLine(line);
    if (parsed.name.trim().toLowerCase() === target) {
      return parsed.qty;
    }
  }
  return null;
}

export function toggleToolLine(currentRaw: string, itemName: string): string {
  const target = itemName.trim().toLowerCase();
  const lines = splitToolLines(currentRaw);
  const exists = lines.some((l) => parseToolLine(l).name.trim().toLowerCase() === target);
  const next = exists
    ? lines.filter((l) => parseToolLine(l).name.trim().toLowerCase() !== target)
    : [...lines, itemName.trim()];
  return next.join('\n');
}

export function setToolLineQty(
  currentRaw: string,
  itemName: string,
  qty: number,
): string {
  const target = itemName.trim().toLowerCase();
  const cleanQty = Math.max(1, Number(qty) || 1);
  const lines = splitToolLines(currentRaw);
  let replaced = false;
  const next = lines.map((line) => {
    const parsed = parseToolLine(line);
    if (parsed.name.trim().toLowerCase() === target) {
      replaced = true;
      return formatToolLine(itemName, cleanQty);
    }
    return line;
  });
  if (!replaced) {
    next.push(formatToolLine(itemName, cleanQty));
  }
  return next.join('\n');
}

export function ensureToolLineSelected(currentRaw: string, itemName: string): string {
  if (findToolLineQty(currentRaw, itemName) !== null) return currentRaw;
  const lines = splitToolLines(currentRaw);
  return [...lines, itemName.trim()].join('\n');
}

/**
 * Computes desired stock deduction map (catalogId -> qty) for a task.
 * Only deducts when task status is Berjalan, Menunggu Review, or Selesai.
 */
export function computeDesiredDeductions(
  toolsMaterials: string,
  status: WorkTaskStatus,
  catalog: ToolMaterialItem[],
): Record<string, number> {
  if (!shouldDeductStock(status) || catalog.length === 0) return {};
  const byName = new Map<string, ToolMaterialItem>();
  catalog.forEach((item) => {
    byName.set(item.name.trim().toLowerCase(), item);
  });

  const deductions: Record<string, number> = {};
  for (const line of splitToolLines(toolsMaterials)) {
    const parsed = parseToolLine(line);
    const match = byName.get(parsed.name.trim().toLowerCase());
    if (!match) continue;
    deductions[match.id] = (deductions[match.id] ?? 0) + parsed.qty;
  }
  return deductions;
}

/**
 * Applies the delta between previous deducted quantities and next deducted quantities
 * against the master catalog stock (never drops stock below 0).
 */
export function applyStockDelta(
  catalog: ToolMaterialItem[],
  prevDeducted: Record<string, number> | undefined,
  nextDeducted: Record<string, number>,
): ToolMaterialItem[] {
  return applyStockDeltaWithMovements(catalog, prevDeducted, nextDeducted).catalog;
}

export function applyStockDeltaWithMovements(
  catalog: ToolMaterialItem[],
  prevDeducted: Record<string, number> | undefined,
  nextDeducted: Record<string, number>,
  meta?: {
    date: string;
    taskId?: string;
    taskTitle?: string;
    sourceOut?: string;
    sourceIn?: string;
  },
): { catalog: ToolMaterialItem[]; movements: StockMovement[] } {
  const prev = prevDeducted ?? {};
  const touchedIds = new Set([...Object.keys(prev), ...Object.keys(nextDeducted)]);
  if (touchedIds.size === 0) return { catalog, movements: [] };

  const nowISO = new Date().toISOString();
  const movDate = meta?.date || nowISO.slice(0, 10);
  const movements: StockMovement[] = [];
  let seq = 0;

  const nextCatalog = catalog.map((item) => {
    if (!touchedIds.has(item.id)) return item;
    const prevQty = prev[item.id] ?? 0;
    const nextQty = nextDeducted[item.id] ?? 0;
    const delta = nextQty - prevQty; // positive = deduct more, negative = restore
    if (delta === 0) return item;
    const nextStock = Math.max(0, Math.round((item.stock - delta) * 100) / 100);
    const actualChange = Math.round((nextStock - item.stock) * 100) / 100;
    if (actualChange !== 0) {
      seq += 1;
      const isDeduct = actualChange < 0;
      movements.push({
        id: `mov-${Date.now()}-${seq}-${Math.random().toString(36).slice(2, 6)}`,
        itemId: item.id,
        itemName: item.name,
        itemCode: item.code,
        unit: item.unit,
        date: movDate,
        timestamp: nowISO,
        type: isDeduct ? 'out' : 'in',
        qtyChange: actualChange,
        stockAfter: nextStock,
        source: isDeduct
          ? (meta?.sourceOut ?? 'Pemakaian Pekerjaan')
          : (meta?.sourceIn ?? 'Pengembalian'),
        note: meta?.taskTitle || (isDeduct ? 'Pemotongan otomatis dari jadwal' : 'Pengembalian otomatis'),
        taskId: meta?.taskId,
      });
    }
    return {
      ...item,
      stock: nextStock,
    };
  });

  return { catalog: nextCatalog, movements };
}

export const DEFAULT_MIN_STOCK = 2;

export function getMinStockThreshold(item: ToolMaterialItem): number {
  if (typeof item.minStock === 'number' && Number.isFinite(item.minStock) && item.minStock >= 0) {
    return item.minStock;
  }
  return DEFAULT_MIN_STOCK;
}

export function isLowStock(item: ToolMaterialItem): boolean {
  const min = getMinStockThreshold(item);
  return min > 0 && item.stock > 0 && item.stock <= min;
}

export function isOutOfStock(item: ToolMaterialItem): boolean {
  return item.stock <= 0;
}
