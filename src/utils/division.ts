import { Division } from '../types';

export const DIVISION_LEVEL_LABELS: Record<1 | 2 | 3, string> = {
  1: 'Level 1 · Divisi Utama',
  2: 'Level 2 · Sub-Divisi / Dept',
  3: 'Level 3 · Tim / Seksi',
};

export const DIVISION_LEVEL_SHORT: Record<1 | 2 | 3, string> = {
  1: 'L1',
  2: 'L2',
  3: 'L3',
};

/**
 * Returns divisions sorted depth-first by tree hierarchy:
 * L1 -> its L2 children -> each L2's L3 children.
 * Any orphan nodes are appended cleanly at the end.
 */
export function getTreeOrderedDivisions(divisions: Division[]): Division[] {
  const result: Division[] = [];
  const visited = new Set<string>();

  const l1 = divisions
    .filter((d) => d.level === 1)
    .sort((a, b) => a.order - b.order);

  const childrenOf = (parentId: string) =>
    divisions
      .filter((d) => d.parentId === parentId)
      .sort((a, b) => a.order - b.order);

  for (const d1 of l1) {
    if (!visited.has(d1.id)) {
      visited.add(d1.id);
      result.push(d1);
    }
    for (const d2 of childrenOf(d1.id)) {
      if (!visited.has(d2.id)) {
        visited.add(d2.id);
        result.push(d2);
      }
      for (const d3 of childrenOf(d2.id)) {
        if (!visited.has(d3.id)) {
          visited.add(d3.id);
          result.push(d3);
        }
      }
    }
  }

  for (const d of divisions.slice().sort((a, b) => a.level - b.level || a.order - b.order)) {
    if (!visited.has(d.id)) {
      visited.add(d.id);
      result.push(d);
    }
  }

  return result;
}

/**
 * Given a divisionId, returns a Set containing that divisionId
 * plus all descendant division IDs (for subtree filtering/counting).
 */
export function getDivisionSubtreeIds(
  divisions: Division[],
  rootId: string,
): Set<string> {
  const result = new Set<string>([rootId]);
  let changed = true;
  while (changed) {
    changed = false;
    for (const d of divisions) {
      if (d.parentId && result.has(d.parentId) && !result.has(d.id)) {
        result.add(d.id);
        changed = true;
      }
    }
  }
  return result;
}

/**
 * Returns formatted option label showing tree hierarchy depth.
 */
export function formatDivisionOptionLabel(d: Division): string {
  if (d.level === 1) return `[L1] ${d.name}`;
  if (d.level === 2) return `  ├─ [L2] ${d.name}`;
  return `      └─ [L3] ${d.name}`;
}
