import type { PublicRide, RidingClub, SocialPost, TripState } from '../types';

/**
 * Optional zero-dependency Supabase REST cloud sync adapter.
 * When VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY are configured in .env,
 * trips, clubs, posts, club messages, and public rides sync across phones.
 * Run `supabase/schema.sql` once in your Supabase SQL Editor to create all tables.
 * When unconfigured, RidePack works cleanly offline/locally.
 */

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const SUPABASE_ANON_KEY = (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  import.meta.env.VITE_SUPABASE_ANON_KEY) as string | undefined;

export interface CloudClubMessage {
  id: string;
  clubId: string;
  senderName: string;
  text: string;
  timestamp: string;
}

export function isCloudSyncConfigured(): boolean {
  return Boolean(SUPABASE_URL?.trim() && SUPABASE_ANON_KEY?.trim());
}

function getBaseUrl(): string {
  return (SUPABASE_URL || '').replace(/\/$/, '');
}

function getAuthHeaders(): Record<string, string> {
  const key = SUPABASE_ANON_KEY || '';
  const headers: Record<string, string> = { apikey: key };
  // Legacy anon keys are JWTs (eyJ...); new sb_publishable_ keys must only be sent in `apikey`
  if (key.startsWith('eyJ')) {
    headers.Authorization = `Bearer ${key}`;
  }
  return headers;
}

function getReadHeaders(): HeadersInit {
  return {
    ...getAuthHeaders(),
    Accept: 'application/json',
  };
}

function getWriteHeaders(prefer = 'resolution=merge-duplicates,return=minimal'): HeadersInit {
  return {
    ...getAuthHeaders(),
    'Content-Type': 'application/json',
    Prefer: prefer,
  };
}

function formatRelativeLabel(iso: string): string {
  const diffSec = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return 'Just now';
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days === 1) return 'Yesterday';
  return `${days}d ago`;
}

// ---------------------------------------------------------------------------
// 6. AUTHENTICATION (REAL SMS & EMAIL OTP VIA SUPABASE AUTH)
// ---------------------------------------------------------------------------

/**
 * Normalizes a mobile number to E.164 format (e.g. "+919845012345").
 * Preserves explicit leading "+<country>" codes; defaults 10-digit numbers to +91.
 */
export function normalizePhoneE164(raw: string): string {
  const trimmed = raw.trim();
  const digits = trimmed.replace(/\D/g, '');
  if (trimmed.startsWith('+')) {
    return `+${digits}`;
  }
  if (digits.length === 10) {
    return `+91${digits}`;
  }
  return `+${digits}`;
}

async function parseSupabaseError(res: Response, fallback: string): Promise<string> {
  try {
    const data = (await res.json()) as {
      msg?: string;
      message?: string;
      error_description?: string;
      error?: string;
    };
    return data.msg || data.error_description || data.message || data.error || fallback;
  } catch {
    return fallback;
  }
}

