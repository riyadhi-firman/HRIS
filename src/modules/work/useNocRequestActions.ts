import {
  AppState,
  NocJobRequest,
  UserAccount,
  WorkTask,
} from '../../types';
import {
  NocRequestFormPayload,
  ScheduleNocRequestPayload,
} from '../../components/NocJobRequestsPanel';
import { generateNocRequestNumber } from '../../utils/nocRequest';
import {
  buildTaskToolRequestLines,
  generateTaskToolRequestNumber,
} from '../../utils/taskToolRequest';
import { notifyTelegramEvent } from '../../utils/telegram';
import { ModuleActionDeps } from '../shared/types';

export interface UseNocRequestActionsDeps extends ModuleActionDeps {
  currentUser: UserAccount | null;
  fallbackEmployeeId: string;
  getCurrentActorName: (prev?: AppState) => string;
}

export function useNocRequestActions({
  state,
  setState,
  appendAudit,
  showToast,
  currentUser,
  fallbackEmployeeId,
  getCurrentActorName,
}: UseNocRequestActionsDeps) {
  const handleAddNocJobRequest = (payload: NocRequestFormPayload) => {
    const nowISO = new Date().toISOString();
    const requestNumber = generateNocRequestNumber(
      state.nocJobRequests ?? [],
      payload.requestedDate,
    );
    const targetDivName =
      state.divisions.find((d) => d.id === payload.targetDivisionId)?.name ?? '-';
    const tgSettingsSnapshot = state.telegramSettings;
    const divisionsSnapshot = state.divisions;
    const actorNameSnapshot = getCurrentActorName(state);

    setState((prev) => {
      const list = prev.nocJobRequests ?? [];
      const actorName = getCurrentActorName(prev);
      const actorEmpId = currentUser?.employeeId || fallbackEmployeeId || undefined;
      const newReq: NocJobRequest = {
        id: `nocr-${Date.now()}`,
        requestNumber: generateNocRequestNumber(list, payload.requestedDate),
        ...payload,
        requestedByEmployeeId: actorEmpId,
        requestedByName: actorName,
        status: 'Menunggu Jadwal',
        createdAt: nowISO,
      };
      const divName = prev.divisions.find((d) => d.id === payload.targetDivisionId)?.name ?? '-';
      return {
        ...prev,
        nocJobRequests: [newReq, ...list],
        auditLogs: appendAudit(
          prev,
          'Pekerjaan',
          'Pengajuan Pekerjaan NOC',
          `${newReq.requestNumber} · ${newReq.title} → ${divName}`,
        ),
      };
    });
    notifyTelegramEvent(
      tgSettingsSnapshot,
      'nocJobRequest',
      `📡 Pengajuan Pekerjaan NOC Baru\nNo: ${requestNumber}\nJudul: ${payload.title}\nPelanggan: ${payload.customerName || '-'}\nDivisi Tujuan: ${targetDivName}\nPrioritas: ${payload.priority}\nTarget Tanggal: ${payload.requestedDate}\nDiajukan oleh: ${actorNameSnapshot}`,
      { divisionId: payload.targetDivisionId, divisions: divisionsSnapshot },
    );
    showToast('Pengajuan pekerjaan dari NOC dikirim ke leader divisi.');
  };

  const handleUpdateNocJobRequest = (req: NocJobRequest) => {
    const nowISO = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      nocJobRequests: (prev.nocJobRequests ?? []).map((r) =>
        r.id === req.id ? { ...req, updatedAt: nowISO } : r,
      ),
      auditLogs: appendAudit(
        prev,
        'Pekerjaan',
        'Ubah Pengajuan NOC',
        `${req.requestNumber} · ${req.title}`,
      ),
    }));
    showToast(`Pengajuan ${req.requestNumber} diperbarui.`);
  };

  const handleDeleteNocJobRequest = (id: string) => {
    setState((prev) => {
      const target = (prev.nocJobRequests ?? []).find((r) => r.id === id);
      return {
        ...prev,
        nocJobRequests: (prev.nocJobRequests ?? []).filter((r) => r.id !== id),
        auditLogs: appendAudit(
          prev,
          'Pekerjaan',
          'Hapus Pengajuan NOC',
          target ? `${target.requestNumber} · ${target.title}` : id,
        ),
      };
    });
    showToast('Pengajuan NOC dihapus.');
  };

  const handleScheduleNocJobRequest = (
    requestId: string,
    payload: ScheduleNocRequestPayload,
  ) => {
    const nowMs = Date.now();
    const nowISO = new Date(nowMs).toISOString();
    setState((prev) => {
      const list = prev.nocJobRequests ?? [];
      const req = list.find((r) => r.id === requestId);
      if (!req) return prev;
      const actorName = getCurrentActorName(prev);
      const existingTask = req.scheduledTaskId
        ? prev.workTasks.find((t) => t.id === req.scheduledTaskId)
        : undefined;

      let nextWorkTasks = prev.workTasks;
      let nextToolReqs = prev.taskToolRequests ?? [];
      const taskId = existingTask?.id ?? `task-${nowMs}`;

      if (existingTask) {
        nextWorkTasks = prev.workTasks.map((t) =>
          t.id === existingTask.id
            ? {
                ...t,
                date: payload.date,
                divisionId: payload.divisionId,
                assigneeIds: [...payload.assigneeIds],
                priority: payload.priority,
                toolsMaterials: payload.toolsMaterials,
                notes: payload.notes,
                nocRequestId: req.id,
                nocRequestNumber: req.requestNumber,
                updatedAt: nowISO,
              }
            : t,
        );
      } else {
        const newTask: WorkTask = {
          id: taskId,
          date: payload.date,
          category: req.category || 'Pengajuan NOC',
          title: req.title,
          description: req.description,
          customerName: req.customerName,
          customerPic: req.customerPic,
          customerAddress: req.customerAddress,
          customerMapsUrl: req.customerMapsUrl,
          customerService: req.customerService,
          divisionId: payload.divisionId,
          assigneeIds: [...payload.assigneeIds],
          toolsMaterials: payload.toolsMaterials,
          priority: payload.priority,
          status: 'Belum Mulai',
          notes: payload.notes,
          nocRequestId: req.id,
          nocRequestNumber: req.requestNumber,
          stockDeducted: {},
          createdAt: nowISO,
        };
        nextWorkTasks = [newTask, ...prev.workTasks];

        if (payload.toolsMaterials.trim()) {
          nextToolReqs = [
            {
              id: `ttr-${nowMs}`,
              requestNumber: generateTaskToolRequestNumber(nextToolReqs, payload.date),
              taskId: newTask.id,
              taskTitle: newTask.title,
              taskDate: newTask.date,
              customerName: newTask.customerName,
              divisionId: newTask.divisionId,
              assigneeIds: [...newTask.assigneeIds],
              requestedBy: actorName,
              status: 'Diminta',
              items: buildTaskToolRequestLines(
                newTask.toolsMaterials,
                prev.toolsMaterialsCatalog,
              ),
              note: newTask.notes,
              createdAt: nowISO,
            },
            ...nextToolReqs,
          ];
        }
      }

      const nextNocList: NocJobRequest[] = list.map((r) =>
        r.id === req.id
          ? {
              ...r,
              status: existingTask?.status === 'Selesai' ? 'Selesai' : 'Dijadwalkan',
              scheduledTaskId: taskId,
              scheduledDate: payload.date,
              scheduledAssigneeIds: [...payload.assigneeIds],
              scheduledBy: actorName,
              scheduledAt: nowISO,
              rejectionReason: undefined,
              updatedAt: nowISO,
            }
          : r,
      );

      const teamNames = payload.assigneeIds
        .map((id) => prev.employees.find((e) => e.id === id)?.name ?? '')
        .filter(Boolean)
        .join(', ');

      return {
        ...prev,
        workTasks: nextWorkTasks,
        taskToolRequests: nextToolReqs,
        nocJobRequests: nextNocList,
        auditLogs: appendAudit(
          prev,
          'Pekerjaan',
          existingTask ? 'Jadwalkan Ulang NOC' : 'Jadwalkan Pengajuan NOC',
          `${req.requestNumber} · ${req.title} (${payload.date}) → Tim: ${teamNames || '-'}`,
        ),
      };
    });
    const reqSnapshot = (state.nocJobRequests ?? []).find((r) => r.id === requestId);
    if (reqSnapshot) {
      const divName = state.divisions.find((d) => d.id === payload.divisionId)?.name ?? '-';
      const teamNames = payload.assigneeIds
        .map((id) => state.employees.find((e) => e.id === id)?.name ?? '')
        .filter(Boolean)
        .join(', ');
      notifyTelegramEvent(
        state.telegramSettings,
        'nocJobScheduled',
        `📅 Pengajuan NOC Dijadwalkan\nNo: ${reqSnapshot.requestNumber}\nJudul: ${reqSnapshot.title}\nPelanggan: ${reqSnapshot.customerName || '-'}\nDivisi: ${divName}\nTanggal: ${payload.date}\nTeknisi: ${teamNames || '-'}\nPrioritas: ${payload.priority}`,
        { divisionId: payload.divisionId, divisions: state.divisions },
      );
    }
    showToast('Pekerjaan berhasil dijadwalkan ke tim divisi.');
  };

  const handleRejectNocJobRequest = (requestId: string, reason: string) => {
    const nowISO = new Date().toISOString();
    setState((prev) => {
      const target = (prev.nocJobRequests ?? []).find((r) => r.id === requestId);
      if (!target) return prev;
      const actorName = getCurrentActorName(prev);
      return {
        ...prev,
        nocJobRequests: (prev.nocJobRequests ?? []).map((r) =>
          r.id === requestId
            ? {
                ...r,
                status: 'Ditolak',
                rejectionReason: reason,
                reviewedBy: actorName,
                reviewedAt: nowISO,
                updatedAt: nowISO,
              }
            : r,
        ),
        auditLogs: appendAudit(
          prev,
          'Pekerjaan',
          'Tolak Pengajuan NOC',
          `${target.requestNumber} · ${reason}`,
        ),
      };
    });
    showToast('Pengajuan NOC ditolak dengan catatan.');
  };

  return {
    handleAddNocJobRequest,
    handleUpdateNocJobRequest,
    handleDeleteNocJobRequest,
    handleScheduleNocJobRequest,
    handleRejectNocJobRequest,
  };
}
