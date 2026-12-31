import {
  TaskToolRequest,
  TaskToolRequestLine,
  TaskToolRequestStatus,
  ToolMaterialItem,
  WorkTask,
} from '../types';
import { isAssetServiceType } from './inventoryTypes';
import { parseToolLine, splitToolLines } from './toolUsage';

export const TASK_TOOL_REQUEST_STATUS_STYLE: Record<
  TaskToolRequestStatus,
  { badge: string; label: string; shortLabel: string }
> = {
  Diminta: {
    badge: 'border-amber-300 bg-amber-50 text-amber-900',
    label: 'Menunggu Admin Gudang',
    shortLabel: 'Menunggu Gudang',
  },
  Disiapkan: {
    badge: 'border-blue-300 bg-blue-50 text-blue-800',
    label: 'Sedang Disiapkan',
    shortLabel: 'Disiapkan',
  },
  Keluar: {
    badge: 'border-indigo-300 bg-indigo-50 text-indigo-800',
    label: 'Sudah Keluar (Di Lapangan)',
    shortLabel: 'Sudah Keluar',
  },
  'Sebagian Kembali': {
    badge: 'border-purple-300 bg-purple-50 text-purple-800',
    label: 'Sebagian Kembali',
    shortLabel: 'Sebagian Kembali',
  },
  Selesai: {
    badge: 'border-emerald-300 bg-emerald-50 text-emerald-800',
    label: 'Selesai / Kembali',
    shortLabel: 'Selesai',
  },
};

export function generateTaskToolRequestNumber(
  existing: TaskToolRequest[],
  dateISO?: string,
): string {
  const ref = dateISO && /^\d{4}-\d{2}-\d{2}$/.test(dateISO)
    ? dateISO
    : new Date().toISOString().slice(0, 10);
  const ym = `${ref.slice(0, 4)}${ref.slice(5, 7)}`;
  const prefix = `REQ-GDG-${ym}-`;
  let maxSeq = 0;
  for (const r of existing) {
    if (r.requestNumber.startsWith(prefix)) {
      const n = Number(r.requestNumber.slice(prefix.length));
      if (Number.isFinite(n) && n > maxSeq) maxSeq = n;
    }
  }
  return `${prefix}${String(maxSeq + 1).padStart(3, '0')}`;
}

export function buildTaskToolRequestLines(
  toolsMaterials: string,
  catalog: ToolMaterialItem[],
  usedSerialNumbers?: WorkTask['usedSerialNumbers'],
  existingLines?: TaskToolRequestLine[],
): TaskToolRequestLine[] {
  const byName = new Map<string, ToolMaterialItem>();
  catalog.forEach((item) => {
    byName.set(item.name.trim().toLowerCase(), item);
  });

  // Aggregate parsed lines by lowercase item name so duplicate entries combine cleanly
  const aggregated = new Map<string, { displayName: string; qty: number }>();
  for (const rawLine of splitToolLines(toolsMaterials)) {
    const parsed = parseToolLine(rawLine);
    const key = parsed.name.trim().toLowerCase();
    if (!key) continue;
    const prev = aggregated.get(key);
    if (prev) {
      prev.qty = Math.round((prev.qty + parsed.qty) * 100) / 100;
    } else {
      aggregated.set(key, { displayName: parsed.name.trim(), qty: parsed.qty });
    }
  }

  const prevByKey = new Map<string, TaskToolRequestLine>();
  (existingLines ?? []).forEach((line) => {
    const key = line.itemId
      ? `id:${line.itemId}`
      : `name:${line.itemName.trim().toLowerCase()}`;
    prevByKey.set(key, line);
    prevByKey.set(`name:${line.itemName.trim().toLowerCase()}`, line);
  });

  const serialsByItemId = new Map<string, string[]>();
  (usedSerialNumbers ?? []).forEach((s) => {
    const arr = serialsByItemId.get(s.itemId) ?? [];
    if (!arr.includes(s.serialNumber)) arr.push(s.serialNumber);
    serialsByItemId.set(s.itemId, arr);
  });

  const now = Date.now();
  const result: TaskToolRequestLine[] = [];
  let idx = 0;

  for (const [key, entry] of aggregated.entries()) {
    idx += 1;
    const match = byName.get(key);
    const prev =
      (match ? prevByKey.get(`id:${match.id}`) : undefined) ??
      prevByKey.get(`name:${key}`);
    const itemType = match?.type ?? prev?.itemType ?? 'Material';
    const defaultReturnType = isAssetServiceType(itemType) ? 'kembali' : 'habis_pakai';
    const matchedSerials = match ? serialsByItemId.get(match.id) : undefined;

    result.push({
      id: prev?.id ?? `ttrl-${now}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
      itemId: match?.id ?? prev?.itemId,
      itemCode: match?.code ?? prev?.itemCode ?? '',
      itemName: match?.name ?? entry.displayName,
      itemType,
      unit: match?.unit ?? prev?.unit ?? 'Unit',
      returnType: prev?.returnType ?? defaultReturnType,
      qtyRequested: entry.qty,
      qtyIssued: prev?.qtyIssued ?? 0,
      qtyReturned: prev?.qtyReturned ?? 0,
      serialNumbers:
        prev?.serialNumbers && prev.serialNumbers.length > 0
          ? prev.serialNumbers
          : matchedSerials && matchedSerials.length > 0
            ? matchedSerials
            : undefined,
      conditionNote: prev?.conditionNote,
    });
  }

  return result;
}

export function hasUnreturnedReturnableItems(req: TaskToolRequest): boolean {
  if (req.status !== 'Keluar' && req.status !== 'Sebagian Kembali') return false;
  return req.items.some(
    (line) => line.returnType === 'kembali' && line.qtyIssued > line.qtyReturned,
  );
}

export function countPendingWarehouseActions(requests: TaskToolRequest[]): {
  waitingPrepare: number;
  inField: number;
  overdueReturn: number;
  returnRequested: number;
  totalActive: number;
} {
  const todayISO = new Date().toISOString().slice(0, 10);
  let waitingPrepare = 0;
  let inField = 0;
  let overdueReturn = 0;
  let returnRequested = 0;
  for (const r of requests) {
    if (r.status === 'Diminta' || r.status === 'Disiapkan') waitingPrepare += 1;
    if (r.status === 'Keluar' || r.status === 'Sebagian Kembali') {
      inField += 1;
      if (r.taskDate < todayISO && hasUnreturnedReturnableItems(r)) {
        overdueReturn += 1;
      }
      if (r.returnRequestedAt) {
        returnRequested += 1;
      }
    }
  }
  return {
    waitingPrepare,
    inField,
    overdueReturn,
    returnRequested,
    totalActive: waitingPrepare + inField,
  };
}
