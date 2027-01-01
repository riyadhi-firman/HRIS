import React, { useCallback, useEffect, useMemo, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { LocateFixed } from 'lucide-react';
import { GeofenceSettings } from '../types';
import {
  findNearestGeofenceLocation,
  formatDistanceMeters,
  getAllowedGeofenceLocations,
  hasAttendanceGps,
} from '../utils/attendance';

interface GeofenceMiniMapProps {
  geofenceSettings: GeofenceSettings;
  employeeId?: string;
  userCoords?: {
    lat: number;
    lng: number;
    accuracy?: number;
  } | null;
  heightClass?: string;
  showLegend?: boolean;
  userLabel?: string;
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function createOfficeIcon(label: string, isActiveMatch: boolean): L.DivIcon {
  const bg = isActiveMatch ? '#059669' : '#163A6C';
  return L.divIcon({
    className: 'netkerja-geofence-office-pin',
    html: `<div style="display:flex;align-items:center;justify-content:center;width:24px;height:24px;border-radius:9999px;background:${bg};border:2px solid #ffffff;box-shadow:0 2px 6px rgba(15,23,42,0.35);color:#ffffff;font-family:monospace;font-size:10px;font-weight:800;" title="${escapeHtml(label)}">K</div>`,
    iconSize: [24, 24],
    iconAnchor: [12, 12],
    popupAnchor: [0, -12],
  });
}

function createUserIcon(tone: 'inside' | 'outside' | 'neutral'): L.DivIcon {
  const bg =
    tone === 'inside' ? '#10b981' : tone === 'outside' ? '#e11d48' : '#2563eb';
  const ring =
    tone === 'inside'
      ? 'rgba(16,185,129,0.28)'
      : tone === 'outside'
        ? 'rgba(225,29,72,0.28)'
        : 'rgba(37,99,235,0.28)';
  return L.divIcon({
    className: 'netkerja-geofence-user-pin',
    html: `<div style="position:relative;display:flex;align-items:center;justify-content:center;width:26px;height:26px;"><span style="position:absolute;inset:0;border-radius:9999px;background:${ring};"></span><span style="position:relative;width:13px;height:13px;border-radius:9999px;background:${bg};border:2.5px solid #ffffff;box-shadow:0 1px 4px rgba(15,23,42,0.4);"></span></div>`,
    iconSize: [26, 26],
    iconAnchor: [13, 13],
    popupAnchor: [0, -13],
  });
}

export const GeofenceMiniMap: React.FC<GeofenceMiniMapProps> = ({
  geofenceSettings,
  employeeId,
  userCoords,
  heightClass = 'h-44',
  showLegend = true,
  userLabel = 'Posisi Anda',
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);
  const lastBoundsRef = useRef<L.LatLngBounds | null>(null);

  const allowedLocations = useMemo(
    () => getAllowedGeofenceLocations(geofenceSettings, employeeId),
    [geofenceSettings, employeeId],
  );

  const hasUser = Boolean(
    userCoords && hasAttendanceGps(userCoords.lat, userCoords.lng),
  );

  const match = useMemo(() => {
    if (!hasUser || !userCoords) return null;
    return findNearestGeofenceLocation(
      userCoords.lat,
      userCoords.lng,
      geofenceSettings,
      employeeId,
    );
  }, [hasUser, userCoords, geofenceSettings, employeeId]);

  const fitView = useCallback(() => {
    const map = mapRef.current;
    if (!map) return;
    if (lastBoundsRef.current && lastBoundsRef.current.isValid()) {
      map.fitBounds(lastBoundsRef.current, {
        padding: [28, 28],
        maxZoom: 18,
      });
    }
  }, []);

  // Initialize Leaflet map once
  useEffect(() => {
    const el = containerRef.current;
    if (!el || mapRef.current) return;

    const initialCenter: L.LatLngExpression =
      hasUser && userCoords
        ? [userCoords.lat, userCoords.lng]
        : allowedLocations[0]
          ? [allowedLocations[0].lat, allowedLocations[0].lng]
          : [-6.2, 106.816666];

    const map = L.map(el, {
      center: initialCenter,
      zoom: 16,
      scrollWheelZoom: true,
      attributionControl: false,
      zoomControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
    }).addTo(map);

    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerRef.current = group;

    const timer = window.setTimeout(() => map.invalidateSize(), 120);
    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(() => {
        map.invalidateSize();
      });
      observer.observe(el);
    }

    return () => {
      window.clearTimeout(timer);
      observer?.disconnect();
      map.remove();
      mapRef.current = null;
      layerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Re-render geofence circles, office pins, user marker, and connecting line
  useEffect(() => {
    const map = mapRef.current;
    const layer = layerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();
    const bounds = L.latLngBounds([]);

    // Draw office geofence circles & markers
    allowedLocations.forEach((loc) => {
      const radius = Math.max(20, Number(loc.radiusMeters) || 200);
      const isMatchedOffice = match?.location.id === loc.id;
      const isInsideThis = Boolean(isMatchedOffice && match?.inside);
      const circleColor = !geofenceSettings.enabled
        ? '#64748b'
        : isInsideThis
          ? '#059669'
          : isMatchedOffice && hasUser
            ? '#e11d48'
            : '#163A6C';

      const circle = L.circle([loc.lat, loc.lng], {
        radius,
        color: circleColor,
        weight: isInsideThis ? 2.5 : 1.75,
        dashArray: isInsideThis ? undefined : '5 5',
        fillColor: circleColor,
        fillOpacity: isInsideThis ? 0.16 : 0.08,
      }).addTo(layer);

      const marker = L.marker([loc.lat, loc.lng], {
        icon: createOfficeIcon(loc.label || 'Kantor', isInsideThis),
      }).addTo(layer);
      marker.bindPopup(
        `<div style="font-size:11px;line-height:1.4"><strong>${escapeHtml(
          loc.label || 'Kantor',
        )}</strong><br/>Radius diizinkan: <b>${radius} m</b><br/><span style="font-family:monospace;color:#475569">${loc.lat.toFixed(
          6,
        )}, ${loc.lng.toFixed(6)}</span></div>`,
      );

      // Include geofence circle bounds when no user or when this is the matched office
      if (!hasUser || isMatchedOffice || allowedLocations.length === 1) {
        bounds.extend(circle.getBounds());
      } else {
        bounds.extend([loc.lat, loc.lng]);
      }
    });

    // Draw user location, accuracy halo, and distance line
    if (hasUser && userCoords) {
      const userTone: 'inside' | 'outside' | 'neutral' = !geofenceSettings.enabled
        ? 'neutral'
        : match?.inside
          ? 'inside'
          : 'outside';

      const acc =
        typeof userCoords.accuracy === 'number' &&
        Number.isFinite(userCoords.accuracy) &&
        userCoords.accuracy > 5
          ? userCoords.accuracy
          : 0;

      if (acc > 0) {
        L.circle([userCoords.lat, userCoords.lng], {
          radius: Math.min(acc, 5000),
          color: userTone === 'inside' ? '#10b981' : userTone === 'outside' ? '#e11d48' : '#2563eb',
          weight: 1,
          opacity: 0.45,
          fillColor: userTone === 'inside' ? '#10b981' : userTone === 'outside' ? '#e11d48' : '#2563eb',
          fillOpacity: 0.1,
          interactive: false,
        }).addTo(layer);
      }

      if (match) {
        L.polyline(
          [
            [userCoords.lat, userCoords.lng],
            [match.location.lat, match.location.lng],
          ],
          {
            color: match.inside ? '#059669' : '#e11d48',
            weight: 2,
            dashArray: '4 4',
            opacity: 0.8,
          },
        ).addTo(layer);
      }

      const statusText = !geofenceSettings.enabled
        ? 'Geofence nonaktif'
        : match?.inside
          ? `Di dalam radius (${formatDistanceMeters(match.distanceM)})`
          : match
            ? `Di luar radius (${formatDistanceMeters(match.distanceM)} / ${Math.max(
                20,
                Number(match.location.radiusMeters) || 200,
              )} m)`
            : 'Belum ada kantor diizinkan';

      const userMarker = L.marker([userCoords.lat, userCoords.lng], {
        icon: createUserIcon(userTone),
        zIndexOffset: 500,
      }).addTo(layer);

      userMarker.bindPopup(
        `<div style="font-size:11px;line-height:1.4"><strong>${escapeHtml(
          userLabel,
        )}</strong><br/>${escapeHtml(statusText)}${
          acc > 0 ? `<br/>Akurasi GPS: ±${Math.round(acc)} m` : ''
        }<br/><span style="font-family:monospace;color:#475569">${userCoords.lat.toFixed(
          6,
        )}, ${userCoords.lng.toFixed(6)}</span></div>`,
      );

      bounds.extend([userCoords.lat, userCoords.lng]);
    }

    lastBoundsRef.current = bounds;
    if (bounds.isValid()) {
      map.fitBounds(bounds, {
        padding: [28, 28],
        maxZoom: 18,
      });
    }
  }, [allowedLocations, geofenceSettings.enabled, hasUser, match, userCoords, userLabel]);

  const badgeTone = !hasUser
    ? 'bg-slate-100 text-slate-600'
    : !geofenceSettings.enabled
      ? 'bg-blue-50 text-[#163A6C]'
      : match?.inside
        ? 'bg-emerald-50 text-emerald-700'
        : 'bg-rose-50 text-rose-700';

  const badgeLabel = !hasUser
    ? 'Menunggu GPS'
    : !geofenceSettings.enabled
      ? 'GPS Terdeteksi'
      : match?.inside
        ? 'Dalam Radius'
        : match
          ? 'Di Luar Radius'
          : 'Tanpa Area Kantor';

  const highDriftWarning =
    hasUser &&
    geofenceSettings.enabled &&
    typeof userCoords?.accuracy === 'number' &&
    userCoords.accuracy > 100;

  return (
    <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
      <div className={`relative z-0 w-full ${heightClass}`}>
        <div ref={containerRef} className="h-full w-full" />
        <button
          type="button"
          onClick={fitView}
          title="Pusatkan peta ke titik kantor & lokasi Anda"
          className="absolute right-2 top-2 z-[400] inline-flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 bg-white/95 text-slate-700 shadow-sm hover:bg-slate-50 cursor-pointer"
        >
          <LocateFixed className="h-3.5 w-3.5" />
        </button>
      </div>
      {showLegend && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 bg-slate-50/80 px-2.5 py-1.5 text-[10px]">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-slate-600">
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-[#163A6C]" />
              Kantor ({allowedLocations.length})
            </span>
            {hasUser && (
              <span className="inline-flex items-center gap-1">
                <span
                  className={`h-2 w-2 rounded-full ${
                    !geofenceSettings.enabled
                      ? 'bg-blue-600'
                      : match?.inside
                        ? 'bg-emerald-600'
                        : 'bg-rose-600'
                  }`}
                />
                {userLabel}
              </span>
            )}
            {match && (
              <span className="font-mono font-semibold text-slate-700">
                {formatDistanceMeters(match.distanceM)} / {Math.max(20, Number(match.location.radiusMeters) || 200)} m
              </span>
            )}
            {hasUser && typeof userCoords?.accuracy === 'number' && userCoords.accuracy > 0 && (
              <span className={highDriftWarning ? 'font-semibold text-amber-700' : 'text-slate-500'}>
                ±{Math.round(userCoords.accuracy)} m
              </span>
            )}
          </div>
          <span className={`rounded px-1.5 py-0.5 font-bold ${badgeTone}`}>
            {badgeLabel}
          </span>
        </div>
      )}
    </div>
  );
};
