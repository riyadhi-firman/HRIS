import {
  EmployeeCertification,
  EmployeeLifecyclePlan,
  EmployeeSalaryOverride,
  KpiEvaluation,
  PayrollSettings,
} from '../../types';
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

  return {
    handleAddCertification,
    handleDeleteCertification,
    handleSaveKpiEvaluation,
    handleAddLifecyclePlan,
    handleUpdateLifecyclePlan,
    handleDeleteLifecyclePlan,
    handleUpdatePayrollSettings,
    handleUpdateSalaryOverride,
  };
}
