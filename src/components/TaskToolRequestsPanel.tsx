import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  Camera,
  CheckCircle2,
  PackageCheck,
  Printer,
  QrCode,
  RotateCcw,
  Search,
  Trash2,
  Wrench,
  X,
} from 'lucide-react';
import {
  Division,
  Employee,
  TaskToolHandoverPhoto,
  TaskToolRequest,
  TaskToolRequestLine,
  TaskToolReturnType,
  ToolMaterialItem,
  WorkTask,
} from '../types';
import { formatDateISO, formatDisplayDateID } from '../utils/date';
import { compressSelfieFile } from '../utils/attendance';
import { getInventoryTypeStyle } from '../utils/inventoryTypes';
import {
  countPendingWarehouseActions,
  hasUnreturnedReturnableItems,
  TASK_TOOL_REQUEST_STATUS_STYLE,
} from '../utils/taskToolRequest';
import { SignatureCanvas } from './SignatureCanvas';
import { BarcodeQrScannerModal } from './BarcodeQrScannerModal';

export interface IssueLinePayload {
  lineId: string;
  itemId?: string;
  returnType: TaskToolReturnType;
  qtyIssuedNow: number; // qty released in this dispatch
  serialNumbers: string[];
  conditionNote: string;
}

export interface ReturnLinePayload {
  lineId: string;
  qtyReturnedNow: number; // additional qty returned in this check-in
  conditionNote: string;
}

interface TaskToolRequestsPanelProps {
  companyName?: string;
  requests: TaskToolRequest[];
  catalog: ToolMaterialItem[];
  employees: Employee[];
  divisions: Division[];
  workTasks: WorkTask[];
  actorName: string;
  canEdit?: boolean;
  onSyncLegacyTask?: (task: WorkTask) => void;
  onSyncAllLegacyTasks?: () => void;
  onMarkPrepared: (requestId: string) => void;
  onIssueRequest: (payload: {
    requestId: string;
    issuedDate: string;
    receivedByName: string;
    note: string;
    adminSignatureDataUrl?: string;
    receiverSignatureDataUrl?: string;
    photos?: TaskToolHandoverPhoto[];
    lines: IssueLinePayload[];
  }) => void;
  onReturnRequest: (payload: {
    requestId: string;
    returnedDate: string;
    note: string;
    markComplete: boolean;
    adminSignatureDataUrl?: string;
    techSignatureDataUrl?: string;
    photos?: TaskToolHandoverPhoto[];
    lines: ReturnLinePayload[];
  }) => void;
  onDeleteRequest: (requestId: string) => void;
}

type FilterScope = 'prepare' | 'field' | 'done' | 'all';

