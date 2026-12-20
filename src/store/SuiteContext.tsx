import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  SEED_CLUBS,
  SEED_POSTS,
  SEED_PUBLIC_RIDES,
} from '../data/communityData';
import type {
  ActiveRidePhase,
  HazardAlert,
  PublicRide,
  RideHistoryItem,
  RideUtilities,
  RidingClub,
  RoomPrivacy,
  SharedPin,
  SocialPost,
  TurnStep,
  WeatherInfo,
} from '../types';
import {
  fetchClubMessagesFromCloud,
  fetchClubsFromCloud,
  fetchPostsFromCloud,
  fetchPublicRidesFromCloud,
  insertClubMessageToCloud,
  insertPostToCloud,
  isCloudSyncConfigured,
  updateClubInCloud,
  updatePostLikesInCloud,
  upsertClubToCloud,
  upsertPublicRideToCloud,
} from '../services/supabase';
import { fetchTurnByTurnSteps, fetchWeatherAhead } from '../utils/routing';
import { generateMotoCode } from '../utils/safe';
import { useTrip } from './TripContext';

const SUITE_KEY = 'ridepack_suite_v3';

interface EndedRideSummary {
  rideName: string;
  destination: string;
  durationLabel: string;
  distanceKm: number;
  topSpeedKmh: number;
  riderCount: number;
}

interface ClubChatMsg {
  id: string;
  senderName: string;
  text: string;
  timestamp: string;
}

interface SuitePersisted {
  clubs: RidingClub[];
  clubChats: Record<string, ClubChatMsg[]>;
  posts: SocialPost[];
  publicRides: PublicRide[];
  rideHistory: RideHistoryItem[];
  utilities: RideUtilities;
  sharedPins: SharedPin[];
  hazards: HazardAlert[];
  ridesHostedCount: number;
  kmTracked: number;
  qualifyingRides: number;
  ratingAvg: number | null;
  followersCount: number;
  followingCount: number;
  username: string;
  bio: string;
  drivingAvatar: 'sportbike' | 'cruiser' | 'adventure' | 'car' | 'suv' | 'helmet';
}

interface SuiteContextValue extends SuitePersisted {
  phase: ActiveRidePhase;
  setPhase: (p: ActiveRidePhase) => void;
  motoCode: string;
  regenerateMotoCode: () => void;
  roomPrivacy: RoomPrivacy;
  setRoomPrivacy: (priv: RoomPrivacy) => void;
  rideStartedAtMs: number | null;
  topSpeedThisRide: number;
  endedSummary: EndedRideSummary | null;
  turnSteps: TurnStep[];
  weather: WeatherInfo | null;
  startGroupRide: () => void;
  endGroupRide: () => void;
  returnHomeFromSummary: () => void;
  hostPublicRide: (rideName: string, startName: string, endName: string, lat: number, lng: number, distanceKm: number, code: string) => void;
  joinPublicRide: (ride: PublicRide) => void;
  messagesTab: 'group' | 'clubs';
  setMessagesTab: (tab: 'group' | 'clubs') => void;
  selectedClubId: string | null;
  setSelectedClubId: (id: string | null) => void;
  sendClubMessage: (clubId: string, text: string) => void;
  refreshCommunityFromCloud: () => Promise<void>;
  dropSharedPin: (kind: SharedPin['kind'], label: string, lat: number, lng: number) => void;
  broadcastHazard: (kind: HazardAlert['kind'], label: string) => void;
  sendSosAlert: () => void;
  sendPttClip: (durationSec: number) => void;
  toggleUtility: (key: keyof RideUtilities) => void;
  toggleJoinClub: (clubId: string) => void;
  toggleClubReminder: (clubId: string) => void;
  createClub: (name: string, city: string, weeklyRideDay: string, description: string) => void;
  createPost: (text: string, routeTag?: string, distanceKm?: number) => void;
  toggleLikePost: (postId: string) => void;
  updateProfileMeta: (updates: Partial<Pick<SuitePersisted, 'username' | 'bio' | 'drivingAvatar'>>) => void;
  speakNextTurn: () => void;
}

const DEFAULT_UTILITIES: RideUtilities = {
  trafficEnabled: true,
  weatherEnabled: true,
  voiceNavEnabled: false,
  roadAlertsEnabled: true,
  batterySaver: false,
  autoReconnect: true,
};

