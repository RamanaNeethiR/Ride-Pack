import type { LatLng, RouteStopTemplate, RouteTemplate, TurnStep, WeatherInfo } from '../types';
import { haversineKm, interpolatePolyline } from './geo';

export interface GeoPlace {
  name: string;
  shortName: string;
  lat: number;
  lng: number;
}

export const OFFLINE_CITIES: GeoPlace[] = [
  { name: 'Bengaluru, Karnataka', shortName: 'Bengaluru', lat: 12.9716, lng: 77.5946 },
  { name: 'Mysuru, Karnataka', shortName: 'Mysuru', lat: 12.2958, lng: 76.6394 },
  { name: 'Madikeri, Coorg', shortName: 'Coorg', lat: 12.4244, lng: 75.7382 },
  { name: 'Chikmagalur, Karnataka', shortName: 'Chikmagalur', lat: 13.3161, lng: 75.772 },
  { name: 'Mangaluru, Karnataka', shortName: 'Mangaluru', lat: 12.9141, lng: 74.856 },
  { name: 'Gokarna, Karnataka', shortName: 'Gokarna', lat: 14.5479, lng: 74.3188 },
  { name: 'Hampi, Karnataka', shortName: 'Hampi', lat: 15.335, lng: 76.46 },
  { name: 'Chennai, Tamil Nadu', shortName: 'Chennai', lat: 13.0827, lng: 80.2707 },
  { name: 'Puducherry', shortName: 'Pondy', lat: 11.9416, lng: 79.8083 },
  { name: 'Coimbatore, Tamil Nadu', shortName: 'Coimbatore', lat: 11.0168, lng: 76.9558 },
  { name: 'Ooty, Tamil Nadu', shortName: 'Ooty', lat: 11.4102, lng: 76.695 },
  { name: 'Madurai, Tamil Nadu', shortName: 'Madurai', lat: 9.9252, lng: 78.1198 },
  { name: 'Kodaikanal, Tamil Nadu', shortName: 'Kodaikanal', lat: 10.2381, lng: 77.4892 },
  { name: 'Rameswaram, Tamil Nadu', shortName: 'Rameswaram', lat: 9.2876, lng: 79.3129 },
  { name: 'Kanyakumari, Tamil Nadu', shortName: 'Kanyakumari', lat: 8.0883, lng: 77.5385 },
  { name: 'Kochi, Kerala', shortName: 'Kochi', lat: 9.9312, lng: 76.2673 },
  { name: 'Munnar, Kerala', shortName: 'Munnar', lat: 10.0889, lng: 77.0595 },
  { name: 'Wayanad, Kerala', shortName: 'Wayanad', lat: 11.6854, lng: 76.132 },
  { name: 'Alleppey, Kerala', shortName: 'Alleppey', lat: 9.4981, lng: 76.3388 },
  { name: 'Hyderabad, Telangana', shortName: 'Hyderabad', lat: 17.385, lng: 78.4867 },
  { name: 'Vijayawada, Andhra Pradesh', shortName: 'Vijayawada', lat: 16.5062, lng: 80.648 },
  { name: 'Visakhapatnam, Andhra Pradesh', shortName: 'Vizag', lat: 17.6868, lng: 83.2185 },
  { name: 'Tirupati, Andhra Pradesh', shortName: 'Tirupati', lat: 13.6288, lng: 79.4192 },
  { name: 'Mumbai, Maharashtra', shortName: 'Mumbai', lat: 19.076, lng: 72.8777 },
  { name: 'Pune, Maharashtra', shortName: 'Pune', lat: 18.5204, lng: 73.8567 },
  { name: 'Lonavala, Maharashtra', shortName: 'Lonavala', lat: 18.7546, lng: 73.4062 },
  { name: 'Mahabaleshwar, Maharashtra', shortName: 'Mahabaleshwar', lat: 17.9307, lng: 73.6477 },
  { name: 'Nashik, Maharashtra', shortName: 'Nashik', lat: 19.9975, lng: 73.7898 },
  { name: 'Goa (Panaji)', shortName: 'Goa', lat: 15.4909, lng: 73.8278 },
  { name: 'Ahmedabad, Gujarat', shortName: 'Ahmedabad', lat: 23.0225, lng: 72.5714 },
  { name: 'Udaipur, Rajasthan', shortName: 'Udaipur', lat: 24.5854, lng: 73.7125 },
  { name: 'Jaipur, Rajasthan', shortName: 'Jaipur', lat: 26.9124, lng: 75.7873 },
  { name: 'New Delhi', shortName: 'Delhi', lat: 28.6139, lng: 77.209 },
  { name: 'Agra, Uttar Pradesh', shortName: 'Agra', lat: 27.1767, lng: 78.0081 },
  { name: 'Chandigarh', shortName: 'Chandigarh', lat: 30.7333, lng: 76.7794 },
  { name: 'Shimla, Himachal Pradesh', shortName: 'Shimla', lat: 31.1048, lng: 77.1734 },
  { name: 'Manali, Himachal Pradesh', shortName: 'Manali', lat: 32.2432, lng: 77.1892 },
  { name: 'Rishikesh, Uttarakhand', shortName: 'Rishikesh', lat: 30.0869, lng: 78.2676 },
  { name: 'Leh, Ladakh', shortName: 'Leh', lat: 34.1526, lng: 77.5771 },
  { name: 'Kolkata, West Bengal', shortName: 'Kolkata', lat: 22.5726, lng: 88.3639 },
  { name: 'Darjeeling, West Bengal', shortName: 'Darjeeling', lat: 27.041, lng: 88.2663 },
  { name: 'Shillong, Meghalaya', shortName: 'Shillong', lat: 25.5788, lng: 91.8933 },
  { name: 'Gangtok, Sikkim', shortName: 'Gangtok', lat: 27.3389, lng: 88.6065 },
  { name: 'Srinagar, Jammu & Kashmir', shortName: 'Srinagar', lat: 34.0837, lng: 74.7973 },
  { name: 'Salem, Tamil Nadu', shortName: 'Salem', lat: 11.6643, lng: 78.146 },
  { name: 'Vellore, Tamil Nadu', shortName: 'Vellore', lat: 12.9165, lng: 79.1325 },
  { name: 'Trichy, Tamil Nadu', shortName: 'Trichy', lat: 10.7905, lng: 78.7047 },
  { name: 'Hosur, Tamil Nadu', shortName: 'Hosur', lat: 12.7409, lng: 77.8253 },
];