export const TaskToolRequestsPanel: React.FC<TaskToolRequestsPanelProps> = ({
  companyName = '',
  requests,
  catalog,
  employees,
  divisions,
  workTasks,
  actorName,
  canEdit = true,
  onSyncAllLegacyTasks,
  onMarkPrepared,
  onIssueRequest,
  onReturnRequest,
  onDeleteRequest,
}) => {
  const todayISO = useMemo(() => {
    const now = new Date();
    return formatDateISO(now.getFullYear(), now.getMonth(), now.getDate());
  }, []);

  const [scope, setScope] = useState<FilterScope>('prepare');
  const [searchQuery, setSearchQuery] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Issue Modal State
  const [issuingReq, setIssuingReq] = useState<TaskToolRequest | null>(null);
  const [issueDate, setIssueDate] = useState(todayISO);
  const [issueReceiver, setIssueReceiver] = useState('');
  const [issueNote, setIssueNote] = useState('');
  const [issueLines, setIssueLines] = useState<
    Array<{
      line: TaskToolRequestLine;
      selectedItemId: string;
      returnType: TaskToolReturnType;
      qtyOut: string;
      selectedSerials: string[];
      conditionNote: string;
    }>
  >([]);
  const [issueError, setIssueError] = useState('');
  const [issueAdminSig, setIssueAdminSig] = useState<string | undefined>(undefined);
  const [issueReceiverSig, setIssueReceiverSig] = useState<string | undefined>(undefined);
  const [issuePhotos, setIssuePhotos] = useState<TaskToolHandoverPhoto[]>([]);
  const issuePhotoInputRef = useRef<HTMLInputElement | null>(null);

  // Return Modal State
  const [returningReq, setReturningReq] = useState<TaskToolRequest | null>(null);
  const [returnDate, setReturnDate] = useState(todayISO);
  const [returnNote, setReturnNote] = useState('');
  const [returnMarkComplete, setReturnMarkComplete] = useState(true);
  const [returnLines, setReturnLines] = useState<
    Array<{
      line: TaskToolRequestLine;
      qtyBack: string;
      conditionNote: string;
    }>
  >([]);
  const [returnError, setReturnError] = useState('');
  const [returnAdminSig, setReturnAdminSig] = useState<string | undefined>(undefined);
  const [returnTechSig, setReturnTechSig] = useState<string | undefined>(undefined);
  const [returnPhotos, setReturnPhotos] = useState<TaskToolHandoverPhoto[]>([]);
  const returnPhotoInputRef = useRef<HTMLInputElement | null>(null);

  // Scanner modal state
  const [scannerMode, setScannerMode] = useState<'issue' | 'return' | null>(null);

  // Print Slip Modal State
  const [slipReq, setSlipReq] = useState<TaskToolRequest | null>(null);

  const catalogMap = useMemo(() => {
    const m = new Map<string, ToolMaterialItem>();
    catalog.forEach((c) => m.set(c.id, c));
    return m;
  }, [catalog]);

  const employeeMap = useMemo(() => {
    const m = new Map<string, Employee>();
    employees.forEach((e) => m.set(e.id, e));
    return m;
  }, [employees]);

  const divisionMap = useMemo(() => {
    const m = new Map<string, Division>();
    divisions.forEach((d) => m.set(d.id, d));
    return m;
  }, [divisions]);

  const legacyTasksCount = useMemo(() => {
    const requestedTaskIds = new Set(requests.map((r) => r.taskId));
    return workTasks.filter(
      (t) => t.toolsMaterials.trim().length > 0 && !requestedTaskIds.has(t.id),
    ).length;
  }, [workTasks, requests]);

  const counts = useMemo(() => countPendingWarehouseActions(requests), [requests]);
  const doneCount = useMemo(
    () => requests.filter((r) => r.status === 'Selesai').length,
    [requests],
  );
  const requestedOnlyCount = useMemo(
    () => requests.filter((r) => r.status === 'Diminta').length,
    [requests],
  );
  const preparedOnlyCount = useMemo(
    () => requests.filter((r) => r.status === 'Disiapkan').length,
    [requests],
  );

  const filteredRequests = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return requests
      .filter((r) => {
        if (scope === 'prepare' && r.status !== 'Diminta' && r.status !== 'Disiapkan') {
          return false;
        }
        if (
          scope === 'field' &&
          r.status !== 'Keluar' &&
          r.status !== 'Sebagian Kembali'
        ) {
          return false;
        }
        if (scope === 'done' && r.status !== 'Selesai') {
          return false;
        }
        if (!q) return true;
        const teamNames = r.assigneeIds
          .map((id) => employeeMap.get(id)?.name ?? '')
          .join(' ')
          .toLowerCase();
        const itemNames = r.items.map((it) => `${it.itemName} ${it.itemCode}`).join(' ').toLowerCase();
        return (
          r.requestNumber.toLowerCase().includes(q) ||
          r.taskTitle.toLowerCase().includes(q) ||
          r.customerName.toLowerCase().includes(q) ||
          r.requestedBy.toLowerCase().includes(q) ||
          (r.receivedByName ?? '').toLowerCase().includes(q) ||
          teamNames.includes(q) ||
          itemNames.includes(q) ||
          r.taskDate.includes(q)
        );
      })
      .sort((a, b) => {
        const rank = (s: TaskToolRequest['status']) =>
          s === 'Diminta'
            ? 0
            : s === 'Disiapkan'
              ? 1
              : s === 'Keluar'
                ? 2
                : s === 'Sebagian Kembali'
                  ? 3
                  : 4;
        const diff = rank(a.status) - rank(b.status);
        if (diff !== 0) return diff;
        return b.createdAt.localeCompare(a.createdAt);
      });
  }, [requests, scope, searchQuery, employeeMap]);

  const openIssueModal = (req: TaskToolRequest) => {
    const teamNames = req.assigneeIds
      .map((id) => employeeMap.get(id)?.name)
      .filter((n): n is string => Boolean(n));
    setIssuingReq(req);
    setIssueDate(req.issuedDate || todayISO);
    setIssueReceiver(req.receivedByName || teamNames[0] || '');
    setIssueNote(req.note || '');
    setIssueLines(
      req.items.map((line) => {
        const remainingToIssue = Math.max(0, line.qtyRequested - line.qtyIssued);
        const cat = line.itemId ? catalogMap.get(line.itemId) : undefined;
        return {
          line,
          selectedItemId: line.itemId ?? '',
          returnType: line.returnType,
          qtyOut: String(remainingToIssue > 0 ? remainingToIssue : line.qtyIssued > 0 ? 0 : line.qtyRequested),
          selectedSerials: line.serialNumbers ? [...line.serialNumbers] : [],
          conditionNote:
            line.conditionNote ?? (cat ? 'Baik / lengkap' : ''),
        };
      }),
    );
    setIssueAdminSig(req.issueAdminSignatureDataUrl);
    setIssueReceiverSig(req.issueReceiverSignatureDataUrl);
    setIssuePhotos(req.issuePhotos ? [...req.issuePhotos] : []);
    setIssueError('');
  };

  const handleUploadPhotos = async (
    files: FileList | null,
    target: 'issue' | 'return',
  ) => {
    if (!files || files.length === 0) return;
    const added: TaskToolHandoverPhoto[] = [];
    for (const file of Array.from(files).slice(0, 4)) {
      try {
        const dataUrl = await compressSelfieFile(file, 640, 0.72);
        added.push({
          id: `ph-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          caption: file.name.replace(/\.[^/.]+$/, '').slice(0, 40) || 'Bukti Gudang',
          dataUrl,
          timestamp: new Date().toISOString(),
        });
      } catch {
        // Ignore invalid image files
      }
    }
    if (added.length === 0) return;
    if (target === 'issue') {
      setIssuePhotos((prev) => [...prev, ...added].slice(0, 6));
    } else {
      setReturnPhotos((prev) => [...prev, ...added].slice(0, 6));
    }
  };

  const handleScanCodeInModal = (rawCode: string): { ok: boolean; message: string } => {
    const q = rawCode.trim().toLowerCase();
    if (!q) return { ok: false, message: 'Kode kosong.' };

    if (scannerMode === 'issue') {
      let matchedIdx = -1;
      let matchedSn: string | null = null;
      for (let i = 0; i < issueLines.length; i++) {
        const row = issueLines[i];
        const cat = row.selectedItemId ? catalogMap.get(row.selectedItemId) : undefined;
        const snHit = (cat?.serialUnits ?? []).find(
          (u) => u.serialNumber.trim().toLowerCase() === q,
        );
        if (snHit) {
          matchedIdx = i;
          matchedSn = snHit.serialNumber;
          break;
        }
        if (
          row.line.itemCode.trim().toLowerCase() === q ||
          (cat?.barcode ?? '').trim().toLowerCase() === q ||
          (cat?.code ?? '').trim().toLowerCase() === q ||
          (cat?.serialNumber ?? '').trim().toLowerCase() === q ||
          row.line.itemName.trim().toLowerCase() === q
        ) {
          matchedIdx = i;
          break;
        }
      }
      if (matchedIdx < 0) {
        return {
          ok: false,
          message: `Kode "${rawCode}" tidak cocok dengan item pada permintaan ini.`,
        };
      }
      const targetRow = issueLines[matchedIdx];
      setIssueLines((prev) =>
        prev.map((x, idx) => {
          if (idx !== matchedIdx) return x;
          if (matchedSn) {
            const exists = x.selectedSerials.includes(matchedSn);
            const nextSerials = exists
              ? x.selectedSerials
              : [...x.selectedSerials, matchedSn];
            return {
              ...x,
              selectedSerials: nextSerials,
              qtyOut: String(Math.max(Number(x.qtyOut) || 0, nextSerials.length)),
            };
          }
          const nextQty = (Number(x.qtyOut) || 0) + 1;
          return { ...x, qtyOut: String(nextQty) };
        }),
      );
      return {
        ok: true,
        message: matchedSn
          ? `SN "${matchedSn}" terpilih untuk ${targetRow.line.itemName}.`
          : `Qty keluar "${targetRow.line.itemName}" ditambah +1.`,
      };
    }

    if (scannerMode === 'return') {
      let matchedIdx = -1;
      for (let i = 0; i < returnLines.length; i++) {
        const row = returnLines[i];
        const cat = row.line.itemId ? catalogMap.get(row.line.itemId) : undefined;
        const snHit = (row.line.serialNumbers ?? []).some(
          (sn) => sn.trim().toLowerCase() === q,
        );
        if (
          snHit ||
          row.line.itemCode.trim().toLowerCase() === q ||
          (cat?.barcode ?? '').trim().toLowerCase() === q ||
          (cat?.code ?? '').trim().toLowerCase() === q ||
          row.line.itemName.trim().toLowerCase() === q
        ) {
          matchedIdx = i;
          break;
        }
      }
      if (matchedIdx < 0) {
        return {
          ok: false,
          message: `Kode "${rawCode}" tidak cocok dengan barang yang sedang dibawa.`,
        };
      }
      const targetRow = returnLines[matchedIdx];
      const remaining = Math.max(
        0,
        Math.round((targetRow.line.qtyIssued - targetRow.line.qtyReturned) * 100) / 100,
      );
      const nextVal = Math.min(remaining, (Number(targetRow.qtyBack) || 0) + 1);
      setReturnLines((prev) =>
        prev.map((x, idx) => (idx === matchedIdx ? { ...x, qtyBack: String(nextVal) } : x)),
      );
      return {
        ok: true,
        message: `Qty kembali "${targetRow.line.itemName}" diset ke ${nextVal} / ${remaining} ${targetRow.line.unit}.`,
      };
    }

    return { ok: false, message: 'Mode scanner tidak aktif.' };
  };

  const handleSubmitIssue = (e: React.FormEvent) => {
    e.preventDefault();
    if (!issuingReq) return;
    if (!issueReceiver.trim()) {
      setIssueError('Nama penerima / teknisi wajib diisi.');
      return;
    }

    const payloadLines: IssueLinePayload[] = [];
    for (const row of issueLines) {
      const qtyOut = Math.max(0, Math.round((Number(row.qtyOut) || 0) * 100) / 100);
      const catItem = row.selectedItemId ? catalogMap.get(row.selectedItemId) : undefined;
      if (qtyOut > 0 && catItem && qtyOut > catItem.stock) {
        setIssueError(
          `Stok "${catItem.name}" tidak mencukupi (tersedia ${catItem.stock} ${catItem.unit}, diminta keluar ${qtyOut}).`,
        );
        return;
      }
      if (
        row.selectedSerials.length > 0 &&
        qtyOut > 0 &&
        row.selectedSerials.length !== Math.round(qtyOut)
      ) {
        setIssueError(
          `Jumlah SN terpilih (${row.selectedSerials.length}) untuk "${row.line.itemName}" harus sama dengan qty keluar (${qtyOut}).`,
        );
        return;
      }
      payloadLines.push({
        lineId: row.line.id,
        itemId: row.selectedItemId || undefined,
        returnType: row.returnType,
        qtyIssuedNow: qtyOut,
        serialNumbers: row.selectedSerials,
        conditionNote: row.conditionNote.trim(),
      });
    }

    const hasAnyOut = payloadLines.some((l) => l.qtyIssuedNow > 0);
    if (!hasAnyOut && issuingReq.items.every((i) => i.qtyIssued <= 0)) {
      setIssueError('Masukkan minimal 1 item dengan qty keluar lebih dari 0.');
      return;
    }

    onIssueRequest({
      requestId: issuingReq.id,
      issuedDate: issueDate || todayISO,
      receivedByName: issueReceiver.trim(),
      note: issueNote.trim(),
      adminSignatureDataUrl: issueAdminSig,
      receiverSignatureDataUrl: issueReceiverSig,
      photos: issuePhotos.length > 0 ? issuePhotos : undefined,
      lines: payloadLines,
    });
    setIssuingReq(null);
  };

  const openReturnModal = (req: TaskToolRequest) => {
    setReturningReq(req);
    setReturnDate(todayISO);
    setReturnNote(req.returnRequestNote ? `Pengajuan teknisi: ${req.returnRequestNote}` : '');
    const requestedMap = new Map<string, number>();
    (req.returnRequestItems ?? []).forEach((it) => {
      requestedMap.set(it.lineId, it.qtyToReturn);
    });
    const lines = req.items
      .filter((line) => line.qtyIssued > 0)
      .map((line) => {
        const remaining = Math.max(0, Math.round((line.qtyIssued - line.qtyReturned) * 100) / 100);
        const techRequested = requestedMap.get(line.id);
        const defaultBack =
          techRequested !== undefined
            ? Math.min(remaining, Math.max(0, techRequested))
            : line.returnType === 'kembali'
              ? remaining
              : 0;
        return {
          line,
          qtyBack: String(defaultBack),
          conditionNote:
            line.returnType === 'kembali'
              ? 'Baik / lengkap'
              : defaultBack > 0
                ? 'Sisa material kembali'
                : 'Habis terpakai',
        };
      });
    setReturnLines(lines);
    setReturnMarkComplete(true);
    setReturnAdminSig(req.returnAdminSignatureDataUrl);
    setReturnTechSig(req.returnTechSignatureDataUrl);
    setReturnPhotos(req.returnPhotos ? [...req.returnPhotos] : []);
    setReturnError('');
  };

  const handleSubmitReturn = (e: React.FormEvent) => {
    e.preventDefault();
    if (!returningReq) return;

    const payloadLines: ReturnLinePayload[] = [];
    for (const row of returnLines) {
      const remaining = Math.max(
        0,
        Math.round((row.line.qtyIssued - row.line.qtyReturned) * 100) / 100,
      );
      const qtyBack = Math.max(0, Math.round((Number(row.qtyBack) || 0) * 100) / 100);
      if (qtyBack > remaining) {
        setReturnError(
          `Qty kembali "${row.line.itemName}" (${qtyBack}) melebihi sisa di lapangan (${remaining} ${row.line.unit}).`,
        );
        return;
      }
      payloadLines.push({
        lineId: row.line.id,
        qtyReturnedNow: qtyBack,
        conditionNote: row.conditionNote.trim(),
      });
    }

    onReturnRequest({
      requestId: returningReq.id,
      returnedDate: returnDate || todayISO,
      note: returnNote.trim(),
      markComplete: returnMarkComplete,
      adminSignatureDataUrl: returnAdminSig,
      techSignatureDataUrl: returnTechSig,
      photos: returnPhotos.length > 0 ? returnPhotos : undefined,
      lines: payloadLines,
    });
    setReturningReq(null);
  };

  const handlePrintSlip = () => {
    document.body.classList.add('printing-spk');
    const cleanup = () => {
      document.body.classList.remove('printing-spk');
      window.removeEventListener('afterprint', cleanup);
    };
    window.addEventListener('afterprint', cleanup);
    window.setTimeout(() => {
      window.print();
      window.setTimeout(cleanup, 1200);
    }, 60);
  };

  return (
    <div className="space-y-4">
      {/* Compact summary strip */}
      <div className="no-print flex flex-wrap items-center gap-x-5 gap-y-2 rounded-xl border border-slate-200 bg-white px-5 py-3 text-xs text-slate-600">
        <span>
          <strong className="font-bold text-amber-800 tabular-nums">
            {requestedOnlyCount}
          </strong>{' '}
          permintaan baru
        </span>
        <span aria-hidden="true" className="text-slate-300">·</span>
        <span>
          <strong className="font-bold text-blue-800 tabular-nums">
            {preparedOnlyCount}
          </strong>{' '}
          sedang disiapkan
        </span>
        <span aria-hidden="true" className="text-slate-300">·</span>
        <span>
          <strong className="font-bold text-indigo-800 tabular-nums">
            {counts.inField}
          </strong>{' '}
          sedang di lapangan
        </span>
        {counts.overdueReturn > 0 && (
          <>
            <span aria-hidden="true" className="text-slate-300">·</span>
            <span className="inline-flex items-center gap-1 font-bold text-rose-700 tabular-nums">
              <AlertTriangle className="h-3.5 w-3.5" />
              {counts.overdueReturn} terlambat kembali
            </span>
          </>
        )}
        {counts.returnRequested > 0 && (
          <>
            <span aria-hidden="true" className="text-slate-300">·</span>
            <span className="inline-flex items-center gap-1 font-bold text-amber-800 tabular-nums">
              <RotateCcw className="h-3.5 w-3.5" />
              {counts.returnRequested} pengajuan kembali teknisi
            </span>
          </>
        )}
        <span aria-hidden="true" className="text-slate-300">·</span>
        <span>
          <strong className="font-bold text-emerald-700 tabular-nums">
            {doneCount}
          </strong>{' '}
          selesai
        </span>
      </div>

      {/* Legacy tasks sync helper */}
      {legacyTasksCount > 0 && canEdit && onSyncAllLegacyTasks && (
        <div className="no-print flex flex-wrap items-center justify-between gap-2 rounded-xl border border-blue-200 bg-blue-50/70 px-4 py-2.5 text-xs text-blue-900">
          <span>
            Ditemukan <strong>{legacyTasksCount}</strong> jadwal pekerjaan lama yang mencantumkan tool/material namun belum masuk ke antrian admin gudang.
          </span>
          <button
            type="button"
            onClick={onSyncAllLegacyTasks}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#163A6C] px-3 text-[11px] font-semibold text-white hover:bg-[#0F2A50] cursor-pointer"
          >
            <PackageCheck className="h-3.5 w-3.5" />
            Tarik ke Antrian Gudang ({legacyTasksCount})
          </button>
        </div>
      )}

      {/* Toolbar */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3.5">
        <div className="inline-flex flex-wrap rounded-lg border border-slate-200 bg-slate-50 p-0.5">
          {(
            [
              { id: 'prepare', label: `Perlu Disiapkan (${counts.waitingPrepare})` },
              { id: 'field', label: `Di Lapangan (${counts.inField})` },
              { id: 'done', label: `Selesai (${doneCount})` },
              { id: 'all', label: `Semua (${requests.length})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setScope(tab.id)}
              className={`h-8 rounded-md px-3 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                scope === tab.id
                  ? 'bg-white text-[#163A6C] shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative min-w-[220px] flex-1 sm:max-w-[320px]">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari nomor, pekerjaan, teknisi, atau item..."
            className="h-9 w-full rounded-lg border border-slate-200 bg-white pl-8 pr-3 text-xs text-slate-900 focus:border-[#163A6C] focus:outline-none"
          />
        </div>
      </div>

      {/* Table */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="roster-scroll overflow-x-auto">
          <table className="w-full min-w-[980px] border-collapse text-xs">
            <thead>
              <tr className="bg-[#163A6C] text-white">
                <th className="w-10 border border-slate-200/30 px-2 py-2.5 text-center font-bold">
                  No
                </th>
                <th className="w-[155px] border border-slate-200/30 px-3 py-2.5 text-left font-bold">
                  No. Permintaan
                </th>
                <th className="w-[230px] border border-slate-200/30 px-3 py-2.5 text-left font-bold">
                  Jadwal Pekerjaan &amp; Tim
                </th>
                <th className="min-w-[300px] border border-slate-200/30 px-3 py-2.5 text-left font-bold">
                  Tool / Material (Diminta · Keluar · Kembali)
                </th>
                <th className="w-[165px] border border-slate-200/30 px-2.5 py-2.5 text-center font-bold">
                  Status Gudang
                </th>
                <th className="no-print w-[170px] border border-slate-200/30 px-2 py-2.5 text-center font-bold">
                  Aksi Admin
                </th>
              </tr>
            </thead>
            <tbody>
              {filteredRequests.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-slate-500">
                    <Wrench className="mx-auto mb-2 h-6 w-6 text-slate-300" />
                    <p className="text-xs font-semibold text-slate-700">
                      Tidak ada permintaan tool/material pada filter ini.
                    </p>
                    <p className="mt-1 text-[11px] text-slate-500">
                      Setiap pekerjaan baru/perubahan tool &amp; material pada <strong>Jadwal Pekerjaan</strong> otomatis masuk ke antrian ini.
                    </p>
                  </td>
                </tr>
              ) : (
                filteredRequests.map((req, idx) => {
                  const style = TASK_TOOL_REQUEST_STATUS_STYLE[req.status];
                  const isOverdueReturn =
                    req.taskDate < todayISO && hasUnreturnedReturnableItems(req);
                  const teamNames = req.assigneeIds
                    .map((id) => employeeMap.get(id)?.name)
                    .filter((n): n is string => Boolean(n));
                  const divName = divisionMap.get(req.divisionId)?.name ?? '';

                  return (
                    <tr
                      key={req.id}
                      className={`align-top transition-colors ${
                        isOverdueReturn ? 'bg-rose-50/40' : 'hover:bg-slate-50/80'
                      }`}
                    >
                      <td className="border border-slate-200 px-2 py-2.5 text-center font-mono text-slate-500">
                        {idx + 1}
                      </td>
                      <td className="border border-slate-200 px-3 py-2.5">
                        <p className="font-mono text-[11px] font-bold text-[#163A6C]">
                          {req.requestNumber}
                        </p>
                        <p className="mt-0.5 text-[11px] text-slate-500">
                          Tgl Tugas: <span className="font-mono font-semibold text-slate-700">{formatDisplayDateID(req.taskDate)}</span>
                        </p>
                        <p className="mt-0.5 text-[10px] text-slate-400">
                          Diminta: {req.requestedBy || '-'}
                        </p>
                      </td>
                      <td className="border border-slate-200 px-3 py-2.5">
                        <p className="font-bold text-slate-900">{req.taskTitle}</p>
                        {req.customerName && (
                          <p className="text-[11px] text-slate-600">
                            {req.customerName}
                          </p>
                        )}
                        {divName && (
                          <p className="mt-0.5 text-[10px] font-semibold text-[#163A6C]">
                            {divName}
                          </p>
                        )}
                        {teamNames.length > 0 && (
                          <p className="mt-1 text-[11px] text-slate-600">
                            <span className="font-semibold text-slate-700">Tim:</span>{' '}
                            {teamNames.join(', ')}
                          </p>
                        )}
                        {req.note && (
                          <p className="mt-1 rounded bg-slate-100 px-2 py-1 text-[10px] text-slate-600">
                            {req.note}
                          </p>
                        )}
                      </td>
                      <td className="border border-slate-200 px-3 py-2">
                        <div className="space-y-1.5">
                          {req.items.map((line) => {
                            const catItem = line.itemId ? catalogMap.get(line.itemId) : undefined;
                            const isShortStock =
                              req.status === 'Diminta' || req.status === 'Disiapkan'
                                ? Boolean(catItem && catItem.stock < line.qtyRequested)
                                : false;
                            const remainingOut = Math.max(
                              0,
                              Math.round((line.qtyIssued - line.qtyReturned) * 100) / 100,
                            );

                            return (
                              <div
                                key={line.id}
                                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5"
                              >
                                <div className="flex flex-wrap items-center justify-between gap-1.5">
                                  <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                                    <span className="font-semibold text-slate-900">
                                      {line.itemName}
                                    </span>
                                    <span
                                      className={`rounded border px-1.5 py-0 text-[9px] font-bold ${getInventoryTypeStyle(line.itemType)}`}
                                    >
                                      {line.itemType}
                                    </span>
                                    <span
                                      className={`rounded border px-1.5 py-0 text-[9px] font-bold ${
                                        line.returnType === 'kembali'
                                          ? 'border-blue-200 bg-blue-50 text-blue-700'
                                          : 'border-slate-200 bg-slate-100 text-slate-600'
                                      }`}
                                    >
                                      {line.returnType === 'kembali'
                                        ? 'Wajib Kembali'
                                        : 'Habis Pakai'}
                                    </span>
                                  </div>
                                  <span className="font-mono text-[10px] font-semibold text-slate-500 tabular-nums">
                                    {catItem ? (
                                      <span
                                        className={isShortStock ? 'font-bold text-rose-700' : ''}
                                      >
                                        Stok: {catItem.stock} {catItem.unit}
                                      </span>
                                    ) : (
                                      <span className="text-amber-700">Belum terhubung katalog</span>
                                    )}
                                  </span>
                                </div>

                                <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[10px] font-mono tabular-nums text-slate-600">
                                  <span>
                                    Diminta: <strong className="text-slate-900">{line.qtyRequested}</strong> {line.unit}
                                  </span>
                                  <span>
                                    Keluar: <strong className={line.qtyIssued > 0 ? 'text-indigo-700' : 'text-slate-400'}>{line.qtyIssued}</strong> {line.unit}
                                  </span>
                                  <span>
                                    Kembali: <strong className={line.qtyReturned > 0 ? 'text-emerald-700' : 'text-slate-400'}>{line.qtyReturned}</strong> {line.unit}
                                  </span>
                                  {remainingOut > 0 && line.returnType === 'kembali' && (
                                    <span className="font-sans font-bold text-rose-700">
                                      (Belum balik: {remainingOut} {line.unit})
                                    </span>
                                  )}
                                </div>

                                {(line.serialNumbers && line.serialNumbers.length > 0) && (
                                  <p className="mt-0.5 font-mono text-[10px] font-semibold text-[#163A6C]">
                                    SN: {line.serialNumbers.join(', ')}
                                  </p>
                                )}
                                {line.conditionNote && (
                                  <p className="mt-0.5 text-[10px] italic text-slate-500">
                                    Catatan: {line.conditionNote}
                                  </p>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </td>
                      <td className="border border-slate-200 px-2.5 py-2.5 text-center">
                        <span
                          className={`inline-block rounded border px-2 py-0.5 text-[10px] font-bold ${style.badge}`}
                        >
                          {style.shortLabel}
                        </span>
                        {isOverdueReturn && (
                          <p className="mt-1 inline-flex items-center gap-0.5 text-[10px] font-bold text-rose-700">
                            <AlertTriangle className="h-3 w-3" />
                            Belum Kembali
                          </p>
                        )}
                        {req.returnRequestedAt &&
                          (req.status === 'Keluar' || req.status === 'Sebagian Kembali') && (
                            <div className="mt-1.5 rounded border border-amber-300 bg-amber-50 px-2 py-1 text-left text-[10px] text-amber-900">
                              <p className="inline-flex items-center gap-1 font-bold">
                                <RotateCcw className="h-2.5 w-2.5" />
                                Teknisi Ajukan Kembali
                              </p>
                              {req.returnRequestNote && (
                                <p className="mt-0.5 text-[9px] text-amber-800 line-clamp-2">
                                  {req.returnRequestNote}
                                </p>
                              )}
                            </div>
                          )}
                        {req.issuedDate && (
                          <div className="mt-1.5 space-y-0.5 text-left text-[10px] text-slate-600">
                            <p>
                              <span className="font-semibold text-indigo-700">Keluar:</span>{' '}
                              {formatDisplayDateID(req.issuedDate)}
                            </p>
                            {req.receivedByName && (
                              <p className="truncate" title={req.receivedByName}>
                                Penerima: {req.receivedByName}
                              </p>
                            )}
                            {req.issuedBy && (
                              <p className="truncate text-slate-400" title={req.issuedBy}>
                                Admin: {req.issuedBy}
                              </p>
                            )}
                          </div>
                        )}
                        {req.returnedDate && (
                          <div className="mt-1 border-t border-slate-100 pt-1 text-left text-[10px] text-slate-600">
                            <p>
                              <span className="font-semibold text-emerald-700">Kembali:</span>{' '}
                              {formatDisplayDateID(req.returnedDate)}
                            </p>
                            {req.returnedBy && (
                              <p className="truncate text-slate-400" title={req.returnedBy}>
                                Admin: {req.returnedBy}
                              </p>
                            )}
                          </div>
                        )}
                      </td>
                      <td className="no-print border border-slate-200 px-2 py-2.5">
                        <div className="flex flex-col gap-1.5">
                          {canEdit && req.status === 'Diminta' && (
                            <button
                              type="button"
                              onClick={() => onMarkPrepared(req.id)}
                              className="inline-flex h-7 w-full items-center justify-center gap-1 rounded border border-blue-200 bg-blue-50 px-2 text-[11px] font-bold text-blue-800 hover:bg-blue-100 cursor-pointer"
                            >
                              <PackageCheck className="h-3.5 w-3.5" />
                              Siapkan
                            </button>
                          )}
                          {canEdit &&
                            (req.status === 'Diminta' ||
                              req.status === 'Disiapkan' ||
                              req.status === 'Sebagian Kembali') && (
                              <button
                                type="button"
                                onClick={() => openIssueModal(req)}
                                className="inline-flex h-7 w-full items-center justify-center gap-1 rounded bg-[#163A6C] px-2 text-[11px] font-bold text-white hover:bg-[#0F2A50] cursor-pointer"
                              >
                                <ArrowUpRight className="h-3.5 w-3.5" />
                                Catat Keluar
                              </button>
                            )}
                          {canEdit &&
                            (req.status === 'Keluar' ||
                              req.status === 'Sebagian Kembali') && (
                              <button
                                type="button"
                                onClick={() => openReturnModal(req)}
                                className="inline-flex h-7 w-full items-center justify-center gap-1 rounded bg-emerald-600 px-2 text-[11px] font-bold text-white hover:bg-emerald-700 cursor-pointer"
                              >
                                <ArrowDownLeft className="h-3.5 w-3.5" />
                                Catat Kembali
                              </button>
                            )}
                          <button
                            type="button"
                            onClick={() => setSlipReq(req)}
                            className="inline-flex h-7 w-full items-center justify-center gap-1 rounded border border-slate-200 bg-white px-2 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                          >
                            <Printer className="h-3 w-3" />
                            Cetak Slip
                          </button>
                          {canEdit &&
                            (confirmDeleteId === req.id ? (
                              <div className="flex gap-1">
                                <button
                                  type="button"
                                  onClick={() => {
                                    onDeleteRequest(req.id);
                                    setConfirmDeleteId(null);
                                  }}
                                  className="h-6 flex-1 rounded bg-rose-600 text-[10px] font-bold text-white hover:bg-rose-700 cursor-pointer"
                                >
                                  Hapus
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(null)}
                                  className="h-6 flex-1 rounded border border-slate-300 text-[10px] font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
                                >
                                  Batal
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(req.id)}
                                className="inline-flex h-6 w-full items-center justify-center gap-1 rounded text-[10px] font-semibold text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                              >
                                <Trash2 className="h-3 w-3" />
                                Hapus
                              </button>
                            ))}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Modal: Catat Barang Keluar */}
      {issuingReq && (
        <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[1px]">
          <div className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-3.5">
              <div>
                <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                  <ArrowUpRight className="h-4 w-4 text-[#163A6C]" />
                  <span>Catat Barang Keluar Gudang</span>
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  {issuingReq.requestNumber} · {issuingReq.taskTitle}
                  {issuingReq.customerName ? ` (${issuingReq.customerName})` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIssuingReq(null)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form
              onSubmit={handleSubmitIssue}
              className="flex flex-1 flex-col overflow-hidden text-xs"
            >
              <div className="flex-1 space-y-4 overflow-y-auto p-5">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <label className="block">
                    <span className="mb-1 block font-semibold text-slate-700">
                      Tanggal Keluar
                    </span>
                    <input
                      type="date"
                      value={issueDate}
                      onChange={(e) => setIssueDate(e.target.value)}
                      className="h-9 w-full rounded-lg border border-slate-300 px-2.5 focus:border-[#163A6C] focus:outline-none"
                      required
                    />
                  </label>
                  <label className="block">
                    <span className="mb-1 block font-semibold text-slate-700">
                      Nama Penerima / Teknisi <span className="text-rose-600">*</span>
                    </span>
                    <input
                      type="text"
                      list="warehouse-receiver-options"
                      value={issueReceiver}
                      onChange={(e) => setIssueReceiver(e.target.value)}
                      placeholder="Pilih atau ketik nama penerima"
                      className="h-9 w-full rounded-lg border border-slate-300 px-3 focus:border-[#163A6C] focus:outline-none"
                      required
                    />
                    <datalist id="warehouse-receiver-options">
                      {employees
                        .filter((e) => e.status === 'Aktif')
                        .map((e) => (
                          <option key={e.id} value={e.name} />
                        ))}
                    </datalist>
                  </label>
                  <label className="block">
                    <span className="mb-1 block font-semibold text-slate-700">
                      Admin Gudang
                    </span>
                    <input
                      type="text"
                      value={actorName}
                      readOnly
                      className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 font-semibold text-slate-600"
                    />
                  </label>
                </div>

                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-bold text-slate-800">
                      Daftar Item yang Diserahkan (stok gudang otomatis berkurang sesuai Qty Keluar)
                    </p>
                    <button
                      type="button"
                      onClick={() => setScannerMode('issue')}
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#163A6C]/30 bg-[#163A6C]/5 px-3 text-[11px] font-bold text-[#163A6C] hover:bg-[#163A6C]/10 cursor-pointer"
                    >
                      <QrCode className="h-3.5 w-3.5" />
                      Scan QR / Barcode
                    </button>
                  </div>
                  {issueLines.map((row, idx) => {
                    const catItem = row.selectedItemId
                      ? catalogMap.get(row.selectedItemId)
                      : undefined;
                    const availableSerials = (catItem?.serialUnits ?? []).filter(
                      (u) =>
                        u.status === 'Tersedia' ||
                        row.selectedSerials.includes(u.serialNumber),
                    );
                    const qtyNum = Number(row.qtyOut) || 0;
                    const shortStock = Boolean(catItem && qtyNum > catItem.stock);

                    return (
                      <div
                        key={row.line.id}
                        className="rounded-xl border border-slate-200 bg-slate-50/60 p-3 space-y-2"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <p className="font-bold text-slate-900">{row.line.itemName}</p>
                            <p className="text-[11px] text-slate-500">
                              Diminta: <strong>{row.line.qtyRequested}</strong> {row.line.unit}
                              {row.line.qtyIssued > 0 && (
                                <span className="ml-2 font-semibold text-indigo-700">
                                  · Sudah keluar sebelumnya: {row.line.qtyIssued} {row.line.unit}
                                </span>
                              )}
                            </p>
                          </div>
                          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5">
                            <button
                              type="button"
                              onClick={() =>
                                setIssueLines((prev) =>
                                  prev.map((x, i) =>
                                    i === idx ? { ...x, returnType: 'kembali' } : x,
                                  ),
                                )
                              }
                              className={`rounded px-2 py-1 text-[10px] font-bold cursor-pointer ${
                                row.returnType === 'kembali'
                                  ? 'bg-blue-600 text-white'
                                  : 'text-slate-600 hover:bg-slate-100'
                              }`}
                            >
                              Wajib Kembali (Alat)
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setIssueLines((prev) =>
                                  prev.map((x, i) =>
                                    i === idx ? { ...x, returnType: 'habis_pakai' } : x,
                                  ),
                                )
                              }
                              className={`rounded px-2 py-1 text-[10px] font-bold cursor-pointer ${
                                row.returnType === 'habis_pakai'
                                  ? 'bg-amber-600 text-white'
                                  : 'text-slate-600 hover:bg-slate-100'
                              }`}
                            >
                              Habis Pakai (Material)
                            </button>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_110px_1fr]">
                          <label className="block">
                            <span className="mb-0.5 block text-[10px] font-semibold text-slate-600">
                              Item Master Gudang
                            </span>
                            <select
                              value={row.selectedItemId}
                              onChange={(e) => {
                                const nextId = e.target.value;
                                setIssueLines((prev) =>
                                  prev.map((x, i) =>
                                    i === idx
                                      ? { ...x, selectedItemId: nextId, selectedSerials: [] }
                                      : x,
                                  ),
                                );
                              }}
                              className="h-8 w-full rounded-lg border border-slate-300 bg-white px-2 text-xs focus:border-[#163A6C] focus:outline-none"
                            >
                              <option value="">-- Tanpa tautan katalog --</option>
                              {catalog.map((it) => (
                                <option key={it.id} value={it.id}>
                                  {it.code ? `${it.code} · ` : ''}
                                  {it.name} (Stok: {it.stock} {it.unit})
                                </option>
                              ))}
                            </select>
                            {catItem && (
                              <span
                                className={`mt-0.5 block text-[10px] font-semibold ${
                                  shortStock ? 'text-rose-700' : 'text-slate-500'
                                }`}
                              >
                                Tersedia: {catItem.stock} {catItem.unit}
                                {shortStock ? ' (tidak cukup!)' : ''}
                              </span>
                            )}
                          </label>
                          <label className="block">
                            <span className="mb-0.5 block text-[10px] font-semibold text-slate-600">
                              Qty Keluar
                            </span>
                            <input
                              type="number"
                              min={0}
                              step="any"
                              value={row.qtyOut}
                              onChange={(e) => {
                                const v = e.target.value;
                                setIssueLines((prev) =>
                                  prev.map((x, i) => (i === idx ? { ...x, qtyOut: v } : x)),
                                );
                              }}
                              className="h-8 w-full rounded-lg border border-slate-300 bg-white px-2 font-mono font-bold tabular-nums focus:border-[#163A6C] focus:outline-none"
                            />
                          </label>
                          <label className="block">
                            <span className="mb-0.5 block text-[10px] font-semibold text-slate-600">
                              Kondisi / Catatan Keluar
                            </span>
                            <input
                              type="text"
                              value={row.conditionNote}
                              onChange={(e) => {
                                const v = e.target.value;
                                setIssueLines((prev) =>
                                  prev.map((x, i) =>
                                    i === idx ? { ...x, conditionNote: v } : x,
                                  ),
                                );
                              }}
                              placeholder="Baik / segel utuh / dll."
                              className="h-8 w-full rounded-lg border border-slate-300 bg-white px-2.5 focus:border-[#163A6C] focus:outline-none"
                            />
                          </label>
                        </div>

                        {availableSerials.length > 0 && (
                          <div className="rounded-lg border border-blue-200 bg-white p-2">
                            <div className="mb-1 flex items-center justify-between text-[10px]">
                              <span className="font-bold text-[#163A6C]">
                                Pilih Serial Number Keluar
                              </span>
                              <span className="font-mono text-slate-500">
                                {row.selectedSerials.length} dipilih
                              </span>
                            </div>
                            <div className="flex max-h-20 flex-wrap gap-1 overflow-y-auto">
                              {availableSerials.map((u) => {
                                const active = row.selectedSerials.includes(u.serialNumber);
                                return (
                                  <button
                                    key={u.id}
                                    type="button"
                                    onClick={() =>
                                      setIssueLines((prev) =>
                                        prev.map((x, i) => {
                                          if (i !== idx) return x;
                                          const nextSerials = active
                                            ? x.selectedSerials.filter((s) => s !== u.serialNumber)
                                            : [...x.selectedSerials, u.serialNumber];
                                          return {
                                            ...x,
                                            selectedSerials: nextSerials,
                                            qtyOut:
                                              nextSerials.length > 0
                                                ? String(nextSerials.length)
                                                : x.qtyOut,
                                          };
                                        }),
                                      )
                                    }
                                    className={`rounded border px-1.5 py-0.5 font-mono text-[10px] font-bold cursor-pointer ${
                                      active
                                        ? 'border-[#163A6C] bg-[#163A6C] text-white'
                                        : 'border-slate-300 bg-white text-slate-700 hover:border-[#163A6C]'
                                    }`}
                                  >
                                    {u.serialNumber}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                <label className="block">
                  <span className="mb-1 block font-semibold text-slate-700">
                    Catatan Gudang (opsional)
                  </span>
                  <input
                    type="text"
                    value={issueNote}
                    onChange={(e) => setIssueNote(e.target.value)}
                    placeholder="Mis. Diserahkan lewat kendaraan tim 1..."
                    className="h-9 w-full rounded-lg border border-slate-300 px-3 focus:border-[#163A6C] focus:outline-none"
                  />
                </label>

                {/* Digital Signatures & Photo Evidence (Issue) */}
                <div className="grid grid-cols-1 gap-3 border-t border-slate-200 pt-3 sm:grid-cols-2">
                  <SignatureCanvas
                    label={`Tanda Tangan Admin (${actorName})`}
                    initialDataUrl={issueAdminSig}
                    onChange={setIssueAdminSig}
                  />
                  <SignatureCanvas
                    label={`Tanda Tangan Penerima (${issueReceiver || 'Teknisi'})`}
                    initialDataUrl={issueReceiverSig}
                    onChange={setIssueReceiverSig}
                  />
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-700">
                      Foto Bukti Serah Terima (opsional, maks 6)
                    </span>
                    <button
                      type="button"
                      onClick={() => issuePhotoInputRef.current?.click()}
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      <Camera className="h-3.5 w-3.5" />
                      Tambah Foto
                    </button>
                    <input
                      ref={issuePhotoInputRef}
                      type="file"
                      accept="image/*"
                      capture="environment"
                      multiple
                      className="hidden"
                      onChange={(e) => {
                        void handleUploadPhotos(e.target.files, 'issue');
                        e.target.value = '';
                      }}
                    />
                  </div>
                  {issuePhotos.length > 0 && (
                    <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
                      {issuePhotos.map((ph) => (
                        <div
                          key={ph.id}
                          className="group relative overflow-hidden rounded-lg border border-slate-200 bg-slate-100"
                        >
                          <img
                            src={ph.dataUrl}
                            alt={ph.caption}
                            className="h-16 w-full object-cover"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setIssuePhotos((prev) => prev.filter((x) => x.id !== ph.id))
                            }
                            className="absolute right-1 top-1 rounded-full bg-slate-900/70 p-0.5 text-white hover:bg-rose-600 cursor-pointer"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {issueError && (
                  <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 font-semibold text-rose-700">
                    {issueError}
                  </p>
                )}
              </div>

              <div className="flex justify-end gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3">
                <button
                  type="button"
                  onClick={() => setIssuingReq(null)}
                  className="h-9 rounded-lg border border-slate-200 bg-white px-4 font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#163A6C] px-4 font-semibold text-white hover:bg-[#0F2A50] cursor-pointer"
                >
                  <ArrowUpRight className="h-4 w-4" />
                  Simpan Barang Keluar &amp; Potong Stok
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Catat Barang Kembali ke Gudang */}
      {returningReq && (
        <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[1px]">
          <div className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-3.5">
              <div>
                <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                  <ArrowDownLeft className="h-4 w-4 text-emerald-600" />
                  <span>Catat Barang Kembali ke Gudang</span>
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  {returningReq.requestNumber} · {returningReq.taskTitle}
                  {returningReq.receivedByName ? ` · Dibawa: ${returningReq.receivedByName}` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReturningReq(null)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form
              onSubmit={handleSubmitReturn}
              className="flex flex-1 flex-col overflow-hidden text-xs"
            >
              <div className="flex-1 space-y-4 overflow-y-auto p-5">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <label className="block">
                    <span className="mb-1 block font-semibold text-slate-700">
                      Tanggal Kembali
                    </span>
                    <input
                      type="date"
                      value={returnDate}
                      onChange={(e) => setReturnDate(e.target.value)}
                      className="h-9 w-full rounded-lg border border-slate-300 px-2.5 focus:border-[#163A6C] focus:outline-none"
                      required
                    />
                  </label>
                  <label className="block">
                    <span className="mb-1 block font-semibold text-slate-700">
                      Diterima Oleh Admin
                    </span>
                    <input
                      type="text"
                      value={actorName}
                      readOnly
                      className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 font-semibold text-slate-600"
                    />
                  </label>
                </div>

                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-bold text-slate-800">
                      Masukkan jumlah alat atau sisa material yang balik lagi ke gudang:
                    </p>
                    <button
                      type="button"
                      onClick={() => setScannerMode('return')}
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 px-3 text-[11px] font-bold text-emerald-800 hover:bg-emerald-100 cursor-pointer"
                    >
                      <QrCode className="h-3.5 w-3.5" />
                      Scan QR / Barcode
                    </button>
                  </div>
                  {returnLines.map((row, idx) => {
                    const remaining = Math.max(
                      0,
                      Math.round((row.line.qtyIssued - row.line.qtyReturned) * 100) / 100,
                    );
                    return (
                      <div
                        key={row.line.id}
                        className="rounded-xl border border-slate-200 bg-slate-50/60 p-3 space-y-2"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-bold text-slate-900">{row.line.itemName}</span>
                            <span
                              className={`rounded border px-1.5 py-0 text-[9px] font-bold ${
                                row.line.returnType === 'kembali'
                                  ? 'border-blue-200 bg-blue-50 text-blue-700'
                                  : 'border-slate-200 bg-slate-100 text-slate-600'
                              }`}
                            >
                              {row.line.returnType === 'kembali'
                                ? 'Wajib Kembali'
                                : 'Habis Pakai (isi jika ada sisa)'}
                            </span>
                          </div>
                          <span className="font-mono text-[11px] text-slate-600 tabular-nums">
                            Keluar: <strong>{row.line.qtyIssued}</strong> · Sudah balik:{' '}
                            <strong>{row.line.qtyReturned}</strong> · Sisa:{' '}
                            <strong className={remaining > 0 ? 'text-rose-700' : 'text-emerald-700'}>
                              {remaining} {row.line.unit}
                            </strong>
                          </span>
                        </div>
                        {row.line.serialNumbers && row.line.serialNumbers.length > 0 && (
                          <p className="font-mono text-[10px] font-semibold text-[#163A6C]">
                            SN: {row.line.serialNumbers.join(', ')}
                          </p>
                        )}
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-[130px_1fr]">
                          <label className="block">
                            <span className="mb-0.5 block text-[10px] font-semibold text-slate-600">
                              Qty Balik Sekarang
                            </span>
                            <input
                              type="number"
                              min={0}
                              max={remaining}
                              step="any"
                              value={row.qtyBack}
                              onChange={(e) => {
                                const v = e.target.value;
                                setReturnLines((prev) =>
                                  prev.map((x, i) => (i === idx ? { ...x, qtyBack: v } : x)),
                                );
                              }}
                              className="h-8 w-full rounded-lg border border-slate-300 bg-white px-2 font-mono font-bold tabular-nums focus:border-[#163A6C] focus:outline-none"
                            />
                          </label>
                          <label className="block">
                            <span className="mb-0.5 block text-[10px] font-semibold text-slate-600">
                              Kondisi / Keterangan (tulis &quot;rusak&quot;/&quot;servis&quot; bila perlu)
                            </span>
                            <input
                              type="text"
                              value={row.conditionNote}
                              onChange={(e) => {
                                const v = e.target.value;
                                setReturnLines((prev) =>
                                  prev.map((x, i) =>
                                    i === idx ? { ...x, conditionNote: v } : x,
                                  ),
                                );
                              }}
                              placeholder="Baik / lengkap / sisa 10m / rusak..."
                              className="h-8 w-full rounded-lg border border-slate-300 bg-white px-2.5 focus:border-[#163A6C] focus:outline-none"
                            />
                          </label>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <label className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50/70 px-3 py-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={returnMarkComplete}
                    onChange={(e) => setReturnMarkComplete(e.target.checked)}
                    className="mt-0.5 h-4 w-4 accent-emerald-600"
                  />
                  <span className="text-xs text-emerald-950">
                    <strong>Tandai permintaan selesai</strong> apabila seluruh alat wajib kembali sudah diterima &amp; sisa material sudah dicatat.
                  </span>
                </label>

                <label className="block">
                  <span className="mb-1 block font-semibold text-slate-700">
                    Catatan Pengembalian (opsional)
                  </span>
                  <input
                    type="text"
                    value={returnNote}
                    onChange={(e) => setReturnNote(e.target.value)}
                    placeholder="Mis. Sisa kabel 15 meter dikembalikan ke rak B2..."
                    className="h-9 w-full rounded-lg border border-slate-300 px-3 focus:border-[#163A6C] focus:outline-none"
                  />
                </label>

                {/* Digital Signatures & Photo Evidence (Return) */}
                <div className="grid grid-cols-1 gap-3 border-t border-slate-200 pt-3 sm:grid-cols-2">
                  <SignatureCanvas
                    label={`Tanda Tangan Admin (${actorName})`}
                    initialDataUrl={returnAdminSig}
                    onChange={setReturnAdminSig}
                  />
                  <SignatureCanvas
                    label={`Tanda Tangan Teknisi (${returningReq.receivedByName || 'Pengembali'})`}
                    initialDataUrl={returnTechSig}
                    onChange={setReturnTechSig}
                  />
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-700">
                      Foto Bukti Pengembalian (opsional, maks 6)
                    </span>
                    <button
                      type="button"
                      onClick={() => returnPhotoInputRef.current?.click()}
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      <Camera className="h-3.5 w-3.5" />
                      Tambah Foto
                    </button>
                    <input
                      ref={returnPhotoInputRef}
                      type="file"
                      accept="image/*"
                      capture="environment"
                      multiple
                      className="hidden"
                      onChange={(e) => {
                        void handleUploadPhotos(e.target.files, 'return');
                        e.target.value = '';
                      }}
                    />
                  </div>
                  {returnPhotos.length > 0 && (
                    <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
                      {returnPhotos.map((ph) => (
                        <div
                          key={ph.id}
                          className="group relative overflow-hidden rounded-lg border border-slate-200 bg-slate-100"
                        >
                          <img
                            src={ph.dataUrl}
                            alt={ph.caption}
                            className="h-16 w-full object-cover"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setReturnPhotos((prev) => prev.filter((x) => x.id !== ph.id))
                            }
                            className="absolute right-1 top-1 rounded-full bg-slate-900/70 p-0.5 text-white hover:bg-rose-600 cursor-pointer"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {returnError && (
                  <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 font-semibold text-rose-700">
                    {returnError}
                  </p>
                )}
              </div>

              <div className="flex justify-end gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3">
                <button
                  type="button"
                  onClick={() => setReturningReq(null)}
                  className="h-9 rounded-lg border border-slate-200 bg-white px-4 font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-emerald-600 px-4 font-semibold text-white hover:bg-emerald-700 cursor-pointer"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  Simpan Pengembalian &amp; Update Stok
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Printable Warehouse Release / Return Slip Modal */}
      {slipReq && (
        <div className="spk-print-root fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px]">
          <div className="spk-print-sheet max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-xl border border-slate-200 bg-white p-6 shadow-2xl">
            <div className="no-print mb-4 flex items-center justify-between border-b border-slate-200 pb-3">
              <span className="text-sm font-bold text-slate-900">
                Pratinjau Form Serah Terima Gudang
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handlePrintSlip}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#163A6C] px-3 text-xs font-semibold text-white hover:bg-[#0F2A50] cursor-pointer"
                >
                  <Printer className="h-3.5 w-3.5" />
                  Cetak / PDF
                </button>
                <button
                  type="button"
                  onClick={() => setSlipReq(null)}
                  className="rounded p-1 text-slate-400 hover:bg-slate-100 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="space-y-4 text-xs text-black">
              <div className="border-b-2 border-black pb-3 text-center">
                {companyName && (
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-700">
                    {companyName}
                  </p>
                )}
                <h2 className="text-lg font-extrabold tracking-wide">
                  FORM SERAH TERIMA &amp; PENGEMBALIAN GUDANG
                </h2>
                <p className="font-mono text-xs font-semibold">
                  {slipReq.requestNumber}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-x-6 gap-y-1.5 text-xs">
                <p>
                  <span className="font-semibold">Pekerjaan:</span> {slipReq.taskTitle}
                </p>
                <p>
                  <span className="font-semibold">Tanggal Tugas:</span>{' '}
                  {formatDisplayDateID(slipReq.taskDate)}
                </p>
                <p>
                  <span className="font-semibold">Pelanggan:</span>{' '}
                  {slipReq.customerName || '-'}
                </p>
                <p>
                  <span className="font-semibold">Status:</span>{' '}
                  {TASK_TOOL_REQUEST_STATUS_STYLE[slipReq.status].label}
                </p>
                <p>
                  <span className="font-semibold">Penerima / Teknisi:</span>{' '}
                  {slipReq.receivedByName ||
                    slipReq.assigneeIds
                      .map((id) => employeeMap.get(id)?.name)
                      .filter(Boolean)
                      .join(', ') ||
                    '-'}
                </p>
                <p>
                  <span className="font-semibold">Admin Gudang:</span>{' '}
                  {slipReq.issuedBy || actorName || '-'}
                </p>
              </div>

              <table className="w-full border-collapse border border-black text-xs">
                <thead>
                  <tr className="bg-slate-100 text-center font-bold">
                    <th className="w-8 border border-black px-2 py-1.5">No</th>
                    <th className="border border-black px-2 py-1.5 text-left">Nama Barang</th>
                    <th className="border border-black px-2 py-1.5">Jenis / Status</th>
                    <th className="border border-black px-2 py-1.5">Diminta</th>
                    <th className="border border-black px-2 py-1.5">Keluar</th>
                    <th className="border border-black px-2 py-1.5">Kembali</th>
                    <th className="border border-black px-2 py-1.5 text-left">Catatan / SN</th>
                  </tr>
                </thead>
                <tbody>
                  {slipReq.items.map((line, i) => (
                    <tr key={line.id}>
                      <td className="border border-black px-2 py-1.5 text-center font-mono">
                        {i + 1}
                      </td>
                      <td className="border border-black px-2 py-1.5 font-semibold">
                        {line.itemName}
                        {line.itemCode ? ` (${line.itemCode})` : ''}
                      </td>
                      <td className="border border-black px-2 py-1.5 text-center">
                        {line.returnType === 'kembali' ? 'Wajib Kembali' : 'Habis Pakai'}
                      </td>
                      <td className="border border-black px-2 py-1.5 text-center font-mono">
                        {line.qtyRequested} {line.unit}
                      </td>
                      <td className="border border-black px-2 py-1.5 text-center font-mono">
                        {line.qtyIssued} {line.unit}
                      </td>
                      <td className="border border-black px-2 py-1.5 text-center font-mono">
                        {line.qtyReturned} {line.unit}
                      </td>
                      <td className="border border-black px-2 py-1.5">
                        {[
                          line.serialNumbers?.length ? `SN: ${line.serialNumbers.join(', ')}` : '',
                          line.conditionNote ?? '',
                        ]
                          .filter(Boolean)
                          .join(' · ') || '-'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {(slipReq.issuePhotos?.length || slipReq.returnPhotos?.length) ? (
                <div className="space-y-3 pt-2">
                  {slipReq.issuePhotos && slipReq.issuePhotos.length > 0 && (
                    <div>
                      <p className="mb-1 text-[11px] font-bold">Dokumentasi Barang Keluar:</p>
                      <div className="grid grid-cols-3 gap-2">
                        {slipReq.issuePhotos.map((ph) => (
                          <img
                            key={ph.id}
                            src={ph.dataUrl}
                            alt={ph.caption}
                            className="h-24 w-full rounded border border-slate-300 object-cover"
                          />
                        ))}
                      </div>
                    </div>
                  )}
                  {slipReq.returnPhotos && slipReq.returnPhotos.length > 0 && (
                    <div>
                      <p className="mb-1 text-[11px] font-bold">Dokumentasi Pengembalian:</p>
                      <div className="grid grid-cols-3 gap-2">
                        {slipReq.returnPhotos.map((ph) => (
                          <img
                            key={ph.id}
                            src={ph.dataUrl}
                            alt={ph.caption}
                            className="h-24 w-full rounded border border-slate-300 object-cover"
                          />
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ) : null}

              <div className="grid grid-cols-2 gap-8 pt-6 text-center text-xs">
                <div>
                  <p className="font-semibold">Admin Gudang (Yang Menyerahkan / Menerima)</p>
                  <div className="flex h-20 items-center justify-center">
                    {(slipReq.returnAdminSignatureDataUrl ||
                      slipReq.issueAdminSignatureDataUrl) && (
                      <img
                        src={
                          slipReq.returnAdminSignatureDataUrl ||
                          slipReq.issueAdminSignatureDataUrl
                        }
                        alt="Tanda tangan admin"
                        className="max-h-18 object-contain"
                      />
                    )}
                  </div>
                  <p className="border-t border-black pt-1 font-semibold">
                    {slipReq.returnedBy || slipReq.issuedBy || actorName || '________________'}
                  </p>
                </div>
                <div>
                  <p className="font-semibold">Teknisi / Penerima Barang</p>
                  <div className="flex h-20 items-center justify-center">
                    {(slipReq.returnTechSignatureDataUrl ||
                      slipReq.issueReceiverSignatureDataUrl) && (
                      <img
                        src={
                          slipReq.returnTechSignatureDataUrl ||
                          slipReq.issueReceiverSignatureDataUrl
                        }
                        alt="Tanda tangan teknisi"
                        className="max-h-18 object-contain"
                      />
                    )}
                  </div>
                  <p className="border-t border-black pt-1 font-semibold">
                    {slipReq.receivedByName || '________________'}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      <BarcodeQrScannerModal
        open={scannerMode !== null}
        title={
          scannerMode === 'return'
            ? 'Scan Barang Kembali'
            : 'Scan Barang Keluar'
        }
        subtitle="Scan label QR / Barcode / Serial Number untuk mencocokkan item & menambah qty otomatis."
        onClose={() => setScannerMode(null)}
        onScan={handleScanCodeInModal}
      />
    </div>
  );
};
