const COORD_PATTERN = /^(-?\d{1,3}(?:\.\d+)?)\s*[,;\s]\s*(-?\d{1,3}(?:\.\d+)?)$/;

/**
 * Safely converts a raw coordinate pair (e.g. "-6.2088, 106.8456") or
 * an http/https Google Maps link into a safe external URL.
 * Returns null for empty or potentially unsafe schemes (e.g. javascript:, data:).
 */
export function resolveGoogleMapsUrl(raw?: string): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const coordMatch = trimmed.match(COORD_PATTERN);
  if (coordMatch) {
    const lat = Number(coordMatch[1]);
    const lng = Number(coordMatch[2]);
    if (
      Number.isFinite(lat) &&
      Number.isFinite(lng) &&
      lat >= -90 &&
      lat <= 90 &&
      lng >= -180 &&
      lng <= 180
    ) {
      return `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
    }
    return null;
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    // Allow shorthand domain like maps.app.goo.gl/... or goo.gl/maps/...
    if (/^(?:www\.)?(?:maps\.app\.goo\.gl|goo\.gl|maps\.google\.[a-z.]+|google\.[a-z.]+\/maps)\//i.test(trimmed)) {
      try {
        const parsed = new URL(`https://${trimmed}`);
        if (parsed.protocol === 'https:') {
          return parsed.toString();
        }
      } catch {
        return null;
      }
    }
    return null;
  }
}

export function getGoogleMapsLabel(raw?: string): string {
  if (!raw) return 'Buka Maps';
  const trimmed = raw.trim();
  const coordMatch = trimmed.match(COORD_PATTERN);
  if (coordMatch) {
    return `Maps (${Number(coordMatch[1]).toFixed(4)}, ${Number(coordMatch[2]).toFixed(4)})`;
  }
  return 'Buka Google Maps';
}
