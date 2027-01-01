import { Division, IncidentTicket, PmBastRecord } from '../types';

export interface DivisionSlaPmMetrics {
  key: string;
  divisionName: string;
  divisionCode: string;
  // Ticket SLA metrics
  totalTickets: number;
  resolvedTickets: number;
  openTickets: number;
  criticalTickets: number;
  metSlaCount: number;
  breachedSlaCount: number;
  slaEvaluatedCount: number;
  slaCompliancePct: number | null;
  avgMttrMinutes: number | null;
  avgSlaTargetMinutes: number | null;
  avgFirstResponseMinutes: number | null;
  // PM / BAST metrics
  totalPm: number;
  completedPm: number;
  draftPm: number;
  pmCompletionPct: number | null;
  goodCheckItems: number;
  attentionCheckItems: number;
  assetHealthPct: number | null;
  // Combined score (0-100) across available percentage metrics
  compositeScore: number | null;
}

export interface SlaPmAggregateTotals {
  totalTickets: number;
  resolvedTickets: number;
  openTickets: number;
  criticalTickets: number;
  metSlaCount: number;
  breachedSlaCount: number;
  slaEvaluatedCount: number;
  slaCompliancePct: number | null;
  avgMttrMinutes: number | null;
  avgSlaTargetMinutes: number | null;
  avgFirstResponseMinutes: number | null;
  totalPm: number;
  completedPm: number;
  draftPm: number;
  pmCompletionPct: number | null;
  goodCheckItems: number;
  attentionCheckItems: number;
  assetHealthPct: number | null;
  compositeScore: number | null;
}

function parseMinutesDiff(startISO?: string, endISO?: string): number | null {
  if (!startISO || !endISO) return null;
  const start = new Date(startISO).getTime();
  const end = new Date(endISO).getTime();
  if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) return null;
  return Math.round((end - start) / 60000);
}

export function formatMinutesReadable(minutes: number | null): string {
  if (minutes === null || !Number.isFinite(minutes)) return '-';
  if (minutes < 60) return `${Math.round(minutes)} mnt`;
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  return m === 0 ? `${h} jam` : `${h}j ${m}m`;
}

function computeCompositeScore(
  slaPct: number | null,
  pmPct: number | null,
  healthPct: number | null,
): number | null {
  const parts = [slaPct, pmPct, healthPct].filter((v): v is number => v !== null);
  if (parts.length === 0) return null;
  return Math.round(parts.reduce((acc, v) => acc + v, 0) / parts.length);
}

