import React from 'react';
import { Check, Clock, X } from 'lucide-react';
import { ApprovalStepRecord, ApprovalWorkflowConfig } from '../types';
import { ensureRequestApprovalSteps } from '../utils/approval';

interface ApprovalStepsBadgeProps {
  steps?: ApprovalStepRecord[];
  workflow?: ApprovalWorkflowConfig;
  status:
    | 'Menunggu'
    | 'Disetujui'
    | 'Ditolak'
    | 'Dibayar'
    | 'Draft'
    | 'Dipesan'
    | 'Diterima'
    | 'Dibatalkan';
  rejectionReason?: string;
  compact?: boolean;
}

export const ApprovalStepsBadge: React.FC<ApprovalStepsBadgeProps> = ({
  steps,
  workflow,
  status,
  rejectionReason,
  compact = true,
}) => {
  if (!workflow || !workflow.enabled || workflow.levels.length === 0) {
    return null;
  }

  const resolved = ensureRequestApprovalSteps(steps, workflow, status);
  if (resolved.length === 0) return null;

  if (compact) {
    const activeIdx = resolved.findIndex((s) => s.status === 'Menunggu');
    const rejectedStep = resolved.find((s) => s.status === 'Ditolak');

    return (
      <div className="mt-1 flex flex-col gap-0.5">
        <div className="flex flex-wrap items-center gap-1">
          {resolved.map((step, idx) => {
            const isApproved = step.status === 'Disetujui';
            const isRejected = step.status === 'Ditolak';
            const isCurrent = idx === activeIdx && (status === 'Menunggu' || status === 'Draft');
            return (
              <React.Fragment key={step.level}>
                <span
                  title={
                    step.actorName
                      ? `L${step.level} ${step.label}: ${step.status} oleh ${step.actorName}${step.note ? ` — ${step.note}` : ''}`
                      : `L${step.level} ${step.label} (${step.requiredEmployeeName ? `${step.requiredEmployeeName} · ` : ''}${step.requiredRole}): ${step.status}`
                  }
                  className={`badge-transition inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 text-[10px] font-medium ${
                    isApproved
                      ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/80'
                      : isRejected
                        ? 'bg-rose-50 text-rose-700 ring-1 ring-rose-200/80'
                        : isCurrent
                          ? 'badge-pulse-pending bg-amber-50 text-amber-800 ring-1 ring-amber-300/80'
                          : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  {isApproved ? (
                    <Check className="h-2.5 w-2.5" />
                  ) : isRejected ? (
                    <X className="h-2.5 w-2.5" />
                  ) : isCurrent ? (
                    <span className="relative inline-flex h-2.5 w-2.5 items-center justify-center">
                      <Clock className="h-2.5 w-2.5" />
                    </span>
                  ) : null}
                  L{step.level} {step.requiredEmployeeName ? step.requiredEmployeeName : step.label}
                </span>
                {idx < resolved.length - 1 && (
                  <span className="text-[10px] text-slate-300">→</span>
                )}
              </React.Fragment>
            );
          })}
        </div>
        {(rejectionReason || rejectedStep?.note) && status === 'Ditolak' && (
          <p className="text-[10px] text-rose-600 line-clamp-1">
            Alasan: {rejectionReason || rejectedStep?.note}
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-1.5">
      {resolved.map((step, idx) => {
        const isApproved = step.status === 'Disetujui';
        const isRejected = step.status === 'Ditolak';
        const activeIdx = resolved.findIndex((s) => s.status === 'Menunggu');
        const isCurrent = idx === activeIdx && (status === 'Menunggu' || status === 'Draft');
        return (
          <div
            key={step.level}
            className={`badge-transition flex items-start gap-2 rounded-lg border px-2.5 py-1.5 text-xs ${
              isCurrent
                ? 'border-amber-200 bg-amber-50/40'
                : 'border-slate-100 bg-slate-50/70'
            }`}
          >
            <span
              className={`badge-transition mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${
                isApproved
                  ? 'bg-emerald-600 text-white'
                  : isRejected
                    ? 'bg-rose-600 text-white'
                    : isCurrent
                      ? 'badge-pulse-pending bg-amber-100 text-amber-800 ring-1 ring-amber-300'
                      : 'bg-amber-50 text-amber-700 ring-1 ring-amber-200'
              }`}
            >
              {isApproved ? (
                <Check className="h-2.5 w-2.5" />
              ) : isRejected ? (
                <X className="h-2.5 w-2.5" />
              ) : (
                step.level
              )}
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center justify-between gap-1">
                <span className="font-semibold text-slate-800">
                  Tahap {step.level}: {step.label}
                </span>
                <span className="text-[10px] font-medium text-slate-500">
                  {step.requiredEmployeeName
                    ? `${step.requiredEmployeeName} · ${step.requiredRole}`
                    : step.requiredRole}
                </span>
              </div>
              {step.actorName ? (
                <p className="text-[11px] text-slate-600">
                  {step.status} oleh <span className="font-medium">{step.actorName}</span>
                  {step.timestamp
                    ? ` · ${new Date(step.timestamp).toLocaleString('id-ID', {
                        day: '2-digit',
                        month: 'short',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}`
                    : ''}
                </p>
              ) : (
                <p className="text-[11px] text-slate-400">
                  Menunggu persetujuan{' '}
                  {step.requiredEmployeeName
                    ? `${step.requiredEmployeeName} (${step.requiredRole})`
                    : step.requiredRole}
                </p>
              )}
              {step.note && (
                <p className="mt-0.5 text-[11px] italic text-slate-500">"{step.note}"</p>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
};
