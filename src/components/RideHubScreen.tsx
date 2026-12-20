import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Compass,
  Copy,
  Crosshair,
  Globe,
  Loader2,
  Lock,
  MapPin,
  Navigation,
  Receipt,
  Share2,
  ShieldCheck,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import { getCurrentGpsFix } from '../services/nativeGps';
import { useSuite } from '../store/SuiteContext';
import { useTrip } from '../store/TripContext';
import type { RouteTemplate } from '../types';
import { formatDuration } from '../utils/geo';
import {
  type GeoPlace,
  resolveDynamicRoute,
  reverseGeocodeOptions,
  searchOfflineCities,
  searchPlacesLive,
} from '../utils/routing';
import { getInviteUrl } from '../utils/safe';
import { MemberAvatar } from './AvatarPickerModal';
import { LiveRideMapView } from './LiveRideMapView';

export const RideHubScreen: React.FC = () => {
  const {
    trip,
    route,
    userProfile,
    currentUser,
    createTrip,
    updateLiveRoute,
    joinTripByCode,
    setActiveScreen,
    pushToast,
  } = useTrip();

  const {
    phase,
    setPhase,
    motoCode,
    regenerateMotoCode,
    roomPrivacy,
    setRoomPrivacy,
    startGroupRide,
    endedSummary,
    returnHomeFromSummary,
    hostPublicRide,
    followersCount,
  } = useSuite();

  // Create Ride form state
  const [rideName, setRideName] = useState(trip.tripName || '');
  const [startPoint, setStartPoint] = useState(trip.startPoint || '');
  const [endPoint, setEndPoint] = useState(trip.endPoint || '');
  const [startHint, setStartHint] = useState<GeoPlace | null>(null);
  const [endHint, setEndHint] = useState<GeoPlace | null>(null);
  const [startOptions, setStartOptions] = useState<GeoPlace[]>(() => searchOfflineCities('', 5));
  const [endOptions, setEndOptions] = useState<GeoPlace[]>(() => searchOfflineCities('', 5));
  const [activeField, setActiveField] = useState<'start' | 'end' | null>(null);
  const [locating, setLocating] = useState(false);
  const [gpsAccuracy, setGpsAccuracy] = useState<number | null>(null);
  const [resolving, setResolving] = useState(false);
  const [resolvedRoute, setResolvedRoute] = useState<RouteTemplate | null>(trip.customRoute ?? null);
  const [copied, setCopied] = useState(false);
  const [formErr, setFormErr] = useState('');

  // Join Ride state
  const [joinInput, setJoinInput] = useState('');
  const [joining, setJoining] = useState(false);

  // Ended summary auto-return countdown
  const [countdown, setCountdown] = useState(10);

  useEffect(() => {
    if (phase !== 'ended') {
      setCountdown(10);
      return;
    }
    const id = window.setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          window.clearInterval(id);
          returnHomeFromSummary();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [phase, returnHomeFromSummary]);

  // Live place suggestions for Start Point
  useEffect(() => {
    if (phase !== 'create' || activeField !== 'start') return;
    const ctrl = new AbortController();
    const timer = window.setTimeout(() => {
      searchPlacesLive(startPoint, ctrl.signal).then(setStartOptions).catch(() => {});
    }, 260);
    return () => {
      window.clearTimeout(timer);
      ctrl.abort();
    };
  }, [phase, activeField, startPoint]);

  // Live place suggestions for End Point
  useEffect(() => {
    if (phase !== 'create' || activeField !== 'end') return;
    const ctrl = new AbortController();
    const timer = window.setTimeout(() => {
      searchPlacesLive(endPoint, ctrl.signal).then(setEndOptions).catch(() => {});
    }, 260);
    return () => {
      window.clearTimeout(timer);
      ctrl.abort();
    };
  }, [phase, activeField, endPoint]);

  // Live route calculation when Start & End are set
  useEffect(() => {
    if (phase !== 'create') return;
    const s = startPoint.trim();
    const e = endPoint.trim();
    if (s.length < 2 || e.length < 2 || s.toLowerCase() === e.toLowerCase()) return;
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setResolving(true);
      const r = await resolveDynamicRoute(s, e, startHint, endHint);
      if (cancelled) return;
      setResolving(false);
      if (r) {
        setResolvedRoute(r);
        updateLiveRoute(r);
      }
    }, 380);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [phase, startPoint, endPoint, startHint, endHint, updateLiveRoute]);

  const handleUseCurrentLocation = async () => {
    setLocating(true);
    setFormErr('');
    const fix = await getCurrentGpsFix();
    if (!fix) {
      setLocating(false);
      pushToast('Allow location permission to detect your exact starting point', 'warning');
      return;
    }
    setGpsAccuracy(fix.accuracyM ? Math.round(fix.accuracyM) : null);
    const options = await reverseGeocodeOptions(fix.latitude, fix.longitude);
    setLocating(false);
    setStartOptions(options);
    setActiveField('start');
    if (options[0]) {
      setStartPoint(options[0].name);
      setStartHint(options[0]);
      pushToast(`Pick exact start location (±${Math.round(fix.accuracyM ?? 20)}m)`, 'info');
    }
  };

  const copyInviteCode = () => {
    if (navigator.clipboard?.writeText) navigator.clipboard.writeText(motoCode).catch(() => {});
    setCopied(true);
    pushToast(`Copied invite code ${motoCode}`, 'success');
    window.setTimeout(() => setCopied(false), 1600);
  };

  const shareInviteLink = () => {
    const url = getInviteUrl(motoCode);
    const msg = `Join my RidePack group ride "${rideName || 'Group Ride'}"!\nInvite Code: ${motoCode}\n${url}`;
    if (navigator.share) {
      navigator.share({ title: 'Join RidePack Ride', text: msg, url }).catch(() => {});
    } else if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(msg).catch(() => {});
      pushToast('Invite link copied!', 'success');
    }
  };

  const handleCreateWaitingRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormErr('');
    if (!rideName.trim()) {
      setFormErr('Enter a Ride Name (e.g., Sunday Sunrise Run).');
      return;
    }
    if (!startPoint.trim()) {
      setFormErr('Select your Start Point or tap Use Current Location.');
      return;
    }

    let finalRoute = resolvedRoute;
    if (endPoint.trim()) {
      setResolving(true);
      finalRoute = (await resolveDynamicRoute(startPoint, endPoint, startHint, endHint)) ?? resolvedRoute;
      setResolving(false);
    }

    createTrip({
      tripName: rideName.trim(),
      startPoint: finalRoute?.startName || startPoint.trim(),
      endPoint: finalRoute?.endName || endPoint.trim() || 'Open Ride',
      totalTravelers: Math.max(1, trip.members.length),
      totalVehicles: Math.max(1, trip.vehicles.length),
      selectedVehicleTypes: [userProfile?.defaultVehicleType ?? 'bike'],
      departureTime: '',
      resolvedRoute: finalRoute,
      customJoinCode: motoCode,
    });

    if (roomPrivacy === 'public' && finalRoute) {
      const sPt = finalRoute.coordinates[0];
      hostPublicRide(
        rideName.trim(),
        finalRoute.startName,
        finalRoute.endName,
        sPt.lat,
        sPt.lng,
        finalRoute.totalDistanceKm,
        motoCode
      );
    }

    setPhase('waiting');
    pushToast(`Waiting room ready • Code ${motoCode}`, 'success');
  };

  const handleJoinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setJoining(true);
      const joinOk = await joinTripByCode(joinInput, { skipNavigate: true, fallbackCodes: [motoCode] });
    setJoining(false);
    if (joinOk) {
      setPhase('waiting');
    }
  };

  // LIVE RIDE PHASE
  if (phase === 'live') {
    return (
      <LiveRideMapView
        onChangeDest={() => {
          setPhase('create');
          setActiveField('end');
        }}
      />
    );
  }

  // RIDE ENDED SUMMARY PHASE
  if (phase === 'ended' && endedSummary) {
    return (
      <div className="h-full flex flex-col items-center justify-center p-5 rp-surface text-center">
        <div className="w-full max-w-[380px] rp-card rounded-[28px] p-6 space-y-4 shadow-2xl border-orange-500/30">
          <div className="w-16 h-16 rounded-3xl bg-gradient-to-br from-orange-500 to-amber-500 text-white flex items-center justify-center mx-auto shadow-lg">
            <Trophy className="w-8 h-8" />
          </div>
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-orange-500">Ride Complete</div>
            <h1 className="text-2xl font-extrabold mt-0.5">{endedSummary.rideName}</h1>
            <p className="text-xs rp-muted mt-1">Destination: {endedSummary.destination}</p>
          </div>
          <div className="grid grid-cols-3 gap-2 pt-1">
            <div className="rp-subtle rounded-2xl p-3">
              <div className="text-[10px] font-bold uppercase rp-muted">Duration</div>
              <div className="font-mono-num text-sm font-extrabold mt-0.5">{endedSummary.durationLabel}</div>
            </div>
            <div className="rp-subtle rounded-2xl p-3">
              <div className="text-[10px] font-bold uppercase rp-muted">Distance</div>
              <div className="font-mono-num text-sm font-extrabold mt-0.5">{endedSummary.distanceKm} km</div>
            </div>
            <div className="rp-subtle rounded-2xl p-3">
              <div className="text-[10px] font-bold uppercase rp-muted">Top Speed</div>
              <div className="font-mono-num text-sm font-extrabold text-orange-400 mt-0.5">
                {endedSummary.topSpeedKmh} <span className="text-[10px] font-bold">km/h</span>
              </div>
            </div>
          </div>
          <button
            onClick={returnHomeFromSummary}
            className="min-h-[52px] w-full rounded-2xl bg-orange-500 hover:bg-orange-600 text-white text-sm font-extrabold cursor-pointer transition"
          >
            Back to Home ({countdown}s)
          </button>
        </div>
      </div>
    );
  }

  // WAITING ROOM PHASE
  if (phase === 'waiting') {
    return (
      <div className="h-full flex flex-col rp-surface">
        <header className="px-4 pt-safe pb-3 rp-card border-x-0 border-t-0 shrink-0 flex items-center justify-between gap-2">
          <button onClick={() => setPhase('hub')} className="w-10 h-10 rounded-xl rp-subtle flex items-center justify-center cursor-pointer">
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="text-center min-w-0">
            <div className="text-[10px] font-bold uppercase tracking-wider text-orange-500">Waiting Room</div>
            <h1 className="text-base font-extrabold truncate">{rideName || trip.tripName || 'Group Ride'}</h1>
          </div>
          <span className="px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-400 text-[11px] font-extrabold font-mono-num">
            {trip.members.length}/50
          </span>
        </header>

        <main className="flex-1 overflow-y-auto thin-scroll px-4 py-4 space-y-4">
          {/* Invite Code Card */}
          <section className="rounded-3xl bg-gradient-to-br from-slate-900 to-slate-800 border border-orange-500/35 p-5 text-center text-white shadow-xl">
            <div className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-white/10 mb-2">
              {roomPrivacy === 'private' ? <Lock className="w-3 h-3 text-orange-400" /> : <Globe className="w-3 h-3 text-emerald-400" />}
              {roomPrivacy === 'private' ? 'Private Room • Approval Required' : 'Public Room • Listed on Discover'}
            </div>
            <div className="text-[11px] text-slate-400">Share this invite code</div>
            <div className="font-mono-num text-[34px] font-extrabold tracking-[0.14em] text-orange-400 mt-1">
              {motoCode}
            </div>
            <div className="text-xs text-slate-300 mt-1">
              Leader: <strong>{userProfile?.name || currentUser.name}</strong>
            </div>
            <div className="grid grid-cols-2 gap-2 mt-4">
              <button onClick={copyInviteCode} className="min-h-[44px] rounded-xl bg-white/12 hover:bg-white/20 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer">
                {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                {copied ? 'Copied' : 'Copy Code'}
              </button>
              <button onClick={shareInviteLink} className="min-h-[44px] rounded-xl bg-orange-500 hover:bg-orange-600 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer">
                <Share2 className="w-4 h-4" /> Share Link
              </button>
            </div>
          </section>

          {/* Route preview */}
          <section className="rp-card rounded-2xl p-3.5 flex items-center justify-between gap-2 text-xs">
            <div className="min-w-0">
              <div className="text-[10px] font-bold uppercase rp-muted">Route</div>
              <div className="font-bold truncate mt-0.5">{route.startShort} → {route.endShort}</div>
            </div>
            <span className="font-mono-num font-bold text-orange-400 shrink-0">
              {route.totalDistanceKm} km • {formatDuration(route.estimatedMinutes)}
            </span>
          </section>

          {/* Online Riders */}
          <section className="rp-card rounded-3xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-extrabold uppercase tracking-wider rp-muted">
                Riders Online ({trip.members.length}/50)
              </h2>
              <button
                onClick={() => pushToast(`Invited ${followersCount} followers!`, 'success')}
                className="text-xs font-bold text-orange-400 cursor-pointer hover:underline"
              >
                + Invite Followers
              </button>
            </div>
            <div className="space-y-2">
              {trip.members.map((m) => (
                <div key={m.id} className="flex items-center justify-between gap-2 rp-subtle rounded-2xl px-3 py-2.5">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="relative">
                      <MemberAvatar member={m} sizeClass="w-9 h-9" />
                      <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 border-2 border-[#090e17] absolute -bottom-0.5 -right-0.5" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-bold truncate">{m.name}</div>
                      <div className="text-[10px] rp-muted uppercase font-bold">{m.role} • Online</div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </main>

        <div className="shrink-0 px-4 py-3 rp-card border-x-0 border-b-0">
          <button
            onClick={startGroupRide}
            className="min-h-[54px] w-full rounded-2xl bg-gradient-to-r from-orange-500 to-amber-500 text-white text-[15px] font-extrabold flex items-center justify-center gap-2 shadow-lg shadow-orange-500/30 cursor-pointer active:scale-[0.98] transition"
          >
            <Navigation className="w-5 h-5" /> Start Ride for Everyone
          </button>
        </div>
      </div>
    );
  }

  // JOIN RIDE PHASE
  if (phase === 'join') {
    return (
      <div className="h-full flex flex-col rp-surface">
        <header className="px-4 pt-safe pb-3 rp-card border-x-0 border-t-0 shrink-0 flex items-center gap-2">
          <button onClick={() => setPhase('hub')} className="w-10 h-10 rounded-xl rp-subtle flex items-center justify-center cursor-pointer">
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-orange-500">Join Convoy</div>
            <h1 className="text-lg font-extrabold leading-tight">Enter Invite Code</h1>
          </div>
        </header>

        <form onSubmit={handleJoinSubmit} className="flex-1 flex flex-col p-4 justify-between">
          <div className="space-y-4">
            <section className="rp-card rounded-3xl p-5 space-y-3">
              <label className="text-[11px] font-bold uppercase tracking-wider rp-muted block">
                8-Character Invite Code
              </label>
              <input
                type="text"
                maxLength={10}
                value={joinInput}
                onChange={(e) => setJoinInput(e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, ''))}
                placeholder="MOTO-XXXX"
                className="w-full min-h-[58px] px-4 rounded-2xl rp-subtle border rp-border font-mono-num text-2xl font-extrabold text-center tracking-[0.14em] focus:outline-none focus:ring-2 focus:ring-orange-500"
                autoFocus
              />
            </section>

            <div className="rounded-2xl bg-emerald-500/10 border border-emerald-500/25 p-3.5 flex items-start gap-2.5 text-xs">
              <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
              <p className="rp-secondary leading-relaxed">
                <strong>Privacy Guarantee:</strong> Your live GPS location is only shared with riders inside the same ride group and stops automatically when the ride ends.
              </p>
            </div>
          </div>

          <button
            type="submit"
            disabled={joining}
            className="min-h-[54px] w-full rounded-2xl bg-orange-500 hover:bg-orange-600 text-white text-[15px] font-extrabold cursor-pointer disabled:opacity-60"
          >
            {joining ? 'Joining…' : 'Join Ride Waiting Room'}
          </button>
        </form>
      </div>
    );
  }

  // CREATE NEW RIDE PHASE
  if (phase === 'create') {
    return (
      <div className="h-full flex flex-col rp-surface">
        <header className="px-4 pt-safe pb-3 rp-card border-x-0 border-t-0 shrink-0 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <button onClick={() => setPhase('hub')} className="w-10 h-10 rounded-xl rp-subtle flex items-center justify-center cursor-pointer">
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-orange-500">Host Flow</div>
              <h1 className="text-lg font-extrabold leading-tight">Create New Ride</h1>
            </div>
          </div>
          <button
            type="button"
            onClick={regenerateMotoCode}
            className="text-[11px] font-mono-num font-bold text-orange-400 px-2.5 py-1.5 rounded-xl bg-orange-500/12 border border-orange-500/30 cursor-pointer"
            title="Generate new invite code"
          >
            {motoCode}
          </button>
        </header>

        <form onSubmit={handleCreateWaitingRoom} className="flex-1 flex flex-col min-h-0">
          <div className="flex-1 overflow-y-auto thin-scroll px-4 py-4 space-y-3.5">
            {/* Invite Code Strip */}
            <section className="rp-card rounded-2xl p-3 flex items-center justify-between gap-2">
              <div>
                <div className="text-[10px] font-bold uppercase rp-muted">Auto Invite Code</div>
                <div className="font-mono-num text-lg font-extrabold text-orange-400 tracking-wider">{motoCode}</div>
              </div>
              <div className="flex items-center gap-1.5">
                <button type="button" onClick={copyInviteCode} className="h-10 px-3 rounded-xl rp-subtle border rp-border text-xs font-bold flex items-center gap-1 cursor-pointer">
                  <Copy className="w-3.5 h-3.5" /> Copy
                </button>
                <button type="button" onClick={shareInviteLink} className="h-10 px-3 rounded-xl bg-orange-500/15 border border-orange-500/35 text-orange-400 text-xs font-bold flex items-center gap-1 cursor-pointer">
                  <Share2 className="w-3.5 h-3.5" /> Share
                </button>
              </div>
            </section>

            {/* Ride Name & Privacy */}
            <section className="rp-card rounded-3xl p-4 space-y-3">
              <div>
                <label className="text-[11px] font-bold uppercase tracking-wider rp-muted mb-1 block">Ride Name *</label>
                <input
                  type="text"
                  value={rideName}
                  onChange={(e) => setRideName(e.target.value)}
                  placeholder="e.g., Sunday Sunrise Run"
                  className="w-full min-h-[48px] px-3.5 rounded-2xl rp-subtle border rp-border text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-orange-500"
                />
              </div>

              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider rp-muted mb-1.5">Room Privacy</div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setRoomPrivacy('private')}
                    className={`min-h-[54px] rounded-2xl border p-2.5 text-left transition cursor-pointer ${
                      roomPrivacy === 'private'
                        ? 'border-orange-500 bg-orange-500/12'
                        : 'rp-border rp-subtle'
                    }`}
                  >
                    <div className="text-xs font-extrabold flex items-center gap-1.5">
                      <Lock className="w-3.5 h-3.5 text-orange-400" /> Private
                    </div>
                    <div className="text-[10px] rp-muted mt-0.5">Code required • Approve mid-ride</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setRoomPrivacy('public')}
                    className={`min-h-[54px] rounded-2xl border p-2.5 text-left transition cursor-pointer ${
                      roomPrivacy === 'public'
                        ? 'border-orange-500 bg-orange-500/12'
                        : 'rp-border rp-subtle'
                    }`}
                  >
                    <div className="text-xs font-extrabold flex items-center gap-1.5">
                      <Globe className="w-3.5 h-3.5 text-emerald-400" /> Public
                    </div>
                    <div className="text-[10px] rp-muted mt-0.5">Visible on Discover map</div>
                  </button>
                </div>
              </div>
            </section>

            {/* Start Point (with exact location picker!) & Optional Destination */}
            <section className="rp-card rounded-3xl p-4 space-y-3">
              <div className="relative">
                <div className="flex items-center justify-between gap-2 mb-1">
                  <label className="text-[11px] font-bold uppercase tracking-wider rp-muted">Start Point *</label>
                  <button
                    type="button"
                    onClick={handleUseCurrentLocation}
                    disabled={locating}
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-400 cursor-pointer"
                  >
                    {locating ? <Loader2 className="w-3 h-3 animate-spin" /> : <Crosshair className="w-3 h-3" />}
                    {locating ? 'Detecting…' : 'Use Current Location'}
                  </button>
                </div>
                <div className="relative">
                  <MapPin className="w-4 h-4 text-emerald-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={startPoint}
                    onFocus={() => setActiveField('start')}
                    onBlur={() => window.setTimeout(() => setActiveField(null), 200)}
                    onChange={(e) => {
                      setStartPoint(e.target.value);
                      setStartHint(null);
                    }}
                    placeholder="Select exact starting location"
                    className="w-full min-h-[48px] pl-10 pr-10 rounded-2xl rp-subtle border rp-border text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-orange-500"
                  />
                  {startPoint && (
                    <button
                      type="button"
                      onClick={() => {
                        setStartPoint('');
                        setStartHint(null);
                        setActiveField('start');
                      }}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded-full rp-muted hover:text-white cursor-pointer"
                      aria-label="Clear start point"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>
                {activeField === 'start' && (
                  <div className="mt-1.5 rounded-2xl rp-elevated border rp-border overflow-hidden shadow-xl">
                    {gpsAccuracy !== null && (
                      <div className="px-3 py-1.5 bg-emerald-500/10 text-[10px] font-bold text-emerald-400">
                        Select exact start location (GPS ±{gpsAccuracy}m):
                      </div>
                    )}
                    {startOptions.map((place, idx) => (
                      <button
                        type="button"
                        key={`${place.name}-${idx}`}
                        onPointerDown={(e) => {
                          e.preventDefault();
                          setStartPoint(place.name);
                          setStartHint(place);
                          setActiveField(null);
                        }}
                        className="w-full min-h-[44px] px-3.5 text-left text-xs font-semibold hover:bg-orange-500/15 flex items-center gap-2 border-b last:border-b-0 rp-border cursor-pointer"
                      >
                        <MapPin className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        <span className="truncate">{place.name}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="relative">
                <label className="text-[11px] font-bold uppercase tracking-wider rp-muted mb-1 block">
                  Destination (Optional • enables turn-by-turn)
                </label>
                <div className="relative">
                  <Navigation className="w-4 h-4 text-orange-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={endPoint}
                    onFocus={() => setActiveField('end')}
                    onBlur={() => window.setTimeout(() => setActiveField(null), 200)}
                    onChange={(e) => {
                      setEndPoint(e.target.value);
                      setEndHint(null);
                    }}
                    placeholder="e.g., Kallakurichi, Ooty, Lonavala"
                    className="w-full min-h-[48px] pl-10 pr-10 rounded-2xl rp-subtle border rp-border text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-orange-500"
                  />
                  {endPoint && (
                    <button
                      type="button"
                      onClick={() => {
                        setEndPoint('');
                        setEndHint(null);
                        setActiveField('end');
                      }}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded-full rp-muted hover:text-white cursor-pointer"
                      aria-label="Clear destination"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>
                {activeField === 'end' && (
                  <div className="mt-1.5 rounded-2xl rp-elevated border rp-border overflow-hidden shadow-xl">
                    {endOptions.map((place, idx) => (
                      <button
                        type="button"
                        key={`${place.name}-${idx}`}
                        onPointerDown={(e) => {
                          e.preventDefault();
                          setEndPoint(place.name);
                          setEndHint(place);
                          setActiveField(null);
                        }}
                        className="w-full min-h-[44px] px-3.5 text-left text-xs font-semibold hover:bg-orange-500/15 flex items-center gap-2 border-b last:border-b-0 rp-border cursor-pointer"
                      >
                        <Navigation className="w-3.5 h-3.5 text-orange-400 shrink-0" />
                        <span className="truncate">{place.name}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {(resolving || resolvedRoute) && endPoint.trim() && (
                <div className="rounded-xl bg-orange-500/10 border border-orange-500/25 px-3 py-2 text-xs flex items-center justify-between gap-2">
                  {resolving ? (
                    <span className="flex items-center gap-1.5 text-orange-300 font-semibold">
                      <Loader2 className="w-3.5 h-3.5 animate-spin" /> Calculating live road route…
                    </span>
                  ) : resolvedRoute ? (
                    <>
                      <span className="truncate font-semibold text-orange-300">
                        {resolvedRoute.startShort} → {resolvedRoute.endShort}
                      </span>
                      <span className="font-mono-num font-bold text-orange-300 shrink-0">
                        {resolvedRoute.totalDistanceKm} km • {formatDuration(resolvedRoute.estimatedMinutes)}
                      </span>
                    </>
                  ) : null}
                </div>
              )}
            </section>

            {formErr && (
              <div className="rounded-xl bg-red-500/15 border border-red-500/35 px-3 py-2 text-xs font-bold text-red-400">
                {formErr}
              </div>
            )}
          </div>

          <div className="shrink-0 px-4 py-3 rp-card border-x-0 border-b-0">
            <button
              type="submit"
              className="min-h-[54px] w-full rounded-2xl bg-orange-500 hover:bg-orange-600 text-white text-[15px] font-extrabold flex items-center justify-center gap-2 shadow-lg shadow-orange-500/25 cursor-pointer"
            >
              Create &amp; Open Waiting Room <ArrowRight className="w-5 h-5" />
            </button>
          </div>
        </form>
      </div>
    );
  }

  // DEFAULT HUB PHASE
  return (
    <div className="h-full flex flex-col rp-surface overflow-y-auto thin-scroll">
      <header className="px-4 pt-safe pb-4 bg-gradient-to-br from-[#141c2c] via-[#0f172a] to-orange-950/70 text-white border-b border-slate-800">
        <div className="flex items-center justify-between gap-2">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-orange-400">
              RidePack Convoy
            </div>
            <h1 className="text-2xl font-extrabold tracking-tight text-white">Group Ride Hub</h1>
          </div>
          <MemberAvatar
            member={{
              name: userProfile?.name || currentUser.name,
              avatarInitials: currentUser.avatarInitials,
              avatarColor: '#f97316',
              avatarPhoto: userProfile?.avatarPhoto,
              avatarEmoji: userProfile?.avatarEmoji,
            }}
            sizeClass="w-11 h-11"
            onClick={() => setActiveScreen('profile')}
          />
        </div>
        <p className="text-xs text-slate-300 mt-1.5">
          Create a convoy room, share your <span className="font-mono-num text-orange-400 font-bold">MOTO-XXXX</span> code, and ride together live.
        </p>
      </header>

      <main className="p-4 space-y-3.5 pb-8">
        {/* Primary Actions: Create & Join */}
        <button
          onClick={() => {
            regenerateMotoCode();
            setPhase('create');
          }}
          className="w-full rounded-3xl bg-gradient-to-r from-orange-500 to-amber-500 text-white p-5 text-left shadow-xl shadow-orange-500/20 flex items-center justify-between gap-3 cursor-pointer active:scale-[0.98] transition"
        >
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-orange-100">Lead the Pack</div>
            <div className="text-xl font-extrabold mt-0.5">Create New Ride</div>
            <div className="text-xs text-orange-50/90 mt-1">Auto code • Private/Public • Waiting room</div>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-black/20 flex items-center justify-center shrink-0">
            <Navigation className="w-6 h-6" />
          </div>
        </button>

        <div className="grid grid-cols-2 gap-2.5">
          <button
            onClick={() => setPhase('join')}
            className="rp-card rounded-3xl p-4 text-left hover:border-orange-500/50 transition cursor-pointer"
          >
            <div className="w-10 h-10 rounded-xl bg-blue-500/15 text-blue-400 flex items-center justify-center mb-2.5">
              <Users className="w-5 h-5" />
            </div>
            <div className="text-sm font-extrabold">Join Ride</div>
            <div className="text-[11px] rp-muted mt-0.5">Enter 8-char code</div>
          </button>

          <button
            onClick={() => setActiveScreen('discover')}
            className="rp-card rounded-3xl p-4 text-left hover:border-orange-500/50 transition cursor-pointer"
          >
            <div className="w-10 h-10 rounded-xl bg-emerald-500/15 text-emerald-400 flex items-center justify-center mb-2.5">
              <Compass className="w-5 h-5" />
            </div>
            <div className="text-sm font-extrabold">Discover</div>
            <div className="text-[11px] rp-muted mt-0.5">Nearby public rides</div>
          </button>
        </div>

        {/* Resume active trip if present */}
        {trip.hasActiveTrip && (
          <section className="rp-card rounded-3xl p-4 border-orange-500/35 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400">Active Ride Ready</span>
              <span className="font-mono-num text-[11px] font-bold text-orange-400">{motoCode}</span>
            </div>
            <div className="text-base font-extrabold truncate">
              {!trip.tripName || trip.tripName.includes('→')
                ? `${route.startShort} → ${route.endShort}`
                : trip.tripName}
            </div>
            <div className="text-xs rp-muted font-mono-num">
              {route.startShort} → {route.endShort} • {route.totalDistanceKm} km • {trip.members.length} riders
            </div>
            <div className="grid grid-cols-2 gap-2 pt-1">
              <button onClick={() => setPhase('waiting')} className="min-h-[44px] rounded-xl rp-subtle border rp-border text-xs font-bold cursor-pointer">
                Waiting Room
              </button>
              <button onClick={startGroupRide} className="min-h-[44px] rounded-xl bg-orange-500 text-white text-xs font-extrabold cursor-pointer">
                Open Live Map
              </button>
            </div>
          </section>
        )}

        {/* Quick Tools (Pit Stops, Expenses, Crew) */}
        <div>
          <div className="text-[11px] font-bold uppercase tracking-wider rp-muted mb-2">Trip Toolkit</div>
          <div className="grid grid-cols-3 gap-2">
            <button onClick={() => setActiveScreen('stops')} className="rp-card rounded-2xl p-3 flex flex-col items-center gap-1.5 text-xs font-bold cursor-pointer hover:border-orange-500/40">
              <MapPin className="w-5 h-5 text-emerald-400" /> Pit Stops
            </button>
            <button onClick={() => setActiveScreen('expenses')} className="rp-card rounded-2xl p-3 flex flex-col items-center gap-1.5 text-xs font-bold cursor-pointer hover:border-orange-500/40">
              <Receipt className="w-5 h-5 text-amber-400" /> Expenses
            </button>
            <button onClick={() => setActiveScreen('crew')} className="rp-card rounded-2xl p-3 flex flex-col items-center gap-1.5 text-xs font-bold cursor-pointer hover:border-orange-500/40">
              <Users className="w-5 h-5 text-sky-400" /> Crew
            </button>
          </div>
        </div>
      </main>
    </div>
  );
};
