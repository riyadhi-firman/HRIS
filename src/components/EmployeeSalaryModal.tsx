import React, { useEffect, useMemo, useState } from 'react';
import { Download, Plus, RotateCcw, Trash2, X } from 'lucide-react';
import {
  CompanyProfile,
  EmployeeSalaryOverride,
  PayrollLineItem,
  PayrollPeriodArchive,
  PayrollSettings,
  PayrollStatus,
  PtkpStatus,
} from '../types';
import { formatDisplayDateID, MONTH_NAMES_TITLE_ID } from '../utils/date';
import { formatRupiah, PTKP_OPTIONS } from '../utils/payroll';
import { exportSinglePayslipPdf } from '../utils/payslipPdf';

export interface EmployeeSalaryModalTarget {
  employeeId: string;
  nik: string;
  name: string;
  position: string;
  divisionName: string;
}

interface EmployeeSalaryModalProps {
  open: boolean;
  target: EmployeeSalaryModalTarget | null;
  settings: PayrollSettings;
  existingOverride?: EmployeeSalaryOverride;
  archives?: Record<string, PayrollPeriodArchive>;
  company?: CompanyProfile;
  readOnly?: boolean;
  readOnlyReason?: string;
  canExport?: boolean;
  onClose: () => void;
  onSave: (employeeId: string, override: EmployeeSalaryOverride | null) => void;
}

function makeItemId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

function parseOptionalNumber(raw: string): number | undefined {
  const trimmed = raw.trim();
  if (trimmed === '') return undefined;
  const n = Number(trimmed);
  if (!Number.isFinite(n)) return undefined;
  return Math.max(0, Math.round(n));
}

function formatMonthLabel(monthKey: string): string {
  const [y, m] = monthKey.split('-').map(Number);
  if (!y || !m) return monthKey;
  return `${MONTH_NAMES_TITLE_ID[m - 1] ?? m} ${y}`;
}

function statusBadgeClass(status: PayrollStatus): string {
  if (status === 'Dibayar') return 'border-emerald-200 bg-emerald-50 text-emerald-700';
  if (status === 'Final') return 'border-blue-200 bg-blue-50 text-blue-700';
  return 'border-amber-200 bg-amber-50 text-amber-700';
}