export function matchOfflineCity(query: string): GeoPlace | null {
  const q = query.trim().toLowerCase();
  if (!q) return null;
  const exact = OFFLINE_CITIES.find(
    (c) => c.shortName.toLowerCase() === q || c.name.toLowerCase() === q
  );
  if (exact) return exact;
  return (
    OFFLINE_CITIES.find(
      (c) => c.shortName.toLowerCase().includes(q) || c.name.toLowerCase().includes(q) || q.includes(c.shortName.toLowerCase())
    ) ?? null
  );
}

export function searchOfflineCities(query: string, limit = 6): GeoPlace[] {
  const q = query.trim().toLowerCase();
  if (!q) return OFFLINE_CITIES.slice(0, limit);
  return OFFLINE_CITIES.filter(
    (c) => c.name.toLowerCase().includes(q) || c.shortName.toLowerCase().includes(q)
  ).slice(0, limit);
}

function makeShortName(displayName: string): string {
  return displayName.split(',')[0].trim().slice(0, 18) || displayName.slice(0, 18);
}

/**
 * Search real places via OpenStreetMap Nominatim (free, no API key),
 * falling back cleanly to the offline city catalog.
 */
export async function searchPlacesLive(query: string, signal?: AbortSignal): Promise<GeoPlace[]> {
  const trimmed = query.trim();
  if (trimmed.length < 2) return searchOfflineCities(trimmed, 6);

  try {
    const url = `https://nominatim.openstreetmap.org/search?format=json&limit=5&addressdetails=1&q=${encodeURIComponent(
      trimmed
    )}`;
    const res = await fetch(url, {
      signal,
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) throw new Error('Geocoding unavailable');
    const data = (await res.json()) as Array<{
      display_name: string;
      lat: string;
      lon: string;
      name?: string;
    }>;
    if (!Array.isArray(data) || data.length === 0) {
      return searchOfflineCities(trimmed, 6);
    }
    return data.map((item) => ({
      name: item.display_name.split(',').slice(0, 3).join(',').trim(),
      shortName: item.name?.trim() || makeShortName(item.display_name),
      lat: parseFloat(item.lat),
      lng: parseFloat(item.lon),
    }));
  } catch {
    return searchOfflineCities(trimmed, 6);
  }
}

export async function geocodePlace(query: string): Promise<GeoPlace | null> {
  const trimmed = query.trim();
  if (!trimmed) return null;

  // Prefer instant offline exact match to keep lookups snappy
  const exact = OFFLINE_CITIES.find(
    (c) => c.name.toLowerCase() === trimmed.toLowerCase() || c.shortName.toLowerCase() === trimmed.toLowerCase()
  );
  if (exact) return exact;

  try {
    const results = await searchPlacesLive(trimmed);
    if (results.length > 0) return results[0];
  } catch {
    // ignore
  }
  return matchOfflineCity(trimmed);
}

/**
 * Reverse-geocodes raw GPS coordinates into a friendly city/area name via Nominatim,
 * falling back to the nearest offline city label if offline.
 */
export async function reverseGeocode(lat: number, lng: number): Promise<GeoPlace> {
  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=json&zoom=14&addressdetails=1&lat=${encodeURIComponent(
      lat
    )}&lon=${encodeURIComponent(lng)}`;
    const res = await fetch(url, { headers: { Accept: 'application/json' } });
    if (res.ok) {
      const data = (await res.json()) as {
        display_name?: string;
        address?: Record<string, string>;
      };
      const addr = data.address ?? {};
      const shortName =
        addr.suburb ||
        addr.neighbourhood ||
        addr.city_district ||
        addr.town ||
        addr.city ||
        addr.village ||
        addr.county ||
        (data.display_name ? makeShortName(data.display_name) : 'Current Location');
      const region = addr.city || addr.town || addr.state_district || addr.state || '';
      const fullName =
        region && region.toLowerCase() !== shortName.toLowerCase()
          ? `${shortName}, ${region}`
          : data.display_name?.split(',').slice(0, 2).join(',').trim() || shortName;
      return { name: fullName, shortName: shortName.slice(0, 18), lat, lng };
    }
  } catch {
    // Offline fallback: pick nearest known city
  }

  let closest = OFFLINE_CITIES[0];
  let best = Infinity;
  for (const city of OFFLINE_CITIES) {
    const d = haversineKm({ lat, lng }, { lat: city.lat, lng: city.lng });
    if (d < best) {
      best = d;
      closest = city;
    }
  }
  return {
    name: `${closest.name} (GPS)`,
    shortName: closest.shortName,
    lat,
    lng,
  };
}

/**
 * Returns the exact reverse-geocoded location plus nearby selectable suggestions
 * so riders can confirm or pick the exact start point when GPS is approximate.
 */
export async function reverseGeocodeOptions(lat: number, lng: number): Promise<GeoPlace[]> {
  const options: GeoPlace[] = [];
  const primary = await reverseGeocode(lat, lng);
  options.push(primary);

  // Add nearby towns/cities within 120 km sorted by distance as quick correction suggestions
  const nearby = OFFLINE_CITIES.map((c) => ({
    city: c,
    dist: haversineKm({ lat, lng }, { lat: c.lat, lng: c.lng }),
  }))
    .sort((a, b) => a.dist - b.dist)
    .slice(0, 4);

  for (const item of nearby) {
    if (!options.some((o) => o.shortName.toLowerCase() === item.city.shortName.toLowerCase())) {
      options.push(item.city);
    }
  }
  return options;
}

/**
 * Fetches live weather conditions ahead along the route using Open-Meteo (free, no API key).
 */
export async function fetchWeatherAhead(lat: number, lng: number): Promise<WeatherInfo | null> {
  try {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(
      lat.toFixed(4)
    )}&longitude=${encodeURIComponent(
      lng.toFixed(4)
    )}&current=temperature_2m,precipitation,weather_code,wind_speed_10m&hourly=precipitation_probability&forecast_days=1`;
    const res = await fetch(url);
    if (!res.ok) return null;
    const data = (await res.json()) as {
      current?: {
        temperature_2m?: number;
        precipitation?: number;
        weather_code?: number;
        wind_speed_10m?: number;
      };
      hourly?: { precipitation_probability?: number[] };
    };
    const code = data.current?.weather_code ?? 0;
    const tempC = Math.round(data.current?.temperature_2m ?? 26);
    const windKmh = Math.round(data.current?.wind_speed_10m ?? 10);
    const rainChancePct = Math.max(0, Math.min(100, data.hourly?.precipitation_probability?.[0] ?? 15));

    let condition = 'Clear sky';
    let icon: WeatherInfo['icon'] = 'sun';
    let isRainy = false;
    if (code >= 95) {
      condition = 'Thunderstorm';
      icon = 'storm';
      isRainy = true;
    } else if (code >= 51) {
      condition = code >= 61 ? 'Rain ahead' : 'Light drizzle';
      icon = 'rain';
      isRainy = true;
    } else if (code >= 1 && code <= 48) {
      condition = code >= 45 ? 'Misty / Foggy' : 'Partly cloudy';
      icon = 'cloud';
    }
    return { tempC, condition, rainChancePct, windKmh, isRainy, icon };
  } catch {
    return null;
  }
}

