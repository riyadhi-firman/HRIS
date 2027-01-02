import {
  ApprovalLevelRule,
  ApprovalModule,
  ApprovalStepRecord,
  ApprovalWorkflowConfig,
  ApprovalWorkflowOverride,
  Division,
  UserRole,
} from '../types';

export const APPROVAL_MODULE_ORDER: ApprovalModule[] = [
  'cuti',
  'lembur',
  'tukar_shift',
  'koreksi_absensi',
  'reimburse',
  'purchase_request',
  'po',
  'quotation',
];

export const APPROVAL_MODULE_META: Record<
  ApprovalModule,
  { label: string; shortLabel: string; description: string }
> = {
  cuti: {
    label: 'Manajemen Cuti & Izin',
    shortLabel: 'Cuti & Izin',
    description: 'Saat tahap akhir disetujui, kode cuti (C/S/I) otomatis tersinkron ke Jadwal Kerja.',
  },
  lembur: {
    label: 'Pengajuan Lembur',
    shortLabel: 'Lembur',
    description: 'Saat tahap akhir disetujui, jam lembur otomatis masuk ke estimasi Payroll.',
  },
  tukar_shift: {
    label: 'Tukar Shift',
    shortLabel: 'Tukar Shift',
    description: 'Saat tahap akhir disetujui, kode shift kedua karyawan otomatis ditukar.',
  },
  koreksi_absensi: {
    label: 'Koreksi Absensi',
    shortLabel: 'Koreksi Absensi',
    description: 'Saat tahap akhir disetujui, data kehadiran tanggal terkait langsung diperbarui.',
  },
  reimburse: {
    label: 'Reimbursement & Kasbon',
    shortLabel: 'Reimbursement',
    description: 'Saat tahap akhir disetujui, klaim siap diproses ke status Dibayar.',
  },
  purchase_request: {
    label: 'Pengajuan Pembelian Perangkat (PR)',
    shortLabel: 'Pembelian (PR)',
    description: 'Pengajuan perangkat/material oleh leader tiap divisi. Setelah disetujui final, dapat dikonversi ke Purchase Order (PO).',
  },
  po: {
    label: 'Purchase Order (PO)',
    shortLabel: 'PO Inventory',
    description: 'Jika diaktifkan, PO berstatus Draft wajib melewati persetujuan sebelum menjadi Dipesan.',
  },
  quotation: {
    label: 'Penawaran Harga (Quotation)',
    shortLabel: 'Penawaran',
    description: 'Penawaran dengan nilai minimal sesuai ambang batas wajib disetujui sebelum menjadi Deal / PO Pelanggan.',
  },
};

export const DEFAULT_APPROVAL_WORKFLOWS: ApprovalWorkflowConfig[] = [
  {
    module: 'cuti',
    label: 'Manajemen Cuti & Izin',
    enabled: true,
    levels: [
      { level: 1, label: 'Leader Divisi', role: 'Supervisor' },
      { level: 2, label: 'Admin / HR', role: 'Admin' },
    ],
  },
  {
    module: 'lembur',
    label: 'Pengajuan Lembur',
    enabled: true,
    levels: [
      { level: 1, label: 'Leader Divisi', role: 'Supervisor' },
      { level: 2, label: 'Admin / HR', role: 'Admin' },
    ],
  },
  {
    module: 'tukar_shift',
    label: 'Tukar Shift',
    enabled: true,
    levels: [
      { level: 1, label: 'Leader Divisi', role: 'Supervisor' },
      { level: 2, label: 'Admin / HR', role: 'Admin' },
    ],
  },
  {
    module: 'koreksi_absensi',
    label: 'Koreksi Absensi',
    enabled: true,
    levels: [
      { level: 1, label: 'Leader Divisi', role: 'Supervisor' },
      { level: 2, label: 'Admin / HR', role: 'Admin' },
    ],
  },
  {
    module: 'reimburse',
    label: 'Reimbursement & Kasbon',
    enabled: true,
    levels: [
      { level: 1, label: 'Leader Divisi', role: 'Supervisor' },
      { level: 2, label: 'Manajemen / Finance', role: 'Admin' },
    ],
  },
  {
    module: 'purchase_request',
    label: 'Pengajuan Pembelian Perangkat (PR)',
    enabled: true,
    levels: [
      { level: 1, label: 'Leader Divisi', role: 'Supervisor' },
      { level: 2, label: 'Manajemen / Finance', role: 'Admin' },
    ],
  },
  {
    module: 'po',
    label: 'Purchase Order (PO)',
    enabled: false,
    levels: [
      { level: 1, label: 'Leader Gudang / Operasional', role: 'Supervisor' },
      { level: 2, label: 'Manajemen / Finance', role: 'Admin' },
    ],
  },
  {
    module: 'quotation',
    label: 'Penawaran Harga (Quotation)',
    enabled: true,
    minAmount: 10_000_000,
    levels: [
      { level: 1, label: 'Leader Sales / Operasional', role: 'Supervisor' },
      { level: 2, label: 'Manajemen / Direktur', role: 'Admin' },
    ],
  },
];

