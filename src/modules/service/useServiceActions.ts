import {
  ApprovalModule,
  ApprovalWorkflowConfig,
  DocumentRecord,
  ExpenseClaim,
  ExpenseClaimStatus,
  IncidentTicket,
  PmBastRecord,
  PmChecklistTemplate,
  UserAccount,
  UserRole,
} from '../../types';
import { advanceApprovalSteps, createInitialApprovalSteps } from '../../utils/approval';
import { notifyTelegramEvent } from '../../utils/telegram';
import { ModuleActionDeps } from '../shared/types';

export interface UseServiceActionsDeps extends ModuleActionDeps {
  todayISO: string;
  currentUser: UserAccount | null;
  actorRole: UserRole;
  actorRoles?: UserRole[];
  activeActorEmployeeId?: string;
  getEmployeeWorkflow: (module: ApprovalModule, employeeId: string) => ApprovalWorkflowConfig;
}

export function useServiceActions({
  state,
  setState,
  appendAudit,
  showToast,
  todayISO,
  currentUser,
  actorRole,
  actorRoles,
  activeActorEmployeeId,
  getEmployeeWorkflow,
}: UseServiceActionsDeps) {
  // Incident Tickets & SLA handlers
  const handleAddTicket = (ticket: Omit<IncidentTicket, 'id' | 'ticketNumber' | 'createdAt'>) => {
    const createdAt = new Date().toISOString();
    const monthTag = todayISO.slice(0, 7).replace('-', '');
    setState((prev) => {
      const seq =
        prev.incidentTickets.filter((t) =>
          t.ticketNumber.startsWith(`TKT-${monthTag}-`),
        ).length + 1;
      const ticketNumber = `TKT-${monthTag}-${String(seq).padStart(3, '0')}`;
      const newTicket: IncidentTicket = {
        ...ticket,
        id: `tkt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        ticketNumber,
        createdAt,
      };
      return {
        ...prev,
        incidentTickets: [newTicket, ...prev.incidentTickets],
        auditLogs: appendAudit(
          prev,
          'Tiket & SLA',
          'Buat Tiket',
          `${ticketNumber} — ${ticket.title} (${ticket.severity})`,
        ),
      };
    });
    showToast('Tiket gangguan baru berhasil dibuat.');
    const ticketDivName = state.divisions.find((d) => d.id === ticket.divisionId)?.name;
    notifyTelegramEvent(
      state.telegramSettings,
      'ticketCreated',
      `[${state.company.name}] Tiket Gangguan Baru (${ticket.severity})\n• Judul: ${ticket.title}${ticketDivName ? `\n• Divisi: ${ticketDivName}` : ''}\n• Pelanggan: ${ticket.customerName || '-'}\n• Target SLA: ${ticket.slaTargetMinutes} menit`,
      { divisionId: ticket.divisionId, divisions: state.divisions },
    );
  };

  const handleUpdateTicket = (ticket: IncidentTicket) => {
    setState((prev) => ({
      ...prev,
      incidentTickets: prev.incidentTickets.map((t) =>
        t.id === ticket.id ? ticket : t,
      ),
      auditLogs: appendAudit(
        prev,
        'Tiket & SLA',
        'Perbarui Tiket',
        `${ticket.ticketNumber} — ${ticket.status}`,
      ),
    }));
    showToast(`Tiket ${ticket.ticketNumber} diperbarui (${ticket.status}).`);
  };

  const handleDeleteTicket = (id: string) => {
    setState((prev) => {
      const target = prev.incidentTickets.find((t) => t.id === id);
      return {
        ...prev,
        incidentTickets: prev.incidentTickets.filter((t) => t.id !== id),
        auditLogs: appendAudit(
          prev,
          'Tiket & SLA',
          'Hapus Tiket',
          target ? `${target.ticketNumber} — ${target.title}` : id,
        ),
      };
    });
    showToast('Tiket gangguan dihapus.');
  };

  // PM & BAST Digital handlers
  const handleAddPmTemplate = (tpl: Omit<PmChecklistTemplate, 'id'>) => {
    const id = `pmt-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    setState((prev) => ({
      ...prev,
      pmTemplates: [...prev.pmTemplates, { ...tpl, id }],
      auditLogs: appendAudit(prev, 'PM & BAST', 'Tambah Template PM', tpl.name),
    }));
    showToast(`Template "${tpl.name}" ditambahkan.`);
  };

  const handleUpdatePmTemplate = (tpl: PmChecklistTemplate) => {
    setState((prev) => ({
      ...prev,
      pmTemplates: prev.pmTemplates.map((t) => (t.id === tpl.id ? tpl : t)),
      auditLogs: appendAudit(prev, 'PM & BAST', 'Ubah Template PM', tpl.name),
    }));
    showToast(`Template "${tpl.name}" diperbarui.`);
  };

  const handleDeletePmTemplate = (id: string) => {
    setState((prev) => {
      const target = prev.pmTemplates.find((t) => t.id === id);
      return {
        ...prev,
        pmTemplates: prev.pmTemplates.filter((t) => t.id !== id),
        auditLogs: appendAudit(prev, 'PM & BAST', 'Hapus Template PM', target?.name ?? id),
      };
    });
    showToast('Template PM dihapus.');
  };

  const handleAddPmRecord = (rec: Omit<PmBastRecord, 'id' | 'docNumber' | 'createdAt'>) => {
    const createdAt = new Date().toISOString();
    const monthTag = todayISO.slice(0, 7).replace('-', '');
    setState((prev) => {
      const seq =
        prev.pmRecords.filter((r) => r.docNumber.startsWith(`BAST-${monthTag}-`)).length + 1;
      const docNumber = `BAST-${monthTag}-${String(seq).padStart(3, '0')}`;
      const nextRec: PmBastRecord = {
        ...rec,
        id: `bast-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        docNumber,
        createdAt,
      };
      return {
        ...prev,
        pmRecords: [nextRec, ...prev.pmRecords],
        auditLogs: appendAudit(
          prev,
          'PM & BAST',
          'Buat BAST Digital',
          `${docNumber} — ${rec.customerName || rec.assetType}`,
        ),
      };
    });
    showToast('Dokumen PM / BAST Digital berhasil disimpan.');
  };

  const handleUpdatePmRecord = (rec: PmBastRecord) => {
    setState((prev) => ({
      ...prev,
      pmRecords: prev.pmRecords.map((r) => (r.id === rec.id ? rec : r)),
      auditLogs: appendAudit(
        prev,
        'PM & BAST',
        'Perbarui BAST Digital',
        `${rec.docNumber} — ${rec.status}`,
      ),
    }));
    showToast(`Dokumen ${rec.docNumber} diperbarui.`);
  };

  const handleDeletePmRecord = (id: string) => {
    setState((prev) => {
      const target = prev.pmRecords.find((r) => r.id === id);
      return {
        ...prev,
        pmRecords: prev.pmRecords.filter((r) => r.id !== id),
        auditLogs: appendAudit(
          prev,
          'PM & BAST',
          'Hapus BAST Digital',
          target ? `${target.docNumber} — ${target.customerName || target.assetType}` : id,
        ),
      };
    });
    showToast('Dokumen PM / BAST dihapus.');
  };

  // Reimbursement & Kasbon handlers
  const handleAddExpenseClaim = (claim: Omit<ExpenseClaim, 'id' | 'status' | 'createdAt'>) => {
    const id = `exp-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    const createdAt = new Date().toISOString();
    const wf = getEmployeeWorkflow('reimburse', claim.employeeId);
    const steps = createInitialApprovalSteps(wf);
    setState((prev) => {
      const emp = prev.employees.find((e) => e.id === claim.employeeId);
      return {
        ...prev,
        expenseClaims: [
          {
            ...claim,
            id,
            status: 'Menunggu',
            createdAt,
            approvalSteps: steps.length > 0 ? steps : undefined,
            currentApprovalLevel: steps.length > 0 ? 1 : undefined,
          },
          ...prev.expenseClaims,
        ],
        auditLogs: appendAudit(
          prev,
          'Reimbursement',
          'Ajukan Klaim',
          `${emp?.name ?? claim.employeeId} — ${claim.type} Rp${claim.amount.toLocaleString('id-ID')}`,
        ),
      };
    });
    showToast('Pengajuan klaim berhasil dikirim.');
  };

  const handleUpdateExpenseClaimStatus = (
    id: string,
    status: ExpenseClaimStatus,
    reviewerNote?: string,
  ) => {
    const now = new Date().toISOString();
    if (status === 'Disetujui' || status === 'Ditolak') {
      const current = state.expenseClaims.find((c) => c.id === id);
      if (!current) return;
      const wf = getEmployeeWorkflow('reimburse', current.employeeId);
      const actorName = currentUser?.displayName || actorRole;
      const res = advanceApprovalSteps({
        existingSteps: current.approvalSteps,
        workflow: wf,
        actorRole,
        actorRoles,
        actorName,
        actorEmployeeId: activeActorEmployeeId,
        decision: status,
        note: reviewerNote,
        timestamp: now,
      });
      if (!res.allowed) {
        showToast(res.denyReason || 'Tidak dapat memproses tahap persetujuan ini.');
        return;
      }

      setState((prev) => {
        const target = prev.expenseClaims.find((c) => c.id === id);
        const emp = target ? prev.employees.find((e) => e.id === target.employeeId) : undefined;
        const auditAction =
          res.finalStatus === 'Menunggu'
            ? `Setujui Klaim Tahap ${res.actedLevel}/${res.totalLevels}`
            : `Status Klaim: ${res.finalStatus}${res.totalLevels > 1 ? ` (L${res.actedLevel}/${res.totalLevels})` : ''}`;
        return {
          ...prev,
          expenseClaims: prev.expenseClaims.map((c) =>
            c.id === id
              ? {
                  ...c,
                  status: res.finalStatus,
                  approvalSteps: res.nextSteps.length > 0 ? res.nextSteps : c.approvalSteps,
                  currentApprovalLevel: res.nextLevel || c.currentApprovalLevel,
                  rejectionReason: res.rejectionReason ?? c.rejectionReason,
                  reviewerNote: reviewerNote ?? c.reviewerNote,
                  reviewedAt: res.finalStatus !== 'Menunggu' ? now : c.reviewedAt,
                }
              : c,
          ),
          auditLogs: appendAudit(
            prev,
            'Reimbursement',
            auditAction,
            `${emp?.name ?? id} — ${target?.type ?? ''}${reviewerNote ? ` · ${reviewerNote}` : ''}`,
          ),
        };
      });
      if (res.finalStatus === 'Menunggu') {
        showToast(`Klaim disetujui Tahap ${res.actedLevel}/${res.totalLevels} — menunggu tahap berikutnya.`);
      } else {
        showToast(`Status klaim diubah menjadi ${res.finalStatus}.`);
      }
      return;
    }

    setState((prev) => {
      const target = prev.expenseClaims.find((c) => c.id === id);
      const emp = target ? prev.employees.find((e) => e.id === target.employeeId) : undefined;
      return {
        ...prev,
        expenseClaims: prev.expenseClaims.map((c) =>
          c.id === id
            ? {
                ...c,
                status,
                reviewerNote: reviewerNote ?? c.reviewerNote,
                paidAt: status === 'Dibayar' ? now : c.paidAt,
              }
            : c,
        ),
        auditLogs: appendAudit(
          prev,
          'Reimbursement',
          `Status Klaim: ${status}`,
          `${emp?.name ?? id} — ${target?.type ?? ''}`,
        ),
      };
    });
    showToast(`Status klaim diubah menjadi ${status}.`);
  };

  const handleDeleteExpenseClaim = (id: string) => {
    setState((prev) => {
      const target = prev.expenseClaims.find((c) => c.id === id);
      return {
        ...prev,
        expenseClaims: prev.expenseClaims.filter((c) => c.id !== id),
        auditLogs: appendAudit(
          prev,
          'Reimbursement',
          'Hapus Klaim',
          target ? `${target.type} — ${target.description}` : id,
        ),
      };
    });
    showToast('Pengajuan klaim dihapus.');
  };

  // Documents & SOP handlers
  const handleAddDocument = (doc: Omit<DocumentRecord, 'id' | 'createdAt' | 'updatedAt'>) => {
    const now = new Date().toISOString();
    const id = `doc-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    setState((prev) => ({
      ...prev,
      documents: [{ ...doc, id, createdAt: now, updatedAt: now }, ...prev.documents],
      auditLogs: appendAudit(prev, 'Dokumen', 'Tambah Dokumen', `${doc.code} — ${doc.title}`),
    }));
    showToast(`Dokumen "${doc.title}" ditambahkan.`);
  };

  const handleUpdateDocument = (doc: DocumentRecord) => {
    setState((prev) => ({
      ...prev,
      documents: prev.documents.map((d) => (d.id === doc.id ? doc : d)),
      auditLogs: appendAudit(prev, 'Dokumen', 'Perbarui Dokumen', `${doc.code} — ${doc.title}`),
    }));
    showToast(`Dokumen "${doc.title}" diperbarui.`);
  };

  const handleDeleteDocument = (id: string) => {
    setState((prev) => {
      const target = prev.documents.find((d) => d.id === id);
      return {
        ...prev,
        documents: prev.documents.filter((d) => d.id !== id),
        auditLogs: appendAudit(
          prev,
          'Dokumen',
          'Hapus Dokumen',
          target ? `${target.code} — ${target.title}` : id,
        ),
      };
    });
    showToast('Dokumen dihapus.');
  };

  return {
    handleAddTicket,
    handleUpdateTicket,
    handleDeleteTicket,
    handleAddPmTemplate,
    handleUpdatePmTemplate,
    handleDeletePmTemplate,
    handleAddPmRecord,
    handleUpdatePmRecord,
    handleDeletePmRecord,
    handleAddExpenseClaim,
    handleUpdateExpenseClaimStatus,
    handleDeleteExpenseClaim,
    handleAddDocument,
    handleUpdateDocument,
    handleDeleteDocument,
  };
}