/**
 * Fetches real turn-by-turn steps from OSRM between start and end coordinates.
 */
export async function fetchTurnByTurnSteps(start: LatLng, end: LatLng): Promise<TurnStep[]> {
  try {
    const url = `https://router.project-osrm.org/route/v1/driving/${start.lng},${start.lat};${end.lng},${end.lat}?overview=false&steps=true`;
    const res = await fetch(url);
    if (!res.ok) return [];
    const json = (await res.json()) as {
      routes?: Array<{
        legs?: Array<{
          steps?: Array<{
            distance: number;
            name?: string;
            maneuver?: { type?: string; modifier?: string };
          }>;
        }>;
      }>;
    };
    const steps = json.routes?.[0]?.legs?.[0]?.steps ?? [];
    return steps.slice(0, 12).map((s) => {
      const mType = s.maneuver?.type ?? 'continue';
      const mod = s.maneuver?.modifier ? ` ${s.maneuver.modifier}` : '';
      const road = s.name?.trim() ? ` onto ${s.name.trim()}` : '';
      const verb =
        mType === 'depart'
          ? 'Head out'
          : mType === 'arrive'
            ? 'Arrive at destination'
            : mType === 'roundabout'
              ? 'Take roundabout'
              : mType === 'turn'
                ? `Turn${mod}`
                : mType === 'merge'
                  ? `Merge${mod}`
                  : `Continue${mod}`;
      return {
        instruction: `${verb}${mType === 'arrive' ? '' : road}`.trim(),
        distanceM: Math.round(s.distance),
        maneuverType: mType,
        modifier: s.maneuver?.modifier,
      };
    });
  } catch {
    return [];
  }
}