function createFreshSuite(): SuitePersisted {
  return {
    clubs: SEED_CLUBS.map((c) => ({ ...c, joined: false, reminderEnabled: false })),
    clubChats: {},
    posts: SEED_POSTS,
    publicRides: SEED_PUBLIC_RIDES,
    rideHistory: [],
    utilities: DEFAULT_UTILITIES,
    sharedPins: [],
    hazards: [],
    ridesHostedCount: 0,
    kmTracked: 0,
    qualifyingRides: 0,
    ratingAvg: null,
    followersCount: 0,
    followingCount: 0,
    username: '',
    bio: '',
    drivingAvatar: 'sportbike',
  };
}

function loadSuite(): SuitePersisted {
  try {
    const raw = localStorage.getItem(SUITE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<SuitePersisted>;
      return {
        clubs: parsed.clubs?.length ? parsed.clubs : SEED_CLUBS.map((c) => ({ ...c, joined: false, reminderEnabled: false })),
        clubChats: parsed.clubChats ?? {},
        posts: parsed.posts?.length ? parsed.posts : SEED_POSTS,
        publicRides: parsed.publicRides?.length ? parsed.publicRides : SEED_PUBLIC_RIDES,
        rideHistory: parsed.rideHistory ?? [],
        utilities: { ...DEFAULT_UTILITIES, ...(parsed.utilities ?? {}) },
        sharedPins: parsed.sharedPins ?? [],
        hazards: parsed.hazards ?? [],
        ridesHostedCount: parsed.ridesHostedCount ?? 0,
        kmTracked: parsed.kmTracked ?? 0,
        qualifyingRides: parsed.qualifyingRides ?? 0,
        ratingAvg: typeof parsed.ratingAvg === 'number' ? parsed.ratingAvg : null,
        followersCount: parsed.followersCount ?? 0,
        followingCount: parsed.followingCount ?? 0,
        username: parsed.username ?? '',
        bio: parsed.bio ?? '',
        drivingAvatar: parsed.drivingAvatar ?? 'sportbike',
      };
    }
  } catch {
    // ignore
  }
  return createFreshSuite();
}

const SuiteContext = createContext<SuiteContextValue | null>(null);

