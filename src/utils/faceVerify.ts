export interface FaceVerificationResult {
  matched: boolean;
  confidence: number;
  faceDetectedReference: boolean;
  faceDetectedLive: boolean;
  possibleSpoof: boolean;
  reason: string;
}

export type FaceVerifyOutcome =
  | { ok: true; result: FaceVerificationResult }
  | { ok: false; error: string };

export async function verifyFaceMatch(params: {
  referencePhotoDataUrl: string;
  livePhotoDataUrl: string;
  employeeName?: string;
}): Promise<FaceVerifyOutcome> {
  try {
    const res = await fetch('/api/face/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        referencePhotoDataUrl: params.referencePhotoDataUrl,
        livePhotoDataUrl: params.livePhotoDataUrl,
        employeeName: params.employeeName,
      }),
    });
    const data = (await res.json().catch(() => null)) as
      | (FaceVerificationResult & { ok?: boolean; error?: string })
      | null;

    if (!res.ok || !data?.ok) {
      return {
        ok: false,
        error:
          data?.error ||
          'Gagal mencocokkan wajah dengan foto terdaftar. Silakan coba lagi.',
      };
    }

    return {
      ok: true,
      result: {
        matched: Boolean(data.matched),
        confidence: typeof data.confidence === 'number' ? data.confidence : 0,
        faceDetectedReference: Boolean(data.faceDetectedReference),
        faceDetectedLive: Boolean(data.faceDetectedLive),
        possibleSpoof: Boolean(data.possibleSpoof),
        reason: typeof data.reason === 'string' ? data.reason : '',
      },
    };
  } catch {
    return {
      ok: false,
      error: 'Koneksi ke server verifikasi wajah gagal. Periksa jaringan Anda lalu coba lagi.',
    };
  }
}