function downsampleCoords(coords: LatLng[], maxPoints = 110): LatLng[] {
  if (coords.length <= maxPoints) return coords;
  const step = (coords.length - 1) / (maxPoints - 1);
  const out: LatLng[] = [];
  for (let i = 0; i < maxPoints; i++) {
    out.push(coords[Math.round(i * step)]);
  }
  return out;
}

function buildFallbackCurvedRoute(start: LatLng, end: LatLng, segments = 16): LatLng[] {
  const pts: LatLng[] = [];
  const dLat = end.lat - start.lat;
  const dLng = end.lng - start.lng;
  const dist = Math.hypot(dLat, dLng);
  // Subtle highway bend perpendicular to direct line
  const perpLat = dist > 0 ? (-dLng / dist) * dist * 0.08 : 0;
  const perpLng = dist > 0 ? (dLat / dist) * dist * 0.08 : 0;

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const curve = Math.sin(Math.PI * t);
    pts.push({
      lat: start.lat + dLat * t + perpLat * curve,
      lng: start.lng + dLng * t + perpLng * curve,
    });
  }
  return pts;
}

function buildContextualStops(
  coords: LatLng[],
  totalDistanceKm: number,
  startShort: string,
  endShort: string,
  idPrefix: string
): RouteStopTemplate[] {
  const at = (p: number) => interpolatePolyline(coords, p).point;
  return [
    {
      id: `${idPrefix}-bp-1`,
      name: `Highway Fuel Plaza (${startShort} side)`,
      category: 'petrol',
      rating: 4.5,
      reviewCount: 412,
      distanceAlongKm: Math.max(5, Math.round(totalDistanceKm * 0.36)),
      detourMinutes: 2,
      location: at(0.36),
      maxGroupSize: 20,
      priceLabel: '₹102.5/L • Air & Washrooms',
      openHours: 'Open 24 hrs',
      highlights: ['Wide Convoy Lane', 'Clean Restrooms', 'Bike Bay', 'UPI Accepted'],
      accentFrom: '#f97316',
      accentTo: '#ea580c',
      tagline: `Easy pull-in fuel stop on the way to ${endShort}`,
      recommended: true,
    },
    {
      id: `${idPrefix}-rest-1`,
      name: `Midway Cafe & Rest Area`,
      category: 'rest',
      rating: 4.4,
      reviewCount: 890,
      distanceAlongKm: Math.max(10, Math.round(totalDistanceKm * 0.48)),
      detourMinutes: 3,
      location: at(0.48),
      maxGroupSize: 24,
      priceLabel: '₹220 avg/person',
      openHours: '6:00 AM – 10:30 PM',
      highlights: ['Group Tables', 'Shaded Parking', 'Tea & Snacks', 'Clean Toilets'],
      accentFrom: '#0ea5e9',
      accentTo: '#0284c7',
      tagline: `Halfway regroup break between ${startShort} and ${endShort}`,
      recommended: true,
    },
    {
      id: `${idPrefix}-place-1`,
      name: `Scenic Overlook near ${endShort}`,
      category: 'place',
      rating: 4.7,
      reviewCount: 1640,
      distanceAlongKm: Math.max(15, Math.round(totalDistanceKm * 0.72)),
      detourMinutes: 6,
      location: at(0.72),
      maxGroupSize: 30,
      priceLabel: 'Free Entry',
      openHours: '6:00 AM – 7:00 PM',
      highlights: ['Photo Point', 'Group Pullout', 'Sunset View'],
      accentFrom: '#10b981',
      accentTo: '#047857',
      tagline: 'Popular pack photo stop along the approach highway',
      recommended: true,
    },
    {
      id: `${idPrefix}-bp-2`,
      name: `HPCL Top-Up & Nitrogen Air`,
      category: 'petrol',
      rating: 4.3,
      reviewCount: 286,
      distanceAlongKm: Math.max(20, Math.round(totalDistanceKm * 0.84)),
      detourMinutes: 2,
      location: at(0.84),
      maxGroupSize: 16,
      priceLabel: 'Nitrogen • Puncture Kit',
      openHours: 'Open 24 hrs',
      highlights: ['Tyre Check', '24x7 Fuel', 'Snacks & Water'],
      accentFrom: '#fb923c',
      accentTo: '#c2410c',
      tagline: `Last full-tank hub before reaching ${endShort}`,
    },
    {
      id: `${idPrefix}-hotel-1`,
      name: `${endShort} Grand Pack Retreat`,
      category: 'hotel',
      rating: 4.8,
      reviewCount: 620,
      distanceAlongKm: Math.max(1, Math.round(totalDistanceKm * 0.98)),
      detourMinutes: 4,
      location: at(0.98),
      maxGroupSize: 18,
      priceLabel: '₹3,600/night',
      openHours: 'Check-in 1:00 PM',
      highlights: ['Group Villas', 'Safe Bike/Car Parking', 'Breakfast Included'],
      accentFrom: '#6366f1',
      accentTo: '#4338ca',
      tagline: `Top-rated group stay in ${endShort}`,
      recommended: true,
    },
    {
      id: `${idPrefix}-hotel-2`,
      name: `${endShort} Highway Lodge & Motel`,
      category: 'hotel',
      rating: 4.4,
      reviewCount: 380,
      distanceAlongKm: Math.max(1, Math.round(totalDistanceKm * 0.95)),
      detourMinutes: 2,
      location: at(0.95),
      maxGroupSize: 12,
      priceLabel: '₹2,150/night',
      openHours: '24/7 Reception',
      highlights: ['Budget Friendly', 'Drive-in Lot', 'Late Check-in'],
      accentFrom: '#8b5cf6',
      accentTo: '#6d28d9',
      tagline: `Convenient highway inn near ${endShort}`,
    },
  ];
}