export const SuiteProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { trip, route, currentUser, userProfile, pushToast, sendMessage, setActiveScreen, createTrip } = useTrip();

  const [persisted, setPersisted] = useState<SuitePersisted>(loadSuite);
  const [phase, setPhase] = useState<ActiveRidePhase>(() => (trip.hasActiveTrip ? 'hub' : 'hub'));
  const [motoCode, setMotoCode] = useState<string>(() =>
    trip.joinCode?.startsWith('MOTO-') ? trip.joinCode : generateMotoCode('MOTO')
  );
  const [messagesTab, setMessagesTab] = useState<'group' | 'clubs'>('group');
  const [selectedClubId, setSelectedClubId] = useState<string | null>(null);

  // Keep motoCode aligned when trip.joinCode is updated to a MOTO-* code
  useEffect(() => {
    if (trip.joinCode?.startsWith('MOTO-') && trip.joinCode !== motoCode) {
      setMotoCode(trip.joinCode);
    }
  }, [trip.joinCode, motoCode]);
  const [roomPrivacy, setRoomPrivacy] = useState<RoomPrivacy>('private');
  const [rideStartedAtMs, setRideStartedAtMs] = useState<number | null>(null);
  const [topSpeedThisRide, setTopSpeedThisRide] = useState<number>(0);
  const [endedSummary, setEndedSummary] = useState<EndedRideSummary | null>(null);
  const [turnSteps, setTurnSteps] = useState<TurnStep[]>([]);
  const [weather, setWeather] = useState<WeatherInfo | null>(null);

  // Sync default @username from userProfile once signed in, and reset cleanly on sign-out
  useEffect(() => {
    if (!userProfile) {
      try {
        localStorage.removeItem(SUITE_KEY);
      } catch {
        // ignore
      }
      setPersisted(createFreshSuite());
      setPhase('hub');
      setEndedSummary(null);
      return;
    }
    if (userProfile.name && !persisted.username) {
      const slug = userProfile.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_|_$/g, '')
        .slice(0, 18);
      setPersisted((p) => ({ ...p, username: `@${slug || 'rider'}` }));
    }
  }, [userProfile, persisted.username]);

  // Persist suite data offline
  useEffect(() => {
    try {
      localStorage.setItem(SUITE_KEY, JSON.stringify(persisted));
    } catch {
      // ignore quota
    }
  }, [persisted]);

  // Track real top speed during an active live ride
  useEffect(() => {
    if (phase !== 'live') return;
    const myV = trip.vehicles.find((v) => v.isCurrentUserVehicle);
    if (myV && myV.speedKmh > topSpeedThisRide) {
      setTopSpeedThisRide(Math.round(myV.speedKmh));
    }
  }, [phase, trip.vehicles, topSpeedThisRide]);

  // Fetch real OSRM turn-by-turn steps & live Open-Meteo weather whenever route changes
  useEffect(() => {
    if (!route?.coordinates || route.coordinates.length < 2) return;
    const start = route.coordinates[0];
    const end = route.coordinates[route.coordinates.length - 1];
    const mid = route.coordinates[Math.floor(route.coordinates.length / 2)];
    let cancelled = false;

    fetchTurnByTurnSteps(start, end)
      .then((steps) => {
        if (!cancelled) setTurnSteps(steps);
      })
      .catch(() => {});

    if (persisted.utilities.weatherEnabled) {
      fetchWeatherAhead(mid.lat, mid.lng)
        .then((w) => {
          if (!cancelled && w) setWeather(w);
        })
        .catch(() => {});
    }
    return () => {
      cancelled = true;
    };
  }, [route.id, persisted.utilities.weatherEnabled]);

  const regenerateMotoCode = useCallback(() => {
    setMotoCode(generateMotoCode('MOTO'));
  }, []);

  const speakNextTurn = useCallback(() => {
    const next = turnSteps[0];
    if (!next) return;
    const text = `In ${next.distanceM >= 1000 ? `${(next.distanceM / 1000).toFixed(1)} kilometers` : `${next.distanceM} meters`}, ${next.instruction}`;
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(text);
        utter.lang = 'en-IN';
        utter.rate = 1.0;
        window.speechSynthesis.speak(utter);
        pushToast(`Voice nav: "${next.instruction}"`, 'info');
        return;
      } catch {
        // fallback toast
      }
    }
    pushToast(text, 'info');
  }, [turnSteps, pushToast]);

  const startGroupRide = useCallback(() => {
    setRideStartedAtMs(Date.now());
    setTopSpeedThisRide(0);
    setEndedSummary(null);
    setPhase('live');
    sendMessage(`🚀 Ride started! Live navigation active (${motoCode}). Ride safe everyone!`, 'system');
    pushToast('Ride started for all riders!', 'success');
    if (persisted.utilities.voiceNavEnabled) {
      window.setTimeout(() => speakNextTurn(), 500);
    }
  }, [motoCode, persisted.utilities.voiceNavEnabled, pushToast, sendMessage, speakNextTurn]);

  const endGroupRide = useCallback(() => {
    const elapsedMins = rideStartedAtMs
      ? Math.max(1, Math.round((Date.now() - rideStartedAtMs) / 60_000))
      : 1;
    const hrs = Math.floor(elapsedMins / 60);
    const mins = elapsedMins % 60;
    const durationLabel = hrs > 0 ? `${hrs}h ${mins}m` : `${mins} min`;
    const distKm = Math.max(0, route.totalDistanceKm || 0);
    const rideName = trip.tripName || `${route.startShort} → ${route.endShort}`;

    const summary: EndedRideSummary = {
      rideName,
      destination: route.endShort || trip.endPoint || 'Destination',
      durationLabel,
      distanceKm: distKm,
      topSpeedKmh: topSpeedThisRide,
      riderCount: trip.members.length,
    };

    const historyEntry: RideHistoryItem = {
      id: `hist-${Date.now()}`,
      rideName,
      routeLabel: `${route.startShort} → ${route.endShort}`,
      dateLabel: new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }),
      durationLabel,
      distanceKm: distKm,
      topSpeedKmh: topSpeedThisRide,
      riderCount: trip.members.length,
    };

    setPersisted((p) => ({
      ...p,
      rideHistory: [historyEntry, ...p.rideHistory].slice(0, 25),
      ridesHostedCount: p.ridesHostedCount + 1,
      kmTracked: p.kmTracked + distKm,
      qualifyingRides: distKm >= 2 ? p.qualifyingRides + 1 : p.qualifyingRides,
    }));

    setEndedSummary(summary);
    setRideStartedAtMs(null);
    setPhase('ended');
    sendMessage(`🏁 Ride "${rideName}" ended. Total duration: ${durationLabel}.`, 'system');
  }, [rideStartedAtMs, route.endShort, route.startShort, route.totalDistanceKm, sendMessage, topSpeedThisRide, trip.endPoint, trip.members.length, trip.tripName]);

  const returnHomeFromSummary = useCallback(() => {
    setEndedSummary(null);
    setPhase('hub');
    setActiveScreen('ride');
  }, [setActiveScreen]);

  // Sync community data (clubs, posts, public rides) from Supabase when configured
  const refreshCommunityFromCloud = useCallback(async () => {
    if (!isCloudSyncConfigured()) return;
    const [cloudClubs, cloudPosts, cloudPublicRides] = await Promise.all([
      fetchClubsFromCloud(),
      fetchPostsFromCloud(),
      fetchPublicRidesFromCloud(),
    ]);
    setPersisted((p) => {
      const joinedMap = new Map(p.clubs.map((c) => [c.id, { joined: c.joined, reminderEnabled: c.reminderEnabled }]));
      const likedMap = new Set(p.posts.filter((x) => x.likedByMe).map((x) => x.id));
      return {
        ...p,
        clubs: cloudClubs
          ? cloudClubs.map((c) => ({
              ...c,
              joined: joinedMap.get(c.id)?.joined ?? false,
              reminderEnabled: joinedMap.get(c.id)?.reminderEnabled ?? false,
            }))
          : p.clubs,
        posts: cloudPosts
          ? cloudPosts.map((post) => ({
              ...post,
              likedByMe: likedMap.has(post.id),
            }))
          : p.posts,
        publicRides: cloudPublicRides ?? p.publicRides,
      };
    });
  }, []);

  useEffect(() => {
    if (!isCloudSyncConfigured()) return;
    refreshCommunityFromCloud().catch(() => {});
    const id = window.setInterval(() => {
      if (document.visibilityState === 'visible' && navigator.onLine !== false) {
        refreshCommunityFromCloud().catch(() => {});
      }
    }, 30_000);
    return () => window.clearInterval(id);
  }, [refreshCommunityFromCloud]);

  // Pull selected club chat history from Supabase when opening a club thread
  useEffect(() => {
    if (!selectedClubId || !isCloudSyncConfigured()) return;
    let cancelled = false;
    fetchClubMessagesFromCloud(selectedClubId)
      .then((rows) => {
        if (cancelled || !rows) return;
        setPersisted((p) => ({
          ...p,
          clubChats: {
            ...p.clubChats,
            [selectedClubId]: rows.map((r) => ({
              id: r.id,
              senderName: r.senderName,
              text: r.text,
              timestamp: r.timestamp,
            })),
          },
        }));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [selectedClubId]);

  const hostPublicRide = useCallback(
    (rideName: string, startName: string, endName: string, lat: number, lng: number, distanceKm: number, code: string) => {
      const pub: PublicRide = {
        id: `pub-${Date.now()}`,
        code,
        name: rideName,
        leaderName: userProfile?.name || currentUser.name,
        leaderUsername: persisted.username || '@rider',
        startName,
        endName,
        lat,
        lng,
        distanceKm,
        riderCount: 1,
        maxRiders: 50,
        when: 'today',
        timeLabel: 'Starting soon',
        tags: ['Public', 'Live Map'],
      };
      setPersisted((p) => ({ ...p, publicRides: [pub, ...p.publicRides] }));
      upsertPublicRideToCloud(pub).catch(() => {});
    },
    [currentUser.name, persisted.username, userProfile?.name]
  );

  const joinPublicRide = useCallback(
    (ride: PublicRide) => {
      setMotoCode(ride.code);
      setRoomPrivacy('public');
      createTrip({
        tripName: ride.name,
        startPoint: ride.startName,
        endPoint: ride.endName,
        totalTravelers: Math.max(1, ride.riderCount),
        totalVehicles: Math.max(1, Math.min(4, ride.riderCount)),
        selectedVehicleTypes: [userProfile?.defaultVehicleType ?? 'bike'],
        departureTime: '',
        customJoinCode: ride.code,
      });
      setPhase('waiting');
      setActiveScreen('ride');
      pushToast(`Entered Waiting Room for "${ride.name}" (${ride.code})`, 'success');
    },
    [createTrip, pushToast, setActiveScreen, userProfile?.defaultVehicleType]
  );

  const sendClubMessage = useCallback(
    (clubId: string, text: string) => {
      const trimmed = text.trim();
      if (!trimmed) return;
      const msg: ClubChatMsg = {
        id: `cm-${Date.now()}`,
        senderName: userProfile?.name || currentUser.name,
        text: trimmed,
        timestamp: new Date().toISOString(),
      };
      const lastLine = `${msg.senderName}: ${trimmed}`;
      setPersisted((p) => ({
        ...p,
        clubChats: {
          ...p.clubChats,
          [clubId]: [...(p.clubChats[clubId] ?? []), msg],
        },
        clubs: p.clubs.map((c) =>
          c.id === clubId ? { ...c, lastMessage: lastLine } : c
        ),
      }));
      insertClubMessageToCloud({ ...msg, clubId }).catch(() => {});
      updateClubInCloud(clubId, { lastMessage: lastLine }).catch(() => {});
    },
    [currentUser.name, userProfile?.name]
  );

  const dropSharedPin = useCallback(
    (kind: SharedPin['kind'], label: string, lat: number, lng: number) => {
      const pin: SharedPin = {
        id: `pin-${Date.now()}`,
        kind,
        label,
        lat,
        lng,
        addedBy: currentUser.name,
        createdAt: new Date().toISOString(),
      };
      setPersisted((p) => ({ ...p, sharedPins: [pin, ...p.sharedPins].slice(0, 20) }));
      const emoji = kind === 'fuel' ? '⛽' : kind === 'food' ? '🍽️' : '📸';
      sendMessage(`${emoji} Dropped shared ${kind} pin: ${label}`, 'stop');
      pushToast(`Shared ${kind} pin dropped for the group`, 'success');
    },
    [currentUser.name, pushToast, sendMessage]
  );

  const broadcastHazard = useCallback(
    (kind: HazardAlert['kind'], label: string) => {
      const alert: HazardAlert = {
        id: `haz-${Date.now()}`,
        kind,
        label,
        reportedBy: currentUser.name,
        createdAt: new Date().toISOString(),
      };
      setPersisted((p) => ({ ...p, hazards: [alert, ...p.hazards].slice(0, 15) }));
      sendMessage(`⚠️ Road Alert: ${label}`, 'ping', 'flat');
      pushToast(`Hazard alert broadcast: ${label}`, 'warning');
    },
    [currentUser.name, pushToast, sendMessage]
  );

  const sendSosAlert = useCallback(() => {
    const alert: HazardAlert = {
      id: `sos-${Date.now()}`,
      kind: 'accident',
      label: `SOS Emergency from ${currentUser.name}! Check location immediately.`,
      reportedBy: currentUser.name,
      createdAt: new Date().toISOString(),
    };
    setPersisted((p) => ({ ...p, hazards: [alert, ...p.hazards].slice(0, 15) }));
    sendMessage(`🆘 EMERGENCY SOS from ${currentUser.name}! Please call or head back immediately.`, 'ping', 'flat');
    pushToast('🆘 Emergency SOS broadcast to all riders!', 'danger');
  }, [currentUser.name, pushToast, sendMessage]);

  const sendPttClip = useCallback(
    (durationSec: number) => {
      const secs = Math.max(1, Math.round(durationSec));
      sendMessage(`🎙️ Voice radio transmission (${secs}s)`, 'chat');
      pushToast(`PTT radio sent (${secs}s)`, 'info');
    },
    [pushToast, sendMessage]
  );

  const toggleUtility = useCallback(
    (key: keyof RideUtilities) => {
      setPersisted((p) => {
        const nextVal = !p.utilities[key];
        const nextUtil = { ...p.utilities, [key]: nextVal };
        return { ...p, utilities: nextUtil };
      });
      const labels: Record<keyof RideUtilities, string> = {
        trafficEnabled: 'Live Traffic overlay',
        weatherEnabled: 'Weather Ahead alerts',
        voiceNavEnabled: 'Voice Navigation',
        roadAlertsEnabled: 'Road Alerts (speed & rail)',
        batterySaver: 'Battery Saver mode',
        autoReconnect: 'Auto-Reconnect',
      };
      pushToast(`${labels[key]} updated`, 'info');
    },
    [pushToast]
  );

  const toggleJoinClub = useCallback(
    (clubId: string) => {
      setPersisted((p) => {
        const nextClubs = p.clubs.map((c) => {
          if (c.id !== clubId) return c;
          const nextCount = c.joined ? Math.max(0, c.memberCount - 1) : c.memberCount + 1;
          updateClubInCloud(clubId, { memberCount: nextCount }).catch(() => {});
          return { ...c, joined: !c.joined, memberCount: nextCount };
        });
        return { ...p, clubs: nextClubs };
      });
      pushToast('Club membership updated', 'success');
    },
    [pushToast]
  );

  const toggleClubReminder = useCallback(
    (clubId: string) => {
      setPersisted((p) => ({
        ...p,
        clubs: p.clubs.map((c) =>
          c.id === clubId ? { ...c, reminderEnabled: !c.reminderEnabled } : c
        ),
      }));
      pushToast('Weekly ride reminder toggled', 'info');
    },
    [pushToast]
  );

  const createClub = useCallback(
    (name: string, city: string, weeklyRideDay: string, description: string) => {
      const club: RidingClub = {
        id: `club-${Date.now()}`,
        name: name.trim(),
        city: city.trim() || 'India',
        memberCount: 1,
        weeklyRideDay: weeklyRideDay.trim() || 'Sundays • 6:00 AM',
        reminderEnabled: true,
        joined: true,
        description: description.trim() || 'Community pack rides & safe group touring.',
        accent: '#f97316',
        lastMessage: `${currentUser.name}: Welcome to ${name.trim()}!`,
      };
      setPersisted((p) => ({ ...p, clubs: [club, ...p.clubs] }));
      upsertClubToCloud(club).catch(() => {});
      pushToast(`Club "${club.name}" created!`, 'success');
    },
    [currentUser.name, pushToast]
  );

  const createPost = useCallback(
    (text: string, routeTag?: string, distanceKm?: number) => {
      const post: SocialPost = {
        id: `post-${Date.now()}`,
        authorName: userProfile?.name || currentUser.name,
        authorUsername: persisted.username || '@rider',
        authorEmoji: userProfile?.avatarEmoji || '🏍️',
        createdAt: 'Just now',
        text: text.trim(),
        routeTag: routeTag?.trim() || undefined,
        distanceKm,
        likes: 0,
        likedByMe: false,
        comments: 0,
        accentFrom: '#f97316',
        accentTo: '#ea580c',
      };
      setPersisted((p) => ({ ...p, posts: [post, ...p.posts] }));
      insertPostToCloud(post).catch(() => {});
      pushToast('Posted to RidePack community!', 'success');
    },
    [currentUser.name, persisted.username, pushToast, userProfile?.avatarEmoji, userProfile?.name]
  );

  const toggleLikePost = useCallback((postId: string) => {
    setPersisted((p) => ({
      ...p,
      posts: p.posts.map((post) => {
        if (post.id !== postId) return post;
        const nextLikes = post.likedByMe ? Math.max(0, post.likes - 1) : post.likes + 1;
        updatePostLikesInCloud(postId, nextLikes).catch(() => {});
        return {
          ...post,
          likedByMe: !post.likedByMe,
          likes: nextLikes,
        };
      }),
    }));
  }, []);

  const updateProfileMeta = useCallback(
    (updates: Partial<Pick<SuitePersisted, 'username' | 'bio' | 'drivingAvatar'>>) => {
      setPersisted((p) => ({ ...p, ...updates }));
      pushToast('Profile updated!', 'success');
    },
    [pushToast]
  );

  return (
    <SuiteContext.Provider
      value={{
        ...persisted,
        phase,
        setPhase,
        motoCode,
        regenerateMotoCode,
        roomPrivacy,
        setRoomPrivacy,
        rideStartedAtMs,
        topSpeedThisRide,
        endedSummary,
        turnSteps,
        weather,
        startGroupRide,
        endGroupRide,
        returnHomeFromSummary,
        hostPublicRide,
        joinPublicRide,
        messagesTab,
        setMessagesTab,
        selectedClubId,
        setSelectedClubId,
        sendClubMessage,
        refreshCommunityFromCloud,
        dropSharedPin,
        broadcastHazard,
        sendSosAlert,
        sendPttClip,
        toggleUtility,
        toggleJoinClub,
        toggleClubReminder,
        createClub,
        createPost,
        toggleLikePost,
        updateProfileMeta,
        speakNextTurn,
      }}
    >
      {children}
    </SuiteContext.Provider>
  );
};

export function useSuite(): SuiteContextValue {
  const ctx = useContext(SuiteContext);
  if (!ctx) throw new Error('useSuite must be used within SuiteProvider');
  return ctx;
}
