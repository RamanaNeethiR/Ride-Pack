import React, { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import {
  ArrowLeft,
  ArrowRight,
  CalendarClock,
  Check,
  Copy,
  Crosshair,
  DownloadCloud,
  Loader2,
  MapPin,
  MessageCircle,
  Minus,
  Navigation,
  Plus,
  QrCode,
  RotateCcw,
  Share2,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { ROUTE_TEMPLATES } from '../data/routes';
import { useTrip } from '../store/TripContext';
import type { RouteTemplate, VehicleType } from '../types';
import { formatDuration } from '../utils/geo';
import { getCurrentTimeHHMM } from '../utils/clockAndSpeed';
import {
  type GeoPlace,
  resolveDynamicRoute,
  reverseGeocode,
  searchOfflineCities,
  searchPlacesLive,
} from '../utils/routing';
import { getCurrentGpsFix } from '../services/nativeGps';
import { getInviteUrl } from '../utils/safe';
import { VEHICLE_META, VehicleIcon } from './VehicleBadge';

interface InviteModalProps {
  open: boolean;
  joinCode: string;
  inviteUrl: string;
  tripName: string;
  routeLabel: string;
  onClose: () => void;
  onOpenMap: () => void;
}

const InviteModal: React.FC<InviteModalProps> = ({
  open,
  joinCode,
  inviteUrl,
  tripName,
  routeLabel,
  onClose,
  onOpenMap,
}) => {
  const { pushToast } = useTrip();
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open) return;
    QRCode.toDataURL(inviteUrl, {
      width: 240,
      margin: 2,
      color: { dark: '#0F172A', light: '#FFFFFF' },
    })
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(''));
  }, [open, inviteUrl]);

  if (!open) return null;

  const copyText = (text: string, label: string) => {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(text).catch(() => {});
    }
    setCopied(true);
    pushToast(`${label} copied to clipboard`, 'success');
    window.setTimeout(() => setCopied(false), 1800);
  };

  const shareText = `Join my RidePack convoy "${tripName}" (${routeLabel})!\nJoin Code: ${joinCode}\nTrack everyone live: ${inviteUrl}`;

  const handleWhatsApp = () => {
    const url = `https://wa.me/?text=${encodeURIComponent(shareText)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
    pushToast('Opening WhatsApp invite share', 'info');
  };

  const handleMessages = () => {
    if (navigator.share) {
      navigator.share({ title: `RidePack: ${tripName}`, text: shareText, url: inviteUrl }).catch(() => {});
    } else {
      window.location.href = `sms:?body=${encodeURIComponent(shareText)}`;
      copyText(shareText, 'Invite message');
    }
  };

  return (
    <div className="fixed inset-0 z-[900] bg-slate-950/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="animate-fade-up rp-card w-full max-w-[420px] rounded-t-[28px] sm:rounded-[28px] p-5 shadow-2xl max-h-[92vh] overflow-y-auto thin-scroll">
        <div className="flex items-center justify-between mb-3">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
              Trip Created • Live
            </span>
            <h2 className="text-lg font-extrabold leading-tight">Invite Your Pack</h2>
          </div>
          <button
            onClick={onClose}
            className="w-11 h-11 rounded-full rp-subtle flex items-center justify-center cursor-pointer"
            aria-label="Close invite modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="text-xs rp-muted mb-4">
          Friends scan the QR or enter the 6-character code to join your shared convoy map and expense ledger.
        </p>

        {/* 6-character join code card */}
        <div className="rounded-2xl bg-slate-900 dark:bg-slate-800 text-white p-4 text-center mb-4 relative overflow-hidden">
          <div className="text-[11px] uppercase tracking-[0.18em] text-slate-400 font-semibold">Join Code</div>
          <div className="font-mono-num text-[34px] font-extrabold tracking-[0.22em] mt-1 text-orange-400">
            {joinCode}
          </div>
          <div className="text-[11px] text-slate-300 mt-1 truncate">{inviteUrl}</div>
          <button
            onClick={() => copyText(joinCode, 'Join code')}
            className="mt-3 min-h-[40px] px-4 rounded-xl bg-white/12 hover:bg-white/20 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Copied!' : 'Copy Code'}
          </button>
        </div>

        {/* Scannable QR Code */}
        <div className="flex flex-col items-center justify-center p-3 rounded-2xl bg-white border border-slate-200 mb-4">
          {qrDataUrl ? (
            <img src={qrDataUrl} alt={`QR code to join trip ${joinCode}`} className="w-40 h-40 rounded-lg" />
          ) : (
            <div className="w-40 h-40 flex items-center justify-center text-slate-400">
              <QrCode className="w-12 h-12" />
            </div>
          )}
          <span className="text-[11px] font-semibold text-slate-600 mt-1.5">Scan with any phone camera</span>
        </div>

        {/* Share actions */}
        <div className="grid grid-cols-1 gap-2.5">
          <button
            onClick={handleWhatsApp}
            className="min-h-[50px] w-full rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold flex items-center justify-center gap-2 cursor-pointer transition shadow-sm"
          >
            <MessageCircle className="w-5 h-5" /> Share to WhatsApp
          </button>
          <button
            onClick={handleMessages}
            className="min-h-[50px] w-full rounded-2xl rp-subtle border rp-border text-sm font-bold flex items-center justify-center gap-2 cursor-pointer hover:opacity-90 transition"
          >
            <Share2 className="w-4.5 h-4.5" /> Share via Messages / Link
          </button>
          <button
            onClick={onOpenMap}
            className="min-h-[50px] w-full rounded-2xl bg-orange-500 hover:bg-orange-600 text-white text-sm font-bold flex items-center justify-center gap-2 cursor-pointer transition shadow-sm mt-1"
          >
            <Navigation className="w-4.5 h-4.5" /> Open Live Convoy Map
          </button>
        </div>
      </div>
    </div>
  );
};

export const TripSetupScreen: React.FC = () => {
  const {
    trip,
    route,
    userProfile,
    createTrip,
    updateLiveRoute,
    startFreshTrip,
    joinTripByCode,
    cloudSyncEnabled,
    setActiveScreen,
    resetDemoTrip,
    pushToast,
  } = useTrip();

  const [step, setStep] = useState<1 | 2>(1);
  const [joinOpen, setJoinOpen] = useState(false);
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [joining, setJoining] = useState(false);
  const [startPoint, setStartPoint] = useState(trip.startPoint);
  const [endPoint, setEndPoint] = useState(trip.endPoint);
  const [startPlaceHint, setStartPlaceHint] = useState<GeoPlace | null>(null);
  const [endPlaceHint, setEndPlaceHint] = useState<GeoPlace | null>(null);
  const [tripName, setTripName] = useState(trip.tripName);
  const [totalTravelers, setTotalTravelers] = useState(trip.totalTravelers);
  const [totalVehicles, setTotalVehicles] = useState(trip.totalVehicles);
  const [selectedTypes, setSelectedTypes] = useState<VehicleType[]>(trip.selectedVehicleTypes);
  const [departureTime, setDepartureTime] = useState(() => trip.departureTime || getCurrentTimeHHMM());
  const [offlineCache, setOfflineCache] = useState(true);
  const [setupError, setSetupError] = useState('');

  // Real-time place autocomplete & route calculation state
  const [startSuggestions, setStartSuggestions] = useState<GeoPlace[]>(() => searchOfflineCities('', 6));
  const [endSuggestions, setEndSuggestions] = useState<GeoPlace[]>(() => searchOfflineCities('', 6));
  const [liveRoute, setLiveRoute] = useState<RouteTemplate | null>(trip.customRoute ?? null);
  const [isRouting, setIsRouting] = useState(false);
  const [locatingStart, setLocatingStart] = useState(false);
  const autoLocatedRef = React.useRef(false);

  const fillStartFromCurrentLocation = React.useCallback(
    async (silent = false) => {
      setLocatingStart(true);
      const fix = await getCurrentGpsFix();
      if (!fix) {
        setLocatingStart(false);
        if (!silent) {
          pushToast('Could not read GPS location. Allow location permission or type a city.', 'warning');
        }
        return;
      }
      const place = await reverseGeocode(fix.latitude, fix.longitude);
      setLocatingStart(false);
      setStartPlaceHint(place);
      setStartPoint(place.name);
      if (!silent) {
        pushToast(`Start set to current location: ${place.shortName}`, 'success');
      }
    },
    [pushToast]
  );

  // Auto-populate Start Point from user's current GPS location on a fresh trip
  useEffect(() => {
    if (autoLocatedRef.current) return;
    if (!trip.hasActiveTrip && !startPoint.trim()) {
      autoLocatedRef.current = true;
      fillStartFromCurrentLocation(true).catch(() => {});
    }
  }, [trip.hasActiveTrip, startPoint, fillStartFromCurrentLocation]);

  // Keep fields synced whenever a fresh trip reset occurs
  useEffect(() => {
    setStartPoint(trip.startPoint);
    setEndPoint(trip.endPoint);
    setTripName(trip.tripName);
    setTotalTravelers(trip.totalTravelers);
    setTotalVehicles(trip.totalVehicles);
    setSelectedTypes(trip.selectedVehicleTypes);
    setSetupError('');
    if (!trip.hasActiveTrip && !trip.startPoint && !trip.endPoint) {
      setLiveRoute(null);
      setStartPlaceHint(null);
      setEndPlaceHint(null);
    }
  }, [trip.tripId]);

  const [activeAutocomplete, setActiveAutocomplete] = useState<'start' | 'end' | null>(null);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [invitePayload, setInvitePayload] = useState<{ joinCode: string; inviteUrl: string }>({
    joinCode: trip.joinCode,
    inviteUrl: getInviteUrl(trip.joinCode || 'LIVE'),
  });

  // Live geocoding suggestions for Start Point
  useEffect(() => {
    if (activeAutocomplete !== 'start') return;
    const ctrl = new AbortController();
    const timer = window.setTimeout(() => {
      searchPlacesLive(startPoint, ctrl.signal).then(setStartSuggestions).catch(() => {});
    }, 280);
    return () => {
      window.clearTimeout(timer);
      ctrl.abort();
    };
  }, [startPoint, activeAutocomplete]);

  // Live geocoding suggestions for End Point
  useEffect(() => {
    if (activeAutocomplete !== 'end') return;
    const ctrl = new AbortController();
    const timer = window.setTimeout(() => {
      searchPlacesLive(endPoint, ctrl.signal).then(setEndSuggestions).catch(() => {});
    }, 280);
    return () => {
      window.clearTimeout(timer);
      ctrl.abort();
    };
  }, [endPoint, activeAutocomplete]);

  // Real-time road route calculation whenever Start or End changes!
  useEffect(() => {
    const s = startPoint.trim();
    const e = endPoint.trim();
    if (s.length < 2 || e.length < 2) {
      return;
    }
    if (s.toLowerCase() === e.toLowerCase()) {
      setSetupError('Start and End points cannot be the same city.');
      return;
    }
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setIsRouting(true);
      setSetupError('');
      const resolved = await resolveDynamicRoute(s, e, startPlaceHint, endPlaceHint);
      if (cancelled) return;
      setIsRouting(false);
      if (resolved) {
        setLiveRoute(resolved);
        updateLiveRoute(resolved);
      } else {
        setSetupError('Could not locate one of those places. Try picking from the dropdown suggestions.');
      }
    }, 420);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [startPoint, endPoint, startPlaceHint, endPlaceHint, updateLiveRoute]);

  const matchedRoute = useMemo<RouteTemplate>(() => liveRoute ?? route, [liveRoute, route]);

  const toggleVehicleType = (type: VehicleType) => {
    setSelectedTypes((prev) => {
      if (prev.includes(type)) {
        if (prev.length === 1) return prev; // keep at least one type
        return prev.filter((t) => t !== type);
      }
      return [...prev, type];
    });
  };

  const handleAdjustTravelers = (delta: number) => {
    setTotalTravelers((prev) => Math.max(totalVehicles, Math.min(30, prev + delta)));
  };

  const handleAdjustVehicles = (delta: number) => {
    setTotalVehicles((prev) => {
      const next = Math.max(1, Math.min(12, prev + delta));
      if (totalTravelers < next) setTotalTravelers(next);
      return next;
    });
  };

  const handleCreateTrip = async () => {
    if (!startPoint.trim() || !endPoint.trim()) {
      setSetupError('Please enter both a Start Point and an End Point (or tap a popular route above).');
      setStep(1);
      pushToast('Enter Start & End points to create your trip', 'warning');
      return;
    }
    setSetupError('');
    setIsRouting(true);
    const resolved =
      (await resolveDynamicRoute(startPoint, endPoint, startPlaceHint, endPlaceHint)) ?? matchedRoute;
    setIsRouting(false);
    setLiveRoute(resolved);
    const res = createTrip({
      tripName: tripName.trim() || `${resolved.startShort} → ${resolved.endShort}`,
      startPoint: resolved.startName,
      endPoint: resolved.endName,
      totalTravelers,
      totalVehicles,
      selectedVehicleTypes: selectedTypes,
      departureTime,
      resolvedRoute: resolved,
    });
    setInvitePayload(res);
    setInviteOpen(true);
  };

  const applyPreset = (routeId: string) => {
    const r = ROUTE_TEMPLATES.find((x) => x.id === routeId);
    if (!r) return;
    const first = r.coordinates[0];
    const last = r.coordinates[r.coordinates.length - 1];
    setStartPlaceHint({ name: r.startName, shortName: r.startShort, lat: first.lat, lng: first.lng });
    setEndPlaceHint({ name: r.endName, shortName: r.endShort, lat: last.lat, lng: last.lng });
    setStartPoint(r.startName);
    setEndPoint(r.endName);
    setTripName(`${r.startShort} → ${r.endShort} Pack Run`);
    setLiveRoute(r);
    updateLiveRoute(r);
    setActiveAutocomplete(null);
  };

  return (
    <div className="h-full flex flex-col rp-surface">
      {/* Header with progress indicator */}
      <header className="px-4 pt-safe pb-3 rp-card border-x-0 border-t-0 shrink-0">
        <div className="flex items-center justify-between gap-2 mb-3">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-orange-600 dark:text-orange-400">
              {userProfile ? `Hi ${userProfile.name} • ` : ''}Step {step} of 2
            </div>
            <h1 className="text-xl font-extrabold tracking-tight">Plan Your Convoy</h1>
          </div>
          {trip.hasActiveTrip && trip.joinCode ? (
            <button
              onClick={() => setInviteOpen(true)}
              className="min-h-[44px] px-3 rounded-xl rp-subtle border rp-border text-xs font-bold flex items-center gap-1.5 cursor-pointer hover:opacity-90"
              title="Show current trip invite QR"
            >
              <QrCode className="w-4 h-4 text-orange-500" />
              <span className="font-mono-num">{trip.joinCode}</span>
            </button>
          ) : (
            <button
              onClick={() => setJoinOpen(true)}
              className="min-h-[40px] px-3 rounded-xl bg-blue-500/12 text-blue-700 dark:text-blue-300 border border-blue-500/25 text-xs font-bold cursor-pointer hover:bg-blue-500/20 transition"
            >
              Join Code
            </button>
          )}
        </div>

        {/* Clean Progress Bar + Join Trip shortcut */}
        <div className="grid grid-cols-2 gap-2">
          <div className="h-2 rounded-full bg-orange-500 transition-all" />
          <div
            className={`h-2 rounded-full transition-all ${
              step === 2 ? 'bg-orange-500' : 'bg-slate-200 dark:bg-slate-700'
            }`}
          />
        </div>
        {trip.hasActiveTrip && (
          <div className="mt-2.5 flex items-center justify-end">
            <button
              onClick={() => setJoinOpen(true)}
              className="text-[11px] font-bold text-blue-600 dark:text-blue-400 underline cursor-pointer"
            >
              Have a friend&apos;s join code? Join their trip
            </button>
          </div>
        )}
      </header>

      {/* Scrollable Body */}
      <main className="flex-1 overflow-y-auto thin-scroll px-4 py-4 space-y-4 pb-28">
        {step === 1 ? (
          <>
            {/* Quick scenic route presets */}
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider rp-muted mb-2 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-orange-500" /> Popular Pack Routes
              </div>
              <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
                {ROUTE_TEMPLATES.map((r) => {
                  const active = matchedRoute.id === r.id;
                  return (
                    <button
                      key={r.id}
                      onClick={() => applyPreset(r.id)}
                      className={`shrink-0 min-h-[44px] px-3.5 rounded-2xl text-xs font-bold border transition cursor-pointer ${
                        active
                          ? 'bg-orange-500 text-white border-orange-500 shadow-sm'
                          : 'rp-card rp-secondary hover:border-orange-400'
                      }`}
                    >
                      {r.startShort} → {r.endShort}
                      <span className={`ml-1.5 font-mono-num ${active ? 'text-orange-100' : 'rp-muted'}`}>
                        {r.totalDistanceKm}k
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Start & End Point Autocomplete Fields */}
            <section className="rp-card rounded-3xl p-4 space-y-3 shadow-sm">
              <div className="relative">
                <div className="flex items-center justify-between gap-2 mb-1">
                  <label className="text-[11px] font-bold uppercase tracking-wider rp-muted">
                    Start Point
                  </label>
                  <button
                    type="button"
                    onClick={() => fillStartFromCurrentLocation(false)}
                    disabled={locatingStart}
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer disabled:opacity-60"
                  >
                    {locatingStart ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : (
                      <Crosshair className="w-3 h-3" />
                    )}
                    {locatingStart ? 'Locating…' : 'Use Current Location'}
                  </button>
                </div>
                <div className="relative">
                  <MapPin className="w-4.5 h-4.5 text-emerald-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={startPoint}
                    onFocus={() => {
                      setActiveAutocomplete('start');
                      setStartSuggestions(searchOfflineCities(startPoint, 6));
                    }}
                    onBlur={() => window.setTimeout(() => setActiveAutocomplete(null), 180)}
                    onChange={(e) => {
                      setStartPoint(e.target.value);
                      setStartPlaceHint(null);
                    }}
                    placeholder="Any city or town (e.g., Hyderabad)"
                    className="w-full min-h-[50px] pl-10 pr-4 rounded-2xl rp-subtle border rp-border text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-orange-500"
                  />
                </div>
                {activeAutocomplete === 'start' && (
                  <div className="mt-1.5 rounded-2xl rp-elevated shadow-xl border rp-border overflow-hidden">
                    {startSuggestions.map((place) => (
                      <button
                        type="button"
                        key={`${place.name}-${place.lat}`}
                        onMouseDown={(e) => {
                          e.preventDefault();
                          setStartPoint(place.name);
                          setStartPlaceHint(place);
                          setActiveAutocomplete(null);
                        }}
                        className="w-full min-h-[44px] px-3.5 text-left text-sm font-medium hover:bg-orange-500/10 flex items-center gap-2 border-b last:border-b-0 rp-border cursor-pointer"
                      >
                        <MapPin className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                        <span className="truncate">{place.name}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="relative">
                <label className="text-[11px] font-bold uppercase tracking-wider rp-muted mb-1 block">
                  End Point (Destination)
                </label>
                <div className="relative">
                  <Navigation className="w-4.5 h-4.5 text-orange-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={endPoint}
                    onFocus={() => {
                      setActiveAutocomplete('end');
                      setEndSuggestions(searchOfflineCities(endPoint, 6));
                    }}
                    onBlur={() => window.setTimeout(() => setActiveAutocomplete(null), 180)}
                    onChange={(e) => {
                      setEndPoint(e.target.value);
                      setEndPlaceHint(null);
                    }}
                    placeholder="Any destination (e.g., Goa, Ooty)"
                    className="w-full min-h-[50px] pl-10 pr-4 rounded-2xl rp-subtle border rp-border text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-orange-500"
                  />
                </div>
                {activeAutocomplete === 'end' && (
                  <div className="mt-1.5 rounded-2xl rp-elevated shadow-xl border rp-border overflow-hidden">
                    {endSuggestions.map((place) => (
                      <button
                        type="button"
                        key={`${place.name}-${place.lat}`}
                        onMouseDown={(e) => {
                          e.preventDefault();
                          setEndPoint(place.name);
                          setEndPlaceHint(place);
                          setActiveAutocomplete(null);
                        }}
                        className="w-full min-h-[44px] px-3.5 text-left text-sm font-medium hover:bg-orange-500/10 flex items-center gap-2 border-b last:border-b-0 rp-border cursor-pointer"
                      >
                        <Navigation className="w-3.5 h-3.5 text-orange-500 shrink-0" />
                        <span className="truncate">{place.name}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {setupError && (
                <div className="rounded-xl bg-red-500/12 border border-red-500/35 px-3 py-2 text-xs font-bold text-red-600 dark:text-red-400">
                  {setupError}
                </div>
              )}

              <div className="rounded-2xl bg-blue-500/8 dark:bg-blue-500/12 border border-blue-500/20 px-3 py-2.5 flex items-center justify-between text-xs gap-2">
                {isRouting ? (
                  <span className="font-semibold text-blue-700 dark:text-blue-300 flex items-center gap-1.5">
                    <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                    Calculating live road route on map...
                  </span>
                ) : liveRoute && startPoint.trim() && endPoint.trim() ? (
                  <>
                    <span className="font-semibold text-blue-700 dark:text-blue-300 truncate">
                      {liveRoute.startShort} → {liveRoute.endShort} • {liveRoute.highway}
                    </span>
                    <span className="font-mono-num font-bold text-blue-700 dark:text-blue-300 shrink-0">
                      {liveRoute.totalDistanceKm} km • {formatDuration(liveRoute.estimatedMinutes)}
                    </span>
                  </>
                ) : (
                  <span className="font-semibold text-blue-700 dark:text-blue-300 truncate">
                    Enter any Start &amp; End city to plot live road route
                  </span>
                )}
              </div>
            </section>

            {/* Compact Steppers for Total Travelers & Total Vehicles */}
            <section className="rp-card rounded-3xl p-4 space-y-3 shadow-sm">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-10 h-10 rounded-xl bg-blue-500/12 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                    <Users className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="text-sm font-bold">Total Travelers</div>
                    <div className="text-[11px] rp-muted">Used to filter stays & split costs</div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleAdjustTravelers(-1)}
                    className="w-12 h-12 rounded-2xl rp-subtle border rp-border flex items-center justify-center cursor-pointer active:scale-95 transition"
                    aria-label="Decrease travelers"
                  >
                    <Minus className="w-5 h-5" />
                  </button>
                  <span className="font-mono-num text-lg font-extrabold w-8 text-center">{totalTravelers}</span>
                  <button
                    onClick={() => handleAdjustTravelers(1)}
                    className="w-12 h-12 rounded-2xl bg-slate-900 dark:bg-orange-500 text-white flex items-center justify-center cursor-pointer active:scale-95 transition"
                    aria-label="Increase travelers"
                  >
                    <Plus className="w-5 h-5" />
                  </button>
                </div>
              </div>

              <div className="h-px rp-subtle" />

              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-10 h-10 rounded-xl bg-orange-500/12 text-orange-600 dark:text-orange-400 flex items-center justify-center">
                    <Navigation className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="text-sm font-bold">Total Vehicles</div>
                    <div className="text-[11px] rp-muted">Live pins tracked on shared map</div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleAdjustVehicles(-1)}
                    className="w-12 h-12 rounded-2xl rp-subtle border rp-border flex items-center justify-center cursor-pointer active:scale-95 transition"
                    aria-label="Decrease vehicles"
                  >
                    <Minus className="w-5 h-5" />
                  </button>
                  <span className="font-mono-num text-lg font-extrabold w-8 text-center">{totalVehicles}</span>
                  <button
                    onClick={() => handleAdjustVehicles(1)}
                    className="w-12 h-12 rounded-2xl bg-slate-900 dark:bg-orange-500 text-white flex items-center justify-center cursor-pointer active:scale-95 transition"
                    aria-label="Increase vehicles"
                  >
                    <Plus className="w-5 h-5" />
                  </button>
                </div>
              </div>
            </section>

            {/* Quick-select Chips for Vehicle Types */}
            <section className="rp-card rounded-3xl p-4 shadow-sm">
              <div className="text-[11px] font-bold uppercase tracking-wider rp-muted mb-2.5">
                Vehicle Types in Your Pack
              </div>
              <div className="grid grid-cols-3 gap-2.5">
                {(['bike', 'car', 'suv'] as VehicleType[]).map((type) => {
                  const active = selectedTypes.includes(type);
                  const meta = VEHICLE_META[type];
                  return (
                    <button
                      key={type}
                      onClick={() => toggleVehicleType(type)}
                      className={`min-h-[68px] rounded-2xl border-2 flex flex-col items-center justify-center gap-1 transition cursor-pointer active:scale-95 ${
                        active
                          ? 'border-orange-500 bg-orange-500/10 dark:bg-orange-500/18'
                          : 'rp-border rp-subtle opacity-75'
                      }`}
                    >
                      <div className={`${active ? meta.textColor : 'rp-muted'}`}>
                        <VehicleIcon type={type} className="w-6 h-6" />
                      </div>
                      <span className="text-xs font-bold">{meta.label}</span>
                    </button>
                  );
                })}
              </div>
            </section>
          </>
        ) : (
          /* Step 2: Review & Pack Preferences */
          <>
            <button
              onClick={() => setStep(1)}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-orange-600 dark:text-orange-400 cursor-pointer min-h-[36px]"
            >
              <ArrowLeft className="w-4 h-4" /> Back to Route & Vehicles
            </button>

            <section className="rp-card rounded-3xl p-4 space-y-3 shadow-sm">
              <div>
                <label className="text-[11px] font-bold uppercase tracking-wider rp-muted mb-1 block">
                  Trip Name
                </label>
                <input
                  type="text"
                  value={tripName}
                  onChange={(e) => setTripName(e.target.value)}
                  placeholder="e.g., Coorg Monsoon Pack Run"
                  className="w-full min-h-[50px] px-4 rounded-2xl rp-subtle border rp-border text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-orange-500"
                />
              </div>

              <div>
                <label className="text-[11px] font-bold uppercase tracking-wider rp-muted mb-1 block">
                  Departure Time
                </label>
                <div className="relative">
                  <CalendarClock className="w-4.5 h-4.5 text-orange-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="time"
                    value={departureTime}
                    onChange={(e) => setDepartureTime(e.target.value)}
                    className="w-full min-h-[50px] pl-10 pr-4 rounded-2xl rp-subtle border rp-border text-sm font-mono-num font-bold focus:outline-none focus:ring-2 focus:ring-orange-500"
                  />
                </div>
              </div>
            </section>

            {/* Offline map pre-cache toggle */}
            <section className="rp-card rounded-3xl p-4 shadow-sm flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-emerald-500/14 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                  <DownloadCloud className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-sm font-bold">Offline Dead-Zone Cache</div>
                  <div className="text-[11px] rp-muted">Store route polyline, pins & pit stops on device</div>
                </div>
              </div>
              <button
                onClick={() => setOfflineCache(!offlineCache)}
                className={`w-14 h-8 rounded-full transition-colors relative cursor-pointer shrink-0 ${
                  offlineCache ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-slate-700'
                }`}
                aria-label="Toggle offline cache"
              >
                <span
                  className={`block w-6 h-6 rounded-full bg-white shadow absolute top-1 transition-transform ${
                    offlineCache ? 'translate-x-7' : 'translate-x-1'
                  }`}
                />
              </button>
            </section>

            {/* Pack Summary Card */}
            <section className="rp-card rounded-3xl p-4 space-y-3 shadow-sm">
              <div className="text-[11px] font-bold uppercase tracking-wider rp-muted">Pack Blueprint</div>
              <div className="grid grid-cols-2 gap-2.5 text-sm">
                <div className="rp-subtle rounded-2xl p-3">
                  <div className="text-[10px] uppercase font-bold rp-muted">Route</div>
                  <div className="font-bold mt-0.5 truncate">
                    {matchedRoute.startShort} → {matchedRoute.endShort}
                  </div>
                </div>
                <div className="rp-subtle rounded-2xl p-3">
                  <div className="text-[10px] uppercase font-bold rp-muted">Est. Drive</div>
                  <div className="font-mono-num font-bold mt-0.5">{formatDuration(matchedRoute.estimatedMinutes)}</div>
                </div>
                <div className="rp-subtle rounded-2xl p-3">
                  <div className="text-[10px] uppercase font-bold rp-muted">Group Size</div>
                  <div className="font-mono-num font-bold mt-0.5">
                    {totalTravelers} travelers • {totalVehicles} vehicles
                  </div>
                </div>
                <div className="rp-subtle rounded-2xl p-3">
                  <div className="text-[10px] uppercase font-bold rp-muted">Types</div>
                  <div className="font-bold mt-0.5 capitalize">{selectedTypes.join(', ')}</div>
                </div>
              </div>
              <p className="text-[11px] rp-muted">
                Tip: Want to jump back to the live Bengaluru → Coorg sample pack with pre-logged expenses?
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => {
                    startFreshTrip();
                    setStep(1);
                  }}
                  className="min-h-[44px] w-full rounded-xl rp-subtle border rp-border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer hover:opacity-90"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> Start Fresh
                </button>
                <button
                  onClick={() => {
                    resetDemoTrip();
                    setActiveScreen('map');
                  }}
                  className="min-h-[44px] w-full rounded-xl bg-orange-500/12 text-orange-700 dark:text-orange-300 border border-orange-500/25 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer hover:opacity-90"
                >
                  <Sparkles className="w-3.5 h-3.5" /> Load Demo
                </button>
              </div>
            </section>
          </>
        )}
      </main>

      {/* Bottom Sticky CTA anchored in lower thumb zone */}
      <div className="shrink-0 px-4 py-3 rp-card border-x-0 border-b-0 shadow-[0_-6px_24px_rgba(15,23,42,0.08)]">
        {step === 1 ? (
          <div className="grid grid-cols-1 gap-2">
            <button
              onClick={handleCreateTrip}
              className="min-h-[54px] w-full rounded-2xl bg-orange-500 hover:bg-orange-600 text-white text-[15px] font-extrabold flex items-center justify-center gap-2 shadow-lg shadow-orange-500/25 cursor-pointer active:scale-[0.98] transition"
            >
              Create Trip &amp; Get Invite Link <ArrowRight className="w-5 h-5" />
            </button>
            <button
              onClick={() => setStep(2)}
              className="min-h-[40px] text-xs font-bold rp-secondary hover:text-orange-500 transition cursor-pointer"
            >
              Customize trip name, time &amp; offline cache (Step 2 of 2) →
            </button>
          </div>
        ) : (
          <button
            onClick={handleCreateTrip}
            className="min-h-[54px] w-full rounded-2xl bg-orange-500 hover:bg-orange-600 text-white text-[15px] font-extrabold flex items-center justify-center gap-2 shadow-lg shadow-orange-500/25 cursor-pointer active:scale-[0.98] transition"
          >
            Create Trip &amp; Get Invite Link <QrCode className="w-5 h-5" />
          </button>
        )}
      </div>

      <InviteModal
        open={inviteOpen}
        joinCode={invitePayload.joinCode}
        inviteUrl={invitePayload.inviteUrl}
        tripName={tripName || trip.tripName}
        routeLabel={`${matchedRoute.startShort} → ${matchedRoute.endShort}`}
        onClose={() => setInviteOpen(false)}
        onOpenMap={() => {
          setInviteOpen(false);
          setActiveScreen('map');
        }}
      />

      {/* Join Existing Trip with 6-Character Code Modal */}
      {joinOpen && (
        <div className="fixed inset-0 z-[920] bg-slate-950/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="animate-fade-up rp-card w-full max-w-[400px] rounded-t-[28px] sm:rounded-[28px] p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                  Join a Pack
                </div>
                <h2 className="text-lg font-extrabold leading-tight">Enter 6-Character Code</h2>
              </div>
              <button
                onClick={() => setJoinOpen(false)}
                className="w-10 h-10 rounded-full rp-subtle flex items-center justify-center cursor-pointer"
                aria-label="Close join modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <input
              type="text"
              maxLength={8}
              value={joinCodeInput}
              onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
              placeholder="e.g., RP7K4M"
              className="w-full min-h-[56px] px-4 rounded-2xl rp-subtle border rp-border font-mono-num text-2xl font-extrabold text-center tracking-[0.22em] focus:outline-none focus:ring-2 focus:ring-blue-500"
              autoFocus
            />

            <p className="text-[11px] rp-muted text-center leading-relaxed">
              {cloudSyncEnabled
                ? 'Cloud sync active — pulls your friend’s live route, crew & expenses.'
                : 'Tip: To join live trips across different phones, add VITE_SUPABASE_URL & VITE_SUPABASE_ANON_KEY in .env.'}
            </p>

            <button
              disabled={joining}
              onClick={async () => {
                setJoining(true);
                const ok = await joinTripByCode(joinCodeInput);
                setJoining(false);
                if (ok) {
                  setJoinOpen(false);
                  setJoinCodeInput('');
                }
              }}
              className="min-h-[52px] w-full rounded-2xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-extrabold cursor-pointer transition"
            >
              {joining ? 'Joining...' : 'Join Trip'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