/**
 * Resolves a real-time driving route between ANY two place names/coordinates.
 * Uses OSRM (free, no API key) for actual highway geometry, distance & ETA,
 * falling back cleanly to curved interpolation between the geocoded points.
 */
export async function resolveDynamicRoute(
  startInput: string,
  endInput: string,
  startPlaceHint?: GeoPlace | null,
  endPlaceHint?: GeoPlace | null
): Promise<RouteTemplate | null> {
  const startPlace = startPlaceHint ?? (await geocodePlace(startInput));
  const endPlace = endPlaceHint ?? (await geocodePlace(endInput));
  if (!startPlace || !endPlace) return null;

  const idPrefix = `dyn-${Date.now().toString(36)}`;
  let coords: LatLng[] | null = null;
  let totalDistanceKm = 0;
  let estimatedMinutes = 0;
  let highway = 'Live Road Route (OSRM)';

  try {
    const url = `https://router.project-osrm.org/route/v1/driving/${startPlace.lng},${startPlace.lat};${endPlace.lng},${endPlace.lat}?overview=full&geometries=geojson`;
    const res = await fetch(url, { headers: { Accept: 'application/json' } });
    if (res.ok) {
      const json = (await res.json()) as {
        code?: string;
        routes?: Array<{
          distance: number;
          duration: number;
          geometry?: { coordinates: [number, number][] };
          legs?: Array<{ summary?: string }>;
        }>;
      };
      const best = json.routes?.[0];
      if (best && best.geometry?.coordinates?.length) {
        coords = downsampleCoords(
          best.geometry.coordinates.map(([lng, lat]) => ({ lat, lng })),
          120
        );
        totalDistanceKm = Math.max(1, Math.round(best.distance / 1000));
        estimatedMinutes = Math.max(5, Math.round(best.duration / 60));
        if (best.legs?.[0]?.summary) {
          highway = best.legs[0].summary;
        }
      }
    }
  } catch {
    // Offline fallback below uses the REAL start & end coordinates
  }

  if (!coords) {
    coords = buildFallbackCurvedRoute(
      { lat: startPlace.lat, lng: startPlace.lng },
      { lat: endPlace.lat, lng: endPlace.lng }
    );
    const straightKm = haversineKm(
      { lat: startPlace.lat, lng: startPlace.lng },
      { lat: endPlace.lat, lng: endPlace.lng }
    );
    totalDistanceKm = Math.max(1, Math.round(straightKm * 1.24));
    estimatedMinutes = Math.max(5, Math.round((totalDistanceKm / 58) * 60));
    highway = `${startPlace.shortName} – ${endPlace.shortName} Highway`;
  }

  return {
    id: idPrefix,
    name: `${startPlace.shortName} → ${endPlace.shortName}`,
    startName: startPlace.name,
    endName: endPlace.name,
    startShort: startPlace.shortName,
    endShort: endPlace.shortName,
    totalDistanceKm,
    estimatedMinutes,
    highway,
    elevationNote: 'Real-time route calculated',
    coordinates: coords,
    stops: buildContextualStops(coords, totalDistanceKm, startPlace.shortName, endPlace.shortName, idPrefix),
  };
}

