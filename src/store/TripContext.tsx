import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { createFreshTripState, createInitialTripState } from '../data/initialData';
import { findMatchingRoute, ROUTE_TEMPLATES } from '../data/routes';
import type {
  ChatMessage,
  Expense,
  ExpenseCategory,
  Member,
  RouteTemplate,
  ScreenId,
  SheetSnap,
  SplitType,
  ThemeMode,
  ToastItem,
  TripState,
  UserProfile,
  Vehicle,
  VehicleStatus,
  VehicleType,
} from '../types';
import { generateJoinCode, haversineKm, isSunsetHours } from '../utils/geo';
import { computeGpsSpeedKmh, getCurrentTimeHHMM, smoothSpeedKmh, type GpsFix } from '../utils/clockAndSpeed';
import { startLiveGpsWatch } from '../services/nativeGps';
import { fetchRealRouteStops } from '../utils/routing';
import { formatTelUri, getInviteUrl } from '../utils/safe';
import { isCloudSyncConfigured, pullTripFromCloud, pushTripToCloud } from '../services/supabase';

const STORAGE_KEY = 'ridepack_state_v2';
const USER_KEY = 'ridepack_user_v2';
const THEME_KEY = 'ridepack_theme_v2';

interface NewExpenseInput {
  title: string;
  amount: number;
  category: ExpenseCategory;
  paidById: string;
  splitType: SplitType;
  splits: { memberId: string; amount: number }[];
  vehicleIds?: string[];
  note?: string;
  receiptPhoto?: string;
}

interface NewTripInput {
  tripName: string;
  startPoint: string;
  endPoint: string;
  totalTravelers: number;
  totalVehicles: number;
  selectedVehicleTypes: VehicleType[];
  departureTime: string;
  resolvedRoute?: RouteTemplate | null;
  customJoinCode?: string;
}

interface TripContextValue {
  userProfile: UserProfile | null;
  signIn: (profile: UserProfile) => void;
  signOut: () => void;
  startFreshTrip: () => void;
  updateLiveRoute: (nextRoute: RouteTemplate) => void;
  updateMemberAvatar: (memberId: string, update: { avatarPhoto?: string; avatarEmoji?: string }) => void;
  trip: TripState;
  route: RouteTemplate;
  currentUser: Member;
  activeScreen: ScreenId;
  setActiveScreen: (s: ScreenId) => void;
  sheetSnap: SheetSnap;
  setSheetSnap: (snap: SheetSnap) => void;
  themeMode: ThemeMode;
  setThemeMode: (mode: ThemeMode) => void;
  isDark: boolean;
  toggleDarkMode: () => void;
  isOffline: boolean;
  setIsOffline: (offline: boolean) => void;
  pendingSyncCount: number;
  isSimulating: boolean;
  setIsSimulating: (sim: boolean) => void;
  useLiveGps: boolean;
  setUseLiveGps: (live: boolean) => void;
  gpsStatus: 'acquiring' | 'locked' | 'unavailable' | 'off';
  gpsAccuracyM: number | null;
  cloudSyncEnabled: boolean;
  focusedVehicleId: string | null;
  focusVehicleOnMap: (vehicleId: string | null) => void;
  dismissedAlertIds: string[];
  dismissAlert: (vehicleId: string) => void;
  setGroupStop: (stopId: string | null) => void;
  addExpense: (input: NewExpenseInput) => void;
  updateExpense: (expenseId: string, input: NewExpenseInput) => void;
  deleteExpense: (expenseId: string) => void;
  toggleSettlementPaid: (fromId: string, toId: string, amount: number) => void;
  sendMessage: (text: string, type?: ChatMessage['type'], pingIcon?: ChatMessage['pingIcon']) => void;
  toggleVehicleStatus: (vehicleId: string, status?: VehicleStatus, reason?: string) => void;
  addMemberToVehicle: (name: string, phone: string, vehicleId: string, role?: Member['role']) => void;
  updateMemberDetails: (memberId: string, updates: Partial<Pick<Member, 'name' | 'phone' | 'role' | 'batteryPct'>>) => void;
  removeMember: (memberId: string) => void;
  reassignMemberVehicle: (memberId: string, vehicleId: string) => void;
  addVehicle: (name: string, plate: string, type: VehicleType) => void;
  updateVehicleDetails: (vehicleId: string, updates: Partial<Pick<Vehicle, 'name' | 'shortLabel' | 'plate' | 'type' | 'fuelPct'>>) => void;
  joinTripByCode: (code: string, opts?: { skipNavigate?: boolean; fallbackCodes?: string[] }) => Promise<boolean>;
  unreadMessagesCount: number;
  markMessagesRead: () => void;
  createTrip: (input: NewTripInput) => { joinCode: string; inviteUrl: string };
  resetDemoTrip: () => void;
  toasts: ToastItem[];
  pushToast: (message: string, tone?: ToastItem['tone']) => void;
  dismissToast: (id: string) => void;
  triggerCall: (member: Member) => void;
  shareLocation: (member: Member) => void;
}

const TripContext = createContext<TripContextValue | null>(null);

function loadStoredUser(): UserProfile | null {
  try {
    const raw = localStorage.getItem(USER_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as UserProfile;
      const validAuth =
        parsed?.verified === true &&
        ((parsed.authMethod === 'gmail' && Boolean(parsed.email?.trim())) ||
          (parsed.authMethod === 'phone' && Boolean(parsed.phone?.trim())));
      if (parsed && parsed.name?.trim() && validAuth) {
        return parsed;
      }
    }
  } catch {
    // ignore corrupted storage
  }
  return null;
}

function loadStoredTrip(profile: UserProfile | null): TripState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as TripState;
      if (parsed && parsed.vehicles?.length && parsed.members?.length) {
        // Start with honest 0 km/h real speed instead of stale dummy speeds
        return {
          ...parsed,
          vehicles: parsed.vehicles.map((v) => ({ ...v, speedKmh: 0 })),
        };
      }
    }
  } catch {
    // ignore corrupted storage
  }
  return createFreshTripState(profile);
}