function sanitizeLevels(levels: unknown, fallback: ApprovalLevelRule[]): ApprovalLevelRule[] {
  if (!Array.isArray(levels) || levels.length === 0) {
    return fallback.map((l) => ({ ...l }));
  }
  const seenEmployeeIds = new Set<string>();
  const cleaned = levels
    .filter((item) => item && typeof item === 'object')
    .slice(0, 3)
    .map((item, idx) => {
      const obj = item as Partial<ApprovalLevelRule>;
      const role: UserRole =
        obj.role === 'Supervisor' || obj.role === 'Finance' || obj.role === 'Admin'
          ? obj.role
          : 'Admin';
      const label =
        typeof obj.label === 'string' && obj.label.trim()
          ? obj.label.trim().slice(0, 40)
          : role === 'Supervisor'
            ? 'Leader Divisi'
            : role === 'Finance'
              ? 'Finance / Akuntan'
              : 'Admin / Manajemen';
      const rawEmployeeId =
        typeof obj.approverEmployeeId === 'string' && obj.approverEmployeeId.trim()
          ? obj.approverEmployeeId.trim()
          : undefined;
      const approverEmployeeId =
        rawEmployeeId && !seenEmployeeIds.has(rawEmployeeId) ? rawEmployeeId : undefined;
      if (approverEmployeeId) {
        seenEmployeeIds.add(approverEmployeeId);
      }
      const approverEmployeeName =
        approverEmployeeId && typeof obj.approverEmployeeName === 'string' && obj.approverEmployeeName.trim()
          ? obj.approverEmployeeName.trim().slice(0, 60)
          : undefined;
      return {
        level: idx + 1,
        label,
        role,
        ...(approverEmployeeId ? { approverEmployeeId } : {}),
        ...(approverEmployeeName ? { approverEmployeeName } : {}),
      };
    });
  return cleaned.length > 0 ? cleaned : fallback.map((l) => ({ ...l }));
}

function sanitizeDivisionOverrides(
  raw: unknown,
  fallbackLevels: ApprovalLevelRule[],
  fallbackEnabled: boolean,
): Record<string, ApprovalWorkflowOverride> | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const out: Record<string, ApprovalWorkflowOverride> = {};
  let count = 0;
  for (const [divId, val] of Object.entries(raw as Record<string, unknown>)) {
    if (!divId || !val || typeof val !== 'object' || Array.isArray(val)) continue;
    const obj = val as Partial<ApprovalWorkflowOverride>;
    out[divId] = {
      enabled: typeof obj.enabled === 'boolean' ? obj.enabled : fallbackEnabled,
      levels: sanitizeLevels(obj.levels, fallbackLevels),
    };
    count++;
  }
  return count > 0 ? out : undefined;
}

export function cloneWorkflowConfig(wf: ApprovalWorkflowConfig): ApprovalWorkflowConfig {
  const clonedOverrides = wf.divisionOverrides
    ? Object.fromEntries(
        Object.entries(wf.divisionOverrides).map(([divId, ov]) => [
          divId,
          {
            enabled: ov.enabled,
            levels: ov.levels.map((l) => ({ ...l })),
          },
        ]),
      )
    : undefined;
  return {
    ...wf,
    levels: wf.levels.map((l) => ({ ...l })),
    ...(clonedOverrides && Object.keys(clonedOverrides).length > 0
      ? { divisionOverrides: clonedOverrides }
      : {}),
  };
}

export function cloneDefaultApprovalWorkflows(): ApprovalWorkflowConfig[] {
  return DEFAULT_APPROVAL_WORKFLOWS.map((wf) => cloneWorkflowConfig(wf));
}

