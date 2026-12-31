import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Loader2,
  Plus,
  RefreshCw,
  Send,
  Trash2,
  XCircle,
} from 'lucide-react';
import {
  Division,
  TelegramDivisionRoute,
  TelegramEventToggles,
  TelegramSettings,
} from '../types';
import {
  fetchRecentTelegramChats,
  fetchTelegramStatus,
  resolveTelegramSettings,
  sendTelegramMessage,
  TelegramBotStatus,
  TelegramRecentChat,
} from '../utils/telegram';

interface TelegramSettingsPanelProps {
  settings?: TelegramSettings;
  onUpdateSettings: (next: TelegramSettings) => void;
  companyName?: string;
  divisions?: Division[];
}

const DIVISION_SCOPED_EVENTS: Array<{
  key: keyof TelegramEventToggles;
  label: string;
}> = [
  { key: 'warehouseRequest', label: 'Permintaan Tool/Material' },
  { key: 'warehouseReturnRequest', label: 'Ajukan Kembali Teknisi' },
  { key: 'warehouseIssueReturn', label: 'Barang Keluar / Kembali' },
  { key: 'ticketCreated', label: 'Tiket Gangguan / SLA' },
  { key: 'nocJobRequest', label: 'Pengajuan Pekerjaan NOC' },
  { key: 'nocJobScheduled', label: 'Jadwal Ditetapkan Leader' },
  { key: 'slaWarning', label: 'Peringatan SLA Kritis' },
  { key: 'leaveCreated', label: 'Pengajuan Cuti / Izin' },
  { key: 'overtimeCreated', label: 'Pengajuan Lembur' },
];

const EVENT_LABELS: Array<{
  key: keyof TelegramEventToggles;
  title: string;
  desc: string;
}> = [
  {
    key: 'warehouseRequest',
    title: 'Permintaan Tool / Material Baru',
    desc: 'Saat jadwal pekerjaan membuat atau mengirim permintaan baru ke Admin Gudang.',
  },
  {
    key: 'warehouseReturnRequest',
    title: 'Pengajuan Pengembalian Teknisi',
    desc: 'Saat teknisi mengajukan pengembalian alat/sisa material dari Portal Karyawan.',
  },
  {
    key: 'warehouseIssueReturn',
    title: 'Barang Keluar / Kembali Gudang',
    desc: 'Saat admin mencatat serah terima keluar atau pengembalian ke gudang.',
  },
  {
    key: 'ticketCreated',
    title: 'Tiket Gangguan / SLA Baru',
    desc: 'Saat tiket insiden baru dibuat di modul Tiket & SLA.',
  },
  {
    key: 'nocJobRequest',
    title: 'Pengajuan Pekerjaan dari NOC',
    desc: 'Saat NOC mengirim pengajuan pekerjaan baru ke grup Telegram divisi tujuan.',
  },
  {
    key: 'nocJobScheduled',
    title: 'Penjadwalan Pekerjaan oleh Leader',
    desc: 'Saat leader divisi menetapkan tanggal dan tim pelaksana dari pengajuan NOC.',
  },
  {
    key: 'slaWarning',
    title: 'Peringatan Tiket Mendekati / Melewati SLA',
    desc: 'Kirim ringkasan tiket aktif yang sisa waktu SLA-nya kritis atau terlewat (maks. 1x per hari).',
  },
  {
    key: 'leaveCreated',
    title: 'Pengajuan Cuti / Izin Baru',
    desc: 'Saat karyawan mengajukan cuti atau izin baru.',
  },
  {
    key: 'overtimeCreated',
    title: 'Pengajuan Lembur Baru',
    desc: 'Saat karyawan mengajukan permintaan lembur.',
  },
  {
    key: 'invoiceReminder',
    title: 'Pengingat Invoice Mendekati / Jatuh Tempo',
    desc: 'Kirim ringkasan otomatis ke Telegram untuk tagihan yang segera atau sudah melewati jatuh tempo (maks. 1x per hari).',
  },
];

