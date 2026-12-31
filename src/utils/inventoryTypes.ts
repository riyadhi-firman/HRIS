/**
 * Default Inventory & Aset categories tailored for ISP operations,
 * plus helpers to merge custom user-defined categories and style badges consistently.
 */
export const DEFAULT_INVENTORY_TYPES: string[] = [
  'Tool',
  'Material',
  'Perangkat Aktif',
  'CPE / ONT',
  'Perangkat Pasif FO',
  'Kabel',
  'Sparepart & SFP',
  'K3 / APD',
];

export function cloneDefaultInventoryTypes(): string[] {
  return [...DEFAULT_INVENTORY_TYPES];
}

const KNOWN_TYPE_STYLES: Record<string, string> = {
  tool: 'border-blue-200 bg-blue-50 text-blue-800',
  material: 'border-amber-200 bg-amber-50 text-amber-900',
  'perangkat aktif': 'border-indigo-200 bg-indigo-50 text-indigo-800',
  'cpe / ont': 'border-cyan-200 bg-cyan-50 text-cyan-800',
  'perangkat pasif fo': 'border-emerald-200 bg-emerald-50 text-emerald-800',
  kabel: 'border-orange-200 bg-orange-50 text-orange-900',
  'sparepart & sfp': 'border-violet-200 bg-violet-50 text-violet-800',
  'k3 / apd': 'border-rose-200 bg-rose-50 text-rose-800',
};

const CUSTOM_FALLBACK_STYLES = [
  'border-teal-200 bg-teal-50 text-teal-800',
  'border-sky-200 bg-sky-50 text-sky-800',
  'border-fuchsia-200 bg-fuchsia-50 text-fuchsia-800',
  'border-lime-200 bg-lime-50 text-lime-800',
  'border-slate-300 bg-slate-100 text-slate-800',
];

export function getInventoryTypeStyle(type: string): string {
  const key = type.trim().toLowerCase();
  if (KNOWN_TYPE_STYLES[key]) return KNOWN_TYPE_STYLES[key];
  let hash = 0;
  for (let i = 0; i < key.length; i++) {
    hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
  }
  return CUSTOM_FALLBACK_STYLES[hash % CUSTOM_FALLBACK_STYLES.length];
}

const KNOWN_TYPE_PREFIX: Record<string, string> = {
  tool: 'TL',
  material: 'MT',
  'perangkat aktif': 'PA',
  'cpe / ont': 'ONT',
  'perangkat pasif fo': 'PFO',
  kabel: 'KBL',
  'sparepart & sfp': 'SFP',
  'k3 / apd': 'K3',
};

export function getInventoryTypePrefix(type: string): string {
  const key = type.trim().toLowerCase();
  if (KNOWN_TYPE_PREFIX[key]) return KNOWN_TYPE_PREFIX[key];
  const clean = type.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
  return clean.slice(0, 3) || 'INV';
}

export function getSuggestedUnitForType(type: string): string {
  const key = type.trim().toLowerCase();
  if (key === 'kabel') return 'Meter';
  if (key === 'material' || key === 'perangkat pasif fo' || key === 'sparepart & sfp') return 'Pcs';
  if (key === 'k3 / apd') return 'Set';
  return 'Unit';
}

/**
 * Types that are typically tracked as loanable / serviceable assets (vs consumables).
 */
export function isAssetServiceType(type: string): boolean {
  const key = type.trim().toLowerCase();
  return key === 'tool' || key === 'perangkat aktif' || key === 'k3 / apd';
}

/**
 * Merges configured inventory types with any types referenced by existing catalog items,
 * ensuring deduplication (case-insensitive) and preserving order.
 */
export function resolveInventoryTypes(
  configured?: string[],
  items?: Array<{ type?: string }>,
): string[] {
  const base =
    Array.isArray(configured) && configured.length > 0
      ? configured
      : DEFAULT_INVENTORY_TYPES;
  const seen = new Set<string>();
  const out: string[] = [];
  const push = (raw?: string) => {
    const clean = (raw ?? '').trim();
    if (!clean) return;
    const key = clean.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    out.push(clean);
  };
  base.forEach(push);
  items?.forEach((it) => push(it.type));
  return out.length > 0 ? out : [...DEFAULT_INVENTORY_TYPES];
}