export function resolveApprovalWorkflows(raw: unknown): ApprovalWorkflowConfig[] {
  const defaults = cloneDefaultApprovalWorkflows();
  if (!Array.isArray(raw) || raw.length === 0) return defaults;

  const byModule = new Map<ApprovalModule, Partial<ApprovalWorkflowConfig>>();
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Partial<ApprovalWorkflowConfig>;
    if (obj.module && APPROVAL_MODULE_ORDER.includes(obj.module)) {
      byModule.set(obj.module, obj);
    }
  }

  return defaults.map((def) => {
    const found = byModule.get(def.module);
    if (!found) return def;
    const baseEnabled = typeof found.enabled === 'boolean' ? found.enabled : def.enabled;
    const baseLevels = sanitizeLevels(found.levels, def.levels);
    const divisionOverrides =
      def.module === 'po' || def.module === 'quotation'
        ? undefined
        : sanitizeDivisionOverrides(found.divisionOverrides, baseLevels, baseEnabled);
    const minAmount =
      def.module === 'quotation'
        ? typeof found.minAmount === 'number' && Number.isFinite(found.minAmount) && found.minAmount >= 0
          ? Math.round(found.minAmount)
          : def.minAmount ?? 10_000_000
        : undefined;
    return {
      module: def.module,
      label: APPROVAL_MODULE_META[def.module].label,
      enabled: baseEnabled,
      levels: baseLevels,
      ...(typeof minAmount === 'number' ? { minAmount } : {}),
      ...(divisionOverrides ? { divisionOverrides } : {}),
    };
  });
}

export function getWorkflowForModule(
  workflows: ApprovalWorkflowConfig[] | undefined,
  module: ApprovalModule,
): ApprovalWorkflowConfig {
  const list = resolveApprovalWorkflows(workflows);
  return list.find((w) => w.module === module) ?? cloneDefaultApprovalWorkflows()[0];
}

export type WorkflowSourceType = 'global' | 'direct' | 'inherited';

export interface EffectiveWorkflowResult {
  workflow: ApprovalWorkflowConfig;
  sourceType: WorkflowSourceType;
  sourceDivisionId: string | null;
  sourceDivisionName: string | null;
}

/**
 * Resolves the effective workflow rule for a given module & division.
 * Priority: exact division override -> nearest ancestor division override -> global default.
 * PO workflow is company-wide and always returns global default.
 */
export function resolveEffectiveWorkflow(
  baseWorkflow: ApprovalWorkflowConfig,
  divisionId: string | undefined | null,
  divisions?: Division[],
): EffectiveWorkflowResult {
  const overrides = baseWorkflow.divisionOverrides;
  if (!divisionId || !overrides || baseWorkflow.module === 'po' || baseWorkflow.module === 'quotation') {
    return {
      workflow: baseWorkflow,
      sourceType: 'global',
      sourceDivisionId: null,
      sourceDivisionName: null,
    };
  }

  const divMap = divisions ? new Map(divisions.map((d) => [d.id, d])) : null;
  const visited = new Set<string>();
  let currentId: string | null = divisionId;
  let isFirst = true;

  while (currentId && !visited.has(currentId)) {
    visited.add(currentId);
    const ov = overrides[currentId];
    if (ov) {
      return {
        workflow: {
          module: baseWorkflow.module,
          label: baseWorkflow.label,
          enabled: ov.enabled,
          levels: ov.levels.map((l) => ({ ...l })),
        },
        sourceType: isFirst ? 'direct' : 'inherited',
        sourceDivisionId: currentId,
        sourceDivisionName: divMap?.get(currentId)?.name ?? null,
      };
    }
    isFirst = false;
    currentId = divMap?.get(currentId)?.parentId ?? null;
  }

  return {
    workflow: baseWorkflow,
    sourceType: 'global',
    sourceDivisionId: null,
    sourceDivisionName: null,
  };
}

export function getEffectiveWorkflowForModule(
  workflows: ApprovalWorkflowConfig[] | undefined,
  module: ApprovalModule,
  divisionId: string | undefined | null,
  divisions?: Division[],
): ApprovalWorkflowConfig {
  const base = getWorkflowForModule(workflows, module);
  return resolveEffectiveWorkflow(base, divisionId, divisions).workflow;
}

export function createInitialApprovalSteps(
  workflow: ApprovalWorkflowConfig,
): ApprovalStepRecord[] {
  if (!workflow.enabled || workflow.levels.length === 0) return [];
  return workflow.levels.map((lvl, idx) => ({
    level: idx + 1,
    label: lvl.label,
    requiredRole: lvl.role,
    ...(lvl.approverEmployeeId ? { requiredEmployeeId: lvl.approverEmployeeId } : {}),
    ...(lvl.approverEmployeeName ? { requiredEmployeeName: lvl.approverEmployeeName } : {}),
    status: 'Menunggu',
  }));
}

