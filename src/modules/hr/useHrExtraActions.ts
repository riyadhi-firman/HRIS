import {
  EmployeeCertification,
  EmployeeLifecyclePlan,
  EmployeeSalaryOverride,
  KpiEvaluation,
  PayrollPeriodArchive,
  PayrollSettings,
  PayrollSlipSnapshot,
} from '../../types';
import { PayrollRow } from '../../utils/payroll';
import { ModuleActionDeps } from '../shared/types';

export function useHrExtraActions({
  setState,
  appendAudit,
  showToast,
}: Omit<ModuleActionDeps, 'state'>) {
  // KPI, Contracts & Certifications handlers
  const handleAddCertification = (cert: Omit<EmployeeCertification, 'id'>) => {
    const id = `cert-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setState((prev) => {
      const emp = prev.employees.find((e) => e.id === cert.employeeId);
      return {
        ...prev,
        employeeCertifications: [{ ...cert, id }, ...prev.employeeCertifications],
        auditLogs: appendAudit(
          prev,
          'KPI & Kontrak',
          'Tambah Sertifikasi',
          `${emp?.name ?? cert.employeeId} — ${cert.name}`,
        ),
      };
    });
    showToast(`Sertifikasi "${cert.name}" ditambahkan.`);
  };

  const handleDeleteCertification = (id: string) => {
    setState((prev) => {
      const target = prev.employeeCertifications.find((c) => c.id === id);
      return {
        ...prev,
        employeeCertifications: prev.employeeCertifications.filter((c) => c.id !== id),
        auditLogs: appendAudit(
          prev,
          'KPI & Kontrak',
          'Hapus Sertifikasi',
          target?.name ?? id,
        ),
      };
    });
    showToast('Sertifikasi dihapus.');
  };

  const handleSaveKpiEvaluation = (evalItem: Omit<KpiEvaluation, 'id' | 'updatedAt'>) => {
    const updatedAt = new Date().toISOString();
    setState((prev) => {
      const emp = prev.employees.find((e) => e.id === evalItem.employeeId);
      const existingIdx = prev.kpiEvaluations.findIndex(
        (k) => k.employeeId === evalItem.employeeId && k.monthKey === evalItem.monthKey,
      );
      const nextList = prev.kpiEvaluations.slice();
      if (existingIdx >= 0) {
        nextList[existingIdx] = {
          ...nextList[existingIdx],
          ...evalItem,
          updatedAt,
        };
      } else {
        nextList.unshift({
          ...evalItem,
          id: `kpi-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          updatedAt,
        });
      }
      return {
        ...prev,
        kpiEvaluations: nextList,
        auditLogs: appendAudit(
          prev,
          'KPI & Kontrak',
          'Simpan Evaluasi KPI',
          `${emp?.name ?? evalItem.employeeId} (${evalItem.monthKey})`,
        ),
      };
    });
    showToast('Evaluasi KPI berhasil disimpan.');
  };

  // Onboarding & Offboarding handlers
  const handleAddLifecyclePlan = (plan: Omit<EmployeeLifecyclePlan, 'id' | 'createdAt'>) => {
    const id = `lc-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    const createdAt = new Date().toISOString();
    setState((prev) => {
      const emp = prev.employees.find((e) => e.id === plan.employeeId);
      return {
        ...prev,
        lifecyclePlans: [{ ...plan, id, createdAt }, ...prev.lifecyclePlans],
        auditLogs: appendAudit(
          prev,
          'Onboarding',
          `Buat Checklist ${plan.type}`,
          emp?.name ?? plan.employeeId,
        ),
      };
    });
    showToast(`Checklist ${plan.type} berhasil dibuat.`);
  };

  const handleUpdateLifecyclePlan = (plan: EmployeeLifecyclePlan) => {
    setState((prev) => ({
      ...prev,
      lifecyclePlans: prev.lifecyclePlans.map((p) => (p.id === plan.id ? plan : p)),
    }));
  };

  const handleDeleteLifecyclePlan = (id: string) => {
    setState((prev) => {
      const target = prev.lifecyclePlans.find((p) => p.id === id);
      const emp = target ? prev.employees.find((e) => e.id === target.employeeId) : undefined;
      return {
        ...prev,
        lifecyclePlans: prev.lifecyclePlans.filter((p) => p.id !== id),
        auditLogs: appendAudit(
          prev,
          'Onboarding',
          'Hapus Checklist',
          `${target?.type ?? ''} — ${emp?.name ?? id}`,
        ),
      };
    });
    showToast('Checklist dihapus.');
  };

  // Payroll settings & per-employee override handlers
  const handleUpdatePayrollSettings = (payrollSettings: PayrollSettings) => {
    setState((prev) => ({
      ...prev,
      payrollSettings,
      auditLogs: appendAudit(
        prev,
        'Payroll',
        'Ubah Aturan Payroll',
        `Gaji pokok default Rp ${payrollSettings.defaultBaseSalary.toLocaleString('id-ID')}, lembur Rp ${payrollSettings.overtimeHourlyRate.toLocaleString('id-ID')}/jam`,
      ),
    }));
    showToast('Aturan tarif & potongan payroll disimpan.');
  };

  const handleUpdateSalaryOverride = (
    employeeId: string,
    override: EmployeeSalaryOverride | null,
  ) => {
    setState((prev) => {
      const empName = prev.employees.find((e) => e.id === employeeId)?.name ?? employeeId;
      const next = { ...prev.salaryOverrides };
      if (!override) {
        delete next[employeeId];
      } else {
        next[employeeId] = override;
      }
      return {
        ...prev,
        salaryOverrides: next,
        auditLogs: appendAudit(
          prev,
          'Payroll',
          override ? 'Ubah Tarif Khusus Karyawan' : 'Reset Tarif Khusus Karyawan',
          empName,
        ),
      };
    });
    showToast('Tarif khusus karyawan diperbarui.');
  };

  const handleFinalizePayrollPeriod = (
    monthKey: string,
    payDate: string,
    rows: PayrollRow[],
    note?: string,
  ) => {
    const finalizedAt = new Date().toISOString();
    setState((prev) => {
      const existing = prev.payrollArchives?.[monthKey];
      const slips: Record<string, PayrollSlipSnapshot> = {};
      rows.forEach((row) => {
        const prevSlip = existing?.slips?.[row.employeeId];
        slips[row.employeeId] = {
          employeeId: row.employeeId,
          slipNumber: row.slipNumber,
          payDate,
          status: prevSlip?.status === 'Dibayar' ? 'Dibayar' : 'Final',
          paidAt: prevSlip?.paidAt,
          row: { ...row, payDate },
        };
      });
      const allPaid =
        rows.length > 0 && rows.every((r) => slips[r.employeeId]?.status === 'Dibayar');
      const nextArchive: PayrollPeriodArchive = {
        monthKey,
        status: allPaid ? 'Dibayar' : 'Final',
        payDate,
        finalizedAt,
        paidAt: allPaid ? existing?.paidAt || finalizedAt : undefined,
        note: note ?? existing?.note,
        slips,
      };
      return {
        ...prev,
        payrollArchives: {
          ...(prev.payrollArchives ?? {}),
          [monthKey]: nextArchive,
        },
        auditLogs: appendAudit(
          prev,
          'Payroll',
          'Finalisasi Periode Payroll',
          `Periode ${monthKey} dikunci (${rows.length} slip, tgl gajian ${payDate})`,
        ),
      };
    });
    showToast(`Periode ${monthKey} difinalkan & dikunci.`);
  };

  const handleMarkPayrollSlipPaid = (
    monthKey: string,
    employeeId: string,
    payDate?: string,
    rows?: PayrollRow[],
  ) => {
    const paidAt = new Date().toISOString();
    setState((prev) => {
      const existing = prev.payrollArchives?.[monthKey];
      let slips: Record<string, PayrollSlipSnapshot> = existing
        ? { ...existing.slips }
        : {};

      // Auto-snapshot if marking paid directly from Draft
      if (!existing && rows && rows.length > 0) {
        const effectivePayDate = payDate || `${monthKey}-25`;
        rows.forEach((row) => {
          slips[row.employeeId] = {
            employeeId: row.employeeId,
            slipNumber: row.slipNumber,
            payDate: effectivePayDate,
            status: 'Final',
            row: { ...row, payDate: effectivePayDate },
          };
        });
      }

      const targetSlip = slips[employeeId];
      if (!targetSlip) return prev;

      slips[employeeId] = {
        ...targetSlip,
        status: 'Dibayar',
        paidAt,
      };
      const allSlips = Object.values(slips);
      const allPaid = allSlips.length > 0 && allSlips.every((s) => s.status === 'Dibayar');
      const empName = prev.employees.find((e) => e.id === employeeId)?.name ?? targetSlip.row.name;

      return {
        ...prev,
        payrollArchives: {
          ...(prev.payrollArchives ?? {}),
          [monthKey]: {
            monthKey,
            status: allPaid ? 'Dibayar' : 'Final',
            payDate: existing?.payDate || payDate || targetSlip.payDate,
            finalizedAt: existing?.finalizedAt || paidAt,
            paidAt: allPaid ? paidAt : existing?.paidAt,
            note: existing?.note,
            slips,
          },
        },
        auditLogs: appendAudit(
          prev,
          'Payroll',
          'Tandai Slip Dibayar',
          `${empName} (${monthKey} · ${targetSlip.slipNumber})`,
        ),
      };
    });
    showToast('Slip gaji ditandai sudah dibayar.');
  };

  const handleMarkAllPayrollPaid = (
    monthKey: string,
    payDate: string,
    rows: PayrollRow[],
  ) => {
    const paidAt = new Date().toISOString();
    setState((prev) => {
      const existing = prev.payrollArchives?.[monthKey];
      const slips: Record<string, PayrollSlipSnapshot> = {};
      if (existing && (existing.status === 'Final' || existing.status === 'Dibayar')) {
        Object.values(existing.slips).forEach((s) => {
          slips[s.employeeId] = {
            ...s,
            status: 'Dibayar',
            paidAt: s.paidAt || paidAt,
          };
        });
      } else {
        rows.forEach((row) => {
          slips[row.employeeId] = {
            employeeId: row.employeeId,
            slipNumber: row.slipNumber,
            payDate,
            status: 'Dibayar',
            paidAt,
            row: { ...row, payDate },
          };
        });
      }
      return {
        ...prev,
        payrollArchives: {
          ...(prev.payrollArchives ?? {}),
          [monthKey]: {
            monthKey,
            status: 'Dibayar',
            payDate: existing?.payDate || payDate,
            finalizedAt: existing?.finalizedAt || paidAt,
            paidAt,
            note: existing?.note,
            slips,
          },
        },
        auditLogs: appendAudit(
          prev,
          'Payroll',
          'Tandai Semua Slip Dibayar',
          `Periode ${monthKey} (${Object.keys(slips).length} karyawan)`,
        ),
      };
    });
    showToast(`Seluruh slip periode ${monthKey} ditandai Dibayar.`);
  };

  const handleFinalizePayrollSlip = (
    monthKey: string,
    row: PayrollRow,
    payDate: string,
  ) => {
    const finalizedAt = new Date().toISOString();
    setState((prev) => {
      const existing = prev.payrollArchives?.[monthKey];
      const prevSlip = existing?.slips?.[row.employeeId];
      const slips: Record<string, PayrollSlipSnapshot> = {
        ...(existing?.slips ?? {}),
        [row.employeeId]: {
          employeeId: row.employeeId,
          slipNumber: row.slipNumber,
          payDate,
          status: prevSlip?.status === 'Dibayar' ? 'Dibayar' : 'Final',
          paidAt: prevSlip?.paidAt,
          row: { ...row, payDate },
        },
      };
      const allSlips = Object.values(slips);
      const activeCount = prev.employees.filter((e) => e.status === 'Aktif').length;
      const allPaid =
        activeCount > 0 &&
        allSlips.length >= activeCount &&
        allSlips.every((s) => s.status === 'Dibayar');
      return {
        ...prev,
        payrollArchives: {
          ...(prev.payrollArchives ?? {}),
          [monthKey]: {
            monthKey,
            status: allPaid ? 'Dibayar' : 'Final',
            payDate: existing?.payDate || payDate,
            finalizedAt: existing?.finalizedAt || finalizedAt,
            paidAt: allPaid ? existing?.paidAt || finalizedAt : undefined,
            note: existing?.note,
            slips,
          },
        },
        auditLogs: appendAudit(
          prev,
          'Payroll',
          'Finalisasi Slip Karyawan',
          `${row.name} (${monthKey} · ${row.slipNumber})`,
        ),
      };
    });
    showToast(`Slip ${row.name} (${monthKey}) difinalkan & dikunci.`);
  };

  const handleReopenPayrollSlip = (monthKey: string, employeeId: string) => {
    setState((prev) => {
      const existing = prev.payrollArchives?.[monthKey];
      if (!existing || !existing.slips[employeeId]) return prev;
      const empName =
        prev.employees.find((e) => e.id === employeeId)?.name ??
        existing.slips[employeeId].row.name;
      const nextSlips = { ...existing.slips };
      delete nextSlips[employeeId];
      const nextArchives = { ...(prev.payrollArchives ?? {}) };
      const remaining = Object.values(nextSlips);
      if (remaining.length === 0) {
        delete nextArchives[monthKey];
      } else {
        const allPaid = remaining.every((s) => s.status === 'Dibayar');
        nextArchives[monthKey] = {
          ...existing,
          status: allPaid ? 'Dibayar' : 'Final',
          paidAt: allPaid ? existing.paidAt : undefined,
          slips: nextSlips,
        };
      }
      return {
        ...prev,
        payrollArchives: nextArchives,
        auditLogs: appendAudit(
          prev,
          'Payroll',
          'Buka Kembali Slip Karyawan',
          `${empName} (${monthKey}) dikembalikan ke Draft`,
        ),
      };
    });
    showToast('Slip karyawan dibuka kembali ke Draft.');
  };

  const handleReopenPayrollPeriod = (monthKey: string) => {
    setState((prev) => {
      const next = { ...(prev.payrollArchives ?? {}) };
      delete next[monthKey];
      return {
        ...prev,
        payrollArchives: next,
        auditLogs: appendAudit(
          prev,
          'Payroll',
          'Buka Kembali Periode Payroll',
          `Periode ${monthKey} dikembalikan ke status Draft`,
        ),
      };
    });
    showToast(`Periode ${monthKey} dibuka kembali ke Draft.`);
  };

  return {
    handleAddCertification,
    handleDeleteCertification,
    handleSaveKpiEvaluation,
    handleAddLifecyclePlan,
    handleUpdateLifecyclePlan,
    handleDeleteLifecyclePlan,
    handleUpdatePayrollSettings,
    handleUpdateSalaryOverride,
    handleFinalizePayrollPeriod,
    handleFinalizePayrollSlip,
    handleMarkPayrollSlipPaid,
    handleMarkAllPayrollPaid,
    handleReopenPayrollSlip,
    handleReopenPayrollPeriod,
  };
}
