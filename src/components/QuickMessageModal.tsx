import React, { useEffect, useState } from 'react';
import { Check, Copy, Mail, MessageCircle, X } from 'lucide-react';
import { buildMailtoUrl, buildWhatsAppUrl } from '../utils/messaging';

export interface QuickMessagePayload {
  title: string;
  recipientName?: string;
  phone?: string;
  email?: string;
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
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open || !initial) return;
    setPhone(initial.phone ?? '');
    setEmail(initial.email ?? '');
    setSubject(initial.subject);
    setBody(initial.body);
    setCopied(false);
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
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1 block font-semibold text-slate-700">
                No. WhatsApp (opsional)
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
              <span className="mb-1 block font-semibold text-slate-700">Email (opsional)</span>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nama@perusahaan.com"
                className="h-9 w-full rounded-lg border border-slate-300 px-3 focus:border-[#163A6C] focus:outline-none"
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
              rows={8}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 leading-relaxed focus:border-[#163A6C] focus:outline-none"
            />
          </label>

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
                  Salin Teks
                </>
              )}
            </button>

            <div className="flex flex-wrap items-center gap-2">
              <a
                href={buildMailtoUrl(email, subject, body)}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3.5 font-bold text-[#163A6C] hover:bg-blue-100"
              >
                <Mail className="h-3.5 w-3.5" />
                Kirim Email
              </a>
              <a
                href={buildWhatsAppUrl(phone, body)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 font-bold text-white hover:bg-emerald-700"
              >
                <MessageCircle className="h-3.5 w-3.5" />
                Buka WhatsApp
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
