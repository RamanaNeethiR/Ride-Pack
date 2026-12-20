import type { PublicRide, RideHistoryItem, RidingClub, SocialPost } from '../types';

// Fresh start: no pre-filled sample clubs, posts, public rides, or ride history.
// Real records are created by users locally or synced via Supabase (supabase/schema.sql).
export const SEED_PUBLIC_RIDES: PublicRide[] = [];

export const SEED_CLUBS: RidingClub[] = [];

export const SEED_POSTS: SocialPost[] = [];

export const SEED_RIDE_HISTORY: RideHistoryItem[] = [];

export const DRIVING_AVATARS = [
  { id: 'sportbike' as const, label: 'Sport', emoji: '🏍️' },
  { id: 'cruiser' as const, label: 'Cruiser', emoji: '🛵' },
  { id: 'adventure' as const, label: 'ADV', emoji: '🚵' },
  { id: 'car' as const, label: 'Car', emoji: '🚗' },
  { id: 'suv' as const, label: 'SUV', emoji: '🚙' },
  { id: 'helmet' as const, label: 'Pro', emoji: '🪖' },
];