function loadStoredTheme(): ThemeMode {
  try {
    const raw = localStorage.getItem(THEME_KEY);
    if (raw === 'light' || raw === 'dark' || raw === 'auto') return raw;
  } catch {
    // ignore
  }
  return 'dark';
}

const AVATAR_COLORS = ['#2563eb', '#f97316', '#0d9488', '#8b5cf6', '#ec4899', '#ea580c', '#3b82f6', '#14b8a6'];

const VEHICLE_PRESETS: Record<VehicleType, string[]> = {
  bike: ['Himalayan', 'Duke 390', 'Classic 350', 'Interceptor', 'CB350', 'Dominar 400'],
  car: ['Swift', 'i20', 'Virtus', 'Slavia', 'City', 'Baleno'],
  suv: ['Thar', 'XUV700', 'Fortuner', 'Jimny', 'Scorpio-N', 'Creta'],
};

export const TripProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [userProfile, setUserProfile] = useState<UserProfile | null>(loadStoredUser);
  const [trip, setTrip] = useState<TripState>(() => loadStoredTrip(loadStoredUser()));
  const [activeScreen, setActiveScreen] = useState<ScreenId>('ride');
  const [readMessagesCount, setReadMessagesCount] = useState<number>(() => {
    try {
      const saved = Number(localStorage.getItem('ridepack_read_msgs_v1'));
      return Number.isFinite(saved) && saved >= 0 ? saved : 0;
    } catch {
      return 0;
    }
  });
  const [sheetSnap, setSheetSnap] = useState<SheetSnap>('half');
  const [themeMode, setThemeMode] = useState<ThemeMode>(loadStoredTheme);
  const [sunsetTick, setSunsetTick] = useState(0);
  const [isOffline, setIsOfflineRaw] = useState(() =>
    typeof navigator !== 'undefined' && typeof navigator.onLine === 'boolean' ? !navigator.onLine : false
  );
  // Default to REAL device GPS speed tracking (0 km/h when stationary, zero dummy 70+ km/h!)
  const [isSimulating, setIsSimulating] = useState(false);
  const [useLiveGps, setUseLiveGps] = useState(true);
  const [gpsStatus, setGpsStatus] = useState<'acquiring' | 'locked' | 'unavailable' | 'off'>('acquiring');
  const [gpsAccuracyM, setGpsAccuracyM] = useState<number | null>(null);
  const prevGpsFixRef = useRef<GpsFix | null>(null);
  const speedHistoryRef = useRef<number[]>([]);
  const hasMovedRef = useRef(false);
  const stoppedSinceRef = useRef<number | null>(null);
  const quotaWarnedRef = useRef(false);
  const cloudSyncEnabled = isCloudSyncConfigured();
  const [focusedVehicleId, setFocusedVehicleId] = useState<string | null>(null);
  const [dismissedAlertIds, setDismissedAlertIds] = useState<string[]>([]);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const toastTimerRefs = useRef<Record<string, number>>({});

  // Periodically re-check sunset hours every 5 minutes for Auto Sunset mode
  useEffect(() => {
    const id = window.setInterval(() => setSunsetTick((t) => t + 1), 5 * 60_000);
    return () => window.clearInterval(id);
  }, []);

  const isDark = useMemo(() => {
    if (themeMode === 'dark') return true;
    if (themeMode === 'light') return false;
    void sunsetTick;
    return isSunsetHours();
  }, [themeMode, sunsetTick]);

  // Apply dark class to <html>
  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem(THEME_KEY, themeMode);
    } catch {
      // ignore
    }
  }, [isDark, themeMode]);

  // Persist user profile locally
  useEffect(() => {
    try {
      if (userProfile) {
        localStorage.setItem(USER_KEY, JSON.stringify(userProfile));
      } else {
        localStorage.removeItem(USER_KEY);
      }
    } catch {
      // ignore quota errors
    }
  }, [userProfile]);

  // Persist trip locally for offline-first resilience with quota warning
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(trip));
      quotaWarnedRef.current = false;
    } catch {
      if (!quotaWarnedRef.current) {
        quotaWarnedRef.current = true;
        setToasts((prev) => [
          ...prev.slice(-2),
          {
            id: `quota-${Date.now()}`,
            message: 'Device storage is nearly full — remove large photos or receipts to keep saving offline.',
            tone: 'warning',
          },
        ]);
      }
    }
  }, [trip]);

  // Optional Supabase cloud sync push (debounced 2s, zero-op when .env keys are blank)
  useEffect(() => {
    if (!cloudSyncEnabled || !trip.hasActiveTrip || isOffline || !trip.joinCode) return;
    const t = window.setTimeout(() => {
      pushTripToCloud(trip).catch(() => {});
    }, 2000);
    return () => window.clearTimeout(t);
  }, [trip, cloudSyncEnabled, isOffline]);

  const route = useMemo<RouteTemplate>(() => {
    if (trip.customRoute && trip.customRoute.coordinates?.length >= 2) {
      return trip.customRoute;
    }
    return ROUTE_TEMPLATES.find((r) => r.id === trip.routeId) ?? ROUTE_TEMPLATES[0];
  }, [trip.customRoute, trip.routeId]);

  const currentUser = useMemo<Member>(() => {
    return trip.members.find((m) => m.isCurrentUser) ?? trip.members[0];
  }, [trip.members]);

  const pendingSyncCount = useMemo(() => {
    const exp = trip.expenses.filter((e) => e.pendingSync).length;
    const msg = trip.messages.filter((m) => m.pendingSync).length;
    const sat = trip.settledPayments.filter((p) => p.pendingSync).length;
    return exp + msg + sat;
  }, [trip.expenses, trip.messages, trip.settledPayments]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
    if (toastTimerRefs.current[id]) {
      window.clearTimeout(toastTimerRefs.current[id]);
      delete toastTimerRefs.current[id];
    }
  }, []);

  const pushToast = useCallback(
    (message: string, tone: ToastItem['tone'] = 'info') => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-2), { id, message, tone }]);
      toastTimerRefs.current[id] = window.setTimeout(() => {
        dismissToast(id);
      }, 3600);
    },
    [dismissToast]
  );

  // Automatic real device online/offline detection
  useEffect(() => {
    const onOffline = () => {
      setIsOfflineRaw(true);
      pushToast('Signal lost — switched to offline vault mode', 'warning');
    };
    const onOnline = () => {
      setIsOfflineRaw(false);
      setTrip((prev) => ({
        ...prev,
        lastSyncedAt: new Date().toISOString(),
        expenses: prev.expenses.map((e) => (e.pendingSync ? { ...e, pendingSync: false } : e)),
        messages: prev.messages.map((m) => (m.pendingSync ? { ...m, pendingSync: false } : m)),
        settledPayments: prev.settledPayments.map((p) => (p.pendingSync ? { ...p, pendingSync: false } : p)),
      }));
      pushToast('Signal restored — offline items auto-synced', 'success');
    };
    window.addEventListener('offline', onOffline);
    window.addEventListener('online', onOnline);
    return () => {
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('online', onOnline);
    };
  }, [pushToast]);

  // Offline/online toggle with auto-sync
  const setIsOffline = useCallback(
    (offline: boolean) => {
      setIsOfflineRaw(offline);
      if (offline) {
        pushToast('Dead zone mode active — route, pins & expenses cached locally', 'warning');
      } else {
        const hadPending =
          trip.expenses.some((e) => e.pendingSync) ||
          trip.messages.some((m) => m.pendingSync) ||
          trip.settledPayments.some((p) => p.pendingSync);
        setTrip((prev) => ({
          ...prev,
          lastSyncedAt: new Date().toISOString(),
          expenses: prev.expenses.map((e) => (e.pendingSync ? { ...e, pendingSync: false } : e)),
          messages: prev.messages.map((m) => (m.pendingSync ? { ...m, pendingSync: false } : m)),
          settledPayments: prev.settledPayments.map((p) => (p.pendingSync ? { ...p, pendingSync: false } : p)),
          members: prev.members.map((m) =>
            m.signalStrength === 'offline' ? { ...m, signalStrength: 'strong', lastSyncSecondsAgo: 3 } : m
          ),
        }));
        pushToast(
          hadPending
            ? 'Back online! All offline changes auto-synced with the pack.'
            : 'Back online — live GPS feed resumed',
          'success'
        );
      }
    },
    [pushToast, trip.expenses, trip.messages, trip.settledPayments]
  );

  // Live telemetry movement simulation (disabled when real GPS mode is on)
  useEffect(() => {
    if (!isSimulating || isOffline || useLiveGps) return;
    const interval = window.setInterval(() => {
      setTrip((prev) => {
        const totalKm =
          prev.customRoute?.totalDistanceKm ??
          (ROUTE_TEMPLATES.find((r) => r.id === prev.routeId) ?? ROUTE_TEMPLATES[0]).totalDistanceKm;
        const nextVehicles = prev.vehicles.map((v) => {
          if (v.status !== 'moving') return v;
          // Gentle speed fluctuation
          const jitter = Math.round((Math.random() - 0.5) * 4);
          const speedKmh = Math.max(46, Math.min(96, v.cruiseSpeedKmh + jitter));
          // Advance gently along route so convoy formation stays readable
          const stepKm = (speedKmh / 3600) * 3;
          let nextProgress = v.progress + stepKm / totalKm;
          if (nextProgress > 0.94) {
            nextProgress = 0.25;
          }
          return {
            ...v,
            speedKmh,
            progress: nextProgress,
            fuelPct: Math.max(12, v.fuelPct - 0.01),
            fuelRangeKm: Math.max(35, Math.round(v.fuelRangeKm - stepKm * 0.12)),
          };
        });
        return {
          ...prev,
          vehicles: nextVehicles,
          lastSyncedAt: new Date().toISOString(),
        };
      });
    }, 2800);
    return () => window.clearInterval(interval);
  }, [isSimulating, isOffline, useLiveGps]);

  // Real phone GPS tracking via native Capacitor Geolocation (or browser fallback)
  // + 3-sample rolling average speedometer smoothing & auto stop detection
  useEffect(() => {
    if (!useLiveGps) {
      stoppedSinceRef.current = null;
      prevGpsFixRef.current = null;
      speedHistoryRef.current = [];
      hasMovedRef.current = false;
      setGpsStatus('off');
      setGpsAccuracyM(null);
      return;
    }

    setGpsStatus('acquiring');
    const stopWatch = startLiveGpsWatch(
      (sample) => {
        const { latitude, longitude, speedMs, headingDeg, accuracyM, timestampMs } = sample;
        const currFix: GpsFix = {
          lat: latitude,
          lng: longitude,
          timestampMs,
          accuracyM,
        };
        const rawSpeedKmh = computeGpsSpeedKmh({
          reportedSpeedMs: speedMs,
          accuracyM,
          prevFix: prevGpsFixRef.current,
          currFix,
        });
        const { smoothed: speedKmh, nextHistory } = smoothSpeedKmh(speedHistoryRef.current, rawSpeedKmh, 3);
        speedHistoryRef.current = nextHistory;
        prevGpsFixRef.current = currFix;
        setGpsStatus('locked');
        setGpsAccuracyM(typeof accuracyM === 'number' ? Math.round(accuracyM) : null);

        if (speedKmh >= 10) {
          hasMovedRef.current = true;
          stoppedSinceRef.current = null;
        } else if (hasMovedRef.current && speedKmh < 3) {
          if (stoppedSinceRef.current === null) stoppedSinceRef.current = Date.now();
        } else if (!hasMovedRef.current) {
          stoppedSinceRef.current = null;
        }
        const stoppedMins =
          stoppedSinceRef.current !== null ? Math.floor((Date.now() - stoppedSinceRef.current) / 60_000) : 0;
        const autoStopped = hasMovedRef.current && stoppedMins >= 2;

        setTrip((prev) => {
          const coords = prev.customRoute?.coordinates ?? [];
          let closestIdx = 0;
          let bestDist = Infinity;
          for (let i = 0; i < coords.length; i++) {
            const d = haversineKm({ lat: latitude, lng: longitude }, coords[i]);
            if (d < bestDist) {
              bestDist = d;
              closestIdx = i;
            }
          }
          const progress = coords.length > 1 ? closestIdx / (coords.length - 1) : 0;

          return {
            ...prev,
            lastSyncedAt: new Date().toISOString(),
            vehicles: prev.vehicles.map((v) =>
              v.isCurrentUserVehicle
                ? {
                    ...v,
                    liveLat: latitude,
                    liveLng: longitude,
                    progress: bestDist < 120 ? progress : v.progress,
                    speedKmh,
                    headingDeg: typeof headingDeg === 'number' && !Number.isNaN(headingDeg) ? headingDeg : v.headingDeg,
                    status: autoStopped ? 'stopped' : 'moving',
                    stopReason: autoStopped ? `Auto-detected stop (${stoppedMins}m stationary)` : undefined,
                    stoppedSinceMinutes: autoStopped ? stoppedMins : undefined,
                  }
                : v
            ),
          };
        });
      },
      () => {
        setGpsStatus('unavailable');
        setGpsAccuracyM(null);
      }
    );

    return () => stopWatch();
  }, [useLiveGps]);

  const toggleDarkMode = useCallback(() => {
    const next: ThemeMode = isDark ? 'light' : 'dark';
    setThemeMode(next);
    pushToast(next === 'dark' ? 'Night Ride dark mode enabled' : 'Day Ride light mode enabled', 'info');
  }, [isDark, pushToast]);

  const focusVehicleOnMap = useCallback((vehicleId: string | null) => {
    setFocusedVehicleId(vehicleId);
    if (vehicleId) {
      setActiveScreen('map');
    }
  }, []);

  const dismissAlert = useCallback((vehicleId: string) => {
    setDismissedAlertIds((prev) => (prev.includes(vehicleId) ? prev : [...prev, vehicleId]));
  }, []);

  const setGroupStop = useCallback(
    (stopId: string | null) => {
      const stop = stopId ? route.stops.find((s) => s.id === stopId) : null;
      setTrip((prev) => {
        const nowStr = new Date().toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
        const sysMsg: ChatMessage | null = stop
          ? {
              id: `msg-${Date.now()}`,
              senderId: currentUser.id,
              senderName: currentUser.name,
              vehicleLabel: prev.vehicles.find((v) => v.id === currentUser.vehicleId)?.shortLabel ?? 'Lead',
              text: `Set group stop: ${stop.name} (+${stop.detourMinutes} min off route)`,
              timestamp: new Date().toISOString(),
              type: 'stop',
              pendingSync: isOffline,
            }
          : null;
        return {
          ...prev,
          activeGroupStopId: stopId,
          messages: sysMsg ? [...prev.messages, sysMsg] : prev.messages,
          timeline: stop
            ? [
                ...prev.timeline,
                {
                  id: `tl-${Date.now()}`,
                  timeLabel: nowStr,
                  title: `Group Stop Set: ${stop.name}`,
                  subtitle: `${Math.round(stop.distanceAlongKm)} km mark • +${stop.detourMinutes} min detour`,
                  kind: stop.category === 'petrol' ? 'fuel' : 'waypoint',
                },
              ]
            : prev.timeline,
        };
      });
      if (stop) {
        pushToast(
          isOffline
            ? `Saved "${stop.name}" offline — will notify pack when online`
            : `"${stop.name}" pinned on the shared map & pack notified`,
          'success'
        );
      } else {
        pushToast('Group stop cleared from route', 'info');
      }
    },
    [route.stops, currentUser, isOffline, pushToast]
  );

  const addExpense = useCallback(
    (input: NewExpenseInput) => {
      const newExp: Expense = {
        id: `exp-${Date.now()}`,
        ...input,
        createdAt: new Date().toISOString(),
        pendingSync: isOffline,
      };
      setTrip((prev) => ({
        ...prev,
        expenses: [newExp, ...prev.expenses],
      }));
      pushToast(
        isOffline
          ? `Saved "${input.title}" offline — auto-syncs on reconnect`
          : `Added ${input.title} (₹${Math.round(input.amount).toLocaleString('en-IN')})`,
        'success'
      );
    },
    [isOffline, pushToast]
  );

  const updateExpense = useCallback(
    (expenseId: string, input: NewExpenseInput) => {
      setTrip((prev) => ({
        ...prev,
        expenses: prev.expenses.map((e) =>
          e.id === expenseId ? { ...e, ...input, pendingSync: isOffline } : e
        ),
      }));
      pushToast(`Updated "${input.title}"`, 'success');
    },
    [isOffline, pushToast]
  );

  const deleteExpense = useCallback(
    (expenseId: string) => {
      setTrip((prev) => ({
        ...prev,
        expenses: prev.expenses.filter((e) => e.id !== expenseId),
      }));
      pushToast('Expense removed', 'info');
    },
    [pushToast]
  );

  const toggleSettlementPaid = useCallback(
    (fromId: string, toId: string, amount: number) => {
      const exists = trip.settledPayments.some(
        (p) => p.fromMemberId === fromId && p.toMemberId === toId && Math.abs(p.amount - amount) < 1
      );
      setTrip((prev) => {
        const existingIdx = prev.settledPayments.findIndex(
          (p) => p.fromMemberId === fromId && p.toMemberId === toId && Math.abs(p.amount - amount) < 1
        );
        const nextSettled = [...prev.settledPayments];
        if (existingIdx >= 0) {
          nextSettled.splice(existingIdx, 1);
        } else {
          nextSettled.push({
            id: `settle-${Date.now()}`,
            fromMemberId: fromId,
            toMemberId: toId,
            amount,
            paid: true,
            paidAt: new Date().toISOString(),
            pendingSync: isOffline,
          });
        }
        return { ...prev, settledPayments: nextSettled };
      });
      if (exists) {
        pushToast('Marked settlement as unpaid', 'info');
      } else {
        pushToast(
          isOffline
            ? 'Settlement recorded offline — will sync later'
            : `Marked ₹${Math.round(amount).toLocaleString('en-IN')} as paid!`,
          'success'
        );
      }
    },
    [isOffline, pushToast, trip.settledPayments]
  );

  const markMessagesRead = useCallback(() => {
    setReadMessagesCount(trip.messages.length);
    try {
      localStorage.setItem('ridepack_read_msgs_v1', String(trip.messages.length));
    } catch {
      // ignore storage errors
    }
  }, [trip.messages.length]);

  useEffect(() => {
    if (activeScreen === 'messages' && readMessagesCount !== trip.messages.length) {
      markMessagesRead();
    }
  }, [activeScreen, markMessagesRead, readMessagesCount, trip.messages.length]);

  const unreadMessagesCount =
    activeScreen === 'messages' ? 0 : Math.max(0, trip.messages.length - readMessagesCount);

  const sendMessage = useCallback(
    (text: string, type: ChatMessage['type'] = 'chat', pingIcon?: ChatMessage['pingIcon']) => {
      const trimmed = text.trim();
      if (!trimmed) return;
      const myVehicle = trip.vehicles.find((v) => v.id === currentUser.vehicleId);
      const msg: ChatMessage = {
        id: `msg-${Date.now()}`,
        senderId: currentUser.id,
        senderName: currentUser.name,
        vehicleLabel: myVehicle?.shortLabel ?? 'Pack',
        text: trimmed,
        timestamp: new Date().toISOString(),
        type,
        pingIcon,
        pendingSync: isOffline,
      };
      setTrip((prev) => {
        const updatedVehicles = prev.vehicles.map((v) => {
          if (v.id !== currentUser.vehicleId) return v;
          if (pingIcon === 'fuel') {
            return { ...v, status: 'fuel' as VehicleStatus, speedKmh: 0, stopReason: 'Stopping for fuel' };
          }
          if (pingIcon === 'break') {
            return { ...v, status: 'break' as VehicleStatus, speedKmh: 0, stopReason: 'Short rest break' };
          }
          if (pingIcon === 'flat') {
            return { ...v, status: 'stopped' as VehicleStatus, speedKmh: 0, stopReason: 'Flat tyre alert' };
          }
          if (pingIcon === 'ok') {
            return {
              ...v,
              status: 'moving' as VehicleStatus,
              speedKmh: isSimulating && !useLiveGps ? v.cruiseSpeedKmh : 0,
              stopReason: undefined,
            };
          }
          return v;
        });
        const nextMessages = [...prev.messages, msg];
        const nowStr = new Date().toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
        return {
          ...prev,
          messages: nextMessages,
          vehicles: updatedVehicles,
          timeline:
            type === 'ping'
              ? [
                  ...prev.timeline,
                  {
                    id: `tl-${Date.now()}`,
                    timeLabel: nowStr,
                    title: `${currentUser.name}: ${trimmed}`,
                    subtitle: myVehicle?.name ?? 'Pack ping',
                    kind: pingIcon === 'flat' ? 'alert' : pingIcon === 'fuel' ? 'fuel' : 'info',
                  },
                ]
              : prev.timeline,
        };
      });
      setReadMessagesCount((c) => {
        const next = Math.max(c + 1, trip.messages.length + 1);
        try {
          localStorage.setItem('ridepack_read_msgs_v1', String(next));
        } catch {
          // ignore
        }
        return next;
      });
      if (isOffline) {
        pushToast('Message queued offline', 'warning');
      } else if (type === 'ping') {
        pushToast(`Quick-ping sent to pack: "${trimmed}"`, 'info');
      }
    },
      [trip.vehicles, trip.messages.length, currentUser, isOffline, isSimulating, useLiveGps, pushToast]
  );

  const toggleVehicleStatus = useCallback(
    (vehicleId: string, forcedStatus?: VehicleStatus, reason?: string) => {
      setTrip((prev) => {
        const nextVehicles = prev.vehicles.map((v) => {
          if (v.id !== vehicleId) return v;
          const nextStatus: VehicleStatus = forcedStatus ?? (v.status === 'moving' ? 'stopped' : 'moving');
          return {
            ...v,
            status: nextStatus,
            speedKmh: nextStatus === 'moving' ? (isSimulating && !useLiveGps ? v.cruiseSpeedKmh : 0) : 0,
            stopReason: nextStatus === 'moving' ? undefined : reason ?? 'Unexpected highway stop',
            stoppedSinceMinutes: nextStatus === 'moving' ? undefined : 1,
          };
        });
        return { ...prev, vehicles: nextVehicles };
      });
      setDismissedAlertIds((prev) => prev.filter((id) => id !== vehicleId));
    },
    [isSimulating, useLiveGps]
  );

  const signIn = useCallback(
    (profile: UserProfile) => {
      const cleaned: UserProfile = {
        ...profile,
        name: profile.name.trim(),
        phone: profile.phone?.trim() || undefined,
        email: profile.email?.trim().toLowerCase() || undefined,
        emergencyContactName: profile.emergencyContactName?.trim() || undefined,
        emergencyContactPhone: profile.emergencyContactPhone?.trim() || undefined,
        defaultVehicleName: profile.defaultVehicleName?.trim() || undefined,
        verified: true,
        signedInAt: new Date().toISOString(),
      };
      // Start fresh on Trip Setup right after login
      setUserProfile(cleaned);
      setTrip(createFreshTripState(cleaned));
      setDismissedAlertIds([]);
      setFocusedVehicleId(null);
      setIsOfflineRaw(false);
      setActiveScreen('ride');
      pushToast(`Welcome, ${cleaned.name}! Ready to ride.`, 'success');
    },
    [pushToast]
  );

  const updateLiveRoute = useCallback((nextRoute: RouteTemplate) => {
    setTrip((prev) => ({
      ...prev,
      routeId: nextRoute.id,
      customRoute: nextRoute,
      tripName:
        !prev.tripName?.trim() || prev.tripName.includes('→')
          ? `${nextRoute.startShort} → ${nextRoute.endShort}`
          : prev.tripName,
      startPoint: nextRoute.startName,
      endPoint: nextRoute.endName,
      activeGroupStopId:
        prev.activeGroupStopId && nextRoute.stops.some((s) => s.id === prev.activeGroupStopId)
          ? prev.activeGroupStopId
          : nextRoute.stops[0]?.id ?? null,
    }));

    // Opportunistically fetch REAL petrol bunks/cafes/hotels via Overpass API
    if (typeof navigator === 'undefined' || navigator.onLine !== false) {
      fetchRealRouteStops(nextRoute)
        .then((realStops) => {
          if (!realStops || realStops.length === 0) return;
          setTrip((prev) => {
            if (prev.routeId !== nextRoute.id) return prev;
            const enriched: RouteTemplate = {
              ...(prev.customRoute ?? nextRoute),
              stops: realStops,
            };
            return {
              ...prev,
              customRoute: enriched,
              activeGroupStopId: realStops[0]?.id ?? prev.activeGroupStopId,
            };
          });
        })
        .catch(() => {});
    }
  }, []);

  const addMemberToVehicle = useCallback(
    (name: string, phone: string, vehicleId: string, role: Member['role'] = 'passenger') => {
      const cleanName = name.trim();
      if (!cleanName) return;
      const initials = cleanName
        .split(/\s+/)
        .map((p) => p[0])
        .join('')
        .slice(0, 2)
        .toUpperCase();
      const newMember: Member = {
        id: `m-${Date.now()}`,
        name: cleanName,
        phone: phone.trim(),
        avatarInitials: initials || 'RP',
        avatarColor: AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)],
        role,
        vehicleId,
        batteryPct: 85,
        lastSyncSecondsAgo: 4,
        signalStrength: 'strong',
      };
      setTrip((prev) => ({
        ...prev,
        members: [...prev.members, newMember],
        totalTravelers: prev.members.length + 1,
      }));
      pushToast(`Added ${cleanName} to the pack`, 'success');
    },
    [pushToast]
  );

  const updateMemberDetails = useCallback(
    (memberId: string, updates: Partial<Pick<Member, 'name' | 'phone' | 'role' | 'batteryPct'>>) => {
      setTrip((prev) => ({
        ...prev,
        members: prev.members.map((m) => {
          if (m.id !== memberId) return m;
          const nextName = updates.name?.trim() || m.name;
          const initials = nextName
            .split(/\s+/)
            .map((p) => p[0])
            .join('')
            .slice(0, 2)
            .toUpperCase();
          return { ...m, ...updates, name: nextName, avatarInitials: initials || m.avatarInitials };
        }),
      }));
      pushToast('Traveler details updated', 'success');
    },
    [pushToast]
  );

  const removeMember = useCallback(
    (memberId: string) => {
      setTrip((prev) => {
        const target = prev.members.find((m) => m.id === memberId);
        if (!target || target.isCurrentUser) return prev;
        const nextMembers = prev.members.filter((m) => m.id !== memberId);
        return {
          ...prev,
          members: nextMembers,
          totalTravelers: nextMembers.length,
        };
      });
      pushToast('Removed traveler from pack', 'info');
    },
    [pushToast]
  );

  const reassignMemberVehicle = useCallback(
    (memberId: string, vehicleId: string) => {
      setTrip((prev) => ({
        ...prev,
        members: prev.members.map((m) => (m.id === memberId ? { ...m, vehicleId } : m)),
      }));
      pushToast('Moved traveler to new vehicle', 'info');
    },
    [pushToast]
  );

  const addVehicle = useCallback(
    (name: string, plate: string, type: VehicleType) => {
      const cleanName = name.trim() || `${type.toUpperCase()} ${trip.vehicles.length + 1}`;
      const newV: Vehicle = {
        id: `v-${Date.now()}`,
        name: cleanName,
        shortLabel: cleanName.split('–').pop()?.trim() || cleanName,
        plate: plate.trim().toUpperCase() || 'NOT SET',
        type,
        driverId: currentUser.id,
        progress: Math.max(0.06, (trip.vehicles[0]?.progress ?? 0.2) - 0.02),
        speedKmh: 0,
        cruiseSpeedKmh: type === 'bike' ? 72 : 66,
        status: 'moving',
        fuelRangeKm: type === 'bike' ? 220 : 340,
        fuelPct: 90,
        headingDeg: 240,
      };
      setTrip((prev) => ({
        ...prev,
        vehicles: [...prev.vehicles, newV],
        totalVehicles: prev.vehicles.length + 1,
      }));
      pushToast(`Added vehicle "${cleanName}"`, 'success');
    },
    [currentUser.id, pushToast, trip.vehicles]
  );

  const updateVehicleDetails = useCallback(
    (
      vehicleId: string,
      updates: Partial<Pick<Vehicle, 'name' | 'shortLabel' | 'plate' | 'type' | 'fuelPct'>>
    ) => {
      setTrip((prev) => ({
        ...prev,
        vehicles: prev.vehicles.map((v) =>
          v.id === vehicleId ? { ...v, ...updates } : v
        ),
      }));
      pushToast('Vehicle updated', 'success');
    },
    [pushToast]
  );

  const joinTripByCode = useCallback(
    async (rawCode: string, opts?: { skipNavigate?: boolean; fallbackCodes?: string[] }): Promise<boolean> => {
      const code = rawCode.trim().toUpperCase().replace(/\s+/g, '');
      if (code.length < 4) {
        pushToast('Enter a valid invite code (e.g., MOTO-XXXX)', 'warning');
        return false;
      }
      const localCodes = [trip.joinCode, ...(opts?.fallbackCodes ?? [])]
        .filter((c): c is string => Boolean(c))
        .map((c) => c.trim().toUpperCase());
      if (localCodes.includes(code)) {
        if (!opts?.skipNavigate) setActiveScreen('map');
        pushToast(`Opening ride ${code}!`, 'info');
        return true;
      }
      if (cloudSyncEnabled) {
        const remote = await pullTripFromCloud(code);
        if (remote) {
          // Ensure current logged-in user appears in the joined pack
          const alreadyIn = remote.members.some(
            (m) => userProfile?.phone && m.phone === userProfile.phone
          );
          const nextMembers = alreadyIn
            ? remote.members
            : [
                ...remote.members,
                {
                  id: `m-join-${Date.now()}`,
                  name: userProfile?.name || 'Rider',
                  phone: userProfile?.phone || '',
                  avatarInitials: (userProfile?.name || 'RP').slice(0, 2).toUpperCase(),
                  avatarColor: '#f97316',
                  avatarPhoto: userProfile?.avatarPhoto,
                  avatarEmoji: userProfile?.avatarEmoji,
                  role: 'passenger' as const,
                  vehicleId: remote.vehicles[0]?.id ?? 'v-self',
                  batteryPct: 90,
                  lastSyncSecondsAgo: 1,
                  signalStrength: 'strong' as const,
                  isCurrentUser: true,
                },
              ];
          setTrip({ ...remote, hasActiveTrip: true, members: nextMembers, totalTravelers: nextMembers.length });
          if (!opts?.skipNavigate) setActiveScreen('map');
          pushToast(`Joined trip ${code}!`, 'success');
          return true;
        }
        pushToast(`No trip found for code ${code}. Check the code and try again.`, 'danger');
        return false;
      }
      // Clear, honest offline/local message when cloud backend isn't configured yet
      pushToast(
        `Join code ${code} saved. Connect Supabase keys in .env for cross-phone live joining.`,
        'warning'
      );
      return false;
    },
    [cloudSyncEnabled, pushToast, trip.joinCode, userProfile]
  );

  // Handle ?join=CODE links automatically on app open
  useEffect(() => {
    if (!userProfile || typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const joinCode = params.get('join');
    if (joinCode) {
      joinTripByCode(joinCode).catch(() => {});
      params.delete('join');
      const nextUrl = `${window.location.pathname}${params.toString() ? `?${params.toString()}` : ''}`;
      window.history.replaceState({}, '', nextUrl);
    }
  }, [userProfile?.signedInAt]);

  const updateMemberAvatar = useCallback(
    (memberId: string, update: { avatarPhoto?: string; avatarEmoji?: string }) => {
      const target = trip.members.find((m) => m.id === memberId);
      if (target?.isCurrentUser) {
        setUserProfile((up) =>
          up ? { ...up, avatarPhoto: update.avatarPhoto, avatarEmoji: update.avatarEmoji } : up
        );
      }
      setTrip((prev) => ({
        ...prev,
        members: prev.members.map((m) =>
          m.id === memberId
            ? { ...m, avatarPhoto: update.avatarPhoto, avatarEmoji: update.avatarEmoji }
            : m
        ),
      }));
      pushToast(
        update.avatarPhoto
          ? 'Profile photo updated!'
          : update.avatarEmoji
            ? `Emoji avatar set to ${update.avatarEmoji}`
            : 'Avatar reset to initials',
        'success'
      );
    },
    [pushToast, trip.members]
  );

  const signOut = useCallback(() => {
    setUserProfile(null);
    setTrip(createFreshTripState(null));
    setDismissedAlertIds([]);
    setFocusedVehicleId(null);
    setIsOfflineRaw(false);
    setActiveScreen('setup');
    try {
      localStorage.removeItem(USER_KEY);
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
    pushToast('Signed out — ready for a fresh login', 'info');
  }, [pushToast]);

  const startFreshTrip = useCallback(() => {
    setTrip(createFreshTripState(userProfile));
    setDismissedAlertIds([]);
    setFocusedVehicleId(null);
    setIsOfflineRaw(false);
    setActiveScreen('setup');
    pushToast('Started a fresh trip setup', 'info');
  }, [userProfile, pushToast]);

  const createTrip = useCallback(
    (input: NewTripInput) => {
      const matched = input.resolvedRoute ?? findMatchingRoute(input.startPoint, input.endPoint);
      const joinCode = input.customJoinCode?.trim().toUpperCase() || generateJoinCode();
      const types: VehicleType[] = input.selectedVehicleTypes.length ? input.selectedVehicleTypes : ['bike', 'car'];

      const countVehicles = Math.max(1, Math.min(12, input.totalVehicles));
      const countTravelers = Math.max(countVehicles, Math.min(30, input.totalTravelers));

      // Build vehicles cycling through selected types; keep logged-in user's vehicle as #1
      const typeCounters: Record<VehicleType, number> = { bike: 0, car: 0, suv: 0 };
      const vehicles: Vehicle[] = Array.from({ length: countVehicles }, (_, i) => {
        const vType = i === 0 && userProfile ? userProfile.defaultVehicleType : types[i % types.length];
        typeCounters[vType] += 1;
        const presets = VEHICLE_PRESETS[vType];
        const shortLabel =
          i === 0 && userProfile?.defaultVehicleName?.trim()
            ? userProfile.defaultVehicleName.trim()
            : presets[(typeCounters[vType] - 1) % presets.length];
        const prefix = vType === 'suv' ? 'SUV' : vType === 'car' ? 'Car' : 'Bike';
        return {
          id: `v-${vType}-${typeCounters[vType]}`,
          name: `${prefix} ${typeCounters[vType]} – ${shortLabel}`,
          shortLabel,
          plate: i === 0 ? 'HOST' : `VEH-${i + 1}`,
          type: vType,
          driverId: `m-new-${i}`,
          progress: Math.max(0.08, 0.24 - i * 0.015),
          speedKmh: 0,
          cruiseSpeedKmh: vType === 'bike' ? 72 : 66,
          status: 'moving',
          fuelRangeKm: vType === 'bike' ? 210 : 320,
          fuelPct: 88,
          headingDeg: 240,
          isCurrentUserVehicle: i === 0,
        };
      });

      // Distribute travelers across vehicles; keep logged-in user as host (#1)
      const members: Member[] = Array.from({ length: countTravelers }, (_, i) => {
        const v = vehicles[i % vehicles.length];
        const isDriver = i < vehicles.length;
        const name = i === 0 && userProfile?.name ? userProfile.name : `Traveler ${i + 1}`;
        const phone = i === 0 && userProfile?.phone ? userProfile.phone : '';
        const initials = name
          .trim()
          .split(/\s+/)
          .map((p) => p[0])
          .join('')
          .slice(0, 2)
          .toUpperCase();
        return {
          id: `m-new-${i}`,
          name,
          phone,
          avatarInitials: initials || 'RP',
          avatarColor: i === 0 ? '#f97316' : AVATAR_COLORS[i % AVATAR_COLORS.length],
          avatarPhoto: i === 0 ? userProfile?.avatarPhoto : undefined,
          avatarEmoji: i === 0 ? userProfile?.avatarEmoji : undefined,
          role: i === 0 ? 'host' : isDriver ? (v.type === 'bike' ? 'rider' : 'driver') : 'passenger',
          vehicleId: v.id,
          batteryPct: Math.max(24, 96 - i * 7),
          lastSyncSecondsAgo: i === 0 ? 2 : 5 + i * 4,
          signalStrength: 'strong',
          isCurrentUser: i === 0,
        };
      });

      const nowStr = new Date().toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
      const newTrip: TripState = {
        tripId: `trip-${Date.now()}`,
        tripName: input.tripName.trim() || `${matched.startShort} → ${matched.endShort} Pack Run`,
        joinCode,
        routeId: matched.id,
        customRoute: matched,
        startPoint: input.startPoint.trim() || matched.startName,
        endPoint: input.endPoint.trim() || matched.endName,
        totalTravelers: countTravelers,
        totalVehicles: countVehicles,
        selectedVehicleTypes: types,
        departureTime: input.departureTime || getCurrentTimeHHMM(),
        activeGroupStopId: matched.stops[0]?.id ?? null,
        hasActiveTrip: true,
        vehicles,
        members,
        expenses: [],
        settledPayments: [],
        messages: [
          {
            id: `msg-${Date.now()}`,
            senderId: members[0].id,
            senderName: members[0].name,
            vehicleLabel: vehicles[0].shortLabel,
            text: `Created trip "${input.startPoint || matched.startShort} → ${input.endPoint || matched.endShort}". Join code: ${joinCode}`,
            timestamp: new Date().toISOString(),
            type: 'system',
          },
        ],
        timeline: [
          {
            id: `tl-${Date.now()}`,
            timeLabel: nowStr,
            title: `Trip created: ${matched.startShort} → ${matched.endShort}`,
            subtitle: `${countVehicles} vehicle${countVehicles > 1 ? 's' : ''} • ${countTravelers} traveler${countTravelers > 1 ? 's' : ''} • Route cached`,
            kind: 'start',
          },
        ],
        lastSyncedAt: new Date().toISOString(),
      };

      setTrip(newTrip);
      setDismissedAlertIds([]);
      setFocusedVehicleId(null);
      pushToast(`Trip ready! Share code ${joinCode} with your pack`, 'success');
      return {
        joinCode,
        inviteUrl: getInviteUrl(joinCode),
      };
    },
    [pushToast, userProfile]
  );

  const resetDemoTrip = useCallback(() => {
    const fresh = createInitialTripState();
    setTrip(fresh);
    setDismissedAlertIds([]);
    setFocusedVehicleId(null);
    setIsOfflineRaw(false);
    pushToast('Demo convoy restored (Bengaluru → Coorg)', 'info');
  }, [pushToast]);

  const triggerCall = useCallback(
    (member: Member) => {
      const tel = formatTelUri(member.phone);
      if (tel) {
        pushToast(`Opening dialer for ${member.name} (${member.phone})...`, 'info');
        window.location.href = tel;
      } else {
        pushToast(`No phone number saved for ${member.name} yet — add it in Crew`, 'warning');
      }
    },
    [pushToast]
  );

  const shareLocation = useCallback(
    (member: Member) => {
      const url = getInviteUrl(trip.joinCode || 'LIVE');
      const text = `Live location of ${member.name} on RidePack (${trip.joinCode || 'Trip'}): ${url}`;
      if (navigator.clipboard?.writeText) {
        navigator.clipboard.writeText(text).catch(() => {});
      }
      pushToast(`Live location link for ${member.name} copied`, 'success');
    },
    [trip.joinCode, pushToast]
  );

  const value: TripContextValue = {
    userProfile,
    signIn,
    signOut,
    startFreshTrip,
    updateLiveRoute,
    updateMemberAvatar,
    trip,
    route,
    currentUser,
    activeScreen,
    setActiveScreen,
    sheetSnap,
    setSheetSnap,
    themeMode,
    setThemeMode,
    isDark,
    toggleDarkMode,
    isOffline,
    setIsOffline,
    pendingSyncCount,
    isSimulating,
    setIsSimulating,
    useLiveGps,
    setUseLiveGps,
    gpsStatus,
    gpsAccuracyM,
    cloudSyncEnabled,
    focusedVehicleId,
    focusVehicleOnMap,
    dismissedAlertIds,
    dismissAlert,
    setGroupStop,
    addExpense,
    updateExpense,
    deleteExpense,
    toggleSettlementPaid,
    sendMessage,
    toggleVehicleStatus,
    addMemberToVehicle,
    updateMemberDetails,
    removeMember,
    reassignMemberVehicle,
    addVehicle,
    updateVehicleDetails,
    joinTripByCode,
    unreadMessagesCount,
    markMessagesRead,
    createTrip,
    resetDemoTrip,
    toasts,
    pushToast,
    dismissToast,
    triggerCall,
    shareLocation,
  };

  return <TripContext.Provider value={value}>{children}</TripContext.Provider>;
};

export function useTrip(): TripContextValue {
  const ctx = useContext(TripContext);
  if (!ctx) throw new Error('useTrip must be used within TripProvider');
  return ctx;
}
