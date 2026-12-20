import React, { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import {
  AlertTriangle,
  BatteryCharging,
  Camera,
  CloudRain,
  Compass,
  Crosshair,
  Fuel,
  MapPin,
  MessageSquare,
  Mic,
  Navigation,
  Phone,
  Pin,
  RefreshCw,
  ShieldAlert,
  Sun,
  TrafficCone,
  Users,
  Utensils,
  Volume2,
  VolumeX,
  WifiOff,
  X,
} from 'lucide-react';
import { DRIVING_AVATARS } from '../data/communityData';
import { useSuite } from '../store/SuiteContext';
import { useTrip } from '../store/TripContext';
import type { HazardAlert, SharedPin } from '../types';
import { formatDeviceClock, formatEtaFromNow } from '../utils/clockAndSpeed';
import { formatDuration, interpolatePolyline } from '../utils/geo';
import { escapeHtml, getInviteUrl } from '../utils/safe';
import { MemberAvatar } from './AvatarPickerModal';

const HAZARD_PRESETS: { kind: HazardAlert['kind']; label: string; emoji: string }[] = [
  { kind: 'pothole', label: 'Pothole ahead', emoji: '🕳️' },
  { kind: 'accident', label: 'Accident / Slow lane', emoji: '🚧' },
  { kind: 'police', label: 'Police / Speed check', emoji: '🚓' },
  { kind: 'rain', label: 'Slippery / Heavy rain', emoji: '🌧️' },
  { kind: 'rail', label: 'Railway crossing', emoji: '🚆' },
  { kind: 'speed', label: 'Speed limit 60 km/h', emoji: '🛑' },
];

export const LiveRideMapView: React.FC<{ onChangeDest: () => void }> = ({ onChangeDest }) => {
  const {
    trip,
    route,
    isDark,
    isOffline,
    useLiveGps,
    gpsStatus,
    gpsAccuracyM,
    triggerCall,
    setActiveScreen,
    pushToast,
  } = useTrip();

  const {
    motoCode,
    drivingAvatar,
    turnSteps,
    weather,
    sharedPins,
    hazards,
    utilities,
    toggleUtility,
    dropSharedPin,
    broadcastHazard,
    sendSosAlert,
    sendPttClip,
    endGroupRide,
    speakNextTurn,
  } = useSuite();

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const routeLayerRef = useRef<L.LayerGroup | null>(null);
  const markerLayerRef = useRef<L.LayerGroup | null>(null);
  const pinLayerRef = useRef<L.LayerGroup | null>(null);

  const [nowMs, setNowMs] = useState(() => Date.now());
  const [behindOpen, setBehindOpen] = useState(false);
  const [pinModalOpen, setPinModalOpen] = useState(false);
  const [hazardOpen, setHazardOpen] = useState(false);
  const [endConfirmOpen, setEndConfirmOpen] = useState(false);
  const [customPinLabel, setCustomPinLabel] = useState('');

  // PTT Walkie-Talkie state
  const [pttActive, setPttActive] = useState(false);
  const pttStartRef = useRef<number | null>(null);

  // Hold SOS progress state
  const [sosHolding, setSosHolding] = useState(false);
  const [sosProgress, setSosProgress] = useState(0);
  const sosTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 10_000);
    return () => window.clearInterval(id);
  }, []);

  const memberById = useMemo(() => {
    const m: Record<string, (typeof trip.members)[number]> = {};
    for (const x of trip.members) m[x.id] = x;
    return m;
  }, [trip.members]);

  const myVehicle = trip.vehicles.find((v) => v.isCurrentUserVehicle) ?? trip.vehicles[0];
  const drivingEmoji = DRIVING_AVATARS.find((a) => a.id === drivingAvatar)?.emoji ?? '🏍️';

  const distRemainingKm = useMemo(
    () => Math.max(0, Math.round(route.totalDistanceKm * (1 - (myVehicle?.progress ?? 0)))),
    [myVehicle?.progress, route.totalDistanceKm]
  );

  const etaMinutes = useMemo(() => {
    const spd = myVehicle?.speedKmh ?? 0;
    const avg = spd >= 10 ? spd : Math.max(45, route.totalDistanceKm / Math.max(0.5, route.estimatedMinutes / 60));
    return Math.max(1, Math.round((distRemainingKm / avg) * 60));
  }, [distRemainingKm, myVehicle?.speedKmh, route.totalDistanceKm, route.estimatedMinutes]);

  const etaLabel = useMemo(() => formatEtaFromNow(etaMinutes, nowMs), [etaMinutes, nowMs]);
  const clockLabel = useMemo(() => formatDeviceClock(new Date(nowMs)), [nowMs]);

  const nextTurn = turnSteps[0] ?? {
    instruction: `Continue toward ${route.endShort || 'destination'}`,
    distanceM: Math.max(200, Math.round(distRemainingKm * 1000)),
    maneuverType: 'continue',
  };

  // Riders behind me
  const ridersBehind = useMemo(() => {
    const myProg = myVehicle?.progress ?? 0;
    return trip.vehicles
      .filter((v) => v.id !== myVehicle?.id)
      .map((v) => {
        const deltaKm = (v.progress - myProg) * route.totalDistanceKm;
        const etaGapMin = Math.max(1, Math.round((Math.abs(deltaKm) / 55) * 60));
        return { vehicle: v, driver: memberById[v.driverId], deltaKm, etaGapMin };
      })
      .sort((a, b) => a.deltaKm - b.deltaKm);
  }, [memberById, myVehicle?.id, myVehicle?.progress, route.totalDistanceKm, trip.vehicles]);

  // Init Leaflet map
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;
    const map = L.map(mapContainerRef.current, {
      zoomControl: false,
      attributionControl: false,
      preferCanvas: true,
    }).setView([12.97, 77.59], 10);

    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 18,
      className: 'ridepack-osm-tiles',
    }).addTo(map);

    routeLayerRef.current = L.layerGroup().addTo(map);
    pinLayerRef.current = L.layerGroup().addTo(map);
    markerLayerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    const timer = window.setTimeout(() => map.invalidateSize(), 150);
    return () => {
      window.clearTimeout(timer);
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Draw route & live traffic overlay
  useEffect(() => {
    const map = mapRef.current;
    const layer = routeLayerRef.current;
    if (!map || !layer || !route.coordinates?.length) return;
    layer.clearLayers();
    const pts: [number, number][] = route.coordinates.map((c) => [c.lat, c.lng]);

    // Casing
    L.polyline(pts, { color: isDark ? '#0b111b' : '#ffffff', weight: 10, opacity: 0.9 }).addTo(layer);
    // Main route (vibrant orange in dark mode!)
    L.polyline(pts, { color: '#f97316', weight: 5, opacity: 0.95 }).addTo(layer);

    // Optional live traffic highlight segments
    if (utilities.trafficEnabled && pts.length > 6) {
      const slowStart = Math.floor(pts.length * 0.55);
      const slowEnd = Math.min(pts.length - 1, slowStart + Math.max(2, Math.floor(pts.length * 0.14)));
      L.polyline(pts.slice(slowStart, slowEnd + 1), {
        color: '#f59e0b',
        weight: 6,
        opacity: 0.95,
      }).addTo(layer);
    }

    const startIcon = L.divIcon({
      className: 'ridepack-div-icon',
      html: `<div style="display:inline-flex;width:max-content;transform:translate(-50%,-50%);background:#10b981;color:#fff;font-size:11px;font-weight:800;padding:4px 9px;border-radius:9999px;border:2px solid #fff;box-shadow:0 4px 12px rgba(0,0,0,.4);">A • ${escapeHtml(route.startShort)}</div>`,
      iconSize: [0, 0],
    });
    L.marker(pts[0], { icon: startIcon }).addTo(layer);

    const endIcon = L.divIcon({
      className: 'ridepack-div-icon',
      html: `<div style="display:inline-flex;width:max-content;transform:translate(-50%,-50%);background:#0f172a;color:#fff;font-size:11px;font-weight:800;padding:4px 9px;border-radius:9999px;border:2px solid #f97316;box-shadow:0 4px 12px rgba(0,0,0,.45);">B • ${escapeHtml(route.endShort)}</div>`,
      iconSize: [0, 0],
    });
    L.marker(pts[pts.length - 1], { icon: endIcon }).addTo(layer);

    if (pts.length >= 2) {
      map.fitBounds(L.latLngBounds(pts).pad(0.18), {
        paddingTopLeft: [24, 155],
        paddingBottomRight: [80, 225],
        maxZoom: 12,
      });
    }
  }, [route, utilities.trafficEnabled, isDark]);

  // Draw shared pins
  useEffect(() => {
    const layer = pinLayerRef.current;
    if (!layer) return;
    layer.clearLayers();
    for (const p of sharedPins) {
      const emoji = p.kind === 'fuel' ? '⛽' : p.kind === 'food' ? '🍽️' : '📸';
      const icon = L.divIcon({
        className: 'ridepack-div-icon',
        html: `<div style="display:inline-flex;align-items:center;gap:4px;width:max-content;transform:translate(-50%,-100%);background:#1e293b;color:#fff;font-size:10px;font-weight:800;padding:3px 8px;border-radius:9999px;border:2px solid #f97316;box-shadow:0 4px 12px rgba(0,0,0,.45);">${emoji} ${escapeHtml(p.label)}</div>`,
        iconSize: [0, 0],
      });
      L.marker([p.lat, p.lng], { icon }).addTo(layer);
    }
  }, [sharedPins]);

  // Draw rider live driving avatars
  useEffect(() => {
    const layer = markerLayerRef.current;
    if (!layer) return;
    layer.clearLayers();

    for (const v of trip.vehicles) {
      const driver = memberById[v.driverId];
      const pt =
        useLiveGps && v.isCurrentUserVehicle && v.liveLat !== undefined && v.liveLng !== undefined
          ? { lat: v.liveLat, lng: v.liveLng }
          : interpolatePolyline(route.coordinates, v.progress).point;
      const avatar = v.isCurrentUserVehicle
        ? drivingEmoji
        : driver?.avatarEmoji || (v.type === 'bike' ? '🏍️' : v.type === 'suv' ? '🚙' : '🚗');
      const isAlert = v.status !== 'moving';
      const label = escapeHtml(driver?.name ?? v.shortLabel);
      const speed = Math.round(v.speedKmh);

      const icon = L.divIcon({
        className: 'ridepack-div-icon',
        html: `<div style="display:inline-flex;flex-direction:column;align-items:center;width:max-content;transform:translate(-50%,-50%);">
          <div style="display:inline-flex;align-items:center;gap:4px;background:${isAlert ? '#ef4444' : v.isCurrentUserVehicle ? '#f97316' : '#2563eb'};color:#fff;padding:3px 8px 3px 5px;border-radius:9999px;border:2px solid #fff;box-shadow:0 6px 18px rgba(0,0,0,.5);width:max-content;">
            <span style="font-size:14px;line-height:1;">${escapeHtml(avatar)}</span>
            <span style="font-family:'JetBrains Mono',monospace;font-size:11px;font-weight:800;">${speed}</span>
          </div>
          <span style="margin-top:2px;background:rgba(9,14,23,.92);color:#fff;font-size:10px;font-weight:700;padding:1px 6px;border-radius:6px;width:max-content;">${label}</span>
        </div>`,
        iconSize: [0, 0],
      });
      L.marker([pt.lat, pt.lng], { icon, zIndexOffset: v.isCurrentUserVehicle ? 700 : 400 }).addTo(layer);
    }
  }, [drivingEmoji, memberById, route.coordinates, trip.vehicles, useLiveGps]);

  const recenter = () => {
    const map = mapRef.current;
    if (!map || route.coordinates.length < 2) return;
    const pts: [number, number][] = route.coordinates.map((c) => [c.lat, c.lng]);
    map.fitBounds(L.latLngBounds(pts).pad(0.18), {
      paddingTopLeft: [24, 155],
      paddingBottomRight: [80, 225],
      maxZoom: 12,
      animate: true,
    });
  };

  const handleDropPin = (kind: SharedPin['kind']) => {
    const pt =
      myVehicle?.liveLat !== undefined && myVehicle?.liveLng !== undefined
        ? { lat: myVehicle.liveLat, lng: myVehicle.liveLng }
        : interpolatePolyline(route.coordinates, myVehicle?.progress ?? 0.35).point;
    const defaultLabel = kind === 'fuel' ? 'Fuel Bunk' : kind === 'food' ? 'Food Stop' : 'Photo Spot';
    dropSharedPin(kind, customPinLabel.trim() || defaultLabel, pt.lat, pt.lng);
    setCustomPinLabel('');
    setPinModalOpen(false);
  };

  const handlePttDown = () => {
    setPttActive(true);
    pttStartRef.current = Date.now();
  };

  const handlePttUp = () => {
    if (!pttActive) return;
    setPttActive(false);
    const secs = pttStartRef.current ? Math.max(1, (Date.now() - pttStartRef.current) / 1000) : 2;
    pttStartRef.current = null;
    sendPttClip(secs);
  };

  const startSosHold = () => {
    setSosHolding(true);
    setSosProgress(0);
    const started = Date.now();
    sosTimerRef.current = window.setInterval(() => {
      const pct = Math.min(100, ((Date.now() - started) / 1200) * 100);
      setSosProgress(pct);
      if (pct >= 100) {
        if (sosTimerRef.current) window.clearInterval(sosTimerRef.current);
        sosTimerRef.current = null;
        setSosHolding(false);
        setSosProgress(0);
        sendSosAlert();
      }
    }, 40);
  };

  const cancelSosHold = () => {
    if (sosTimerRef.current) {
      window.clearInterval(sosTimerRef.current);
      sosTimerRef.current = null;
    }
    setSosHolding(false);
    setSosProgress(0);
  };

  const shareFamilyTrack = () => {
    const url = getInviteUrl(motoCode);
    const text = `Track my live RidePack ride (${trip.tripName || route.endShort}) — Code ${motoCode}: ${url}`;
    if (navigator.clipboard?.writeText) navigator.clipboard.writeText(text).catch(() => {});
    pushToast('Family live-track link copied!', 'success');
  };

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#090e17]">
      {/* Full-bleed Map */}
      <div ref={mapContainerRef} className="absolute inset-0 w-full h-full" />

      {/* Top Bar + Turn-by-Turn Navigation Banner */}
      <div className="absolute top-0 left-0 right-0 z-[400] px-2.5 pt-safe space-y-2 pointer-events-none">
        {/* Top Ride Status Bar */}
        <div className="pointer-events-auto rounded-2xl bg-[#0b111b]/92 backdrop-blur-md border border-slate-700/70 px-3 py-2 flex items-center justify-between gap-2 text-white shadow-xl">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shrink-0" />
              <span className="text-[13px] font-extrabold truncate">
                {trip.tripName || `${route.startShort} → ${route.endShort}`}
              </span>
            </div>
            <div className="text-[10px] text-slate-300 font-mono-num flex items-center gap-1.5 mt-0.5">
              <span className="text-orange-400 font-bold">{motoCode}</span>
              <span>•</span>
              <span>{trip.members.length} rider{trip.members.length === 1 ? '' : 's'}</span>
              <span>•</span>
              <span>{clockLabel}</span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="text-right leading-tight">
              <div className="font-mono-num text-[12px] font-extrabold text-emerald-400">{etaLabel}</div>
              <div className="text-[9px] text-slate-400">{formatDuration(etaMinutes)}</div>
            </div>
            <button
              onClick={() => setEndConfirmOpen(true)}
              className="h-9 px-3 rounded-xl bg-red-600 hover:bg-red-700 text-white text-[11px] font-extrabold tracking-wide cursor-pointer shadow-sm"
            >
              END
            </button>
          </div>
        </div>

        {/* Turn-by-Turn Navigation Banner */}
        <div className="pointer-events-auto rounded-2xl bg-gradient-to-r from-orange-600 to-amber-500 text-white px-3 py-2.5 flex items-center justify-between gap-2 shadow-xl">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-black/20 flex items-center justify-center shrink-0">
              <Navigation className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-[13px] font-extrabold leading-tight truncate">{nextTurn.instruction}</div>
              <div className="text-[11px] text-orange-100 font-mono-num">
                {nextTurn.distanceM >= 1000
                  ? `${(nextTurn.distanceM / 1000).toFixed(1)} km`
                  : `${nextTurn.distanceM} m`}{' '}
                • {distRemainingKm} km total
              </div>
            </div>
          </div>
          <button
            onClick={() => {
              toggleUtility('voiceNavEnabled');
              if (!utilities.voiceNavEnabled) speakNextTurn();
            }}
            className="w-10 h-10 rounded-xl bg-black/20 hover:bg-black/30 flex items-center justify-center shrink-0 cursor-pointer"
            title="Toggle voice navigation"
          >
            {utilities.voiceNavEnabled ? <Volume2 className="w-4.5 h-4.5" /> : <VolumeX className="w-4.5 h-4.5 opacity-80" />}
          </button>
        </div>

        {/* Live Utility Status Chips */}
        <div className="pointer-events-auto flex gap-1.5 overflow-x-auto no-scrollbar">
          {weather && utilities.weatherEnabled && (
            <span className="shrink-0 px-2.5 py-1 rounded-full bg-[#0b111b]/88 border border-slate-700 text-[10px] font-bold text-slate-100 flex items-center gap-1">
              {weather.isRainy ? <CloudRain className="w-3 h-3 text-sky-400" /> : <Sun className="w-3 h-3 text-amber-400" />}
              {weather.tempC}°C • {weather.condition} ({weather.rainChancePct}% rain)
            </span>
          )}
          <button
            onClick={() => toggleUtility('trafficEnabled')}
            className={`shrink-0 px-2.5 py-1 rounded-full text-[10px] font-bold flex items-center gap-1 border cursor-pointer ${
              utilities.trafficEnabled
                ? 'bg-amber-500/20 border-amber-400/50 text-amber-300'
                : 'bg-[#0b111b]/85 border-slate-700 text-slate-400'
            }`}
          >
            <TrafficCone className="w-3 h-3" /> Traffic
          </button>
          <button
            onClick={() => toggleUtility('roadAlertsEnabled')}
            className={`shrink-0 px-2.5 py-1 rounded-full text-[10px] font-bold flex items-center gap-1 border cursor-pointer ${
              utilities.roadAlertsEnabled
                ? 'bg-orange-500/20 border-orange-400/50 text-orange-300'
                : 'bg-[#0b111b]/85 border-slate-700 text-slate-400'
            }`}
          >
            <AlertTriangle className="w-3 h-3" /> Road Alerts
          </button>
          <button
            onClick={() => setActiveScreen('stops')}
            className="shrink-0 px-2.5 py-1 rounded-full bg-[#0b111b]/85 border border-slate-700 text-slate-200 text-[10px] font-bold flex items-center gap-1 cursor-pointer"
          >
            <MapPin className="w-3 h-3 text-emerald-400" /> Spots Ahead
          </button>
          <button
            onClick={shareFamilyTrack}
            className="shrink-0 px-2.5 py-1 rounded-full bg-[#0b111b]/85 border border-slate-700 text-slate-200 text-[10px] font-bold flex items-center gap-1 cursor-pointer"
          >
            <Users className="w-3 h-3 text-sky-400" /> Family Track
          </button>
          <button
            onClick={() => toggleUtility('batterySaver')}
            className={`shrink-0 px-2.5 py-1 rounded-full text-[10px] font-bold flex items-center gap-1 border cursor-pointer ${
              utilities.batterySaver
                ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-300'
                : 'bg-[#0b111b]/85 border-slate-700 text-slate-400'
            }`}
          >
            <BatteryCharging className="w-3 h-3" /> Battery Saver
          </button>
          <button
            onClick={() => toggleUtility('autoReconnect')}
            className={`shrink-0 px-2.5 py-1 rounded-full text-[10px] font-bold flex items-center gap-1 border cursor-pointer ${
              utilities.autoReconnect
                ? 'bg-blue-500/20 border-blue-400/50 text-blue-300'
                : 'bg-[#0b111b]/85 border-slate-700 text-slate-400'
            }`}
          >
            <RefreshCw className="w-3 h-3" /> Auto-Reconnect
          </button>
        </div>

        {/* Auto-reconnect notice when offline */}
        {isOffline && (
          <div className="pointer-events-auto rounded-xl bg-amber-500 text-slate-950 px-3 py-1.5 text-[11px] font-extrabold flex items-center gap-1.5 shadow-lg">
            <WifiOff className="w-3.5 h-3.5" /> Signal lost — offline vault active. Auto-reconnecting…
          </div>
        )}

        {/* Latest hazard banner */}
        {utilities.roadAlertsEnabled && hazards[0] && (
          <div className="pointer-events-auto rounded-xl bg-red-600/95 text-white px-3 py-1.5 text-[11px] font-bold flex items-center justify-between gap-2 shadow-lg">
            <span className="truncate">⚠️ {hazards[0].label} • {hazards[0].reportedBy}</span>
          </div>
        )}
      </div>

      {/* Floating Right-Side Controls */}
      <div className="absolute right-2.5 bottom-[198px] z-[390] flex flex-col gap-2">
        <button
          onClick={() => setBehindOpen(true)}
          className="w-12 h-12 rounded-2xl bg-[#0b111b]/90 border border-slate-700 text-white flex flex-col items-center justify-center shadow-lg cursor-pointer"
          title="Who's Behind"
        >
          <Users className="w-4.5 h-4.5 text-orange-400" />
          <span className="text-[8px] font-bold uppercase mt-0.5">Pack</span>
        </button>
        <button
          onClick={() => setPinModalOpen(true)}
          className="w-12 h-12 rounded-2xl bg-[#0b111b]/90 border border-slate-700 text-white flex flex-col items-center justify-center shadow-lg cursor-pointer"
          title="Drop Shared Pin"
        >
          <Pin className="w-4.5 h-4.5 text-amber-400" />
          <span className="text-[8px] font-bold uppercase mt-0.5">Pin</span>
        </button>
        <div
          className="w-12 h-12 rounded-2xl bg-[#0b111b]/92 border border-orange-500/60 text-white flex flex-col items-center justify-center shadow-lg"
          title={gpsStatus === 'locked' && gpsAccuracyM ? `GPS ±${gpsAccuracyM}m` : 'Real GPS speed'}
        >
          <span className="font-mono-num text-[14px] font-extrabold leading-none">
            {Math.round(myVehicle?.speedKmh ?? 0)}
          </span>
          <span className="text-[8px] font-bold text-orange-400">km/h</span>
        </div>
        <div className="w-12 h-12 rounded-2xl bg-[#0b111b]/90 border border-slate-700 text-white flex items-center justify-center shadow-lg" title="Compass">
          <Compass
            className="w-5 h-5 text-sky-400 transition-transform duration-300"
            style={{ transform: `rotate(${myVehicle?.headingDeg ?? 0}deg)` }}
          />
        </div>
        <button
          onClick={recenter}
          className="w-12 h-12 rounded-2xl bg-[#0b111b]/90 border border-slate-700 text-white flex items-center justify-center shadow-lg cursor-pointer"
          title="Recenter route"
        >
          <Crosshair className="w-5 h-5 text-emerald-400" />
        </button>
      </div>

      {/* Bottom Action Dock */}
      <div className="absolute left-0 right-0 bottom-0 z-[420] bg-[#0b111b]/95 backdrop-blur-xl border-t border-slate-800 rounded-t-[26px] px-3.5 pt-3 pb-3 text-white shadow-[0_-12px_40px_rgba(0,0,0,0.6)]">
        {/* Destination Strip */}
        <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-800">
          <div className="min-w-0">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Destination</div>
            <div className="text-[13px] font-extrabold truncate">{route.endName || 'Open Ride'}</div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              onClick={onChangeDest}
              className="h-9 px-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-[11px] font-bold cursor-pointer"
            >
              Change Dest.
            </button>
            <button
              onClick={recenter}
              className="h-9 px-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-[11px] font-bold cursor-pointer"
            >
              Track
            </button>
            <button
              onClick={speakNextTurn}
              className="h-9 px-2.5 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-[11px] font-bold cursor-pointer"
            >
              Navigate
            </button>
          </div>
        </div>

        {/* 4 Primary Circular Controls: Alert, PTT, Chat, Hold SOS */}
        <div className="grid grid-cols-4 gap-2 pt-3">
          <button
            onClick={() => setHazardOpen(true)}
            className="flex flex-col items-center gap-1 cursor-pointer group"
          >
            <div className="w-14 h-14 rounded-full bg-amber-500/18 border-2 border-amber-500/70 text-amber-400 flex items-center justify-center group-active:scale-95 transition">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <span className="text-[11px] font-bold text-slate-200">Alert</span>
          </button>

          <button
            onPointerDown={handlePttDown}
            onPointerUp={handlePttUp}
            onPointerLeave={handlePttUp}
            className="flex flex-col items-center gap-1 cursor-pointer select-none touch-none"
          >
            <div
              className={`w-14 h-14 rounded-full border-2 flex items-center justify-center transition ${
                pttActive
                  ? 'bg-orange-500 border-white text-white scale-105 shadow-[0_0_24px_rgba(249,115,22,0.75)]'
                  : 'bg-orange-500/20 border-orange-500 text-orange-400'
              }`}
            >
              <Mic className={`w-6 h-6 ${pttActive ? 'animate-pulse' : ''}`} />
            </div>
            <span className="text-[11px] font-bold text-slate-200">
              {pttActive ? 'Talking…' : 'PTT Radio'}
            </span>
          </button>

          <button
            onClick={() => setActiveScreen('messages')}
            className="flex flex-col items-center gap-1 cursor-pointer group"
          >
            <div className="w-14 h-14 rounded-full bg-blue-500/18 border-2 border-blue-500/70 text-blue-400 flex items-center justify-center group-active:scale-95 transition relative">
              <MessageSquare className="w-6 h-6" />
              {trip.messages.length > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-orange-500 text-white text-[10px] font-extrabold flex items-center justify-center">
                  {Math.min(99, trip.messages.length)}
                </span>
              )}
            </div>
            <span className="text-[11px] font-bold text-slate-200">Chat</span>
          </button>

          <button
            onPointerDown={startSosHold}
            onPointerUp={cancelSosHold}
            onPointerLeave={cancelSosHold}
            className="flex flex-col items-center gap-1 cursor-pointer select-none touch-none"
          >
            <div className="relative w-14 h-14 rounded-full bg-red-600/22 border-2 border-red-500 text-red-400 flex items-center justify-center overflow-hidden">
              {sosHolding && (
                <div
                  className="absolute bottom-0 left-0 right-0 bg-red-600 transition-all"
                  style={{ height: `${sosProgress}%` }}
                />
              )}
              <ShieldAlert className={`w-6 h-6 relative z-10 ${sosHolding ? 'text-white' : ''}`} />
            </div>
            <span className="text-[11px] font-bold text-red-400">Hold SOS</span>
          </button>
        </div>
      </div>

      {/* Who's Behind Drawer */}
      {behindOpen && (
        <div className="fixed inset-0 z-[940] bg-black/65 backdrop-blur-sm flex items-end justify-center">
          <div className="w-full max-w-[430px] rounded-t-[28px] bg-[#111827] border-t border-slate-700 p-4 text-white max-h-[60vh] overflow-y-auto thin-scroll space-y-2.5">
            <div className="flex items-center justify-between mb-1">
              <h3 className="text-base font-extrabold">Who&apos;s Behind ({trip.vehicles.length})</h3>
              <button onClick={() => setBehindOpen(false)} className="w-9 h-9 rounded-full bg-slate-800 flex items-center justify-center cursor-pointer">
                <X className="w-4.5 h-4.5" />
              </button>
            </div>
            {ridersBehind.length === 0 ? (
              <div className="text-xs text-slate-400 py-6 text-center">You&apos;re currently solo. Share code <strong className="text-orange-400">{motoCode}</strong> to invite riders!</div>
            ) : (
              ridersBehind.map(({ vehicle, driver, deltaKm, etaGapMin }) => (
                <div key={vehicle.id} className="rounded-2xl bg-slate-800/80 border border-slate-700 p-3 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <MemberAvatar member={driver} sizeClass="w-10 h-10" />
                    <div className="min-w-0">
                      <div className="text-sm font-bold truncate">{driver?.name ?? vehicle.name}</div>
                      <div className="text-[11px] text-slate-300 font-mono-num">
                        {Math.abs(deltaKm).toFixed(1)} km {deltaKm < 0 ? 'behind' : 'ahead'} • ETA {etaGapMin}m • {Math.round(vehicle.speedKmh)} km/h
                      </div>
                    </div>
                  </div>
                  {driver && (
                    <button onClick={() => triggerCall(driver)} className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center cursor-pointer shrink-0">
                      <Phone className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Drop Shared Pin Modal */}
      {pinModalOpen && (
        <div className="fixed inset-0 z-[940] bg-black/65 backdrop-blur-sm flex items-end justify-center">
          <div className="w-full max-w-[430px] rounded-t-[28px] bg-[#111827] border-t border-slate-700 p-5 text-white space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold">Drop Shared Group Pin</h3>
              <button onClick={() => setPinModalOpen(false)} className="w-9 h-9 rounded-full bg-slate-800 flex items-center justify-center cursor-pointer">
                <X className="w-4.5 h-4.5" />
              </button>
            </div>
            <input
              type="text"
              value={customPinLabel}
              onChange={(e) => setCustomPinLabel(e.target.value)}
              placeholder="Optional note (e.g., Clean Shell Pump)"
              className="w-full min-h-[48px] px-3.5 rounded-2xl bg-slate-800 border border-slate-700 text-sm text-white"
            />
            <div className="grid grid-cols-3 gap-2">
              <button onClick={() => handleDropPin('fuel')} className="min-h-[64px] rounded-2xl bg-orange-500/18 border border-orange-500/50 text-orange-300 flex flex-col items-center justify-center gap-1 text-xs font-bold cursor-pointer">
                <Fuel className="w-5 h-5" /> Fuel
              </button>
              <button onClick={() => handleDropPin('food')} className="min-h-[64px] rounded-2xl bg-emerald-500/18 border border-emerald-500/50 text-emerald-300 flex flex-col items-center justify-center gap-1 text-xs font-bold cursor-pointer">
                <Utensils className="w-5 h-5" /> Food
              </button>
              <button onClick={() => handleDropPin('photo')} className="min-h-[64px] rounded-2xl bg-sky-500/18 border border-sky-500/50 text-sky-300 flex flex-col items-center justify-center gap-1 text-xs font-bold cursor-pointer">
                <Camera className="w-5 h-5" /> Photo Spot
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Road Hazard Alert Broadcast Modal */}
      {hazardOpen && (
        <div className="fixed inset-0 z-[940] bg-black/65 backdrop-blur-sm flex items-end justify-center">
          <div className="w-full max-w-[430px] rounded-t-[28px] bg-[#111827] border-t border-slate-700 p-5 text-white space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold">Broadcast Road Alert</h3>
              <button onClick={() => setHazardOpen(false)} className="w-9 h-9 rounded-full bg-slate-800 flex items-center justify-center cursor-pointer">
                <X className="w-4.5 h-4.5" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {HAZARD_PRESETS.map((h) => (
                <button
                  key={h.kind}
                  onClick={() => {
                    broadcastHazard(h.kind, h.label);
                    setHazardOpen(false);
                  }}
                  className="min-h-[52px] px-3 rounded-2xl bg-slate-800 hover:bg-amber-500/20 border border-slate-700 text-left text-xs font-bold flex items-center gap-2 cursor-pointer"
                >
                  <span className="text-lg">{h.emoji}</span>
                  <span>{h.label}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* End Ride Confirmation Modal */}
      {endConfirmOpen && (
        <div className="fixed inset-0 z-[960] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-[360px] rounded-[28px] bg-[#111827] border border-slate-700 p-5 text-white space-y-4 text-center shadow-2xl">
            <div className="w-12 h-12 rounded-2xl bg-red-600/20 text-red-400 flex items-center justify-center mx-auto">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-lg font-extrabold">End Group Ride?</h3>
              <p className="text-xs text-slate-300 mt-1">
                This will end the ride for all riders in <strong className="text-orange-400">{motoCode}</strong>.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => setEndConfirmOpen(false)}
                className="min-h-[48px] rounded-2xl bg-slate-800 text-sm font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  setEndConfirmOpen(false);
                  endGroupRide();
                }}
                className="min-h-[48px] rounded-2xl bg-red-600 hover:bg-red-700 text-sm font-extrabold cursor-pointer"
              >
                End Ride
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