export const EmployeeSalaryModal: React.FC<EmployeeSalaryModalProps> = ({
  open,
  target,
  settings,
  existingOverride,
  archives,
  company,
  readOnly = false,
  readOnlyReason,
  canExport = true,
  onClose,
  onSave,
}) => {
  const [tab, setTab] = useState<'pendapatan' | 'potongan' | 'pajak' | 'riwayat'>('pendapatan');

  const [ovBase, setOvBase] = useState('');
  const [ovOt, setOvOt] = useState('');
  const [ovHoliday, setOvHoliday] = useState('');
  const [ovLatePenalty, setOvLatePenalty] = useState('');
  const [ovAlphaPenalty, setOvAlphaPenalty] = useState('');
  const [ovPosAllow, setOvPosAllow] = useState('');
  const [ovMealAllow, setOvMealAllow] = useState('');
  const [ovTransAllow, setOvTransAllow] = useState('');
  const [ovOtherAllow, setOvOtherAllow] = useState('');
  const [ovBonusThr, setOvBonusThr] = useState('');
  const [ovReimburse, setOvReimburse] = useState('');
  const [ovKasbon, setOvKasbon] = useState('');
  const [ovOtherDed, setOvOtherDed] = useState('');
  const [ovExtraEarn, setOvExtraEarn] = useState<PayrollLineItem[]>([]);
  const [ovExtraDed, setOvExtraDed] = useState<PayrollLineItem[]>([]);
  const [ovBpjsKes, setOvBpjsKes] = useState<'default' | 'on' | 'off'>('default');
  const [ovBpjsTk, setOvBpjsTk] = useState<'default' | 'on' | 'off'>('default');
  const [ovPph21, setOvPph21] = useState<'default' | 'on' | 'off'>('default');
  const [ovPtkp, setOvPtkp] = useState<PtkpStatus>('TK/0');
  const [ovNpwp, setOvNpwp] = useState('');
  const [ovBankName, setOvBankName] = useState('');
  const [ovBankAcc, setOvBankAcc] = useState('');
  const [ovBankHolder, setOvBankHolder] = useState('');

  useEffect(() => {
    if (!open || !target) return;
    const ex = existingOverride;
    setTab('pendapatan');
    setOvBase(ex?.baseSalary !== undefined ? String(ex.baseSalary) : '');
    setOvOt(ex?.overtimeHourlyRate !== undefined ? String(ex.overtimeHourlyRate) : '');
    setOvHoliday(ex?.holidayDutyBonus !== undefined ? String(ex.holidayDutyBonus) : '');
    setOvLatePenalty(ex?.latePenaltyPerDay !== undefined ? String(ex.latePenaltyPerDay) : '');
    setOvAlphaPenalty(ex?.alphaPenaltyPerDay !== undefined ? String(ex.alphaPenaltyPerDay) : '');
    setOvPosAllow(ex?.positionAllowance !== undefined ? String(ex.positionAllowance) : '');
    setOvMealAllow(ex?.mealAllowance !== undefined ? String(ex.mealAllowance) : '');
    setOvTransAllow(ex?.transportAllowance !== undefined ? String(ex.transportAllowance) : '');
    setOvOtherAllow(ex?.otherAllowance !== undefined ? String(ex.otherAllowance) : '');
    setOvBonusThr(ex?.bonusThr !== undefined ? String(ex.bonusThr) : '');
    setOvReimburse(ex?.reimbursement !== undefined ? String(ex.reimbursement) : '');
    setOvKasbon(ex?.cashAdvanceDeduction !== undefined ? String(ex.cashAdvanceDeduction) : '');
    setOvOtherDed(ex?.otherDeduction !== undefined ? String(ex.otherDeduction) : '');
    setOvExtraEarn((ex?.extraEarnings ?? []).map((it) => ({ ...it })));
    setOvExtraDed((ex?.extraDeductions ?? []).map((it) => ({ ...it })));
    setOvBpjsKes(ex?.bpjsKesEnabled === true ? 'on' : ex?.bpjsKesEnabled === false ? 'off' : 'default');
    setOvBpjsTk(ex?.bpjsTkEnabled === true ? 'on' : ex?.bpjsTkEnabled === false ? 'off' : 'default');
    setOvPph21(ex?.pph21Enabled === true ? 'on' : ex?.pph21Enabled === false ? 'off' : 'default');
    setOvPtkp(ex?.ptkpStatus ?? 'TK/0');
    setOvNpwp(ex?.npwp ?? '');
    setOvBankName(ex?.bankName ?? '');
    setOvBankAcc(ex?.bankAccountNumber ?? '');
    setOvBankHolder(ex?.bankAccountHolder ?? '');
  }, [open, target, existingOverride]);

  const slipHistory = useMemo(() => {
    if (!archives || !target) return [];
    return Object.entries(archives)
      .map(([monthKey, arch]) => {
        const slip = arch.slips?.[target.employeeId];
        if (!slip) return null;
        return { monthKey, slip };
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x))
      .sort((a, b) => b.monthKey.localeCompare(a.monthKey));
  }, [archives, target]);

  if (!open || !target) return null;

  const estimatedBase =
    (parseOptionalNumber(ovBase) ?? settings.defaultBaseSalary) +
    (parseOptionalNumber(ovPosAllow) ?? settings.defaultPositionAllowance ?? 0) +
    (parseOptionalNumber(ovMealAllow) ?? settings.defaultMealAllowance ?? 0) +
    (parseOptionalNumber(ovTransAllow) ?? settings.defaultTransportAllowance ?? 0) +
    (parseOptionalNumber(ovOtherAllow) ?? 0);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (readOnly) {
      onClose();
      return;
    }
    const next: EmployeeSalaryOverride = {};
    const maybeAssign = (key: keyof EmployeeSalaryOverride, raw: string) => {
      const val = parseOptionalNumber(raw);
      if (val !== undefined) {
        (next as Record<string, unknown>)[key] = val;
      }
    };
    maybeAssign('baseSalary', ovBase);
    maybeAssign('overtimeHourlyRate', ovOt);
    maybeAssign('holidayDutyBonus', ovHoliday);
    maybeAssign('latePenaltyPerDay', ovLatePenalty);
    maybeAssign('alphaPenaltyPerDay', ovAlphaPenalty);
    maybeAssign('positionAllowance', ovPosAllow);
    maybeAssign('mealAllowance', ovMealAllow);
    maybeAssign('transportAllowance', ovTransAllow);
    maybeAssign('otherAllowance', ovOtherAllow);
    maybeAssign('bonusThr', ovBonusThr);
    maybeAssign('reimbursement', ovReimburse);
    maybeAssign('cashAdvanceDeduction', ovKasbon);
    maybeAssign('otherDeduction', ovOtherDed);

    const cleanEarn = ovExtraEarn
      .filter((it) => it.label.trim() && Number(it.amount) > 0)
      .map((it) => ({ id: it.id, label: it.label.trim(), amount: Math.round(Number(it.amount)) }));
    if (cleanEarn.length > 0) next.extraEarnings = cleanEarn;

    const cleanDed = ovExtraDed
      .filter((it) => it.label.trim() && Number(it.amount) > 0)
      .map((it) => ({ id: it.id, label: it.label.trim(), amount: Math.round(Number(it.amount)) }));
    if (cleanDed.length > 0) next.extraDeductions = cleanDed;

    if (ovBpjsKes !== 'default') next.bpjsKesEnabled = ovBpjsKes === 'on';
    if (ovBpjsTk !== 'default') next.bpjsTkEnabled = ovBpjsTk === 'on';
    if (ovPph21 !== 'default') next.pph21Enabled = ovPph21 === 'on';
    if (ovPtkp !== 'TK/0') next.ptkpStatus = ovPtkp;
    if (ovNpwp.trim()) next.npwp = ovNpwp.trim();
    if (ovBankName.trim()) next.bankName = ovBankName.trim();
    if (ovBankAcc.trim()) next.bankAccountNumber = ovBankAcc.trim();
    if (ovBankHolder.trim()) next.bankAccountHolder = ovBankHolder.trim();

    onSave(target.employeeId, Object.keys(next).length > 0 ? next : null);
    onClose();
  };

  const tabs: Array<{ id: 'pendapatan' | 'potongan' | 'pajak' | 'riwayat'; label: string }> = [
    { id: 'pendapatan', label: 'Gaji & Tunjangan' },
    { id: 'potongan', label: 'Potongan & Custom' },
    { id: 'pajak', label: 'BPJS, Pajak & Bank' },
    ...(archives ? [{ id: 'riwayat' as const, label: `Riwayat Slip (${slipHistory.length})` }] : []),
  ];

  return (
    <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[1px]">
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Pengaturan Gaji Karyawan — {target.name}
            </h3>
            <p className="text-xs text-slate-500">
              {target.nik} · {target.position} · {target.divisionName}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-slate-400 hover:bg-slate-100 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex overflow-x-auto border-b border-slate-200 bg-slate-50 px-5 text-xs font-semibold">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`shrink-0 border-b-2 px-3 py-2.5 cursor-pointer ${
                tab === t.id
                  ? 'border-[#163A6C] text-[#163A6C]'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="flex flex-1 flex-col overflow-hidden">
          <div className="flex-1 space-y-3 overflow-y-auto p-5 text-xs">
            {readOnly && readOnlyReason && tab !== 'riwayat' && (
              <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] font-medium text-amber-800">
                {readOnlyReason}
              </div>
            )}

            {tab === 'pendapatan' && (
              <>
                <p className="text-[11px] text-slate-500">
                  Kosongkan kolom untuk mengikuti tarif default perusahaan. Total Gaji Pokok + Tunjangan Tetap karyawan ini:{' '}
                  <strong className="font-mono text-[#163A6C]">{formatRupiah(estimatedBase)}</strong>/bln.
                </p>
                <fieldset disabled={readOnly} className="space-y-3 disabled:opacity-70">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <label className="block">
                      <span className="mb-1 block font-semibold text-slate-700">Gaji Pokok</span>
                      <input
                        type="number"
                        min={0}
                        value={ovBase}
                        onChange={(e) => setOvBase(e.target.value)}
                        placeholder={String(settings.defaultBaseSalary)}
                        className="h-9 w-full rounded-lg border border-slate-300 px-2.5 font-mono"
                      />
                    </label>
                    <label className="block">
                      <span className="mb-1 block font-semibold text-slate-700">Lembur / Jam</span>
                      <input
                        type="number"
                        min={0}
                        value={ovOt}
                        onChange={(e) => setOvOt(e.target.value)}
                        placeholder={String(settings.overtimeHourlyRate)}
                        className="h-9 w-full rounded-lg border border-slate-300 px-2.5 font-mono"
                      />
                    </label>
                    <label className="block">
                      <span className="mb-1 block font-semibold text-slate-700">Piket Libur</span>
                      <input
                        type="number"
                        min={0}
                        value={ovHoliday}
                        onChange={(e) => setOvHoliday(e.target.value)}
                        placeholder={String(settings.holidayDutyBonus)}
                        className="h-9 w-full rounded-lg border border-slate-300 px-2.5 font-mono"
                      />
                    </label>
                    <label className="block">
                      <span className="mb-1 block font-semibold text-slate-700">Tunj. Jabatan</span>
                      <input
                        type="number"
                        min={0}
                        value={ovPosAllow}
                        onChange={(e) => setOvPosAllow(e.target.value)}
                        placeholder={String(settings.defaultPositionAllowance ?? 0)}
                        className="h-9 w-full rounded-lg border border-slate-300 px-2.5 font-mono"
                      />
                    </label>
                    <label className="block">
                      <span className="mb-1 block font-semibold text-slate-700">Tunj. Makan</span>
                      <input
                        type="number"
                        min={0}
                        value={ovMealAllow}
                        onChange={(e) => setOvMealAllow(e.target.value)}
                        placeholder={String(settings.defaultMealAllowance ?? 0)}
                        className="h-9 w-full rounded-lg border border-slate-300 px-2.5 font-mono"
                      />
                    </label>
                    <label className="block">
                      <span className="mb-1 block font-semibold text-slate-700">Tunj. Transport</span>
                      <input
                        type="number"
                        min={0}
                        value={ovTransAllow}
                        onChange={(e) => setOvTransAllow(e.target.value)}
                        placeholder={String(settings.defaultTransportAllowance ?? 0)}
                        className="h-9 w-full rounded-lg border border-slate-300 px-2.5 font-mono"
                      />
                    </label>
                    <label className="block">
                      <span className="mb-1 block font-semibold text-slate-700">Tunj. Lainnya</span>
                      <input
                        type="number"
                        min={0}
                        value={ovOtherAllow}
                        onChange={(e) => setOvOtherAllow(e.target.value)}
                        placeholder="0"
                        className="h-9 w-full rounded-lg border border-slate-300 px-2.5 font-mono"
                      />
                    </label>
                    <label className="block">
                      <span className="mb-1 block font-semibold text-slate-700">Bonus / THR</span>
                      <input
                        type="number"
                        min={0}
                        value={ovBonusThr}
                        onChange={(e) => setOvBonusThr(e.target.value)}
                        placeholder="0"
                        className="h-9 w-full rounded-lg border border-slate-300 px-2.5 font-mono"
                      />
                    </label>
                    <label className="block">
                      <span className="mb-1 block font-semibold text-slate-700">
                        Reimbursement (Non-Pajak)
                      </span>
                      <input
                        type="number"
                        min={0}
                        value={ovReimburse}
                        onChange={(e) => setOvReimburse(e.target.value)}
                        placeholder="0"
                        className="h-9 w-full rounded-lg border border-slate-300 px-2.5 font-mono"
                      />
                    </label>
                  </div>

                  <div className="border-t border-slate-100 pt-3">
                    <div className="mb-2 flex items-center justify-between">
                      <span className="font-bold text-slate-700">Item Pendapatan Tambahan</span>
                      {!readOnly && (
                        <button
                          type="button"
                          onClick={() =>
                            setOvExtraEarn((prev) => [
                              ...prev,
                              { id: makeItemId('earn'), label: '', amount: 0 },
                            ])
                          }
                          className="inline-flex items-center gap-1 rounded border border-emerald-200 bg-emerald-50 px-2 py-1 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-100 cursor-pointer"
                        >
                          <Plus className="h-3 w-3" /> Tambah Item
                        </button>
                      )}
                    </div>
                    {ovExtraEarn.length === 0 ? (
                      <p className="text-[11px] text-slate-400">
                        Belum ada item pendapatan kustom.
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {ovExtraEarn.map((it, i) => (
                          <div key={it.id} className="flex items-center gap-2">
                            <input
                              type="text"
                              placeholder="Contoh: Insentif Proyek"
                              value={it.label}
                              onChange={(e) =>
                                setOvExtraEarn((prev) =>
                                  prev.map((x, idx) =>
                                    idx === i ? { ...x, label: e.target.value } : x,
                                  ),
                                )
                              }
                              className="h-8 flex-1 rounded-lg border border-slate-300 px-2.5"
                            />
                            <input
                              type="number"
                              min={0}
                              value={it.amount || ''}
                              placeholder="Rp"
                              onChange={(e) =>
                                setOvExtraEarn((prev) =>
                                  prev.map((x, idx) =>
                                    idx === i ? { ...x, amount: Number(e.target.value) || 0 } : x,
                                  ),
                                )
                              }
                              className="h-8 w-32 rounded-lg border border-slate-300 px-2.5 font-mono"
                            />
                            {!readOnly && (
                              <button
                                type="button"
                                onClick={() =>
                                  setOvExtraEarn((prev) => prev.filter((_, idx) => idx !== i))
                                }
                                className="rounded p-1.5 text-rose-500 hover:bg-rose-50 cursor-pointer"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </fieldset>
              </>
            )}

            {tab === 'potongan' && (
              <fieldset disabled={readOnly} className="space-y-3 disabled:opacity-70">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <label className="block">
                    <span className="mb-1 block font-semibold text-slate-700">
                      Potongan Terlambat / Hari (Rp)
                    </span>
                    <input
                      type="number"
                      min={0}
                      value={ovLatePenalty}
                      onChange={(e) => setOvLatePenalty(e.target.value)}
                      placeholder={`Default: ${settings.latePenaltyPerDay}`}
                      className="h-9 w-full rounded-lg border border-slate-300 px-2.5 font-mono"
                    />
                  </label>
                  <label className="block">
                    <span className="mb-1 block font-semibold text-slate-700">
                      Potongan Alpha / Hari (Rp)
                    </span>
                    <input
                      type="number"
                      min={0}
                      value={ovAlphaPenalty}
                      onChange={(e) => setOvAlphaPenalty(e.target.value)}
                      placeholder={`Default: ${settings.alphaPenaltyPerDay}`}
                      className="h-9 w-full rounded-lg border border-slate-300 px-2.5 font-mono"
                    />
                  </label>
                  <label className="block">
                    <span className="mb-1 block font-semibold text-slate-700">
                      Potongan Kasbon / Pinjaman (Rp)
                    </span>
                    <input
                      type="number"
                      min={0}
                      value={ovKasbon}
                      onChange={(e) => setOvKasbon(e.target.value)}
                      placeholder="0"
                      className="h-9 w-full rounded-lg border border-slate-300 px-2.5 font-mono"
                    />
                  </label>
                  <label className="block">
                    <span className="mb-1 block font-semibold text-slate-700">
                      Potongan Lainnya (Rp)
                    </span>
                    <input
                      type="number"
                      min={0}
                      value={ovOtherDed}
                      onChange={(e) => setOvOtherDed(e.target.value)}
                      placeholder="0"
                      className="h-9 w-full rounded-lg border border-slate-300 px-2.5 font-mono"
                    />
                  </label>
                </div>

                <div className="border-t border-slate-100 pt-3">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="font-bold text-slate-700">Item Potongan Tambahan</span>
                    {!readOnly && (
                      <button
                        type="button"
                        onClick={() =>
                          setOvExtraDed((prev) => [
                            ...prev,
                            { id: makeItemId('ded'), label: '', amount: 0 },
                          ])
                        }
                        className="inline-flex items-center gap-1 rounded border border-rose-200 bg-rose-50 px-2 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-100 cursor-pointer"
                      >
                        <Plus className="h-3 w-3" /> Tambah Item
                      </button>
                    )}
                  </div>
                  {ovExtraDed.length === 0 ? (
                    <p className="text-[11px] text-slate-400">Belum ada item potongan kustom.</p>
                  ) : (
                    <div className="space-y-2">
                      {ovExtraDed.map((it, i) => (
                        <div key={it.id} className="flex items-center gap-2">
                          <input
                            type="text"
                            placeholder="Contoh: Iuran Koperasi"
                            value={it.label}
                            onChange={(e) =>
                              setOvExtraDed((prev) =>
                                prev.map((x, idx) =>
                                  idx === i ? { ...x, label: e.target.value } : x,
                                ),
                              )
                            }
                            className="h-8 flex-1 rounded-lg border border-slate-300 px-2.5"
                          />
                          <input
                            type="number"
                            min={0}
                            value={it.amount || ''}
                            placeholder="Rp"
                            onChange={(e) =>
                              setOvExtraDed((prev) =>
                                prev.map((x, idx) =>
                                  idx === i ? { ...x, amount: Number(e.target.value) || 0 } : x,
                                ),
                              )
                            }
                            className="h-8 w-32 rounded-lg border border-slate-300 px-2.5 font-mono"
                          />
                          {!readOnly && (
                            <button
                              type="button"
                              onClick={() =>
                                setOvExtraDed((prev) => prev.filter((_, idx) => idx !== i))
                              }
                              className="rounded p-1.5 text-rose-500 hover:bg-rose-50 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </fieldset>
            )}

            {tab === 'pajak' && (
              <fieldset disabled={readOnly} className="space-y-3 disabled:opacity-70">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <label className="block">
                    <span className="mb-1 block font-semibold text-slate-700">BPJS Kesehatan</span>
                    <select
                      value={ovBpjsKes}
                      onChange={(e) => setOvBpjsKes(e.target.value as 'default' | 'on' | 'off')}
                      className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5"
                    >
                      <option value="default">
                        Default ({settings.bpjsKesEnabled ? 'Aktif' : 'Nonaktif'})
                      </option>
                      <option value="on">Aktif</option>
                      <option value="off">Nonaktif</option>
                    </select>
                  </label>
                  <label className="block">
                    <span className="mb-1 block font-semibold text-slate-700">
                      BPJS Ketenagakerjaan
                    </span>
                    <select
                      value={ovBpjsTk}
                      onChange={(e) => setOvBpjsTk(e.target.value as 'default' | 'on' | 'off')}
                      className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5"
                    >
                      <option value="default">
                        Default ({settings.bpjsTkEnabled ? 'Aktif' : 'Nonaktif'})
                      </option>
                      <option value="on">Aktif</option>
                      <option value="off">Nonaktif</option>
                    </select>
                  </label>
                  <label className="block">
                    <span className="mb-1 block font-semibold text-slate-700">PPh 21</span>
                    <select
                      value={ovPph21}
                      onChange={(e) => setOvPph21(e.target.value as 'default' | 'on' | 'off')}
                      className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5"
                    >
                      <option value="default">
                        Default ({settings.pph21Enabled ? 'Aktif' : 'Nonaktif'})
                      </option>
                      <option value="on">Aktif</option>
                      <option value="off">Nonaktif</option>
                    </select>
                  </label>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <label className="block">
                    <span className="mb-1 block font-semibold text-slate-700">
                      Status PTKP (Kategori TER)
                    </span>
                    <select
                      value={ovPtkp}
                      onChange={(e) => setOvPtkp(e.target.value as PtkpStatus)}
                      className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5"
                    >
                      {PTKP_OPTIONS.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block">
                    <span className="mb-1 block font-semibold text-slate-700">NPWP</span>
                    <input
                      type="text"
                      value={ovNpwp}
                      onChange={(e) => setOvNpwp(e.target.value)}
                      placeholder="00.000.000.0-000.000"
                      className="h-9 w-full rounded-lg border border-slate-300 px-2.5 font-mono"
                    />
                  </label>
                </div>

                <div className="border-t border-slate-100 pt-3">
                  <p className="mb-2 text-[11px] font-bold uppercase tracking-wide text-slate-500">
                    Info Rekening Pembayaran
                  </p>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <label className="block">
                      <span className="mb-1 block font-semibold text-slate-700">Nama Bank</span>
                      <input
                        type="text"
                        value={ovBankName}
                        onChange={(e) => setOvBankName(e.target.value)}
                        placeholder="BCA / Mandiri / BRI"
                        className="h-9 w-full rounded-lg border border-slate-300 px-2.5"
                      />
                    </label>
                    <label className="block">
                      <span className="mb-1 block font-semibold text-slate-700">No. Rekening</span>
                      <input
                        type="text"
                        value={ovBankAcc}
                        onChange={(e) => setOvBankAcc(e.target.value)}
                        placeholder="1234567890"
                        className="h-9 w-full rounded-lg border border-slate-300 px-2.5 font-mono"
                      />
                    </label>
                    <label className="block">
                      <span className="mb-1 block font-semibold text-slate-700">Atas Nama</span>
                      <input
                        type="text"
                        value={ovBankHolder}
                        onChange={(e) => setOvBankHolder(e.target.value)}
                        placeholder={target.name}
                        className="h-9 w-full rounded-lg border border-slate-300 px-2.5"
                      />
                    </label>
                  </div>
                </div>
              </fieldset>
            )}

            {tab === 'riwayat' && (
              <div className="space-y-2">
                {slipHistory.length === 0 ? (
                  <p className="rounded-lg border border-dashed border-slate-200 py-8 text-center text-slate-500">
                    Belum ada slip gaji yang difinalkan/dibayar untuk {target.name}.
                  </p>
                ) : (
                  slipHistory.map(({ monthKey, slip }) => (
                    <div
                      key={monthKey}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50/70 px-3.5 py-2.5"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-slate-900">
                            {formatMonthLabel(monthKey)}
                          </span>
                          <span
                            className={`rounded border px-1.5 py-0.5 text-[10px] font-bold ${statusBadgeClass(slip.status)}`}
                          >
                            {slip.status}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500">
                          {slip.slipNumber} · Tgl. gajian {formatDisplayDateID(slip.payDate)}
                        </p>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="font-mono font-extrabold text-emerald-700">
                          {formatRupiah(slip.row.netPay)}
                        </span>
                        {canExport && (
                          <button
                            type="button"
                            onClick={() =>
                              exportSinglePayslipPdf({
                                row: slip.row,
                                company,
                                monthKey,
                                status: slip.status,
                                signatoryName:
                                  settings.payrollSignatoryName || company?.directorName,
                                signatoryTitle: settings.payrollSignatoryTitle || 'HR & Finance',
                              })
                            }
                            className="inline-flex h-8 items-center gap-1 rounded-lg border border-blue-200 bg-white px-2.5 text-[11px] font-semibold text-[#163A6C] hover:bg-blue-50 cursor-pointer"
                          >
                            <Download className="h-3.5 w-3.5" />
                            PDF
                          </button>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>

          <div className="flex items-center justify-between border-t border-slate-200 bg-white px-5 py-3 text-xs">
            {!readOnly && tab !== 'riwayat' ? (
              <button
                type="button"
                onClick={() => {
                  onSave(target.employeeId, null);
                  onClose();
                }}
                className="inline-flex h-9 items-center gap-1 rounded-lg px-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset Default
              </button>
            ) : (
              <span />
            )}
            <div className="flex gap-2">
              <button
                type="button"
                onClick={onClose}
                className="h-9 rounded-lg border border-slate-200 px-4 font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                {tab === 'riwayat' || readOnly ? 'Tutup' : 'Batal'}
              </button>
              {!readOnly && tab !== 'riwayat' && (
                <button
                  type="submit"
                  className="h-9 rounded-lg bg-[#163A6C] px-4 font-semibold text-white hover:bg-[#0F2A50] cursor-pointer"
                >
                  Simpan Gaji Karyawan
                </button>
              )}
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
