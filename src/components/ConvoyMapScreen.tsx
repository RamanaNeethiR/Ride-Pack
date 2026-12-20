import React, { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import {
  AlertTriangle,
  BatteryLow,
  ChevronDown,
  ChevronUp,
  Clock,
  Coffee,
  Crosshair,
  Flag,
  Fuel,
  MapPin,
  MessageSquare,
  Moon,
  Navigation,
  Pause,
  Phone,
  Play,
  Route,
  Send,
  Sun,
  Wifi,
  WifiOff,
  Wrench,
  X,
  CheckCircle2,
} from 'lucide-react';
import { useTrip } from '../store/TripContext';
import type { Member, SheetSnap, Vehicle } from '../types';
import {
  formatDistanceDelta,
  formatDuration,
  formatTimeShort,
  interpolatePolyline,
} from '../utils/geo';
import { formatDeviceClock, formatEtaFromNow } from '../utils/clockAndSpeed';
import { escapeHtml } from '../utils/safe';
import { AvatarPickerModal, MemberAvatar } from './AvatarPickerModal';
import { VEHICLE_META, VehicleIcon } from './VehicleBadge';

function createVehicleMarkerHtml(
  vehicle: Vehicle,
  driver: Member | undefined,
  isMine: boolean
): string {
  const safeDriverName = escapeHtml(driver?.name ?? vehicle.shortLabel);
  const meta = VEHICLE_META[vehicle.type];
  const isStopped = vehicle.status !== 'moving';
  const bg = isStopped ? '#EF4444' : meta.color;
  const speedText = isStopped ? 'STOP' : `${Math.round(vehicle.speedKmh)}`;
  const avatarPart = driver?.avatarPhoto
    ? `<img src="${escapeHtml(driver.avatarPhoto)}" alt="" style="width:18px;height:18px;border-radius:9999px;object-fit:cover;border:1px solid white;flex-shrink:0;" />`
    : driver?.avatarEmoji
      ? `<span style="font-size:13px;line-height:1;">${escapeHtml(driver.avatarEmoji)}</span>`
      : vehicle.type === 'bike'
        ? `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><circle cx="18.5" cy="17.5" r="3.5"/><circle cx="5.5" cy="17.5" r="3.5"/><circle cx="15" cy="5" r="1"/><path d="M12 17.5V14l-3-3 4-3 2 3h2"/></svg>`
        : vehicle.type === 'suv'
          ? `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 17H3v-5l2-5h11l3 5h2v5h-2"/><circle cx="7" cy="17" r="2"/><circle cx="17" cy="17" r="2"/></svg>`
          : `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2"/><circle cx="7" cy="17" r="2"/><path d="M9 17h6"/><circle cx="17" cy="17" r="2"/></svg>`;

  return `
    <div style="position:relative;display:inline-flex;flex-direction:column;align-items:center;width:max-content;transform:translate(-50%,-50%);cursor:pointer;">
      ${isStopped ? `<span class="stop-pulse-ring" style="position:absolute;top:18px;left:50%;width:44px;height:44px;border-radius:9999px;background:rgba(239,68,68,0.45);border:2px solid #ef4444;pointer-events:none;"></span>` : ''}
      ${isMine ? `<span style="position:absolute;top:18px;left:50%;transform:translate(-50%,-50%);width:44px;height:44px;border-radius:9999px;border:2.5px dashed rgba(37,99,235,0.65);pointer-events:none;"></span>` : ''}
      <div style="display:inline-flex;align-items:center;gap:4px;background:${bg};color:white;padding:3px 8px 3px 4px;border-radius:9999px;border:2.5px solid white;box-shadow:0 6px 16px rgba(15,23,42,0.35);white-space:nowrap;width:max-content;">
        ${avatarPart}
        <span style="font-family:'JetBrains Mono',monospace;font-size:11px;font-weight:700;letter-spacing:-0.02em;">${speedText}</span>
      </div>
      <div style="margin-top:2px;background:rgba(15,23,42,0.9);color:white;font-size:10px;font-weight:700;padding:1.5px 6px;border-radius:6px;white-space:nowrap;width:max-content;box-shadow:0 2px 6px rgba(0,0,0,0.3);">
        ${safeDriverName}${isMine ? ' (You)' : ''}
      </div>
    </div>
  `;
}

export const ConvoyMapScreen: React.FC = () => {
  const {
    trip,
    route,
    currentUser,
    isDark,
    toggleDarkMode,
    isOffline,
    setIsOffline,
    isSimulating,
    setIsSimulating,
    useLiveGps,
    setUseLiveGps,
    gpsStatus,
    gpsAccuracyM,
    sheetSnap,
    setSheetSnap,
    focusedVehicleId,
    focusVehicleOnMap,
    dismissedAlertIds,
    dismissAlert,
    sendMessage,
    triggerCall,
    setActiveScreen,
    toggleVehicleStatus,
    updateMemberAvatar,
  } = useTrip();

  const [avatarEditingMemberId, setAvatarEditingMemberId] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  // Sync device clock in real time (ticks every 10 seconds so ETA & clock stay accurate)
  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 10_000);
    return () => window.clearInterval(id);
  }, []);

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const routeLayerRef = useRef<L.LayerGroup | null>(null);
  const markerLayerRef = useRef<L.LayerGroup | null>(null);
  const vehicleMarkersRef = useRef<Record<string, L.Marker>>({});
  const hasFittedInitialRef = useRef(false);

  const [fullTab, setFullTab] = useState<'chat' | 'timeline'>('chat');
  const [chatInput, setChatInput] = useState('');
  const [selectedVehicleId, setSelectedVehicleId] = useState<string | null>(null);

  // Drag gesture state for the bottom sheet
  const dragStartY = useRef<number | null>(null);
  const dragStartSnap = useRef<SheetSnap>('half');

  const memberById = useMemo(() => {
    const map: Record<string, (typeof trip.members)[number]> = {};
    for (const m of trip.members) map[m.id] = m;
    return map;
  }, [trip.members]);

  // Vehicles sorted lead-to-tail (highest progress first)
  const orderedVehicles = useMemo(() => {
    return [...trip.vehicles].sort((a, b) => b.progress - a.progress);
  }, [trip.vehicles]);

  const myVehicle = useMemo(() => {
    return trip.vehicles.find((v) => v.id === currentUser.vehicleId) ?? orderedVehicles[0];
  }, [trip.vehicles, currentUser.vehicleId, orderedVehicles]);

  const actuallyMovingCount = trip.vehicles.filter((v) => v.status === 'moving' && v.speedKmh >= 2).length;
  const stationaryCount = trip.vehicles.filter((v) => v.status === 'moving' && v.speedKmh < 2).length;
  const stoppedVehicles = trip.vehicles.filter((v) => v.status !== 'moving');
  const activeAlertVehicle = stoppedVehicles.find((v) => !dismissedAlertIds.includes(v.id)) ?? null;

  const activeGroupStop = useMemo(
    () => (trip.activeGroupStopId ? route.stops.find((s) => s.id === trip.activeGroupStopId) ?? null : null),
    [route.stops, trip.activeGroupStopId]
  );

  // Remaining distance & ETA based on user's vehicle progress
  const distRemainingKm = useMemo(() => {
    const prog = myVehicle?.progress ?? 0.35;
    return Math.max(1, Math.round(route.totalDistanceKm * (1 - prog)));
  }, [myVehicle?.progress, route.totalDistanceKm]);

  const etaMinutes = useMemo(() => {
    // Use real average moving speed when riding >= 10 km/h, else road-route average estimate
    const liveSpd = myVehicle?.speedKmh ?? 0;
    const avgSpeed = liveSpd >= 10 ? liveSpd : Math.max(45, route.totalDistanceKm / Math.max(0.5, route.estimatedMinutes / 60));
    return Math.max(1, Math.round((distRemainingKm / avgSpeed) * 60));
  }, [distRemainingKm, myVehicle?.speedKmh, route.totalDistanceKm, route.estimatedMinutes]);

  const deviceClockLabel = useMemo(() => formatDeviceClock(new Date(nowMs)), [nowMs]);
  const etaClockLabel = useMemo(() => formatEtaFromNow(etaMinutes, nowMs), [etaMinutes, nowMs]);

  // Initialize Leaflet map once
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const map = L.map(mapContainerRef.current, {
      zoomControl: false,
      attributionControl: true,
      preferCanvas: true,
    }).setView([12.42, 76.7], 9);

    routeLayerRef.current = L.layerGroup().addTo(map);
    markerLayerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    // Ensure proper size after layout paint
    const resizeTimer = window.setTimeout(() => map.invalidateSize(), 180);

    return () => {
      window.clearTimeout(resizeTimer);
      map.remove();
      mapRef.current = null;
      tileLayerRef.current = null;
      routeLayerRef.current = null;
      markerLayerRef.current = null;
      vehicleMarkersRef.current = {};
      hasFittedInitialRef.current = false;
    };
  }, []);

  // Mount OpenStreetMap tiles once; CSS filter handles instant Night Ride switch with zero flicker
  useEffect(() => {
    const map = mapRef.current;
    if (!map || tileLayerRef.current) return;

    tileLayerRef.current = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 18,
      className: 'ridepack-osm-tiles',
    }).addTo(map);
  }, []);

  // Draw route polyline, start/end pins, and active group stop
  useEffect(() => {
    const map = mapRef.current;
    const layer = routeLayerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();
    const latLngs: [number, number][] = route.coordinates.map((c) => [c.lat, c.lng]);

    // Casing line for contrast
    L.polyline(latLngs, {
      color: isDark ? '#0f172a' : '#ffffff',
      weight: 10,
      opacity: 0.9,
      lineCap: 'round',
      lineJoin: 'round',
    }).addTo(layer);

    // Main active route
    L.polyline(latLngs, {
      color: isDark ? '#fb923c' : '#2563eb',
      weight: 5,
      opacity: 0.95,
      lineCap: 'round',
      lineJoin: 'round',
    }).addTo(layer);

    // Start pin
    const startPt = latLngs[0];
    const startIcon = L.divIcon({
      className: 'ridepack-div-icon',
      html: `<div style="display:inline-flex;align-items:center;width:max-content;transform:translate(-50%,-50%);background:#10b981;color:#fff;font-size:11px;font-weight:800;padding:4px 10px;border-radius:9999px;border:2.5px solid #fff;box-shadow:0 4px 12px rgba(0,0,0,0.28);white-space:nowrap;">A • ${escapeHtml(route.startShort)}</div>`,
      iconSize: [0, 0],
    });
    L.marker(startPt, { icon: startIcon }).addTo(layer);

    // End pin
    const endPt = latLngs[latLngs.length - 1];
    const endIcon = L.divIcon({
      className: 'ridepack-div-icon',
      html: `<div style="display:inline-flex;align-items:center;width:max-content;transform:translate(-50%,-50%);background:#0f172a;color:#fff;font-size:11px;font-weight:800;padding:4px 10px;border-radius:9999px;border:2.5px solid #f97316;box-shadow:0 4px 12px rgba(0,0,0,0.35);white-space:nowrap;">B • ${escapeHtml(route.endShort)}</div>`,
      iconSize: [0, 0],
    });
    L.marker(endPt, { icon: endIcon }).addTo(layer);

    // Active group stop waypoint
    if (activeGroupStop) {
      const stopIcon = L.divIcon({
        className: 'ridepack-div-icon',
        html: `<div style="display:inline-flex;flex-direction:column;align-items:center;width:max-content;transform:translate(-50%,-95%);">
          <div style="background:#f59e0b;color:#0f172a;font-size:10px;font-weight:800;padding:3px 9px;border-radius:9999px;border:2px solid #fff;box-shadow:0 4px 12px rgba(0,0,0,0.28);white-space:nowrap;width:max-content;">
            ★ ${escapeHtml(activeGroupStop.name.split(' ').slice(0, 2).join(' '))}
          </div>
          <div style="width:0;height:0;border-left:5px solid transparent;border-right:5px solid transparent;border-top:6px solid #f59e0b;"></div>
        </div>`,
        iconSize: [0, 0],
      });
      L.marker([activeGroupStop.location.lat, activeGroupStop.location.lng], { icon: stopIcon }).addTo(layer);
    }

    // Fit the map camera to the full active route with right-side clearance for floating buttons
    if (latLngs.length >= 2) {
      map.fitBounds(L.latLngBounds(latLngs).pad(0.16), {
        paddingTopLeft: [28, 118],
        paddingBottomRight: [78, 240],
        maxZoom: 12,
        animate: true,
      });
    }
    hasFittedInitialRef.current = true;
  }, [route, activeGroupStop, isDark]);

  // Update animated vehicle markers
  useEffect(() => {
    const map = mapRef.current;
    const layer = markerLayerRef.current;
    if (!map || !layer) return;

    const currentIds = new Set(trip.vehicles.map((v) => v.id));
    // Remove stale markers
    for (const id of Object.keys(vehicleMarkersRef.current)) {
      if (!currentIds.has(id)) {
        layer.removeLayer(vehicleMarkersRef.current[id]);
        delete vehicleMarkersRef.current[id];
      }
    }

    const vehiclePoints: [number, number][] = [];

    for (const v of trip.vehicles) {
      const point =
        useLiveGps && v.isCurrentUserVehicle && v.liveLat !== undefined && v.liveLng !== undefined
          ? { lat: v.liveLat, lng: v.liveLng }
          : interpolatePolyline(route.coordinates, v.progress).point;
      vehiclePoints.push([point.lat, point.lng]);
      const driver = memberById[v.driverId];
      const html = createVehicleMarkerHtml(v, driver, v.id === myVehicle?.id);
      const icon = L.divIcon({
        className: 'ridepack-div-icon',
        html,
        iconSize: [0, 0],
      });

      const existing = vehicleMarkersRef.current[v.id];
      if (existing) {
        existing.setLatLng([point.lat, point.lng]);
        existing.setIcon(icon);
      } else {
        const marker = L.marker([point.lat, point.lng], { icon, zIndexOffset: v.status !== 'moving' ? 800 : 400 })
          .on('click', () => {
            setSelectedVehicleId(v.id);
            map.flyTo([point.lat, point.lng], Math.max(map.getZoom(), 11), { duration: 0.65 });
          })
          .addTo(layer);
        vehicleMarkersRef.current[v.id] = marker;
      }
    }

    if (!hasFittedInitialRef.current && vehiclePoints.length > 0) {
      hasFittedInitialRef.current = true;
      const bounds = L.latLngBounds(vehiclePoints).pad(0.45);
      map.fitBounds(bounds, { paddingTopLeft: [24, 130], paddingBottomRight: [24, 290], maxZoom: 11 });
    }
  }, [trip.vehicles, route.coordinates, memberById, myVehicle?.id]);

  // Pan to vehicle when requested from banner or Crew screen
  useEffect(() => {
    if (!focusedVehicleId || !mapRef.current) return;
    const v = trip.vehicles.find((x) => x.id === focusedVehicleId);
    if (!v) return;
    const { point } = interpolatePolyline(route.coordinates, v.progress);
    mapRef.current.flyTo([point.lat, point.lng], 12, { duration: 0.75 });
    setSelectedVehicleId(v.id);
    focusVehicleOnMap(null);
  }, [focusedVehicleId, trip.vehicles, route.coordinates, focusVehicleOnMap]);

  const recenterConvoy = () => {
    const map = mapRef.current;
    if (!map) return;
    const pts = trip.vehicles.map((v) => {
      const { point } = interpolatePolyline(route.coordinates, v.progress);
      return [point.lat, point.lng] as [number, number];
    });
    if (pts.length > 0) {
      const bottomPad = sheetSnap === 'full' ? 320 : sheetSnap === 'half' ? 270 : 100;
      map.fitBounds(L.latLngBounds(pts).pad(0.35), {
        paddingTopLeft: [28, 125],
        paddingBottomRight: [78, bottomPad],
        maxZoom: 11,
      });
    }
  };

  const locateVehicle = (v: Vehicle) => {
    if (!mapRef.current) return;
    const { point } = interpolatePolyline(route.coordinates, v.progress);
    mapRef.current.flyTo([point.lat, point.lng], 12, { duration: 0.7 });
    setSelectedVehicleId(v.id);
    if (sheetSnap === 'full') setSheetSnap('half');
  };

  // Bottom sheet height & drag handlers
  const sheetHeightStyle =
    sheetSnap === 'peek' ? 'h-[92px]' : sheetSnap === 'half' ? 'h-[44%]' : 'h-[78%]';

  const cycleSheetSnap = () => {
    setSheetSnap(sheetSnap === 'peek' ? 'half' : sheetSnap === 'half' ? 'full' : 'peek');
  };

  const onHandlePointerDown = (e: React.PointerEvent) => {
    dragStartY.current = e.clientY;
    dragStartSnap.current = sheetSnap;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };

  const onHandlePointerUp = (e: React.PointerEvent) => {
    if (dragStartY.current === null) return;
    const delta = dragStartY.current - e.clientY;
    dragStartY.current = null;
    if (Math.abs(delta) < 12) {
      cycleSheetSnap();
      return;
    }
    const order: SheetSnap[] = ['peek', 'half', 'full'];
    const idx = order.indexOf(dragStartSnap.current);
    if (delta > 36 && idx < 2) setSheetSnap(order[idx + 1]);
    else if (delta < -36 && idx > 0) setSheetSnap(order[idx - 1]);
  };

  const handleSendChat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim()) return;
    sendMessage(chatInput, 'chat');
    setChatInput('');
  };

  const selectedVehicle = selectedVehicleId ? trip.vehicles.find((v) => v.id === selectedVehicleId) ?? null : null;
  const alertDriver = activeAlertVehicle ? memberById[activeAlertVehicle.driverId] : null;
  const alertDeltaKm = activeAlertVehicle && myVehicle
    ? (activeAlertVehicle.progress - myVehicle.progress) * route.totalDistanceKm
    : 0;

  return (
    <div className="relative w-full h-full overflow-hidden rp-surface">
      {/* Full-Bleed Map Canvas */}
      <div ref={mapContainerRef} className="absolute inset-0 w-full h-full" />

      {/* Subtle Offline Canvas Tint Overlay */}
      {isOffline && (
        <div className="pointer-events-none absolute inset-0 z-[200] bg-amber-500/8 border-2 border-amber-500/40" />
      )}

      {/* Top Floating Pill */}
      <div className="absolute top-0 left-0 right-0 z-[400] px-3 pt-safe pointer-events-none">
        <div className="pointer-events-auto glass-pill rounded-full px-2.5 py-2 flex items-center justify-between gap-2">
          <button
            onClick={() => setActiveScreen('setup')}
            className="flex items-center gap-2 pl-1.5 pr-2 py-1 rounded-full hover:bg-slate-500/10 transition cursor-pointer min-w-0"
            title="Edit or create trip"
          >
            <div className="w-8 h-8 rounded-full bg-orange-500 text-white flex items-center justify-center shrink-0 shadow-sm">
              <Navigation className="w-4 h-4" />
            </div>
            <div className="text-left min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="font-mono-num text-[14px] font-bold leading-none">ETA {etaClockLabel}</span>
                <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 leading-none">
                  ({formatDuration(etaMinutes)})
                </span>
              </div>
              <div className="text-[11px] rp-muted font-medium truncate leading-tight mt-0.5 flex items-center gap-1">
                <span className="font-mono-num font-semibold rp-secondary">{deviceClockLabel}</span>
                <span>•</span>
                <span className="font-mono-num font-semibold rp-secondary">{distRemainingKm} km</span>
                <span>left</span>
              </div>
            </div>
          </button>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              onClick={() => setIsOffline(!isOffline)}
              className={`h-10 px-2.5 rounded-full text-[11px] font-bold flex items-center gap-1 transition cursor-pointer border ${
                isOffline
                  ? 'bg-amber-500 text-slate-950 border-amber-400'
                  : 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-400 border-emerald-500/25'
              }`}
              aria-label={isOffline ? 'Offline mode active, tap to reconnect' : 'Online, tap to simulate dead zone'}
              title="Toggle offline dead-zone mode"
            >
              {isOffline ? <WifiOff className="w-3.5 h-3.5" /> : <Wifi className="w-3.5 h-3.5" />}
              <span className="hidden sm:inline">{isOffline ? 'Offline' : 'Live'}</span>
            </button>

            <button
              onClick={toggleDarkMode}
              className="w-11 h-11 rounded-full rp-subtle flex items-center justify-center transition hover:scale-105 cursor-pointer border rp-border"
              aria-label={isDark ? 'Switch to day light mode' : 'Switch to night ride dark mode'}
              title={isDark ? 'Day Mode' : 'Night Ride Mode'}
            >
              {isDark ? (
                <Sun className="w-4.5 h-4.5 text-amber-400" />
              ) : (
                <Moon className="w-4.5 h-4.5 text-slate-700" />
              )}
            </button>
          </div>
        </div>

        {/* Stopped-Vehicle Alert Banner */}
        {activeAlertVehicle && alertDriver && (
          <div className="pointer-events-auto animate-slide-down mt-2.5 rounded-2xl bg-red-600 text-white shadow-2xl border border-red-400/50 p-3">
            <div className="flex items-start gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-white/18 flex items-center justify-center shrink-0 mt-0.5">
                <AlertTriangle className="w-5 h-5 text-amber-200" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-[13px] font-bold leading-snug">
                  {alertDriver.name}&apos;s {activeAlertVehicle.type === 'bike' ? 'Bike' : activeAlertVehicle.shortLabel} stopped{' '}
                  {Math.abs(alertDeltaKm) >= 0.2
                    ? `${Math.abs(alertDeltaKm).toFixed(1)} km ${alertDeltaKm < 0 ? 'behind' : 'ahead'}`
                    : 'nearby'}
                </div>
                <div className="text-[11px] text-red-100 mt-0.5 flex items-center gap-1.5 flex-wrap">
                  <span>{activeAlertVehicle.stopReason ?? 'Unexpected stop'}</span>
                  {alertDriver.batteryPct <= 20 && (
                    <span className="inline-flex items-center gap-0.5 bg-amber-300 text-slate-950 font-bold px-1.5 py-0.5 rounded-full text-[10px]">
                      <BatteryLow className="w-3 h-3" /> {alertDriver.batteryPct}%
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2 mt-2">
                  <button
                    onClick={() => locateVehicle(activeAlertVehicle)}
                    className="h-9 px-3 rounded-xl bg-white text-red-700 text-xs font-bold flex items-center gap-1.5 shadow-sm cursor-pointer hover:bg-red-50 transition"
                  >
                    <MapPin className="w-3.5 h-3.5" /> View Pin
                  </button>
                  <button
                    onClick={() => triggerCall(alertDriver)}
                    className="h-9 px-3 rounded-xl bg-red-800/70 hover:bg-red-800 text-white text-xs font-bold flex items-center gap-1.5 border border-white/25 cursor-pointer transition"
                  >
                    <Phone className="w-3.5 h-3.5" /> Call {alertDriver.name}
                  </button>
                  <button
                    onClick={() => toggleVehicleStatus(activeAlertVehicle.id, 'moving')}
                    className="h-9 px-2.5 rounded-xl bg-emerald-500/90 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer transition"
                    title="Mark back on road"
                  >
                    Rolling
                  </button>
                </div>
              </div>
              <button
                onClick={() => dismissAlert(activeAlertVehicle.id)}
                className="p-1.5 rounded-full hover:bg-white/15 cursor-pointer shrink-0"
                aria-label="Dismiss stop alert"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Floating Right-Side Map Action Controls */}
      <div
        className={`absolute right-3 z-[380] flex flex-col gap-2 transition-all duration-300 ${
          sheetSnap === 'peek' ? 'bottom-[108px]' : sheetSnap === 'half' ? 'bottom-[46%]' : 'hidden'
        }`}
      >
        <button
          onClick={recenterConvoy}
          className="glass-pill w-12 h-12 rounded-2xl flex items-center justify-center cursor-pointer hover:scale-105 transition"
          aria-label="Recenter on convoy"
          title="Recenter pack"
        >
          <Crosshair className="w-5 h-5 text-blue-600 dark:text-blue-400" />
        </button>
        <button
          onClick={() => {
            const next = !useLiveGps;
            setUseLiveGps(next);
            if (next) setIsSimulating(false);
          }}
          className={`glass-pill w-12 h-12 rounded-2xl flex items-center justify-center cursor-pointer hover:scale-105 transition ${
            useLiveGps ? 'ring-2 ring-emerald-500 bg-emerald-500/20' : ''
          }`}
          aria-label={useLiveGps ? 'Using real phone GPS' : 'Switch to real phone GPS'}
          title={useLiveGps ? 'Real GPS Active' : 'Enable Real Phone GPS'}
        >
          <Navigation className={`w-5 h-5 ${useLiveGps ? 'text-emerald-500' : 'text-slate-600 dark:text-slate-300'}`} />
        </button>
        <button
          onClick={() => {
            const nextSim = !isSimulating;
            setIsSimulating(nextSim);
            if (nextSim) setUseLiveGps(false);
          }}
          className="glass-pill w-12 h-12 rounded-2xl flex items-center justify-center cursor-pointer hover:scale-105 transition"
          aria-label={isSimulating ? 'Pause demo simulation' : 'Start demo simulation'}
          title={isSimulating ? 'Pause demo sim' : 'Start demo sim (testing)'}
        >
          {isSimulating ? (
            <Pause className="w-5 h-5 text-orange-500" />
          ) : (
            <Play className="w-5 h-5 text-emerald-500 ml-0.5" />
          )}
        </button>
        {activeGroupStop && (
          <button
            onClick={() => setActiveScreen('stops')}
            className="glass-pill w-12 h-12 rounded-2xl flex items-center justify-center cursor-pointer hover:scale-105 transition border-amber-400/60"
            aria-label="View active group stop"
            title={`Next stop: ${activeGroupStop.name}`}
          >
            <Flag className="w-5 h-5 text-amber-500" />
          </button>
        )}
      </div>

      {/* Floating Google Maps-Style Live Speedometer Badge */}
      {sheetSnap !== 'full' && !selectedVehicle && (
        <div
          className={`absolute left-3 z-[380] transition-all duration-300 ${
            sheetSnap === 'peek' ? 'bottom-[108px]' : 'bottom-[46%]'
          }`}
        >
          <div className="glass-pill rounded-2xl px-3 py-2 flex items-center gap-2.5 shadow-lg">
            <div className="flex flex-col items-center leading-none pr-2 border-r rp-border">
              <span className="font-mono-num text-[22px] font-extrabold tracking-tight">
                {Math.round(myVehicle?.speedKmh ?? 0)}
              </span>
              <span className="text-[9px] font-bold uppercase tracking-wider rp-muted mt-0.5">km/h</span>
            </div>
            <div className="leading-tight">
              <div className="text-[11px] font-bold flex items-center gap-1">
                <span
                  className={`w-2 h-2 rounded-full ${
                    isSimulating
                      ? 'bg-orange-500'
                      : gpsStatus === 'locked'
                        ? 'bg-emerald-500'
                        : gpsStatus === 'acquiring'
                          ? 'bg-amber-400 animate-pulse'
                          : 'bg-slate-400'
                  }`}
                />
                {isSimulating
                  ? 'Demo Sim'
                  : gpsStatus === 'locked'
                    ? 'Live GPS'
                    : gpsStatus === 'acquiring'
                      ? 'GPS Locking…'
                      : 'GPS Off'}
              </div>
              <div className="text-[10px] rp-muted font-medium">
                {isSimulating
                  ? 'Simulated feed'
                  : gpsStatus === 'locked' && gpsAccuracyM !== null
                    ? `±${gpsAccuracyM}m accuracy`
                    : (myVehicle?.speedKmh ?? 0) === 0
                      ? 'Stationary'
                      : 'Moving'}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Selected Vehicle Quick Callout */}
      {selectedVehicle && sheetSnap !== 'full' && (
        <div
          className={`absolute left-3 right-16 z-[380] transition-all duration-300 ${
            sheetSnap === 'peek' ? 'bottom-[108px]' : 'bottom-[46%]'
          }`}
        >
          <div className="glass-pill rounded-2xl p-2.5 flex items-center gap-2.5 animate-fade-up">
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${VEHICLE_META[selectedVehicle.type].bgSoft} ${VEHICLE_META[selectedVehicle.type].textColor}`}
            >
              <VehicleIcon type={selectedVehicle.type} className="w-5 h-5" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-[13px] font-bold truncate">{selectedVehicle.name}</div>
              <div className="text-[11px] rp-muted truncate">
                {selectedVehicle.status === 'moving'
                  ? `${Math.round(selectedVehicle.speedKmh)} km/h • Fuel ${Math.round(selectedVehicle.fuelPct)}%`
                  : selectedVehicle.stopReason ?? 'Stopped'}
              </div>
            </div>
            {memberById[selectedVehicle.driverId] && (
              <button
                onClick={() => triggerCall(memberById[selectedVehicle.driverId])}
                className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0 cursor-pointer"
                aria-label="Call rider"
              >
                <Phone className="w-4 h-4" />
              </button>
            )}
            <button
              onClick={() => setSelectedVehicleId(null)}
              className="p-1.5 rounded-full hover:bg-slate-500/10 cursor-pointer"
              aria-label="Close popup"
            >
              <X className="w-4 h-4 rp-muted" />
            </button>
          </div>
        </div>
      )}

      {/* Expandable Bottom Sheet (3 Snap Points) */}
      <section
        className={`absolute left-0 right-0 bottom-0 z-[420] rp-card rounded-t-[28px] border-b-0 shadow-[0_-10px_40px_rgba(15,23,42,0.18)] dark:shadow-[0_-12px_42px_rgba(0,0,0,0.65)] flex flex-col transition-[height] duration-300 ease-out ${sheetHeightStyle}`}
        aria-label="Convoy status sheet"
      >
        {/* Drag Handle & Peek Header */}
        <div
          onPointerDown={onHandlePointerDown}
          onPointerUp={onHandlePointerUp}
          className="px-4 pt-2.5 pb-2.5 shrink-0 cursor-grab active:cursor-grabbing select-none touch-none"
        >
          <div className="w-11 h-1.5 rounded-full bg-slate-300 dark:bg-slate-600 mx-auto mb-2.5" />
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
              {actuallyMovingCount > 0 ? (
                <div className="flex items-center gap-1.5 whitespace-nowrap">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse shrink-0" />
                  <span className="text-[13px] sm:text-[14px] font-bold tracking-tight">
                    {actuallyMovingCount} moving
                  </span>
                </div>
              ) : null}
              {stationaryCount > 0 && (
                <>
                  {actuallyMovingCount > 0 && <span className="rp-muted text-xs">•</span>}
                  <div className="flex items-center gap-1.5 whitespace-nowrap">
                    {actuallyMovingCount === 0 && (
                      <span className="w-2.5 h-2.5 rounded-full bg-slate-400 shrink-0" />
                    )}
                    <span className="text-[13px] sm:text-[14px] font-bold tracking-tight rp-secondary">
                      {stationaryCount} stationary
                    </span>
                  </div>
                </>
              )}
              {stoppedVehicles.length > 0 && (
                <>
                  {(actuallyMovingCount > 0 || stationaryCount > 0) && <span className="rp-muted text-xs">•</span>}
                  <span className="text-[12px] sm:text-[13px] font-bold text-red-600 dark:text-red-400 whitespace-nowrap">
                    {stoppedVehicles.length} stopped
                  </span>
                </>
              )}
            </div>

            <div className="flex items-center gap-1 shrink-0">
              {(['peek', 'half', 'full'] as SheetSnap[]).map((snap) => (
                <button
                  key={snap}
                  onPointerDown={(e) => e.stopPropagation()}
                  onPointerUp={(e) => e.stopPropagation()}
                  onClick={() => setSheetSnap(snap)}
                  className={`px-2 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wide transition cursor-pointer ${
                    sheetSnap === snap
                      ? 'bg-slate-900 text-white dark:bg-orange-500 dark:text-white'
                      : 'rp-subtle rp-muted hover:opacity-80'
                  }`}
                >
                  {snap === 'peek' ? 'Min' : snap === 'half' ? 'List' : 'Feed'}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Sheet Body */}
        {sheetSnap !== 'peek' && (
          <div className="flex-1 overflow-y-auto thin-scroll px-3.5 pb-4 space-y-2.5">
            {/* Active Group Stop Chip */}
            {activeGroupStop && (
              <button
                onClick={() => setActiveScreen('stops')}
                className="w-full rounded-2xl bg-amber-500/12 dark:bg-amber-500/15 border border-amber-500/30 px-3 py-2.5 flex items-center justify-between gap-2 text-left cursor-pointer hover:bg-amber-500/18 transition"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-xl bg-amber-500 text-slate-950 flex items-center justify-center shrink-0">
                    <Flag className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400">
                      Next Group Stop
                    </div>
                    <div className="text-[13px] font-bold truncate">{activeGroupStop.name}</div>
                  </div>
                </div>
                <span className="text-[11px] font-mono-num font-bold text-amber-700 dark:text-amber-300 shrink-0">
                  +{activeGroupStop.detourMinutes}m
                </span>
              </button>
            )}

            {/* Full-Height Extra Content: Route Overview + Quick Pings + Chat/Timeline */}
            {sheetSnap === 'full' && (
              <div className="space-y-3">
                {/* Route Overview Strip */}
                <div className="grid grid-cols-3 gap-2">
                  <div className="rp-subtle rounded-2xl p-2.5 text-center">
                    <div className="text-[10px] font-bold uppercase rp-muted">Route</div>
                    <div className="font-mono-num text-[14px] font-extrabold mt-0.5">{route.totalDistanceKm} km</div>
                  </div>
                  <div className="rp-subtle rounded-2xl p-2.5 text-center">
                    <div className="text-[10px] font-bold uppercase rp-muted">Pack Size</div>
                    <div className="font-mono-num text-[14px] font-extrabold mt-0.5">
                      {trip.vehicles.length}v • {trip.members.length}p
                    </div>
                  </div>
                  <div className="rp-subtle rounded-2xl p-2.5 text-center">
                    <div className="text-[10px] font-bold uppercase rp-muted">Join Code</div>
                    <div className="font-mono-num text-[14px] font-extrabold text-orange-600 dark:text-orange-400 mt-0.5">
                      {trip.joinCode}
                    </div>
                  </div>
                </div>

                {/* Quick-Ping Buttons */}
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider rp-muted mb-1.5">
                    One-Tap Quick Pings
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      onClick={() => sendMessage('Stopping for fuel ahead', 'ping', 'fuel')}
                      className="min-h-[48px] px-3 rounded-2xl bg-orange-500/12 dark:bg-orange-500/18 border border-orange-500/25 text-orange-700 dark:text-orange-300 text-xs font-bold flex items-center gap-2 cursor-pointer active:scale-[0.98] transition"
                    >
                      <Fuel className="w-4 h-4 shrink-0" /> Stopping for fuel
                    </button>
                    <button
                      onClick={() => sendMessage('Need a 10 min break', 'ping', 'break')}
                      className="min-h-[48px] px-3 rounded-2xl bg-blue-500/12 dark:bg-blue-500/18 border border-blue-500/25 text-blue-700 dark:text-blue-300 text-xs font-bold flex items-center gap-2 cursor-pointer active:scale-[0.98] transition"
                    >
                      <Coffee className="w-4 h-4 shrink-0" /> Need a break
                    </button>
                    <button
                      onClick={() => sendMessage('Flat tyre — pulling over!', 'ping', 'flat')}
                      className="min-h-[48px] px-3 rounded-2xl bg-red-500/12 dark:bg-red-500/18 border border-red-500/25 text-red-700 dark:text-red-300 text-xs font-bold flex items-center gap-2 cursor-pointer active:scale-[0.98] transition"
                    >
                      <Wrench className="w-4 h-4 shrink-0" /> Flat tire
                    </button>
                    <button
                      onClick={() => sendMessage('Back on road — all clear!', 'ping', 'ok')}
                      className="min-h-[48px] px-3 rounded-2xl bg-emerald-500/12 dark:bg-emerald-500/18 border border-emerald-500/25 text-emerald-700 dark:text-emerald-300 text-xs font-bold flex items-center gap-2 cursor-pointer active:scale-[0.98] transition"
                    >
                      <CheckCircle2 className="w-4 h-4 shrink-0" /> All clear • Rolling
                    </button>
                  </div>
                </div>

                {/* Chat vs Timeline Tabs */}
                <div className="grid grid-cols-2 gap-1.5 rp-subtle p-1 rounded-2xl">
                  <button
                    onClick={() => setFullTab('chat')}
                    className={`min-h-[42px] rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                      fullTab === 'chat' ? 'rp-card shadow-sm' : 'rp-muted'
                    }`}
                  >
                    <MessageSquare className="w-4 h-4" /> Pack Chat ({trip.messages.length})
                  </button>
                  <button
                    onClick={() => setFullTab('timeline')}
                    className={`min-h-[42px] rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                      fullTab === 'timeline' ? 'rp-card shadow-sm' : 'rp-muted'
                    }`}
                  >
                    <Clock className="w-4 h-4" /> Timeline ({trip.timeline.length})
                  </button>
                </div>

                {fullTab === 'chat' ? (
                  <div className="space-y-2">
                    <div className="space-y-2 max-h-[200px] overflow-y-auto thin-scroll pr-1">
                      {trip.messages.length === 0 && (
                        <div className="rp-subtle rounded-2xl p-3 text-center text-xs rp-muted">
                          No messages yet. Send a quick ping or say hi to your pack!
                        </div>
                      )}
                      {trip.messages.map((msg) => {
                        const isMine = msg.senderId === currentUser.id;
                        return (
                          <div
                            key={msg.id}
                            className={`rounded-2xl px-3 py-2 text-[13px] ${
                              msg.type === 'stop'
                                ? 'bg-amber-500/12 border border-amber-500/25'
                                : isMine
                                  ? 'bg-slate-900 text-white dark:bg-orange-500 dark:text-white ml-6'
                                  : 'rp-subtle mr-6'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2 mb-0.5">
                              <span className="text-[11px] font-bold opacity-85">
                                {msg.senderName} • {msg.vehicleLabel}
                              </span>
                              <span className="text-[10px] opacity-65 flex items-center gap-1">
                                {msg.pendingSync && <span className="text-amber-400 font-bold">Queued</span>}
                                {formatTimeShort(msg.timestamp)}
                              </span>
                            </div>
                            <div className="leading-snug">{msg.text}</div>
                          </div>
                        );
                      })}
                    </div>

                    <form onSubmit={handleSendChat} className="flex items-center gap-2">
                      <input
                        type="text"
                        value={chatInput}
                        onChange={(e) => setChatInput(e.target.value)}
                        placeholder={isOffline ? 'Queue message offline...' : 'Message the convoy...'}
                        className="flex-1 min-h-[48px] px-3.5 rounded-2xl rp-subtle border rp-border text-sm focus:outline-none focus:ring-2 focus:ring-orange-500"
                      />
                      <button
                        type="submit"
                        className="w-12 h-12 rounded-2xl bg-orange-500 hover:bg-orange-600 text-white flex items-center justify-center shrink-0 cursor-pointer transition"
                        aria-label="Send message"
                      >
                        <Send className="w-4.5 h-4.5" />
                      </button>
                    </form>
                  </div>
                ) : (
                  <div className="space-y-2.5 pl-1">
                    {trip.timeline.length === 0 && (
                      <div className="rp-subtle rounded-2xl p-3 text-center text-xs rp-muted">
                        Your trip timeline will populate as you set stops and send pings.
                      </div>
                    )}
                    {trip.timeline.map((ev) => {
                      const dotColor =
                        ev.kind === 'alert'
                          ? 'bg-red-500'
                          : ev.kind === 'fuel'
                            ? 'bg-amber-500'
                            : ev.kind === 'start'
                              ? 'bg-emerald-500'
                              : 'bg-blue-500';
                      return (
                        <div key={ev.id} className="flex items-start gap-3">
                          <div className="flex flex-col items-center pt-1">
                            <span className={`w-3 h-3 rounded-full ${dotColor} ring-4 ring-slate-500/10`} />
                            <span className="w-px h-7 rp-subtle mt-1" />
                          </div>
                          <div className="min-w-0 flex-1 pb-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[13px] font-bold truncate">{ev.title}</span>
                              <span className="text-[10px] font-mono-num rp-muted shrink-0">{ev.timeLabel}</span>
                            </div>
                            <div className="text-[11px] rp-muted">{ev.subtitle}</div>
                          </div>
                        </div>
                      );
                    })}
                    <div className="flex items-center gap-3 rp-muted text-xs">
                      <Route className="w-4 h-4 ml-[-2px]" />
                      <span>{route.highway} • {route.elevationNote}</span>
                    </div>
                  </div>
                )}

                <div className="pt-1 border-t rp-border flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider rp-muted">
                    Convoy Order (Lead → Tail)
                  </span>
                  {sheetSnap === 'full' && (
                    <button
                      onClick={() => setSheetSnap('half')}
                      className="text-[11px] font-bold text-orange-600 dark:text-orange-400 flex items-center gap-0.5 cursor-pointer"
                    >
                      Collapse <ChevronDown className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Lead-to-Tail Vehicle List */}
            <div className="space-y-2">
              {orderedVehicles.map((v, idx) => {
                const driver = memberById[v.driverId];
                const meta = VEHICLE_META[v.type];
                const isStopped = v.status !== 'moving';
                const deltaKm = myVehicle ? (v.progress - myVehicle.progress) * route.totalDistanceKm : 0;
                const isMine = v.id === myVehicle?.id;
                const rankLabel = idx === 0 ? 'LEAD' : idx === orderedVehicles.length - 1 ? 'TAIL' : `#${idx + 1}`;

                return (
                  <div
                    key={v.id}
                    className={`rounded-2xl p-2.5 border transition flex items-center gap-2.5 ${
                      isStopped
                        ? 'bg-red-500/8 dark:bg-red-500/12 border-red-500/35'
                        : isMine
                          ? 'bg-blue-500/6 dark:bg-blue-500/10 border-blue-500/30'
                          : 'rp-card'
                    }`}
                  >
                    <div className="flex flex-col items-center shrink-0 w-12">
                      {driver ? (
                        <MemberAvatar
                          member={driver}
                          sizeClass={`w-10 h-10 ${isStopped ? 'ring-2 ring-red-500' : ''}`}
                          onClick={() => setAvatarEditingMemberId(driver.id)}
                          title={`Tap to set photo or emoji for ${driver.name}`}
                        />
                      ) : (
                        <div
                          className={`w-10 h-10 rounded-xl flex items-center justify-center relative ${
                            isStopped ? 'bg-red-500/18 text-red-600 dark:text-red-400' : `${meta.bgSoft} ${meta.textColor}`
                          }`}
                        >
                          <VehicleIcon type={v.type} className="w-5 h-5" />
                        </div>
                      )}
                      <span
                        className={`mt-1 text-[9px] font-extrabold tracking-wider ${
                          isStopped ? 'text-red-600 dark:text-red-400' : 'rp-muted'
                        }`}
                      >
                        {rankLabel}
                      </span>
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[13px] font-bold truncate">{v.name}</span>
                        {isMine && (
                          <span className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-blue-600 text-white shrink-0">
                            You
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                        <span
                          className={`font-mono-num text-[12px] font-bold ${
                            isStopped ? 'text-red-600 dark:text-red-400' : 'text-emerald-600 dark:text-emerald-400'
                          }`}
                        >
                          {isStopped ? 'STOPPED' : `${Math.round(v.speedKmh)} km/h`}
                        </span>
                        <span className="text-[11px] rp-muted">•</span>
                        <span className="text-[11px] rp-secondary font-medium">
                          {isMine ? `${driver?.name ?? 'You'}` : formatDistanceDelta(deltaKm)}
                        </span>
                        {driver && driver.batteryPct <= 20 && (
                          <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-amber-700 dark:text-amber-300 bg-amber-500/18 px-1.5 py-0.5 rounded-full">
                            <BatteryLow className="w-3 h-3" /> {driver.batteryPct}%
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        onClick={() => locateVehicle(v)}
                        className="w-11 h-11 rounded-xl rp-subtle flex items-center justify-center cursor-pointer hover:bg-blue-500/15 hover:text-blue-600 transition border rp-border"
                        aria-label={`Locate ${v.name}`}
                        title="Locate on map"
                      >
                        <Crosshair className="w-4.5 h-4.5" />
                      </button>
                      {driver && !isMine && (
                        <button
                          onClick={() => triggerCall(driver)}
                          className={`w-11 h-11 rounded-xl flex items-center justify-center cursor-pointer transition ${
                            isStopped
                              ? 'bg-red-600 text-white hover:bg-red-700'
                              : 'bg-emerald-500/14 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-500/25 border border-emerald-500/25'
                          }`}
                          aria-label={`Call ${driver.name}`}
                          title={`Call ${driver.name}`}
                        >
                          <Phone className="w-4.5 h-4.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {sheetSnap === 'half' && (
              <button
                onClick={() => setSheetSnap('full')}
                className="w-full min-h-[46px] rounded-2xl rp-subtle text-xs font-bold rp-secondary flex items-center justify-center gap-1.5 cursor-pointer hover:opacity-90 transition"
              >
                <ChevronUp className="w-4 h-4" /> Open Chat, Quick Pings & Timeline
              </button>
            )}
          </div>
        )}
      </section>

      {avatarEditingMemberId && memberById[avatarEditingMemberId] && (
        <AvatarPickerModal
          open={true}
          personName={memberById[avatarEditingMemberId].name}
          currentPhoto={memberById[avatarEditingMemberId].avatarPhoto}
          currentEmoji={memberById[avatarEditingMemberId].avatarEmoji}
          currentColor={memberById[avatarEditingMemberId].avatarColor}
          currentInitials={memberById[avatarEditingMemberId].avatarInitials}
          onClose={() => setAvatarEditingMemberId(null)}
          onSave={(upd) => updateMemberAvatar(avatarEditingMemberId, upd)}
        />
      )}
    </div>
  );
};
