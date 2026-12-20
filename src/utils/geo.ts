import type { LatLng } from '../types';

const EARTH_RADIUS_KM = 6371;

function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

export function haversineKm(a: LatLng, b: LatLng): number {
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const sinDLat = Math.sin(dLat / 2);
  const sinDLng = Math.sin(dLng / 2);
  const h = sinDLat * sinDLat + Math.cos(lat1) * Math.cos(lat2) * sinDLng * sinDLng;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function computeBearingDeg(a: LatLng, b: LatLng): number {
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const y = Math.sin(dLng) * Math.cos(lat2);
  const x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng);
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

export function interpolatePolyline(coords: LatLng[], progress: number): { point: LatLng; headingDeg: number } {
  if (coords.length === 0) {
    return { point: { lat: 12.9716, lng: 77.5946 }, headingDeg: 0 };
  }
  if (coords.length === 1) {
    return { point: coords[0], headingDeg: 0 };
  }
  const clamped = Math.max(0, Math.min(1, progress));
  const segLengths: number[] = [];
  let total = 0;
  for (let i = 0; i < coords.length - 1; i++) {
    const len = haversineKm(coords[i], coords[i + 1]);
    segLengths.push(len);
    total += len;
  }
  if (total === 0) {
    return { point: coords[0], headingDeg: 0 };
  }
  const target = clamped * total;
  let accum = 0;
  for (let i = 0; i < segLengths.length; i++) {
    const seg = segLengths[i];
    if (accum + seg >= target || i === segLengths.length - 1) {
      const localT = seg === 0 ? 0 : (target - accum) / seg;
      const a = coords[i];
      const b = coords[i + 1];
      return {
        point: {
          lat: a.lat + (b.lat - a.lat) * localT,
          lng: a.lng + (b.lng - a.lng) * localT,
        },
        headingDeg: computeBearingDeg(a, b),
      };
    }
    accum += seg;
  }
  return {
    point: coords[coords.length - 1],
    headingDeg: computeBearingDeg(coords[coords.length - 2], coords[coords.length - 1]),
  };
}

export function formatCurrency(amount: number): string {
  const abs = Math.round(Math.abs(amount));
  return `₹${abs.toLocaleString('en-IN')}`;
}

export function formatDuration(totalMinutes: number): string {
  const mins = Math.max(0, Math.round(totalMinutes));
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h === 0) return `${m} min`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

export function formatRelativeSync(secondsAgo: number): string {
  if (secondsAgo < 15) return 'Just now';
  if (secondsAgo < 60) return `${secondsAgo}s ago`;
  const mins = Math.floor(secondsAgo / 60);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  return `${hrs}h ago`;
}

export function formatTimeShort(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
}

export function formatDistanceDelta(km: number): string {
  if (Math.abs(km) < 0.15) return 'Right next to you';
  const formatted = Math.abs(km).toFixed(1);
  return km > 0 ? `${formatted} km ahead` : `${formatted} km behind`;
}

export function generateJoinCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

export function isSunsetHours(): boolean {
  const hour = new Date().getHours();
  return hour >= 18 || hour < 6;
}