export async function sendAuthOtp(target: {
  phone?: string;
  email?: string;
}): Promise<{ ok: boolean; error?: string }> {
  if (!isCloudSyncConfigured()) {
    return { ok: false, error: 'Supabase Auth is not configured.' };
  }
  try {
    const redirectTo =
      typeof window !== 'undefined' && window.location?.origin?.startsWith('http')
        ? window.location.origin
        : undefined;

    const payload = target.phone
      ? { phone: normalizePhoneE164(target.phone), create_user: true }
      : {
          email: (target.email || '').trim().toLowerCase(),
          create_user: true,
          ...(redirectTo ? { options: { emailRedirectTo: redirectTo } } : {}),
        };

    const url =
      !target.phone && redirectTo
        ? `${getBaseUrl()}/auth/v1/otp?redirect_to=${encodeURIComponent(redirectTo)}`
        : `${getBaseUrl()}/auth/v1/otp`;

    const res = await fetch(url, {
      method: 'POST',
      headers: {
        ...getAuthHeaders(),
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const msg = await parseSupabaseError(res, 'Could not send verification code.');
      return { ok: false, error: msg };
    }
    return { ok: true };
  } catch {
    return { ok: false, error: 'Network error while sending OTP. Please check your connection.' };
  }
}

export async function verifyAuthOtp(params: {
  phone?: string;
  email?: string;
  token: string;
}): Promise<{ ok: boolean; error?: string }> {
  if (!isCloudSyncConfigured()) {
    return { ok: false, error: 'Supabase Auth is not configured.' };
  }
  try {
    const token = params.token.trim();
    const payload = params.phone
      ? { phone: normalizePhoneE164(params.phone), token, type: 'sms' }
      : { email: (params.email || '').trim().toLowerCase(), token, type: 'email' };

    const res = await fetch(`${getBaseUrl()}/auth/v1/verify`, {
      method: 'POST',
      headers: {
        ...getAuthHeaders(),
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const msg = await parseSupabaseError(res, 'Invalid or expired verification code.');
      return { ok: false, error: msg };
    }
    return { ok: true };
  } catch {
    return { ok: false, error: 'Network error while verifying code. Please try again.' };
  }
}

export interface VerifiedAuthUser {
  email?: string;
  phone?: string;
  fullName?: string;
  avatarUrl?: string;
}

/**
 * Starts real free Google OAuth sign-in via Supabase Auth.
 * Enable Google under Supabase -> Authentication -> Sign In / Providers -> Google.
 */
export function startGoogleOAuth(): { ok: boolean; error?: string } {
  if (!isCloudSyncConfigured() || typeof window === 'undefined') {
    return { ok: false, error: 'Supabase Auth is not configured.' };
  }
  const redirectTo = window.location.origin;
  const authUrl = `${getBaseUrl()}/auth/v1/authorize?provider=google&redirect_to=${encodeURIComponent(redirectTo)}`;
  window.location.assign(authUrl);
  return { ok: true };
}

/**
 * Checks whether Phone/Email/Google providers are currently enabled in Supabase.
 */
export async function fetchAuthProviderStatus(): Promise<{
  email: boolean;
  phone: boolean;
  google: boolean;
} | null> {
  if (!isCloudSyncConfigured()) return null;
  try {
    const res = await fetch(`${getBaseUrl()}/auth/v1/settings`, {
      headers: getReadHeaders(),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      external?: { email?: boolean; phone?: boolean; google?: boolean };
    };
    return {
      email: Boolean(data.external?.email),
      phone: Boolean(data.external?.phone),
      google: Boolean(data.external?.google),
    };
  } catch {
    return null;
  }
}

/**
 * Resolves a Supabase Magic Link or Google OAuth redirect (`#access_token=...`)
 * by verifying directly against `/auth/v1/user` and scrubbing tokens from the URL.
 */
export async function resolveMagicLinkSession(): Promise<VerifiedAuthUser | null> {
  if (!isCloudSyncConfigured() || typeof window === 'undefined') return null;
  const hash = window.location.hash;
  if (!hash || !hash.includes('access_token=')) return null;

  const params = new URLSearchParams(hash.replace(/^#/, ''));
  const accessToken = params.get('access_token');
  // Scrub hash immediately so tokens never remain in browser history
  window.history.replaceState(null, '', window.location.pathname + window.location.search);
  if (!accessToken) return null;

  try {
    const res = await fetch(`${getBaseUrl()}/auth/v1/user`, {
      headers: {
        apikey: SUPABASE_ANON_KEY || '',
        Authorization: `Bearer ${accessToken}`,
        Accept: 'application/json',
      },
    });
    if (!res.ok) return null;
    const user = (await res.json()) as {
      email?: string;
      phone?: string;
      user_metadata?: { full_name?: string; name?: string; avatar_url?: string; picture?: string };
    };
    if (!user.email && !user.phone) return null;
    return {
      email: user.email,
      phone: user.phone,
      fullName: user.user_metadata?.full_name || user.user_metadata?.name,
      avatarUrl: user.user_metadata?.avatar_url || user.user_metadata?.picture,
    };
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// 1. TRIPS
// ---------------------------------------------------------------------------

export async function pushTripToCloud(trip: TripState): Promise<boolean> {
  if (!isCloudSyncConfigured() || !trip.joinCode) return false;
  try {
    const res = await fetch(`${getBaseUrl()}/rest/v1/trips?on_conflict=join_code`, {
      method: 'POST',
      headers: getWriteHeaders(),
      body: JSON.stringify({
        join_code: trip.joinCode.toUpperCase(),
        trip_data: trip,
        updated_at: new Date().toISOString(),
      }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function pullTripFromCloud(joinCode: string): Promise<TripState | null> {
  if (!isCloudSyncConfigured()) return null;
  try {
    const code = joinCode.trim().toUpperCase();
    const res = await fetch(
      `${getBaseUrl()}/rest/v1/trips?join_code=eq.${encodeURIComponent(code)}&select=trip_data&limit=1`,
      { headers: getReadHeaders() }
    );
    if (!res.ok) return null;
    const rows = (await res.json()) as Array<{ trip_data: TripState }>;
    return rows[0]?.trip_data ?? null;
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// 2. RIDING CLUBS
// ---------------------------------------------------------------------------

interface ClubRow {
  id: string;
  name: string;
  city: string;
  member_count: number;
  weekly_ride_day: string;
  description: string;
  accent: string;
  last_message: string;
}

export async function fetchClubsFromCloud(): Promise<RidingClub[] | null> {
  if (!isCloudSyncConfigured()) return null;
  try {
    const res = await fetch(
      `${getBaseUrl()}/rest/v1/clubs?select=*&order=created_at.desc&limit=100`,
      { headers: getReadHeaders() }
    );
    if (!res.ok) return null;
    const rows = (await res.json()) as ClubRow[];
    return rows.map((r) => ({
      id: r.id,
      name: r.name,
      city: r.city,
      memberCount: r.member_count,
      weeklyRideDay: r.weekly_ride_day,
      reminderEnabled: false,
      joined: false,
      description: r.description,
      accent: r.accent,
      lastMessage: r.last_message,
    }));
  } catch {
    return null;
  }
}

export async function upsertClubToCloud(club: RidingClub): Promise<boolean> {
  if (!isCloudSyncConfigured()) return false;
  try {
    const res = await fetch(`${getBaseUrl()}/rest/v1/clubs?on_conflict=id`, {
      method: 'POST',
      headers: getWriteHeaders(),
      body: JSON.stringify({
        id: club.id,
        name: club.name,
        city: club.city,
        member_count: club.memberCount,
        weekly_ride_day: club.weeklyRideDay,
        description: club.description,
        accent: club.accent,
        last_message: club.lastMessage,
      }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function updateClubInCloud(
  clubId: string,
  patch: Partial<{ memberCount: number; lastMessage: string }>
): Promise<boolean> {
  if (!isCloudSyncConfigured()) return false;
  const body: Record<string, unknown> = {};
  if (patch.memberCount !== undefined) body.member_count = Math.max(0, patch.memberCount);
  if (patch.lastMessage !== undefined) body.last_message = patch.lastMessage;
  if (Object.keys(body).length === 0) return false;
  try {
    const res = await fetch(
      `${getBaseUrl()}/rest/v1/clubs?id=eq.${encodeURIComponent(clubId)}`,
      {
        method: 'PATCH',
        headers: getWriteHeaders('return=minimal'),
        body: JSON.stringify(body),
      }
    );
    return res.ok;
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------------------
// 3. COMMUNITY POSTS
// ---------------------------------------------------------------------------

interface PostRow {
  id: string;
  author_name: string;
  author_username: string;
  author_emoji: string;
  text: string;
  route_tag: string | null;
  distance_km: number | null;
  likes: number;
  comments: number;
  accent_from: string;
  accent_to: string;
  created_at: string;
}

export async function fetchPostsFromCloud(): Promise<SocialPost[] | null> {
  if (!isCloudSyncConfigured()) return null;
  try {
    const res = await fetch(
      `${getBaseUrl()}/rest/v1/posts?select=*&order=created_at.desc&limit=100`,
      { headers: getReadHeaders() }
    );
    if (!res.ok) return null;
    const rows = (await res.json()) as PostRow[];
    return rows.map((r) => ({
      id: r.id,
      authorName: r.author_name,
      authorUsername: r.author_username,
      authorEmoji: r.author_emoji,
      createdAt: formatRelativeLabel(r.created_at),
      text: r.text,
      routeTag: r.route_tag ?? undefined,
      distanceKm: r.distance_km ?? undefined,
      likes: r.likes,
      likedByMe: false,
      comments: r.comments,
      accentFrom: r.accent_from,
      accentTo: r.accent_to,
    }));
  } catch {
    return null;
  }
}

export async function insertPostToCloud(post: SocialPost): Promise<boolean> {
  if (!isCloudSyncConfigured()) return false;
  try {
    const res = await fetch(`${getBaseUrl()}/rest/v1/posts?on_conflict=id`, {
      method: 'POST',
      headers: getWriteHeaders(),
      body: JSON.stringify({
        id: post.id,
        author_name: post.authorName,
        author_username: post.authorUsername,
        author_emoji: post.authorEmoji,
        text: post.text,
        route_tag: post.routeTag ?? null,
        distance_km: post.distanceKm ?? null,
        likes: post.likes,
        comments: post.comments,
        accent_from: post.accentFrom,
        accent_to: post.accentTo,
      }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function updatePostLikesInCloud(postId: string, likes: number): Promise<boolean> {
  if (!isCloudSyncConfigured()) return false;
  try {
    const res = await fetch(
      `${getBaseUrl()}/rest/v1/posts?id=eq.${encodeURIComponent(postId)}`,
      {
        method: 'PATCH',
        headers: getWriteHeaders('return=minimal'),
        body: JSON.stringify({ likes: Math.max(0, likes) }),
      }
    );
    return res.ok;
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------------------
// 4. CLUB MESSAGES
// ---------------------------------------------------------------------------

interface ClubMsgRow {
  id: string;
  club_id: string;
  sender_name: string;
  text: string;
  created_at: string;
}

export async function fetchClubMessagesFromCloud(clubId: string): Promise<CloudClubMessage[] | null> {
  if (!isCloudSyncConfigured()) return null;
  try {
    const res = await fetch(
      `${getBaseUrl()}/rest/v1/club_messages?club_id=eq.${encodeURIComponent(clubId)}&select=*&order=created_at.asc&limit=100`,
      { headers: getReadHeaders() }
    );
    if (!res.ok) return null;
    const rows = (await res.json()) as ClubMsgRow[];
    return rows.map((r) => ({
      id: r.id,
      clubId: r.club_id,
      senderName: r.sender_name,
      text: r.text,
      timestamp: r.created_at,
    }));
  } catch {
    return null;
  }
}

export async function insertClubMessageToCloud(msg: CloudClubMessage): Promise<boolean> {
  if (!isCloudSyncConfigured()) return false;
  try {
    const res = await fetch(`${getBaseUrl()}/rest/v1/club_messages?on_conflict=id`, {
      method: 'POST',
      headers: getWriteHeaders(),
      body: JSON.stringify({
        id: msg.id,
        club_id: msg.clubId,
        sender_name: msg.senderName,
        text: msg.text,
        created_at: msg.timestamp,
      }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------------------
// 5. PUBLIC RIDES (DISCOVER MAP)
// ---------------------------------------------------------------------------

interface PublicRideRow {
  id: string;
  code: string;
  name: string;
  leader_name: string;
  leader_username: string;
  start_name: string;
  end_name: string;
  lat: number;
  lng: number;
  distance_km: number;
  rider_count: number;
  max_riders: number;
  when_bucket: PublicRide['when'];
  time_label: string;
  tags: string[];
}

export async function fetchPublicRidesFromCloud(): Promise<PublicRide[] | null> {
  if (!isCloudSyncConfigured()) return null;
  try {
    const res = await fetch(
      `${getBaseUrl()}/rest/v1/public_rides?select=*&order=created_at.desc&limit=100`,
      { headers: getReadHeaders() }
    );
    if (!res.ok) return null;
    const rows = (await res.json()) as PublicRideRow[];
    return rows.map((r) => ({
      id: r.id,
      code: r.code,
      name: r.name,
      leaderName: r.leader_name,
      leaderUsername: r.leader_username,
      startName: r.start_name,
      endName: r.end_name,
      lat: r.lat,
      lng: r.lng,
      distanceKm: r.distance_km,
      riderCount: r.rider_count,
      maxRiders: r.max_riders,
      when: r.when_bucket,
      timeLabel: r.time_label,
      tags: Array.isArray(r.tags) ? r.tags : [],
    }));
  } catch {
    return null;
  }
}

export async function upsertPublicRideToCloud(ride: PublicRide): Promise<boolean> {
  if (!isCloudSyncConfigured()) return false;
  try {
    const res = await fetch(`${getBaseUrl()}/rest/v1/public_rides?on_conflict=id`, {
      method: 'POST',
      headers: getWriteHeaders(),
      body: JSON.stringify({
        id: ride.id,
        code: ride.code,
        name: ride.name,
        leader_name: ride.leaderName,
        leader_username: ride.leaderUsername,
        start_name: ride.startName,
        end_name: ride.endName,
        lat: ride.lat,
        lng: ride.lng,
        distance_km: ride.distanceKm,
        rider_count: ride.riderCount,
        max_riders: ride.maxRiders,
        when_bucket: ride.when,
        time_label: ride.timeLabel,
        tags: ride.tags,
      }),
    });
    return res.ok;
  } catch {
    return false;
  }
}
