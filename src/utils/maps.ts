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

export function parseLatLngFromMapsInput(
  raw?: string,
): { lat: number; lng: number } | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const isValid = (lat: number, lng: number) =>
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180;

  const direct = trimmed.match(COORD_PATTERN);
  if (direct) {
    const lat = Number(direct[1]);
    const lng = Number(direct[2]);
    return isValid(lat, lng) ? { lat, lng } : null;
  }

  // Match !3dLAT!4dLNG (Google Maps pin coordinates)
  const pinMatch = trimmed.match(/!3d(-?\d{1,3}(?:\.\d+)?)!4d(-?\d{1,3}(?:\.\d+)?)/);
  if (pinMatch) {
    const lat = Number(pinMatch[1]);
    const lng = Number(pinMatch[2]);
    return isValid(lat, lng) ? { lat, lng } : null;
  }

  // Match @LAT,LNG
  const atMatch = trimmed.match(/@(-?\d{1,3}(?:\.\d+)?),(-?\d{1,3}(?:\.\d+)?)/);
  if (atMatch) {
    const lat = Number(atMatch[1]);
    const lng = Number(atMatch[2]);
    return isValid(lat, lng) ? { lat, lng } : null;
  }

  // Match ?q=LAT,LNG or ?ll=LAT,LNG or &query=LAT,LNG
  const queryMatch = trimmed.match(/[?&](?:q|query|ll|center)=(-?\d{1,3}(?:\.\d+)?)(?:%2C|,|\s)(-?\d{1,3}(?:\.\d+)?)/i);
  if (queryMatch) {
    const lat = Number(queryMatch[1]);
    const lng = Number(queryMatch[2]);
    return isValid(lat, lng) ? { lat, lng } : null;
  }

  return null;
}

