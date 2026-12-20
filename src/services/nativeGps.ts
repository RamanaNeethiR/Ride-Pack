import { Capacitor } from '@capacitor/core';
import { Geolocation, type Position } from '@capacitor/geolocation';

export interface LiveGpsSample {
  latitude: number;
  longitude: number;
  speedMs: number | null;
  headingDeg: number | null;
  accuracyM: number | null;
  timestampMs: number;
}

function fromCapacitor(pos: Position): LiveGpsSample {
  return {
    latitude: pos.coords.latitude,
    longitude: pos.coords.longitude,
    speedMs: pos.coords.speed ?? null,
    headingDeg: pos.coords.heading ?? null,
    accuracyM: pos.coords.accuracy ?? null,
    timestampMs: pos.timestamp || Date.now(),
  };
}

function fromBrowser(pos: GeolocationPosition): LiveGpsSample {
  return {
    latitude: pos.coords.latitude,
    longitude: pos.coords.longitude,
    speedMs: pos.coords.speed,
    headingDeg: pos.coords.heading,
    accuracyM: pos.coords.accuracy,
    timestampMs: pos.timestamp || Date.now(),
  };
}

export async function getCurrentGpsFix(): Promise<LiveGpsSample | null> {
  try {
    if (Capacitor.isNativePlatform()) {
      const perms = await Geolocation.requestPermissions().catch(() => null);
      if (perms && perms.location === 'denied') return null;
      const pos = await Geolocation.getCurrentPosition({
        enableHighAccuracy: true,
        timeout: 12000,
      });
      return fromCapacitor(pos);
    }

    if (typeof navigator === 'undefined' || !navigator.geolocation) return null;
    return await new Promise<LiveGpsSample | null>((resolve) => {
      navigator.geolocation.getCurrentPosition(
        (pos) => resolve(fromBrowser(pos)),
        () => resolve(null),
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 15000 }
      );
    });
  } catch {
    return null;
  }
}

export function startLiveGpsWatch(
  onSample: (sample: LiveGpsSample) => void,
  onError: () => void
): () => void {
  let cancelled = false;
  let capWatchId: string | null = null;
  let webWatchId: number | null = null;

  if (Capacitor.isNativePlatform()) {
    (async () => {
      try {
        const perms = await Geolocation.requestPermissions().catch(() => null);
        if (cancelled) return;
        if (perms && perms.location === 'denied') {
          onError();
          return;
        }
        const id = await Geolocation.watchPosition(
          { enableHighAccuracy: true, maximumAge: 2000, timeout: 15000 },
          (pos, err) => {
            if (cancelled) return;
            if (err || !pos) {
              onError();
              return;
            }
            onSample(fromCapacitor(pos));
          }
        );
        if (cancelled) {
          Geolocation.clearWatch({ id }).catch(() => {});
        } else {
          capWatchId = id;
        }
      } catch {
        if (!cancelled) onError();
      }
    })();
  } else if (typeof navigator !== 'undefined' && navigator.geolocation) {
    webWatchId = navigator.geolocation.watchPosition(
      (pos) => {
        if (!cancelled) onSample(fromBrowser(pos));
      },
      () => {
        if (!cancelled) onError();
      },
      { enableHighAccuracy: true, maximumAge: 2000, timeout: 15000 }
    );
  } else {
    onError();
  }

  return () => {
    cancelled = true;
    if (capWatchId !== null) {
      Geolocation.clearWatch({ id: capWatchId }).catch(() => {});
    }
    if (webWatchId !== null && typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.clearWatch(webWatchId);
    }
  };
}
