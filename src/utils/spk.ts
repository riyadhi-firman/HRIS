import { CompanyProfile, WorkTask } from '../types';

const ROMAN_MONTHS = [
  'I',
  'II',
  'III',
  'IV',
  'V',
  'VI',
  'VII',
  'VIII',
  'IX',
  'X',
  'XI',
  'XII',
];

export const DEFAULT_SPK_FORMAT = '{SEQ}/SPK/{ROMAN}/{YEAR}';

export function toRomanMonth(month1to12: number): string {
  return ROMAN_MONTHS[month1to12 - 1] ?? String(month1to12);
}

/**
 * Formats a deterministic SPK number for a task based on its position
 * among tasks in the same month/year and the company's SPK format settings.
 */
export function formatSpkNumber(
  task: WorkTask,
  allTasks: WorkTask[],
  company: CompanyProfile,
): string {
  const datePart = task.date || new Date().toISOString().slice(0, 10);
  const year = datePart.slice(0, 4);
  const monthStr = datePart.slice(5, 7);
  const monthNum = Math.max(1, Math.min(12, Number(monthStr) || 1));
  const monthKey = `${year}-${monthStr}`;

  const sameMonth = allTasks
    .filter((t) => t.date.startsWith(monthKey))
    .sort((a, b) => {
      const d = a.date.localeCompare(b.date);
      if (d !== 0) return d;
      const c = a.createdAt.localeCompare(b.createdAt);
      if (c !== 0) return c;
      return a.id.localeCompare(b.id);
    });

  const idx = sameMonth.findIndex((t) => t.id === task.id);
  const startSeq = Math.max(1, Number(company.spkSeqStart) || 1);
  const seqNum = startSeq + (idx >= 0 ? idx : 0);
  const seq = String(seqNum).padStart(3, '0');
  const format = (company.spkFormat || DEFAULT_SPK_FORMAT).trim() || DEFAULT_SPK_FORMAT;

  return format
    .replace(/\{SEQ\}/gi, seq)
    .replace(/\{ROMAN\}/gi, toRomanMonth(monthNum))
    .replace(/\{MONTH\}/gi, monthStr)
    .replace(/\{YEAR\}/gi, year)
    .replace(/\{ID\}/gi, task.id.slice(-4).toUpperCase());
}

export function previewSpkNumber(company: CompanyProfile): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const startSeq = Math.max(1, Number(company.spkSeqStart) || 1);
  const seq = String(startSeq).padStart(3, '0');
  const format = (company.spkFormat || DEFAULT_SPK_FORMAT).trim() || DEFAULT_SPK_FORMAT;
  return format
    .replace(/\{SEQ\}/gi, seq)
    .replace(/\{ROMAN\}/gi, toRomanMonth(now.getMonth() + 1))
    .replace(/\{MONTH\}/gi, m)
    .replace(/\{YEAR\}/gi, String(y))
    .replace(/\{ID\}/gi, 'A1B2');
}

/**
 * Compresses/resizes an uploaded logo image client-side so localStorage stays compact.
 */
export function resizeImageToDataUrl(file: File, maxDim = 240): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
    reader.onload = () => {
      const src = typeof reader.result === 'string' ? reader.result : '';
      if (!src) {
        reject(new Error('File gambar kosong.'));
        return;
      }
      const img = new Image();
      img.onerror = () => reject(new Error('Format gambar tidak valid.'));
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height, 1));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(src);
          return;
        }
        ctx.clearRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/png'));
      };
      img.src = src;
    };
    reader.readAsDataURL(file);
  });
}
