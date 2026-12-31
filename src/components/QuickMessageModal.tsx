import React, { useEffect, useState } from 'react';
import { Check, Copy, Loader2, Mail, MessageCircle, Send, X } from 'lucide-react';
import { buildMailtoUrl, buildWhatsAppUrl } from '../utils/messaging';
import { buildTelegramShareUrl, sendTelegramMessage } from '../utils/telegram';

export interface QuickMessagePayload {
  title: string;
  recipientName?: string;
  phone?: string;
  email?: string;
  telegramChatId?: string;
  subject: string;
  body: string;
}

interface QuickMessageModalProps {
  open: boolean;
  onClose: () => void;
  initial: QuickMessagePayload | null;
}

export const QuickMessageModal: React.FC<QuickMessageModalProps> = ({
  open,
  onClose,
  initial,
}) => {
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [telegramChatId, setTelegramChatId] = useState('');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [copied, setCopied] = useState(false);
  const [sendingTg, setSendingTg] = useState(false);
  const [tgFeedback, setTgFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    if (!open || !initial) return;
    setPhone(initial.phone ?? '');
    setEmail(initial.email ?? '');
    setTelegramChatId(initial.telegramChatId ?? '');
    setSubject(initial.subject);
    setBody(initial.body);
    setCopied(false);
    setTgFeedback(null);
  }, [open, initial]);

  if (!open || !initial) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(body);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback ignored gracefully
    }
  };

  const handleSendTelegram = async () => {
    setSendingTg(true);
    setTgFeedback(null);
    const res = await sendTelegramMessage({
      chatId: telegramChatId.trim() || undefined,
      message: body,
    });
    setSendingTg(false);
    setTgFeedback(
      res.ok
        ? { ok: true, text: 'Pesan berhasil dikirim via Bot Telegram.' }
        : { ok: false, text: res.error ?? 'Gagal mengirim ke Telegram.' },
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-200 bg-[#163A6C] px-5 py-3 text-white">
          <div className="flex items-center gap-2">
            <MessageCircle className="h-4 w-4" />
            <div>
              <h3 className="text-sm font-bold">{initial.title}</h3>
              {initial.recipientName && (
                <p className="text-[11px] text-blue-100">Penerima: {initial.recipientName}</p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 hover:bg-white/15 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-3.5 p-5 text-xs">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <label className="block">
              <span className="mb-1 block font-semibold text-slate-700">
                No. WhatsApp
              </span>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="0812xxxxxxxx"
                className="h-9 w-full rounded-lg border border-slate-300 px-3 font-mono focus:border-[#163A6C] focus:outline-none"
              />
            </label>
            <label className="block">
              <span className="mb-1 block font-semibold text-slate-700">Email</span>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nama@perusahaan.com"
                className="h-9 w-full rounded-lg border border-slate-300 px-3 focus:border-[#163A6C] focus:outline-none"
              />
            </label>
            <label className="block">
              <span className="mb-1 block font-semibold text-slate-700">
                Telegram Chat ID
              </span>
              <input
                type="text"
                value={telegramChatId}
                onChange={(e) => setTelegramChatId(e.target.value)}
                placeholder="Default grup"
                className="h-9 w-full rounded-lg border border-slate-300 px-3 font-mono focus:border-[#0088cc] focus:outline-none"
              />
            </label>
          </div>

          <label className="block">
            <span className="mb-1 block font-semibold text-slate-700">Subjek Email</span>
            <input
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="h-9 w-full rounded-lg border border-slate-300 px-3 focus:border-[#163A6C] focus:outline-none"
            />
          </label>

          <label className="block">
            <span className="mb-1 block font-semibold text-slate-700">Isi Pesan</span>
            <textarea
              rows={7}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 leading-relaxed focus:border-[#163A6C] focus:outline-none"
            />
          </label>

          {tgFeedback && (
            <p
              className={`rounded-lg border px-3 py-2 text-[11px] font-semibold ${
                tgFeedback.ok
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                  : 'border-rose-200 bg-rose-50 text-rose-700'
              }`}
            >
              {tgFeedback.text}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                  Tersalin!
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  Salin
                </>
              )}
            </button>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={sendingTg}
                onClick={() => void handleSendTelegram()}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#0088cc] px-3 font-bold text-white hover:bg-[#0073ad] disabled:opacity-50 cursor-pointer"
              >
                {sendingTg ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Send className="h-3.5 w-3.5" />
                )}
                Kirim Bot TG
              </button>
              <a
                href={buildTelegramShareUrl(body)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-sky-200 bg-sky-50 px-3 font-bold text-[#0077b3] hover:bg-sky-100"
              >
                <Send className="h-3.5 w-3.5" />
                Share TG
              </a>
              <a
                href={buildMailtoUrl(email, subject, body)}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 font-bold text-[#163A6C] hover:bg-blue-100"
              >
                <Mail className="h-3.5 w-3.5" />
                Email
              </a>
              <a
                href={buildWhatsAppUrl(phone, body)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-emerald-600 px-3 font-bold text-white hover:bg-emerald-700"
              >
                <MessageCircle className="h-3.5 w-3.5" />
                WA
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
