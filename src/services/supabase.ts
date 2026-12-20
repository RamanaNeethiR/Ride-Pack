import type { TripState } from '../types';

/**
 * Optional zero-dependency Supabase REST cloud sync adapter.
 * When VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY are configured in .env,
 * trips automatically sync across multiple phones by 6-character join_code.
 * When unconfigured, RidePack works seamlessly offline/locally.
 */

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export function isCloudSyncConfigured(): boolean {
  return Boolean(SUPABASE_URL?.trim() && SUPABASE_ANON_KEY?.trim());
}

function getHeaders(): HeadersInit {
  return {
    apikey: SUPABASE_ANON_KEY || '',
    Authorization: `Bearer ${SUPABASE_ANON_KEY || ''}`,
    'Content-Type': 'application/json',
    Prefer: 'resolution=merge-duplicates,return=minimal',
  };
}

export async function pushTripToCloud(trip: TripState): Promise<boolean> {
  if (!isCloudSyncConfigured() || !trip.joinCode) return false;
  try {
    const base = (SUPABASE_URL || '').replace(/\/$/, '');
    const res = await fetch(`${base}/rest/v1/trips?on_conflict=join_code`, {
      method: 'POST',
      headers: getHeaders(),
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
    const base = (SUPABASE_URL || '').replace(/\/$/, '');
    const res = await fetch(
      `${base}/rest/v1/trips?join_code=eq.${encodeURIComponent(code)}&select=trip_data&limit=1`,
      {
        headers: {
          apikey: SUPABASE_ANON_KEY || '',
          Authorization: `Bearer ${SUPABASE_ANON_KEY || ''}`,
          Accept: 'application/json',
        },
      }
    );
    if (!res.ok) return null;
    const rows = (await res.json()) as Array<{ trip_data: TripState }>;
    return rows[0]?.trip_data ?? null;
  } catch {
    return null;
  }
}