export const TelegramSettingsPanel: React.FC<TelegramSettingsPanelProps> = ({
  settings,
  onUpdateSettings,
  companyName = 'NetKerja',
  divisions = [],
}) => {
  const current = resolveTelegramSettings(settings);

  const [status, setStatus] = useState<TelegramBotStatus | null>(null);
  const [checking, setChecking] = useState(false);

  const [recentChats, setRecentChats] = useState<TelegramRecentChat[]>([]);
  const [loadingChats, setLoadingChats] = useState(false);
  const [chatsError, setChatsError] = useState('');

  const [testChatId, setTestChatId] = useState(current.defaultChatId);
  const [testMessage, setTestMessage] = useState(
    `Halo! Ini pesan uji coba integrasi Telegram dari ${companyName}.`,
  );
  const [sendingTest, setSendingTest] = useState(false);
  const [testFeedback, setTestFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const [newLabel, setNewLabel] = useState('');
  const [newChatId, setNewChatId] = useState('');

  const [expandedDivId, setExpandedDivId] = useState<string | null>(null);
  const [testingDivId, setTestingDivId] = useState<string | null>(null);
  const [divFeedback, setDivFeedback] = useState<Record<string, { ok: boolean; text: string }>>({});

  const divMap = new Map(divisions.map((d) => [d.id, d]));
  const orderedDivisions: Array<{ div: Division; depth: number; parentName?: string }> = [];
  const childrenByParent = new Map<string, Division[]>();
  for (const d of divisions) {
    const pKey = d.parentId && divMap.has(d.parentId) ? d.parentId : '__root__';
    const list = childrenByParent.get(pKey);
    if (list) list.push(d);
    else childrenByParent.set(pKey, [d]);
  }
  const walkDiv = (parentKey: string, depth: number) => {
    const list = childrenByParent.get(parentKey) ?? [];
    for (const d of list) {
      orderedDivisions.push({
        div: d,
        depth,
        parentName: d.parentId ? divMap.get(d.parentId)?.name : undefined,
      });
      walkDiv(d.id, depth + 1);
    }
  };
  walkDiv('__root__', 0);

  const getDivisionRoute = (divisionId: string): TelegramDivisionRoute => {
    const found = (current.divisionRoutes ?? []).find((r) => r.divisionId === divisionId);
    return (
      found ?? {
        divisionId,
        enabled: false,
        chatId: '',
        sendAlsoToDefault: false,
      }
    );
  };

  const upsertDivisionRoute = (
    divisionId: string,
    patch: Partial<TelegramDivisionRoute>,
  ) => {
    const existingList = current.divisionRoutes ?? [];
    const exists = existingList.some((r) => r.divisionId === divisionId);
    const nextList = exists
      ? existingList.map((r) =>
          r.divisionId === divisionId ? { ...r, ...patch } : r,
        )
      : [
          ...existingList,
          {
            divisionId,
            enabled: false,
            chatId: '',
            sendAlsoToDefault: false,
            ...patch,
          },
        ];
    onUpdateSettings({
      ...current,
      divisionRoutes: nextList,
    });
  };

  const handleTestDivision = async (div: Division) => {
    const route = getDivisionRoute(div.id);
    const chatId = route.chatId.trim();
    if (!chatId) {
      setDivFeedback((prev) => ({
        ...prev,
        [div.id]: { ok: false, text: 'Isi Chat ID terlebih dahulu.' },
      }));
      return;
    }
    setTestingDivId(div.id);
    const res = await sendTelegramMessage({
      chatId,
      message: `[${companyName}] Uji notifikasi Telegram untuk Divisi ${div.name}.`,
    });
    setTestingDivId(null);
    setDivFeedback((prev) => ({
      ...prev,
      [div.id]: res.ok
        ? { ok: true, text: 'Terkirim!' }
        : { ok: false, text: res.error ?? 'Gagal.' },
    }));
  };

  const activeRouteCount = (current.divisionRoutes ?? []).filter(
    (r) => r.enabled && r.chatId.trim(),
  ).length;

  const loadStatus = async () => {
    setChecking(true);
    const res = await fetchTelegramStatus();
    setStatus(res);
    setChecking(false);
    if (!current.defaultChatId && res.defaultChatId) {
      setTestChatId((prev) => prev || res.defaultChatId || '');
    }
  };

  useEffect(() => {
    void loadStatus();
  }, []);

  const handleLoadRecentChats = async () => {
    setLoadingChats(true);
    setChatsError('');
    const res = await fetchRecentTelegramChats();
    setLoadingChats(false);
    if (!res.ok) {
      setChatsError(res.error ?? 'Gagal mengambil chat terbaru.');
      return;
    }
    setRecentChats(res.chats);
    if (res.chats.length === 0) {
      setChatsError(
        'Belum ada chat terdeteksi. Kirim pesan "/start" ke bot Anda di Telegram (atau undang ke grup lalu kirim 1 pesan), kemudian klik lagi.',
      );
    }
  };

  const handleSendTest = async (e: React.FormEvent) => {
    e.preventDefault();
    setSendingTest(true);
    setTestFeedback(null);
    const res = await sendTelegramMessage({
      chatId: testChatId || current.defaultChatId || undefined,
      message: testMessage,
    });
    setSendingTest(false);
    setTestFeedback(
      res.ok
        ? { ok: true, text: 'Pesan uji coba berhasil terkirim ke Telegram.' }
        : { ok: false, text: res.error ?? 'Gagal mengirim pesan.' },
    );
  };

  const handleAddTarget = () => {
    const cleanId = newChatId.trim();
    const cleanLabel = newLabel.trim() || cleanId;
    if (!cleanId) return;
    onUpdateSettings({
      ...current,
      savedTargets: [
        ...current.savedTargets,
        { id: `tg-${Date.now()}`, label: cleanLabel, chatId: cleanId },
      ],
    });
    setNewLabel('');
    setNewChatId('');
  };

  return (
    <div className="space-y-4 text-xs">
      {/* Connection Status Card */}
      <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-start gap-2.5">
            {checking ? (
              <Loader2 className="mt-0.5 h-4 w-4 animate-spin text-[#163A6C]" />
            ) : status?.configured ? (
              <CheckCircle2 className="mt-0.5 h-4 w-4 text-emerald-600" />
            ) : (
              <XCircle className="mt-0.5 h-4 w-4 text-amber-600" />
            )}
            <div>
              <p className="font-bold text-slate-900">
                {checking
                  ? 'Memeriksa koneksi bot Telegram...'
                  : status?.configured
                    ? `Terhubung ke @${status.bot?.username || status.bot?.firstName}`
                    : 'Bot Telegram Belum Dikonfigurasi di Server'}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-600">
                {status?.configured
                  ? `Token bot tersimpan aman di environment server.${
                      status.defaultChatIdSet
                        ? ` Default Chat ID server: ${status.defaultChatId}.`
                        : ''
                    }`
                  : 'Tambahkan variabel TELEGRAM_BOT_TOKEN (dan opsional TELEGRAM_DEFAULT_CHAT_ID) di Pengaturan Secrets/Environment server, lalu restart server.'}
              </p>
              {status?.error && !checking && (
                <p className="mt-1 text-[11px] font-medium text-amber-800">{status.error}</p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={() => void loadStatus()}
            className="inline-flex h-7 shrink-0 items-center gap-1 rounded-md border border-slate-200 bg-white px-2 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
          >
            <RefreshCw className={`h-3 w-3 ${checking ? 'animate-spin' : ''}`} />
            Cek
          </button>
        </div>
      </div>

      {/* Main Enable + Default Chat ID */}
      <div className="space-y-3 rounded-lg border border-slate-200 p-3.5">
        <label className="flex items-start gap-2.5 cursor-pointer">
          <input
            type="checkbox"
            checked={current.enabled}
            onChange={(e) =>
              onUpdateSettings({ ...current, enabled: e.target.checked })
            }
            className="mt-0.5 h-4 w-4 accent-[#163A6C]"
          />
          <div>
            <p className="font-bold text-slate-900">Aktifkan Notifikasi Otomatis Telegram</p>
            <p className="text-[11px] text-slate-500">
              Kirim pemberitahuan otomatis ke grup/chat tujuan setiap ada aktivitas penting.
            </p>
          </div>
        </label>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label className="font-semibold text-slate-700">
              Chat ID / Username Grup Tujuan Default
            </label>
            {status?.configured && (
              <button
                type="button"
                onClick={() => void handleLoadRecentChats()}
                disabled={loadingChats}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-[#163A6C] hover:underline cursor-pointer disabled:opacity-50"
              >
                {loadingChats && <Loader2 className="h-3 w-3 animate-spin" />}
                Deteksi Chat ID Terbaru
              </button>
            )}
          </div>
          <input
            type="text"
            value={current.defaultChatId}
            onChange={(e) =>
              onUpdateSettings({ ...current, defaultChatId: e.target.value })
            }
            placeholder={
              status?.defaultChatId
                ? `Default server: ${status.defaultChatId}`
                : 'Mis. -1001234567890 atau @nama_channel'
            }
            className="h-9 w-full rounded-lg border border-slate-300 px-3 font-mono text-xs focus:border-[#163A6C] focus:outline-none"
          />
          {chatsError && (
            <p className="text-[11px] text-amber-700">{chatsError}</p>
          )}
          {recentChats.length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {recentChats.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    onUpdateSettings({ ...current, defaultChatId: c.id });
                    setTestChatId(c.id);
                  }}
                  className="rounded-md border border-blue-200 bg-blue-50 px-2 py-1 text-[10px] font-semibold text-[#163A6C] hover:bg-blue-100 cursor-pointer"
                >
                  {c.label} <span className="font-mono opacity-75">({c.id})</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Event Toggles */}
      <div className="rounded-lg border border-slate-200 p-3.5">
        <p className="mb-2.5 font-bold text-slate-900">Jenis Notifikasi Otomatis</p>
        <div className="space-y-2">
          {EVENT_LABELS.map((ev) => (
            <label
              key={ev.key}
              className="flex items-start gap-2.5 rounded-md px-1.5 py-1 hover:bg-slate-50 cursor-pointer"
            >
              <input
                type="checkbox"
                checked={current.events[ev.key]}
                onChange={(e) =>
                  onUpdateSettings({
                    ...current,
                    events: {
                      ...current.events,
                      [ev.key]: e.target.checked,
                    },
                  })
                }
                className="mt-0.5 h-3.5 w-3.5 accent-[#163A6C]"
              />
              <div>
                <p className="font-semibold text-slate-800">{ev.title}</p>
                <p className="text-[10px] text-slate-500">{ev.desc}</p>
              </div>
            </label>
          ))}
        </div>
        {current.events.invoiceReminder && (
          <div className="mt-3 flex flex-wrap items-center gap-2 rounded-lg border border-sky-200 bg-sky-50/60 px-3 py-2">
            <label className="text-[11px] font-semibold text-slate-700">
              Kirim pengingat mulai:
            </label>
            <select
              value={current.invoiceReminderDaysBefore ?? 7}
              onChange={(e) =>
                onUpdateSettings({
                  ...current,
                  invoiceReminderDaysBefore: Number(e.target.value) || 7,
                })
              }
              className="rounded-md border border-slate-300 bg-white px-2 py-1 text-[11px] font-semibold outline-none focus:border-[#163A6C]"
            >
              <option value={3}>H-3 sebelum jatuh tempo</option>
              <option value={7}>H-7 sebelum jatuh tempo</option>
              <option value={14}>H-14 sebelum jatuh tempo</option>
              <option value={30}>H-30 sebelum jatuh tempo</option>
            </select>
          </div>
        )}
      </div>

      {/* Division Routing */}
      <div className="rounded-lg border border-slate-200 p-3.5 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="font-bold text-slate-900">
              Routing Notifikasi per Divisi
              {activeRouteCount > 0 && (
                <span className="ml-2 rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-bold text-[#163A6C]">
                  {activeRouteCount} divisi aktif
                </span>
              )}
            </p>
            <p className="text-[10px] text-slate-500">
              Kirim notifikasi ke grup Telegram khusus masing-masing divisi. Sub-divisi otomatis mewarisi grup induk jika belum diatur; pengingat invoice tetap ke grup default.
            </p>
          </div>
        </div>

        <datalist id="tg-chat-id-suggestions">
          {current.savedTargets.map((t) => (
            <option key={`sv-${t.id}`} value={t.chatId}>
              {t.label}
            </option>
          ))}
          {recentChats.map((c) => (
            <option key={`rc-${c.id}`} value={c.id}>
              {c.label}
            </option>
          ))}
        </datalist>

        {orderedDivisions.length === 0 ? (
          <p className="rounded-md border border-dashed border-slate-200 bg-slate-50 px-3 py-3 text-center text-[11px] text-slate-500">
            Belum ada divisi terdaftar di menu Struktur Organisasi.
          </p>
        ) : (
          <div className="divide-y divide-slate-100 rounded-md border border-slate-200">
            {orderedDivisions.map(({ div, depth, parentName }) => {
              const route = getDivisionRoute(div.id);
              const isExpanded = expandedDivId === div.id;
              const fb = divFeedback[div.id];
              return (
                <div key={div.id} className="bg-white p-2.5 first:rounded-t-md last:rounded-b-md">
                  <div className="flex flex-wrap items-center gap-2">
                    <label
                      className="flex min-w-[150px] flex-1 items-center gap-2 cursor-pointer"
                      style={depth > 0 ? { paddingLeft: `${Math.min(depth, 3) * 14}px` } : undefined}
                    >
                      <input
                        type="checkbox"
                        checked={route.enabled}
                        onChange={(e) =>
                          upsertDivisionRoute(div.id, { enabled: e.target.checked })
                        }
                        className="h-3.5 w-3.5 shrink-0 accent-[#163A6C]"
                      />
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-slate-900">
                          {div.name}
                        </p>
                        {parentName && (
                          <p className="truncate text-[10px] text-slate-400">
                            Induk: {parentName}
                          </p>
                        )}
                      </div>
                    </label>

                    <input
                      type="text"
                      list="tg-chat-id-suggestions"
                      value={route.chatId}
                      onChange={(e) =>
                        upsertDivisionRoute(div.id, {
                          chatId: e.target.value,
                          enabled: e.target.value.trim() ? true : route.enabled,
                        })
                      }
                      placeholder={
                        parentName
                          ? 'Kosong = warisi induk / default'
                          : 'Chat ID / @grup divisi'
                      }
                      className="h-8 w-[180px] flex-1 rounded-md border border-slate-300 px-2 font-mono text-[11px] focus:border-[#163A6C] focus:outline-none sm:max-w-[200px]"
                    />

                    <label
                      className="inline-flex items-center gap-1 whitespace-nowrap text-[10px] font-medium text-slate-600 cursor-pointer"
                      title="Tetap kirim salinan notifikasi ke Chat ID default"
                    >
                      <input
                        type="checkbox"
                        checked={Boolean(route.sendAlsoToDefault)}
                        onChange={(e) =>
                          upsertDivisionRoute(div.id, {
                            sendAlsoToDefault: e.target.checked,
                          })
                        }
                        className="h-3 w-3 accent-[#163A6C]"
                      />
                      Salin default
                    </label>

                    <button
                      type="button"
                      disabled={testingDivId === div.id || !route.chatId.trim()}
                      onClick={() => void handleTestDivision(div)}
                      className="inline-flex h-7 items-center gap-1 rounded border border-slate-200 bg-slate-50 px-2 text-[10px] font-semibold text-[#0088cc] hover:bg-blue-50 disabled:opacity-40 cursor-pointer"
                      title="Kirim pesan uji ke grup divisi ini"
                    >
                      {testingDivId === div.id ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <Send className="h-3 w-3" />
                      )}
                      Tes
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        setExpandedDivId((prev) => (prev === div.id ? null : div.id))
                      }
                      className="inline-flex h-7 items-center gap-0.5 rounded border border-slate-200 bg-white px-1.5 text-[10px] font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                      title="Pilih jenis event untuk divisi ini"
                    >
                      Event
                      {isExpanded ? (
                        <ChevronUp className="h-3 w-3" />
                      ) : (
                        <ChevronDown className="h-3 w-3" />
                      )}
                    </button>
                  </div>

                  {fb && (
                    <p
                      className={`mt-1 text-[10px] font-semibold ${
                        fb.ok ? 'text-emerald-700' : 'text-rose-600'
                      }`}
                    >
                      {fb.text}
                    </p>
                  )}

                  {isExpanded && (
                    <div className="mt-2 grid grid-cols-1 gap-1.5 rounded-md border border-slate-100 bg-slate-50 p-2.5 sm:grid-cols-2">
                      {DIVISION_SCOPED_EVENTS.map((ev) => {
                        const checked =
                          typeof route.events?.[ev.key] === 'boolean'
                            ? Boolean(route.events[ev.key])
                            : current.events[ev.key];
                        return (
                          <label
                            key={ev.key}
                            className="flex items-center gap-2 text-[11px] text-slate-700 cursor-pointer"
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={(e) =>
                                upsertDivisionRoute(div.id, {
                                  events: {
                                    ...(route.events ?? {}),
                                    [ev.key]: e.target.checked,
                                  },
                                })
                              }
                              className="h-3 w-3 accent-[#163A6C]"
                            />
                            <span>{ev.label}</span>
                          </label>
                        );
                      })}
                      {route.events && Object.keys(route.events).length > 0 && (
                        <button
                          type="button"
                          onClick={() => upsertDivisionRoute(div.id, { events: undefined })}
                          className="col-span-full mt-1 text-left text-[10px] font-semibold text-[#163A6C] hover:underline cursor-pointer"
                        >
                          Reset ke pengaturan event global
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Saved Group/Recipient Shortcuts */}
      <div className="rounded-lg border border-slate-200 p-3.5 space-y-2.5">
        <p className="font-bold text-slate-900">Daftar Grup / Kontak Telegram Tersimpan</p>
        <div className="flex flex-wrap gap-2">
          <input
            type="text"
            value={newLabel}
            onChange={(e) => setNewLabel(e.target.value)}
            placeholder="Label (mis. Grup Gudang)"
            className="h-8 flex-1 min-w-[120px] rounded-md border border-slate-300 px-2.5 text-xs focus:border-[#163A6C] focus:outline-none"
          />
          <input
            type="text"
            value={newChatId}
            onChange={(e) => setNewChatId(e.target.value)}
            placeholder="Chat ID / @channel"
            className="h-8 flex-1 min-w-[120px] rounded-md border border-slate-300 px-2.5 font-mono text-xs focus:border-[#163A6C] focus:outline-none"
          />
          <button
            type="button"
            onClick={handleAddTarget}
            className="inline-flex h-8 items-center gap-1 rounded-md bg-slate-800 px-2.5 text-[11px] font-semibold text-white hover:bg-slate-900 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            Simpan
          </button>
        </div>
        {current.savedTargets.length > 0 && (
          <div className="space-y-1">
            {current.savedTargets.map((t) => (
              <div
                key={t.id}
                className="flex items-center justify-between gap-2 rounded-md border border-slate-100 bg-slate-50 px-2.5 py-1.5"
              >
                <button
                  type="button"
                  onClick={() => {
                    onUpdateSettings({ ...current, defaultChatId: t.chatId });
                    setTestChatId(t.chatId);
                  }}
                  className="text-left hover:text-[#163A6C] cursor-pointer"
                  title="Jadikan tujuan default"
                >
                  <span className="font-semibold text-slate-800">{t.label}</span>{' '}
                  <span className="font-mono text-[10px] text-slate-500">({t.chatId})</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateSettings({
                      ...current,
                      savedTargets: current.savedTargets.filter((x) => x.id !== t.id),
                    })
                  }
                  className="text-slate-400 hover:text-rose-600 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Test Send */}
      <form onSubmit={handleSendTest} className="space-y-2.5 rounded-lg border border-slate-200 p-3.5">
        <p className="font-bold text-slate-900">Uji Kirim Pesan Telegram</p>
        <input
          type="text"
          value={testChatId}
          onChange={(e) => setTestChatId(e.target.value)}
          placeholder="Chat ID tujuan (kosongkan untuk default)"
          className="h-8 w-full rounded-md border border-slate-300 px-2.5 font-mono text-xs focus:border-[#163A6C] focus:outline-none"
        />
        <textarea
          rows={2}
          value={testMessage}
          onChange={(e) => setTestMessage(e.target.value)}
          className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs focus:border-[#163A6C] focus:outline-none"
        />
        {testFeedback && (
          <p
            className={`text-[11px] font-semibold ${
              testFeedback.ok ? 'text-emerald-700' : 'text-rose-600'
            }`}
          >
            {testFeedback.text}
          </p>
        )}
        <button
          type="submit"
          disabled={sendingTest}
          className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#0088cc] px-3.5 text-xs font-bold text-white hover:bg-[#0073ad] disabled:opacity-50 cursor-pointer"
        >
          {sendingTest ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Send className="h-3.5 w-3.5" />
          )}
          Kirim Pesan Uji Coba
        </button>
      </form>
    </div>
  );
};