export function ensureRequestApprovalSteps(
  existingSteps: ApprovalStepRecord[] | undefined,
  workflow: ApprovalWorkflowConfig,
  overallStatus: 'Menunggu' | 'Disetujui' | 'Ditolak' | 'Dibayar' | 'Draft' | 'Dipesan' | 'Diterima' | 'Dibatalkan',
): ApprovalStepRecord[] {
  if (Array.isArray(existingSteps) && existingSteps.length > 0) {
    return existingSteps;
  }
  if (!workflow.enabled || workflow.levels.length === 0) return [];
  if (overallStatus === 'Disetujui' || overallStatus === 'Dibayar' || overallStatus === 'Dipesan' || overallStatus === 'Diterima') {
    return workflow.levels.map((lvl, idx) => ({
      level: idx + 1,
      label: lvl.label,
      requiredRole: lvl.role,
      ...(lvl.approverEmployeeId ? { requiredEmployeeId: lvl.approverEmployeeId } : {}),
      ...(lvl.approverEmployeeName ? { requiredEmployeeName: lvl.approverEmployeeName } : {}),
      status: 'Disetujui',
    }));
  }
  if (overallStatus === 'Ditolak' || overallStatus === 'Dibatalkan') {
    return workflow.levels.map((lvl, idx) => ({
      level: idx + 1,
      label: lvl.label,
      requiredRole: lvl.role,
      ...(lvl.approverEmployeeId ? { requiredEmployeeId: lvl.approverEmployeeId } : {}),
      ...(lvl.approverEmployeeName ? { requiredEmployeeName: lvl.approverEmployeeName } : {}),
      status: idx === 0 ? 'Ditolak' : 'Menunggu',
    }));
  }
  return createInitialApprovalSteps(workflow);
}

export function getActiveApprovalStep(
  steps: ApprovalStepRecord[],
): ApprovalStepRecord | null {
  return steps.find((s) => s.status === 'Menunggu') ?? null;
}

export function canActorApproveStep(
  step: ApprovalStepRecord | null,
  actorRole: UserRole | UserRole[],
  actorEmployeeId?: string,
): { allowed: boolean; isOverride: boolean; matchedRole?: UserRole; reason?: string } {
  const roles = Array.isArray(actorRole)
    ? (actorRole.length > 0 ? actorRole : (['Karyawan'] as UserRole[]))
    : [actorRole];
  const hasAdmin = roles.includes('Admin');

  if (!step) {
    return { allowed: false, isOverride: false, reason: 'Tidak ada tahap yang menunggu.' };
  }
  if (step.requiredEmployeeId) {
    if (actorEmployeeId && actorEmployeeId === step.requiredEmployeeId) {
      const matched = roles.includes(step.requiredRole) ? step.requiredRole : roles[0];
      return { allowed: true, isOverride: false, matchedRole: matched };
    }
    if (hasAdmin) {
      return { allowed: true, isOverride: true, matchedRole: 'Admin' };
    }
    return {
      allowed: false,
      isOverride: false,
      reason: `Tahap ${step.level} (${step.label}) harus disetujui oleh ${step.requiredEmployeeName || 'karyawan yang ditunjuk'}.`,
    };
  }
  if (roles.every((r) => r === 'Karyawan')) {
    return { allowed: false, isOverride: false, reason: 'Peran Karyawan tidak dapat menyetujui.' };
  }
  if (roles.includes(step.requiredRole)) {
    return { allowed: true, isOverride: false, matchedRole: step.requiredRole };
  }
  if (hasAdmin && (step.requiredRole === 'Supervisor' || step.requiredRole === 'Finance')) {
    return { allowed: true, isOverride: true, matchedRole: 'Admin' };
  }
  return {
    allowed: false,
    isOverride: false,
    reason: `Tahap ${step.level} (${step.label}) memerlukan peran ${step.requiredRole}.`,
  };
}

export interface AdvanceApprovalResult {
  allowed: boolean;
  denyReason?: string;
  nextSteps: ApprovalStepRecord[];
  nextLevel: number;
  finalStatus: 'Menunggu' | 'Disetujui' | 'Ditolak';
  actedLevel: number;
  actedLabel: string;
  totalLevels: number;
  isOverride: boolean;
  rejectionReason?: string;
}

