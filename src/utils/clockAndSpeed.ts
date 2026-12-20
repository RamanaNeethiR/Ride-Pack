import { haversineKm } from './geo.ts';

export interface GpsFix {
  lat: number;
  lng: number;
  timestampMs: number;
  accuracyM?: number | null;
}

/**
 * Returns the user's real current mobile device time as "HH:MM" (24h)
 * for time inputs and departure defaults.
 */
export function getCurrentTimeHHMM(date: Date = new Date()): string {
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

/**
 * Formats the user's real device clock cleanly (e.g., "9:05 pm").
 */
export function formatDeviceClock(date: Date = new Date()): string {
  return date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

/**
 * Formats a future ETA timestamp relative to the real device clock.
 */
export function formatEtaFromNow(etaMinutes: number, nowMs: number = Date.now()): string {
  const d = new Date(nowMs + Math.max(0, etaMinutes) * 60_000);
  return formatDeviceClock(d);
}

/**
 * Google Maps-style real GPS speed calculation (in km/h):
 * - Prefers hardware Doppler speed (`pos.coords.speed` in m/s).
 * - Falls back to delta distance / delta time between fixes when `speed` is null.
 * - Snaps stationary noise/jitter to 0 km/h so parked devices never show fake speeds.
 * - Filters wild GPS teleport spikes (> 220 km/h).
 */
export function computeGpsSpeedKmh(params: {
  reportedSpeedMs: number | null | undefined;
  accuracyM?: number | null;
  prevFix?: GpsFix | null;
  currFix: GpsFix;
}): number {
  const { reportedSpeedMs, accuracyM, prevFix, currFix } = params;

  // Reject very noisy indoor fixes so speed stays cleanly at 0 km/h when parked indoors
  if (typeof accuracyM === 'number' && accuracyM > 120) {
    return 0;
  }

  let rawKmh: number | null = null;

  if (typeof reportedSpeedMs === 'number' && Number.isFinite(reportedSpeedMs) && reportedSpeedMs >= 0) {
    rawKmh = reportedSpeedMs * 3.6;
  } else if (prevFix) {
    const dtHours = (currFix.timestampMs - prevFix.timestampMs) / 3_600_000;
    if (dtHours > 0.0001 && dtHours < 0.05) {
      const distKm = haversineKm(
        { lat: prevFix.lat, lng: prevFix.lng },
        { lat: currFix.lat, lng: currFix.lng }
      );
      // Ignore tiny < 8m GPS drift when stationary
      if (distKm < 0.008) {
        return 0;
      }
      rawKmh = distKm / dtHours;
    }
  }

  if (rawKmh === null || !Number.isFinite(rawKmh)) return 0;
  // Snap slow jitter (< 2 km/h) cleanly to 0 km/h like Google Maps
  if (rawKmh < 2) return 0;
  // Reject impossible teleport spikes
  if (rawKmh > 220) return 0;

  return Math.round(rawKmh);
}

/**
 * 3-sample rolling average speedometer smoother (Google Maps / Waze style):
 * - Smooths out ±2-3 km/h GPS jitter while cruising on highways.
 * - Immediately returns 0 when the latest reading is 0 so stopping feels crisp.
 */
export function smoothSpeedKmh(history: number[], nextSpeedKmh: number, windowSize = 3): {
  smoothed: number;
  nextHistory: number[];
} {
  if (nextSpeedKmh <= 0) {
    return { smoothed: 0, nextHistory: [0] };
  }
  const nextHistory = [...history, nextSpeedKmh].slice(-windowSize);
  const sum = nextHistory.reduce((acc, v) => acc + v, 0);
  return {
    smoothed: Math.round(sum / nextHistory.length),
    nextHistory,
  };
}
