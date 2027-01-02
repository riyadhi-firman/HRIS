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

// ---- 9Router (OpenAI-compatible gateway) ----
// Set 9ROUTER_BASE_URL (mis. http://localhost:20128/v1) + 9ROUTER_API_KEY + 9ROUTER_MODEL.
// Bila tersedia, verifikasi wajah memakai 9Router; jika tidak, fallback ke Gemini SDK.
function routerConfig(): { baseUrl: string; apiKey: string; model: string } | null {
  const baseUrl = (process.env.NINE_ROUTER_BASE_URL ?? process.env['9ROUTER_BASE_URL'] ?? '').trim().replace(/\/+$/, '');
  const apiKey = (process.env.NINE_ROUTER_API_KEY ?? process.env['9ROUTER_API_KEY'] ?? '').trim();
  const model = (process.env.NINE_ROUTER_MODEL ?? process.env['9ROUTER_MODEL'] ?? 'gemini-2.5-flash').trim();
  if (!baseUrl) return null;
  return { baseUrl, apiKey, model };
}

const FACE_SYSTEM_PROMPT =
  'Anda adalah sistem verifikasi wajah absensi HRIS yang ketat namun adil. ' +
  'Bandingkan Gambar 1 (foto profil terdaftar) dengan Gambar 2 (foto selfie kamera langsung). ' +
  'Toleransi wajar: perbedaan pencahayaan, ekspresi ringan, sudut kepala sedikit berbeda, kacamata, hijab, atau janggut/rambut rapi. ' +
  'Tolak (matched: false) apabila: wajah terlihat jelas merupakan orang berbeda, tidak ada wajah jelas pada salah satu gambar, ' +
  'terdapat lebih dari satu wajah dominan yang membingungkan, wajah tertutup penuh, atau Gambar 2 tampak jelas sebagai foto dari layar/kertas/foto cetak (spoofing). ' +
  'Balas HANYA JSON valid dengan skema: {"matched":boolean,"confidence":integer 0-100,"faceDetectedReference":boolean,"faceDetectedLive":boolean,"possibleSpoof":boolean,"reason":string (Bahasa Indonesia, maks 18 kata)}.';

interface FaceVerdict {
  matched?: boolean;
  confidence?: number;
  faceDetectedReference?: boolean;
  faceDetectedLive?: boolean;
  possibleSpoof?: boolean;
  reason?: string;
}

function extractJsonObject(raw: string): FaceVerdict | null {
  const cleaned = raw.trim().replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
  try {
    return JSON.parse(cleaned) as FaceVerdict;
  } catch {
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start >= 0 && end > start) {
      try {
        return JSON.parse(cleaned.slice(start, end + 1)) as FaceVerdict;
      } catch {
        return null;
      }
    }
    return null;
  }
}

async function verifyViaRouter(
  cfg: { baseUrl: string; apiKey: string; model: string },
  referenceImg: ParsedImage,
  liveImg: ParsedImage,
  employeeName: string,
): Promise<FaceVerdict> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 30000);
  try {
    const res = await fetch(`${cfg.baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(cfg.apiKey ? { Authorization: `Bearer ${cfg.apiKey}` } : {}),
      },
      body: JSON.stringify({
        model: cfg.model,
        temperature: 0,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: FACE_SYSTEM_PROMPT },
          {
            role: 'user',
            content: [
              { type: 'text', text: 'Gambar 1 — Foto profil terdaftar:' },
              { type: 'image_url', image_url: { url: `data:${referenceImg.mimeType};base64,${referenceImg.data}` } },
              { type: 'text', text: 'Gambar 2 — Foto selfie kamera depan langsung saat absensi:' },
              { type: 'image_url', image_url: { url: `data:${liveImg.mimeType};base64,${liveImg.data}` } },
              {
                type: 'text',
                text: employeeName
                  ? `Evaluasi apakah wajah pada Gambar 2 adalah orang yang sama dengan Gambar 1 (karyawan: ${employeeName}).`
                  : 'Evaluasi apakah wajah pada Gambar 2 adalah orang yang sama dengan Gambar 1.',
              },
            ],
          },
        ],
      }),
      signal: controller.signal,
    });
    // 9Router bisa mengembalikan JSON murni atau JSON + terminator SSE (`data: [DONE]`).
    const rawBody = await res.text();
    const jsonText = rawBody.replace(/\s*data:\s*\[DONE\]\s*$/i, '').trim();
    let data: { choices?: Array<{ message?: { content?: string | Array<{ text?: string }> } }>; error?: { message?: string } } | null = null;
    try {
      data = JSON.parse(jsonText);
    } catch {
      const start = jsonText.indexOf('{');
      const end = jsonText.lastIndexOf('}');
      if (start >= 0 && end > start) {
        try {
          data = JSON.parse(jsonText.slice(start, end + 1));
        } catch {
          data = null;
        }
      }
    }
    if (!res.ok) {
      const msg = data?.error?.message || `HTTP ${res.status}`;
      throw new Error(msg);
    }
    const content = data?.choices?.[0]?.message?.content;
    const raw = typeof content === 'string'
      ? content
      : Array.isArray(content)
        ? content.map((c) => c.text ?? '').join('')
        : '';
    const parsed = extractJsonObject(raw);
    if (!parsed) throw new Error('Respon 9Router tidak berisi JSON valid.');
    return parsed;
  } finally {
    clearTimeout(timer);
  }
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

    const employeeName =
      typeof req.body?.employeeName === 'string'
        ? req.body.employeeName.trim().slice(0, 80)
        : '';

    const router = routerConfig();
    const ai = router ? null : createGeminiClient();
    if (!router && !ai) {
      res.status(503).json({
        ok: false,
        error: 'Verifikasi wajah otomatis belum aktif: set 9ROUTER_BASE_URL (9Router) atau GEMINI_API_KEY di .env.',
      });
      return;
    }

    try {
      if (router) {
        const parsed = await verifyViaRouter(router, referenceImg, liveImg, employeeName);
        const confidence = clampConfidence(parsed.confidence);
        const faceDetectedReference = Boolean(parsed.faceDetectedReference);
        const faceDetectedLive = Boolean(parsed.faceDetectedLive);
        const possibleSpoof = Boolean(parsed.possibleSpoof);
        const matched =
          Boolean(parsed.matched) && faceDetectedReference && faceDetectedLive && !possibleSpoof && confidence >= 60;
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
        res.json({ ok: true, matched, confidence, faceDetectedReference, faceDetectedLive, possibleSpoof, reason, provider: '9router' });
        return;
      }

      if (!ai) throw new Error('Gemini client tidak tersedia.');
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
        provider: 'gemini',
      });
    } catch (err) {
      const mapped = mapGeminiError(err);
      res.status(mapped.status).json({ ok: false, error: mapped.message });
    }
  });
}