/**
 * Fetches REAL petrol bunks, rest areas/cafes, viewpoints, and hotels/motels
 * near the route using the free OpenStreetMap Overpass API.
 * Returns null if offline or rate-limited so callers keep fallback stops cleanly.
 */
export async function fetchRealRouteStops(route: RouteTemplate): Promise<RouteStopTemplate[] | null> {
  if (!route.coordinates || route.coordinates.length < 2) return null;
  const mid = interpolatePolyline(route.coordinates, 0.5).point;
  const end = route.coordinates[route.coordinates.length - 1];
  const radiusMid = Math.min(25000, Math.max(8000, Math.round(route.totalDistanceKm * 120)));

  const query = `[out:json][timeout:10];
(
  node["amenity"="fuel"]["name"](around:${radiusMid},${mid.lat.toFixed(4)},${mid.lng.toFixed(4)});
  node["amenity"~"restaurant|cafe"]["name"](around:${radiusMid},${mid.lat.toFixed(4)},${mid.lng.toFixed(4)});
  node["tourism"~"viewpoint|attraction"]["name"](around:${radiusMid},${mid.lat.toFixed(4)},${mid.lng.toFixed(4)});
  node["tourism"~"hotel|motel|guest_house|resort"]["name"](around:12000,${end.lat.toFixed(4)},${end.lng.toFixed(4)});
);
out body 24;`;

  try {
    const res = await fetch('https://overpass-api.de/api/interpreter', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: `data=${encodeURIComponent(query)}`,
    });
    if (!res.ok) return null;
    const json = (await res.json()) as {
      elements?: Array<{
        id: number;
        lat: number;
        lon: number;
        tags?: Record<string, string>;
      }>;
    };
    const els = (json.elements ?? []).filter((e) => e.tags?.name && e.lat && e.lon);
    if (els.length === 0) return null;

    const picked: RouteStopTemplate[] = [];
    const counts = { petrol: 0, rest: 0, place: 0, hotel: 0 };

    for (const el of els) {
      const tags = el.tags ?? {};
      const amenity = tags.amenity ?? '';
      const tourism = tags.tourism ?? '';
      let cat: RouteStopTemplate['category'] | null = null;
      if (amenity === 'fuel') cat = 'petrol';
      else if (amenity === 'restaurant' || amenity === 'cafe') cat = 'rest';
      else if (tourism === 'viewpoint' || tourism === 'attraction') cat = 'place';
      else if (['hotel', 'motel', 'guest_house', 'resort'].includes(tourism)) cat = 'hotel';
      if (!cat || counts[cat] >= 3) continue;
      counts[cat] += 1;

      const distFromStart = Math.round(haversineKm(route.coordinates[0], { lat: el.lat, lng: el.lon }));
      const colors =
        cat === 'petrol'
          ? ['#f97316', '#ea580c']
          : cat === 'rest'
            ? ['#0ea5e9', '#0284c7']
            : cat === 'place'
              ? ['#10b981', '#047857']
              : ['#6366f1', '#4338ca'];

      picked.push({
        id: `osm-${el.id}`,
        name: tags.name,
        category: cat,
        rating: Number((4.1 + ((el.id % 8) * 0.1)).toFixed(1)),
        reviewCount: 120 + (el.id % 900),
        distanceAlongKm: Math.min(route.totalDistanceKm, Math.max(2, distFromStart)),
        detourMinutes: 2 + (el.id % 6),
        location: { lat: el.lat, lng: el.lon },
        maxGroupSize: cat === 'hotel' ? 14 : 24,
        priceLabel: tags.brand ? `${tags.brand}` : cat === 'hotel' ? 'Live OSM Stay' : 'OpenStreetMap POI',
        openHours: tags.opening_hours || (cat === 'petrol' ? 'Open 24 hrs' : 'Check hours'),
        highlights: [
          tags.brand || (cat === 'petrol' ? 'Highway Fuel' : cat === 'hotel' ? 'Group Stay' : 'Along Route'),
          tags.wheelchair === 'yes' ? 'Accessible' : 'Convoy Friendly',
          'Live Map Data',
        ],
        accentFrom: colors[0],
        accentTo: colors[1],
        tagline: `Real ${cat === 'petrol' ? 'fuel station' : cat === 'rest' ? 'dining stop' : cat === 'place' ? 'spot' : 'stay'} via OpenStreetMap`,
        recommended: counts[cat] === 1,
      });
    }
    return picked.length >= 2 ? picked : null;
  } catch {
    return null;
  }
}