export function advanceApprovalSteps(params: {
  existingSteps?: ApprovalStepRecord[];
  workflow: ApprovalWorkflowConfig;
  actorRole: UserRole;
  actorRoles?: UserRole[];
  actorName: string;
  actorEmployeeId?: string;
  decision: 'Disetujui' | 'Ditolak';
  note?: string;
  timestamp?: string;
}): AdvanceApprovalResult {
  const {
    existingSteps,
    workflow,
    actorRole,
    actorRoles,
    actorName,
    actorEmployeeId,
    decision,
    note,
    timestamp = new Date().toISOString(),
  } = params;
  const effectiveRoles =
    actorRoles && actorRoles.length > 0 ? actorRoles : [actorRole];
  const canApproveAny = effectiveRoles.some((r) => r !== 'Karyawan');

  // If workflow is disabled, single-step direct approval/rejection
  if (!workflow.enabled || workflow.levels.length === 0) {
    return {
      allowed: canApproveAny,
      denyReason: canApproveAny ? undefined : 'Peran Karyawan tidak dapat menyetujui.',
      nextSteps: [],
      nextLevel: 0,
      finalStatus: decision,
      actedLevel: 1,
      actedLabel: 'Persetujuan',
      totalLevels: 1,
      isOverride: false,
      rejectionReason: decision === 'Ditolak' ? note?.trim() || undefined : undefined,
    };
  }

  const steps = ensureRequestApprovalSteps(existingSteps, workflow, 'Menunggu').map((s) => ({ ...s }));
  const activeIdx = steps.findIndex((s) => s.status === 'Menunggu');

  if (activeIdx === -1) {
    return {
      allowed: false,
      denyReason: 'Seluruh tahap persetujuan sudah diproses.',
      nextSteps: steps,
      nextLevel: steps.length,
      finalStatus: steps.some((s) => s.status === 'Ditolak') ? 'Ditolak' : 'Disetujui',
      actedLevel: steps.length,
      actedLabel: steps[steps.length - 1]?.label ?? 'Selesai',
      totalLevels: steps.length,
      isOverride: false,
    };
  }

  const activeStep = steps[activeIdx];
  const check = canActorApproveStep(activeStep, effectiveRoles, actorEmployeeId);
  if (!check.allowed) {
    return {
      allowed: false,
      denyReason: check.reason,
      nextSteps: steps,
      nextLevel: activeStep.level,
      finalStatus: 'Menunggu',
      actedLevel: activeStep.level,
      actedLabel: activeStep.label,
      totalLevels: steps.length,
      isOverride: false,
    };
  }

  const cleanNote = note?.trim();
  const recordedRole: UserRole = check.matchedRole ?? actorRole;
  const bypassTarget = activeStep.requiredEmployeeName
    ? `${activeStep.requiredEmployeeName}`
    : `${activeStep.requiredRole}`;
  steps[activeIdx] = {
    ...activeStep,
    status: decision,
    actorName,
    actorRole: recordedRole,
    timestamp,
    note:
      cleanNote ||
      (check.isOverride && decision === 'Disetujui'
        ? `Disetujui langsung oleh ${recordedRole} (bypass tahap ${bypassTarget})`
        : undefined),
  };

  if (decision === 'Ditolak') {
    return {
      allowed: true,
      nextSteps: steps,
      nextLevel: activeStep.level,
      finalStatus: 'Ditolak',
      actedLevel: activeStep.level,
      actedLabel: activeStep.label,
      totalLevels: steps.length,
      isOverride: check.isOverride,
      rejectionReason: cleanNote || undefined,
    };
  }

  const nextPendingIdx = steps.findIndex((s) => s.status === 'Menunggu');
  if (nextPendingIdx !== -1) {
    return {
      allowed: true,
      nextSteps: steps,
      nextLevel: steps[nextPendingIdx].level,
      finalStatus: 'Menunggu',
      actedLevel: activeStep.level,
      actedLabel: activeStep.label,
      totalLevels: steps.length,
      isOverride: check.isOverride,
    };
  }

  return {
    allowed: true,
    nextSteps: steps,
    nextLevel: steps.length,
    finalStatus: 'Disetujui',
    actedLevel: activeStep.level,
    actedLabel: activeStep.label,
    totalLevels: steps.length,
    isOverride: check.isOverride,
  };
}

export function getApprovalBadgeText(
  steps: ApprovalStepRecord[] | undefined,
  workflow: ApprovalWorkflowConfig,
  overallStatus: 'Menunggu' | 'Disetujui' | 'Ditolak' | 'Dibayar' | 'Draft' | 'Dipesan' | 'Diterima' | 'Dibatalkan',
): string | null {
  if (!workflow.enabled || workflow.levels.length === 0) return null;
  if (overallStatus !== 'Menunggu' && overallStatus !== 'Draft') return null;
  const resolved = ensureRequestApprovalSteps(steps, workflow, overallStatus);
  const active = getActiveApprovalStep(resolved);
  if (!active) return null;
  return `Tahap ${active.level}/${resolved.length} · ${active.label}`;
}
