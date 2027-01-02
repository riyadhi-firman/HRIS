import { GoogleGenAI } from '@google/genai';
import type { Express, Request, Response } from 'express';

const DATA_URL_RE = /^data:(image\/(?:png|jpeg|jpg|webp));base64,([A-Za-z0-9+/=\s]+)$/;
const MAX_IMAGE_BYTES = 2 * 1024 * 1024; // 2 MB per image
const VERIFY_MODEL = 'gemini-helium';

interface ParsedImage {
  mimeType: 'image/png' | 'image/jpeg' | 'image/webp';
  data: string;
}

function parseImageDataUrl(raw: unknown): ParsedImage | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  const match = DATA_URL_RE.exec(trimmed);
  if (!match) return null;
  const rawMime = match[1].toLowerCase();
  const mimeType: ParsedImage['mimeType'] =
    rawMime === 'image/jpg' ? 'image/jpeg' : (rawMime as ParsedImage['mimeType']);
  const base64 = match[2].replace(/\s+/g, '');
  const approxBytes = Math.floor((base64.length * 3) / 4);
  if (!base64 || approxBytes > MAX_IMAGE_BYTES) return null;
  return { mimeType, data: base64 };
}

function createGeminiClient(): GoogleGenAI | null {
  const apiKey = (process.env.GEMINI_API_KEY ?? '').trim();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function clampConfidence(value: unknown): number {
  const num = typeof value === 'number' && Number.isFinite(value) ? value : 0;
  return Math.max(0, Math.min(100, Math.round(num)));
}

function mapGeminiError(err: unknown): { status: number; message: string } {
  const msg = err instanceof Error ? err.message : String(err ?? '');
  const lower = msg.toLowerCase();
  if (lower.includes('permission_denied') || lower.includes('403') || lower.includes('api_key_invalid') || lower.includes('api key not valid')) {
    return {
      status: 403,
      message: 'API key Gemini tidak valid atau belum memiliki izin. Periksa pengaturan di panel Settings > Secrets.',
    };
  }
  if (lower.includes('resource_exhausted') || lower.includes('429')) {
    return {
      status: 429,
      message: 'Kuota verifikasi wajah sedang penuh. Coba lagi beberapa saat lagi atau tingkatkan paket di Settings > Secrets.',
    };
  }
  if (lower.includes('timeout') || lower.includes('abort')) {
    return {
      status: 504,
      message: 'Verifikasi wajah kehabisan waktu. Pastikan koneksi internet stabil lalu coba lagi.',
    };
  }
  return {
    status: 502,
    message: 'Gagal menghubungi layanan verifikasi wajah. Silakan coba beberapa saat lagi.',
  };
}

export function registerFaceVerifyRoutes(app: Express): void {
  app.post('/api/face/verify', async (req: Request, res: Response) => {
    const referenceImg = parseImageDataUrl(req.body?.referencePhotoDataUrl);
    const liveImg = parseImageDataUrl(req.body?.livePhotoDataUrl);

    if (!referenceImg) {
      res.status(400).json({
        ok: false,
        error: 'Foto profil referensi belum terdaftar atau formatnya tidak valid (PNG/JPEG/WebP, maks 2 MB).',
      });
      return;
    }

    if (!liveImg) {
      res.status(400).json({
        ok: false,
        error: 'Foto selfie kamera tidak valid atau melebihi batas ukuran 2 MB.',
      });
      return;
    }

    const ai = createGeminiClient();
    if (!ai) {
      res.status(503).json({
        ok: false,
        error: 'Verifikasi wajah otomatis belum aktif karena GEMINI_API_KEY belum tersedia di Settings > Secrets.',
      });
      return;
    }

    const employeeName =
      typeof req.body?.employeeName === 'string'
        ? req.body.employeeName.trim().slice(0, 80)
        : '';

    try {
      const interaction = await ai.interactions.create({
        model: VERIFY_MODEL,
        system_instruction:
          'Anda adalah sistem verifikasi wajah absensi HRIS yang ketat namun adil. ' +
          'Bandingkan Gambar 1 (foto profil terdaftar) dengan Gambar 2 (foto selfie kamera langsung). ' +
          'Toleransi wajar: perbedaan pencahayaan, ekspresi ringan, sudut kepala sedikit berbeda, kacamata, hijab, atau janggut/rambut rapi. ' +
          'Tolak (matched: false) apabila: wajah terlihat jelas merupakan orang berbeda, tidak ada wajah jelas pada salah satu gambar, ' +
          'terdapat lebih dari satu wajah dominan yang membingungkan, wajah tertutup penuh, atau Gambar 2 tampak jelas sebagai foto dari layar/kertas/foto cetak (spoofing). ' +
          'Tulis kolom reason singkat, jelas, dan profesional dalam Bahasa Indonesia (maksimal 18 kata).',
        input: [
          { type: 'text', text: 'Gambar 1 — Foto profil terdaftar:' },
          {
            type: 'image',
            mime_type: referenceImg.mimeType,
            data: referenceImg.data,
          },
          { type: 'text', text: 'Gambar 2 — Foto selfie kamera depan langsung saat absensi:' },
          {
            type: 'image',
            mime_type: liveImg.mimeType,
            data: liveImg.data,
          },
          {
            type: 'text',
            text: employeeName
              ? `Evaluasi apakah wajah pada Gambar 2 adalah orang yang sama dengan Gambar 1 (karyawan: ${employeeName}).`
              : 'Evaluasi apakah wajah pada Gambar 2 adalah orang yang sama dengan Gambar 1.',
          },
        ],
        generation_config: {
          thinking_level: 'low',
        },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              matched: {
                type: 'boolean',
                description: 'True jika wajah pada Gambar 2 adalah orang yang sama dengan Gambar 1 dan memenuhi syarat absensi.',
              },
              confidence: {
                type: 'integer',
                description: 'Tingkat keyakinan kemiripan wajah dari 0 sampai 100.',
              },
              faceDetectedReference: {
                type: 'boolean',
                description: 'True jika ada satu wajah jelas pada Gambar 1.',
              },
              faceDetectedLive: {
                type: 'boolean',
                description: 'True jika ada satu wajah jelas pada Gambar 2.',
              },
              possibleSpoof: {
                type: 'boolean',
                description: 'True jika Gambar 2 tampak seperti foto dari layar perangkat atau foto cetak.',
              },
              reason: {
                type: 'string',
                description: 'Alasan singkat dalam Bahasa Indonesia.',
              },
            },
            required: [
              'matched',
              'confidence',
              'faceDetectedReference',
              'faceDetectedLive',
              'possibleSpoof',
              'reason',
            ],
          },
        },
        store: false,
      });

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        res.status(502).json({
          ok: false,
          error: 'Respon verifikasi wajah kosong. Silakan ulangi pengambilan foto.',
        });
        return;
      }

      const parsed = JSON.parse(rawText) as {
        matched?: boolean;
        confidence?: number;
        faceDetectedReference?: boolean;
        faceDetectedLive?: boolean;
        possibleSpoof?: boolean;
        reason?: string;
      };

      const confidence = clampConfidence(parsed.confidence);
      const faceDetectedReference = Boolean(parsed.faceDetectedReference);
      const faceDetectedLive = Boolean(parsed.faceDetectedLive);
      const possibleSpoof = Boolean(parsed.possibleSpoof);
      const matched =
        Boolean(parsed.matched) &&
        faceDetectedReference &&
        faceDetectedLive &&
        !possibleSpoof &&
        confidence >= 60;

      const fallbackReason = !faceDetectedReference
        ? 'Wajah pada foto profil terdaftar kurang jelas.'
        : !faceDetectedLive
          ? 'Wajah tidak terdeteksi jelas pada foto kamera.'
          : possibleSpoof
            ? 'Foto terindikasi diambil dari layar atau cetakan.'
            : matched
              ? 'Wajah cocok dengan foto profil terdaftar.'
              : 'Wajah tidak cocok dengan foto profil terdaftar.';

      const reason =
        typeof parsed.reason === 'string' && parsed.reason.trim()
          ? parsed.reason.trim().slice(0, 160)
          : fallbackReason;

      res.json({
        ok: true,
        matched,
        confidence,
        faceDetectedReference,
        faceDetectedLive,
        possibleSpoof,
        reason,
      });
    } catch (err) {
      const mapped = mapGeminiError(err);
      res.status(mapped.status).json({ ok: false, error: mapped.message });
    }
  });
}
