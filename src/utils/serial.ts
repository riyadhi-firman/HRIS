import { ToolMaterialItem } from '../types';

export function collectExistingSerialKeys(items: ToolMaterialItem[]): Set<string> {
  const keys = new Set<string>();
  for (const it of items) {
    if (it.serialUnits) {
      for (const u of it.serialUnits) {
        const k = u.serialNumber.trim().toUpperCase();
        if (k) keys.add(k);
      }
    } else if (it.serialNumber?.trim()) {
      keys.add(it.serialNumber.trim().toUpperCase());
    }
  }
  return keys;
}

export function deriveSerialPrefix(code?: string, name?: string): string {
  const fromCode = (code ?? '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 6);
  if (fromCode.length >= 2 && fromCode !== 'PRITEM') return fromCode;

  const fromName = (name ?? '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 4);
  if (fromName.length >= 2) return fromName;

  return 'SN';
}

export function formatYearMonth(date = new Date()): string {
  return `${date.getFullYear()}${String(date.getMonth() + 1).padStart(2, '0')}`;
}

export function generateUniqueSerials(options: {
  prefix: string;
  count: number;
  existingKeys: Set<string>;
  yearMonth?: string;
}): string[] {
  const cleanPrefix =
    options.prefix
      .toUpperCase()
      .replace(/[^A-Z0-9-]/g, '')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '') || 'SN';
  const ym = options.yearMonth ?? formatYearMonth();
  const base = `${cleanPrefix}-${ym}-`;
  const target = Math.max(0, Math.floor(options.count));
  const result: string[] = [];

  let seq = 1;
  while (result.length < target && seq < 100000) {
    const candidate = `${base}${String(seq).padStart(4, '0')}`;
    const key = candidate.toUpperCase();
    if (!options.existingKeys.has(key)) {
      options.existingKeys.add(key);
      result.push(candidate);
    }
    seq += 1;
  }

  return result;
}

export interface TaskSerialRef {
  itemId: string;
  itemCode: string;
  itemName: string;
  serialNumber: string;
}

export function syncTaskSerialUnits(
  catalog: ToolMaterialItem[],
  prevSerials: TaskSerialRef[] | undefined,
  nextSerials: TaskSerialRef[] | undefined,
  locationLabel: string,
): ToolMaterialItem[] {
  const prevList = prevSerials ?? [];
  const nextList = nextSerials ?? [];
  if (prevList.length === 0 && nextList.length === 0) return catalog;

  const makeKey = (itemId: string, sn: string) => `${itemId}::${sn.trim().toUpperCase()}`;
  const nextKeys = new Set(nextList.map((s) => makeKey(s.itemId, s.serialNumber)));
  const prevKeys = new Set(prevList.map((s) => makeKey(s.itemId, s.serialNumber)));

  const touchedItemIds = new Set<string>([
    ...prevList.map((s) => s.itemId),
    ...nextList.map((s) => s.itemId),
  ]);

  return catalog.map((item) => {
    if (!touchedItemIds.has(item.id) || !item.serialUnits || item.serialUnits.length === 0) {
      return item;
    }
    let changed = false;
    const nextUnits = item.serialUnits.map((u) => {
      const k = makeKey(item.id, u.serialNumber);
      if (nextKeys.has(k)) {
        if (u.status !== 'Terpakai' || u.location !== locationLabel) {
          changed = true;
          return { ...u, status: 'Terpakai' as const, location: locationLabel };
        }
      } else if (prevKeys.has(k) && u.status === 'Terpakai') {
        changed = true;
        return { ...u, status: 'Tersedia' as const, location: undefined };
      }
      return u;
    });
    return changed ? { ...item, serialUnits: nextUnits } : item;
  });
}

