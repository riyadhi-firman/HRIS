import React, { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  Building2,
  ExternalLink,
  MapPin,
  Navigation,
  Radio,
  Wrench,
} from 'lucide-react';
import {
  CustomerItem,
  Division,
  Employee,
  GeofenceSettings,
  NocJobRequest,
  WorkTask,
} from '../types';
import { formatDisplayDateID } from '../utils/date';
import { parseLatLngFromMapsInput, resolveGoogleMapsUrl } from '../utils/maps';

interface OpsMapPanelProps {
  workTasks: WorkTask[];
  nocJobRequests: NocJobRequest[];
  customersCatalog: CustomerItem[];
  divisions: Division[];
  employees: Employee[];
  geofenceSettings?: GeofenceSettings;
  todayISO: string;
  onOpenTask?: (task: WorkTask) => void;
  onOpenNocRequests?: () => void;
}

interface MapPinItem {
  id: string;
  kind: 'office' | 'task' | 'noc';
  title: string;
  subtitle: string;
  meta: string;
  lat: number;
  lng: number;
  mapsUrl: string;
  color: string;
  taskRef?: WorkTask;
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function createPinIcon(color: string, label: string): L.DivIcon {
  return L.divIcon({
    className: 'netkerja-map-pin',
    html: `<div style="display:flex;align-items:center;justify-content:center;width:28px;height:28px;border-radius:9999px;background:${color};border:2px solid #ffffff;box-shadow:0 2px 6px rgba(15,23,42,0.35);color:#ffffff;font-family:monospace;font-size:10px;font-weight:800;">${escapeHtml(label)}</div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
    popupAnchor: [0, -14],
  });
}

export const OpsMapPanel: React.FC<OpsMapPanelProps> = ({
  workTasks,
  nocJobRequests,
  customersCatalog,
  divisions,
  employees,
  geofenceSettings,
  todayISO,
  onOpenTask,
  onOpenNocRequests,
}) => {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);

  const [filterKind, setFilterKind] = useState<'all' | 'task' | 'noc' | 'office'>('all');
  const [onlyActive, setOnlyActive] = useState(true);
  const [selectedPinId, setSelectedPinId] = useState<string | null>(null);

  const customerMap = useMemo(() => {
    const map = new Map<string, CustomerItem>();
    customersCatalog.forEach((c) => {
      if (c.name.trim()) map.set(c.name.trim().toLowerCase(), c);
    });
    return map;
  }, [customersCatalog]);

  const divisionMap = useMemo(
    () => new Map(divisions.map((d) => [d.id, d])),
    [divisions],
  );

  const employeeMap = useMemo(
    () => new Map(employees.map((e) => [e.id, e])),
    [employees],
  );

  const { pins, unmappedTasks, unmappedNocs } = useMemo(() => {
    const items: MapPinItem[] = [];
    const missingTasks: WorkTask[] = [];
    const missingNocs: NocJobRequest[] = [];

    // 1. Offices / Geofence sites
    const locations = geofenceSettings?.locations ?? [];
    if (locations.length > 0) {
      locations.forEach((loc) => {
        if (Number.isFinite(loc.lat) && Number.isFinite(loc.lng)) {
          items.push({
            id: `office-${loc.id}`,
            kind: 'office',
            title: loc.label || 'Kantor / POP',
            subtitle: 'Titik Kantor / Geofence',
            meta: `Radius absen ${loc.radiusMeters} m`,
            lat: loc.lat,
            lng: loc.lng,
            mapsUrl: `https://www.google.com/maps/search/?api=1&query=${loc.lat},${loc.lng}`,
            color: '#163A6C',
          });
        }
      });
    } else if (
      geofenceSettings &&
      Number.isFinite(geofenceSettings.lat) &&
      Number.isFinite(geofenceSettings.lng)
    ) {
      items.push({
        id: 'office-primary',
        kind: 'office',
        title: geofenceSettings.label || 'Kantor Pusat',
        subtitle: 'Titik Kantor / Geofence',
        meta: `Radius absen ${geofenceSettings.radiusMeters} m`,
        lat: geofenceSettings.lat,
        lng: geofenceSettings.lng,
        mapsUrl: `https://www.google.com/maps/search/?api=1&query=${geofenceSettings.lat},${geofenceSettings.lng}`,
        color: '#163A6C',
      });
    }

    // 2. WorkTasks
    workTasks.forEach((t) => {
      if (onlyActive && (t.status === 'Selesai' || t.status === 'Ditunda')) return;
      const custFallback = t.customerName
        ? customerMap.get(t.customerName.trim().toLowerCase())?.mapsUrl
        : undefined;
      const rawMaps = t.customerMapsUrl || custFallback;
      const coords = parseLatLngFromMapsInput(rawMaps);
      if (!coords) {
        missingTasks.push(t);
        return;
      }
      const team = t.assigneeIds
        .map((id) => employeeMap.get(id)?.name)
        .filter(Boolean)
        .join(', ');
      const div = divisionMap.get(t.divisionId)?.name ?? '-';
      const overdue = t.date < todayISO && t.status !== 'Selesai' && t.status !== 'Ditunda';
      items.push({
        id: `task-${t.id}`,
        kind: 'task',
        title: t.title,
        subtitle: t.customerName || 'Internal',
        meta: `${formatDisplayDateID(t.date)} · ${t.status} · ${div}${team ? ` · Tim: ${team}` : ''}`,
        lat: coords.lat,
        lng: coords.lng,
        mapsUrl:
          resolveGoogleMapsUrl(rawMaps) ||
          `https://www.google.com/maps/search/?api=1&query=${coords.lat},${coords.lng}`,
        color: overdue ? '#dc2626' : t.status === 'Berjalan' ? '#2563eb' : '#059669',
        taskRef: t,
      });
    });

    // 3. Pending NOC Requests
    nocJobRequests.forEach((r) => {
      if (onlyActive && r.status !== 'Menunggu Jadwal') return;
      const custFallback = r.customerName
        ? customerMap.get(r.customerName.trim().toLowerCase())?.mapsUrl
        : undefined;
      const rawMaps = r.customerMapsUrl || custFallback;
      const coords = parseLatLngFromMapsInput(rawMaps);
      if (!coords) {
        if (r.status === 'Menunggu Jadwal') missingNocs.push(r);
        return;
      }
      const div = divisionMap.get(r.targetDivisionId)?.name ?? '-';
      items.push({
        id: `noc-${r.id}`,
        kind: 'noc',
        title: `${r.requestNumber}: ${r.title}`,
        subtitle: r.customerName || 'Internal',
        meta: `Target ${formatDisplayDateID(r.requestedDate)} · ${r.priority} · Divisi: ${div}`,
        lat: coords.lat,
        lng: coords.lng,
        mapsUrl:
          resolveGoogleMapsUrl(rawMaps) ||
          `https://www.google.com/maps/search/?api=1&query=${coords.lat},${coords.lng}`,
        color: '#d97706',
      });
    });

    return { pins: items, unmappedTasks: missingTasks, unmappedNocs: missingNocs };
  }, [
    workTasks,
    nocJobRequests,
    customerMap,
    divisionMap,
    employeeMap,
    geofenceSettings,
    onlyActive,
    todayISO,
  ]);

  const visiblePins = useMemo(
    () => (filterKind === 'all' ? pins : pins.filter((p) => p.kind === filterKind)),
    [pins, filterKind],
  );

  // Initialize Leaflet Map once
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;
    const defaultLat = geofenceSettings?.lat ?? -6.2;
    const defaultLng = geofenceSettings?.lng ?? 106.816666;
    const map = L.map(mapContainerRef.current, {
      center: [defaultLat, defaultLng],
      zoom: 12,
      scrollWheelZoom: true,
    });
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);
    const layerGroup = L.layerGroup().addTo(map);
    mapRef.current = map;
    markersLayerRef.current = layerGroup;

    // Slight delay fixes grey tiles inside hidden/flex containers
    window.setTimeout(() => map.invalidateSize(), 120);

    return () => {
      map.remove();
      mapRef.current = null;
      markersLayerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Refresh markers whenever visiblePins change
  useEffect(() => {
    const map = mapRef.current;
    const layer = markersLayerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();
    const boundsPoints: L.LatLngExpression[] = [];

    visiblePins.forEach((pin) => {
      const label = pin.kind === 'office' ? 'HQ' : pin.kind === 'noc' ? 'N' : 'T';
      const marker = L.marker([pin.lat, pin.lng], {
        icon: createPinIcon(pin.color, label),
      });
      marker.bindPopup(
        `<div style="min-width:190px;font-family:system-ui,sans-serif;">
          <p style="margin:0 0 2px;font-size:10px;font-weight:700;text-transform:uppercase;color:${pin.color};">${escapeHtml(
            pin.kind === 'office' ? 'Kantor / Geofence' : pin.kind === 'noc' ? 'Pengajuan NOC' : 'Jadwal Pekerjaan',
          )}</p>
          <p style="margin:0 0 2px;font-size:12px;font-weight:700;color:#0f172a;">${escapeHtml(pin.title)}</p>
          <p style="margin:0 0 4px;font-size:11px;color:#334155;">${escapeHtml(pin.subtitle)}</p>
          <p style="margin:0 0 6px;font-size:10px;color:#64748b;">${escapeHtml(pin.meta)}</p>
          <a href="${escapeHtml(pin.mapsUrl)}" target="_blank" rel="noopener noreferrer" style="font-size:11px;font-weight:700;color:#163A6C;text-decoration:underline;">Buka di Google Maps</a>
        </div>`,
      );
      marker.on('click', () => setSelectedPinId(pin.id));
      marker.addTo(layer);
      boundsPoints.push([pin.lat, pin.lng]);
    });

    if (boundsPoints.length === 1) {
      map.setView(boundsPoints[0], 14);
    } else if (boundsPoints.length > 1) {
      map.fitBounds(L.latLngBounds(boundsPoints), { padding: [40, 40], maxZoom: 15 });
    }
  }, [visiblePins]);

  const focusPin = (pin: MapPinItem) => {
    setSelectedPinId(pin.id);
    mapRef.current?.setView([pin.lat, pin.lng], 15, { animate: true });
  };

  return (
    <div className="space-y-4">
      {/* Filter & Legend Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3.5 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
            {(
              [
                ['all', `Semua (${pins.length})`],
                ['task', `Tugas (${pins.filter((p) => p.kind === 'task').length})`],
                ['noc', `Pengajuan NOC (${pins.filter((p) => p.kind === 'noc').length})`],
                ['office', `Kantor (${pins.filter((p) => p.kind === 'office').length})`],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setFilterKind(k)}
                className={`h-8 rounded-md px-2.5 text-xs font-semibold transition-colors cursor-pointer ${
                  filterKind === k
                    ? 'bg-white text-[#163A6C] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <label className="inline-flex items-center gap-1.5 px-2 font-medium text-slate-600 cursor-pointer">
            <input
              type="checkbox"
              checked={onlyActive}
              onChange={(e) => setOnlyActive(e.target.checked)}
              className="rounded border-slate-300 text-[#163A6C]"
            />
            Hanya aktif / menunggu
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-600">
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-full bg-[#163A6C]" /> Kantor/HQ
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-full bg-blue-600" /> Berjalan
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-600" /> Terjadwal
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-full bg-red-600" /> Lewat Tanggal
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-full bg-amber-600" /> Pengajuan NOC
          </span>
        </div>
      </div>

      {/* Main Map + Side List */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white lg:col-span-2">
          <div ref={mapContainerRef} className="z-0 h-[460px] w-full bg-slate-100" />
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50 px-4 py-2 text-[11px] text-slate-500">
            <span className="inline-flex items-center gap-1.5">
              <Navigation className="h-3.5 w-3.5 text-[#163A6C]" />
              Koordinat dibaca otomatis dari kolom Maps tugas, pelanggan, dan pengaturan Geofence.
            </span>
            <span className="font-mono font-semibold text-slate-700 tabular-nums">
              {visiblePins.length} titik ditampilkan
            </span>
          </div>
        </div>

        {/* Right Side Panel */}
        <div className="flex max-h-[505px] flex-col overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="border-b border-slate-200 px-4 py-3">
            <h3 className="text-xs font-extrabold text-slate-900">
              Daftar Titik Lokasi ({visiblePins.length})
            </h3>
            <p className="text-[11px] text-slate-500">
              Klik item untuk memusatkan peta ke lokasi tersebut.
            </p>
          </div>
          <div className="roster-scroll flex-1 divide-y divide-slate-100 overflow-y-auto">
            {visiblePins.length === 0 ? (
              <div className="px-4 py-8 text-center text-xs text-slate-500">
                Belum ada titik lokasi yang memiliki koordinat lat/lng.
              </div>
            ) : (
              visiblePins.map((pin) => (
                <div
                  key={pin.id}
                  onClick={() => focusPin(pin)}
                  className={`cursor-pointer px-4 py-2.5 text-xs transition-colors hover:bg-slate-50 ${
                    selectedPinId === pin.id ? 'bg-blue-50/70' : ''
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="flex items-center gap-1.5 font-bold text-slate-900">
                        <span
                          className="h-2 w-2 shrink-0 rounded-full"
                          style={{ backgroundColor: pin.color }}
                        />
                        <span className="truncate">{pin.title}</span>
                      </p>
                      <p className="mt-0.5 truncate text-[11px] text-slate-600">
                        {pin.subtitle}
                      </p>
                      <p className="mt-0.5 text-[10px] text-slate-500">{pin.meta}</p>
                    </div>
                    <a
                      href={pin.mapsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      title="Buka di Google Maps"
                      className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded border border-slate-200 text-slate-500 hover:bg-slate-100 hover:text-[#163A6C]"
                    >
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                  {pin.taskRef && onOpenTask && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenTask(pin.taskRef!);
                      }}
                      className="mt-1.5 inline-flex items-center gap-1 text-[10px] font-bold text-[#163A6C] hover:underline cursor-pointer"
                    >
                      <Wrench className="h-3 w-3" />
                      Edit Tugas
                    </button>
                  )}
                  {pin.kind === 'noc' && onOpenNocRequests && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenNocRequests();
                      }}
                      className="mt-1.5 inline-flex items-center gap-1 text-[10px] font-bold text-amber-800 hover:underline cursor-pointer"
                    >
                      <Radio className="h-3 w-3" />
                      Buka Pengajuan NOC
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Unmapped Reminder */}
      {(unmappedTasks.length > 0 || unmappedNocs.length > 0) && (
        <div className="rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-3 text-xs text-amber-900">
          <p className="flex items-center gap-1.5 font-bold">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-amber-700" />
            {unmappedTasks.length + unmappedNocs.length} pekerjaan/pengajuan belum memiliki koordinat peta
          </p>
          <p className="mt-1 text-[11px] text-amber-800">
            Isi koordinat <code className="rounded bg-white px-1 font-mono">-6.2088, 106.8456</code> atau link Google Maps yang memuat koordinat pada data pelanggan/pekerjaan agar tampil otomatis di peta.
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {unmappedTasks.slice(0, 6).map((t) => (
              <span
                key={t.id}
                className="inline-flex items-center gap-1 rounded border border-amber-200 bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-700"
              >
                <Building2 className="h-2.5 w-2.5 text-slate-400" />
                {t.title}
              </span>
            ))}
            {unmappedNocs.slice(0, 4).map((r) => (
              <span
                key={r.id}
                className="inline-flex items-center gap-1 rounded border border-amber-300 bg-white px-2 py-0.5 text-[10px] font-semibold text-amber-900"
              >
                <Radio className="h-2.5 w-2.5 text-amber-600" />
                {r.requestNumber}: {r.title}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