export function computeSlaPmComparisonByDivision({
  divisions,
  tickets,
  pmRecords,
  periodMode,
  selectedMonth,
}: {
  divisions: Division[];
  tickets: IncidentTicket[];
  pmRecords: PmBastRecord[];
  periodMode: 'month' | 'all';
  selectedMonth: string;
}): {
  rows: DivisionSlaPmMetrics[];
  totals: SlaPmAggregateTotals;
  filteredTickets: IncidentTicket[];
  filteredPm: PmBastRecord[];
} {
  const divMap = new Map<string, Division>();
  divisions.forEach((d) => divMap.set(d.id, d));

  const filteredTickets =
    periodMode === 'all'
      ? tickets
      : tickets.filter((t) => (t.reportedAt || '').slice(0, 7) === selectedMonth);

  const filteredPm =
    periodMode === 'all'
      ? pmRecords
      : pmRecords.filter((p) => (p.date || '').slice(0, 7) === selectedMonth);

  type Bucket = {
    key: string;
    divisionName: string;
    divisionCode: string;
    totalTickets: number;
    resolvedTickets: number;
    openTickets: number;
    criticalTickets: number;
    metSlaCount: number;
    breachedSlaCount: number;
    slaEvaluatedCount: number;
    mttrSum: number;
    mttrCount: number;
    targetSum: number;
    targetCount: number;
    responseSum: number;
    responseCount: number;
    totalPm: number;
    completedPm: number;
    draftPm: number;
    goodCheckItems: number;
    attentionCheckItems: number;
  };

  const buckets = new Map<string, Bucket>();
  const ensureBucket = (divisionId?: string): Bucket => {
    const matched = divisionId ? divMap.get(divisionId) : undefined;
    const key = matched ? matched.id : '__none__';
    const existing = buckets.get(key);
    if (existing) return existing;
    const bucket: Bucket = {
      key,
      divisionName: matched ? matched.name : 'Tanpa Divisi',
      divisionCode: matched ? matched.code : '-',
      totalTickets: 0,
      resolvedTickets: 0,
      openTickets: 0,
      criticalTickets: 0,
      metSlaCount: 0,
      breachedSlaCount: 0,
      slaEvaluatedCount: 0,
      mttrSum: 0,
      mttrCount: 0,
      targetSum: 0,
      targetCount: 0,
      responseSum: 0,
      responseCount: 0,
      totalPm: 0,
      completedPm: 0,
      draftPm: 0,
      goodCheckItems: 0,
      attentionCheckItems: 0,
    };
    buckets.set(key, bucket);
    return bucket;
  };

  const grand: Bucket = {
    key: '__total__',
    divisionName: 'Total',
    divisionCode: '-',
    totalTickets: 0,
    resolvedTickets: 0,
    openTickets: 0,
    criticalTickets: 0,
    metSlaCount: 0,
    breachedSlaCount: 0,
    slaEvaluatedCount: 0,
    mttrSum: 0,
    mttrCount: 0,
    targetSum: 0,
    targetCount: 0,
    responseSum: 0,
    responseCount: 0,
    totalPm: 0,
    completedPm: 0,
    draftPm: 0,
    goodCheckItems: 0,
    attentionCheckItems: 0,
  };

  filteredTickets.forEach((t) => {
    const b = ensureBucket(t.divisionId);
    const isCritical = t.severity === 'P1 - Kritis' || t.severity === 'P2 - Tinggi';
    const isResolved = t.status === 'Selesai';
    const respDiff = parseMinutesDiff(t.reportedAt, t.respondedAt);
    const resDiff = isResolved ? parseMinutesDiff(t.reportedAt, t.resolvedAt) : null;
    const target = Number.isFinite(t.slaTargetMinutes) && t.slaTargetMinutes > 0 ? t.slaTargetMinutes : 0;

    [b, grand].forEach((acc) => {
      acc.totalTickets += 1;
      if (isCritical) acc.criticalTickets += 1;
      if (isResolved) acc.resolvedTickets += 1;
      else acc.openTickets += 1;

      if (target > 0) {
        acc.targetSum += target;
        acc.targetCount += 1;
      }
      if (respDiff !== null) {
        acc.responseSum += respDiff;
        acc.responseCount += 1;
      }
      if (resDiff !== null) {
        acc.mttrSum += resDiff;
        acc.mttrCount += 1;
        if (target > 0) {
          acc.slaEvaluatedCount += 1;
          if (resDiff <= target) acc.metSlaCount += 1;
          else acc.breachedSlaCount += 1;
        }
      }
    });
  });

  filteredPm.forEach((p) => {
    const b = ensureBucket(p.divisionId);
    const isDone = p.status === 'Selesai';
    let good = 0;
    let attention = 0;
    (p.checklist ?? []).forEach((item) => {
      if (item.result === 'Baik') good += 1;
      else if (item.result === 'Perlu Perhatian') attention += 1;
    });

    [b, grand].forEach((acc) => {
      acc.totalPm += 1;
      if (isDone) acc.completedPm += 1;
      else acc.draftPm += 1;
      acc.goodCheckItems += good;
      acc.attentionCheckItems += attention;
    });
  });

  const finalize = (b: Bucket): SlaPmAggregateTotals => {
    const slaCompliancePct =
      b.slaEvaluatedCount > 0 ? Math.round((b.metSlaCount / b.slaEvaluatedCount) * 100) : null;
    const avgMttrMinutes = b.mttrCount > 0 ? Math.round(b.mttrSum / b.mttrCount) : null;
    const avgSlaTargetMinutes = b.targetCount > 0 ? Math.round(b.targetSum / b.targetCount) : null;
    const avgFirstResponseMinutes =
      b.responseCount > 0 ? Math.round(b.responseSum / b.responseCount) : null;
    const pmCompletionPct = b.totalPm > 0 ? Math.round((b.completedPm / b.totalPm) * 100) : null;
    const totalChecks = b.goodCheckItems + b.attentionCheckItems;
    const assetHealthPct = totalChecks > 0 ? Math.round((b.goodCheckItems / totalChecks) * 100) : null;
    const compositeScore = computeCompositeScore(slaCompliancePct, pmCompletionPct, assetHealthPct);

    return {
      totalTickets: b.totalTickets,
      resolvedTickets: b.resolvedTickets,
      openTickets: b.openTickets,
      criticalTickets: b.criticalTickets,
      metSlaCount: b.metSlaCount,
      breachedSlaCount: b.breachedSlaCount,
      slaEvaluatedCount: b.slaEvaluatedCount,
      slaCompliancePct,
      avgMttrMinutes,
      avgSlaTargetMinutes,
      avgFirstResponseMinutes,
      totalPm: b.totalPm,
      completedPm: b.completedPm,
      draftPm: b.draftPm,
      pmCompletionPct,
      goodCheckItems: b.goodCheckItems,
      attentionCheckItems: b.attentionCheckItems,
      assetHealthPct,
      compositeScore,
    };
  };

  const rows: DivisionSlaPmMetrics[] = Array.from(buckets.values())
    .map((b) => ({
      key: b.key,
      divisionName: b.divisionName,
      divisionCode: b.divisionCode,
      ...finalize(b),
    }))
    .sort(
      (a, b) =>
        (b.compositeScore ?? -1) - (a.compositeScore ?? -1) ||
        b.totalTickets + b.totalPm - (a.totalTickets + a.totalPm) ||
        a.divisionName.localeCompare(b.divisionName, 'id'),
    );

  return {
    rows,
    totals: finalize(grand),
    filteredTickets,
    filteredPm,
  };
}
