import React, { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import { Calendar, Globe, MapPin, Plus, Users } from 'lucide-react';
import { useSuite } from '../store/SuiteContext';
import { useTrip } from '../store/TripContext';
import { haversineKm } from '../utils/geo';
import { escapeHtml } from '../utils/safe';

type DiscoverFilter = 'near' | 'today' | 'all';
const RADIUS_OPTIONS = [10, 25, 50, 100];

export const DiscoverScreen: React.FC = () => {
  const { setActiveScreen, trip, route, cloudSyncEnabled } = useTrip();
  const { publicRides, setRoomPrivacy, setPhase, joinPublicRide } = useSuite();

  const [filter, setFilter] = useState<DiscoverFilter>('all');
  const [radiusKm, setRadiusKm] = useState<number>(25);

  const mapRef = useRef<L.Map | null>(null);
  const mapElRef = useRef<HTMLDivElement | null>(null);
  const markerLayerRef = useRef<L.LayerGroup | null>(null);

  const userCenter = useMemo(() => {
    const myV = trip.vehicles.find((v) => v.isCurrentUserVehicle);
    if (myV?.liveLat !== undefined && myV?.liveLng !== undefined) {
      return { lat: myV.liveLat, lng: myV.liveLng };
    }
    return route.coordinates[0] ?? { lat: 12.9716, lng: 77.5946 };
  }, [route.coordinates, trip.vehicles]);

  const filteredRides = useMemo(() => {
    return publicRides
      .map((r) => ({
        ride: r,
        distFromMeKm: Math.round(haversineKm(userCenter, { lat: r.lat, lng: r.lng })),
      }))
      .filter(({ ride, distFromMeKm }) => {
        if (filter === 'today') return ride.when === 'today';
        if (filter === 'near') return distFromMeKm <= radiusKm;
        return true;
      })
      .sort((a, b) => a.distFromMeKm - b.distFromMeKm);
  }, [filter, publicRides, radiusKm, userCenter]);

  useEffect(() => {
    if (!mapElRef.current || mapRef.current) return;
    const map = L.map(mapElRef.current, { zoomControl: false, attributionControl: false }).setView(
      [userCenter.lat, userCenter.lng],
      7
    );
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 18,
      className: 'ridepack-osm-tiles',
    }).addTo(map);
    markerLayerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;
    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const layer = markerLayerRef.current;
    if (!map || !layer) return;
    layer.clearLayers();
    const pts: [number, number][] = [];

    for (const { ride } of filteredRides) {
      pts.push([ride.lat, ride.lng]);
      const icon = L.divIcon({
        className: 'ridepack-div-icon',
        html: `<div style="display:inline-flex;align-items:center;gap:4px;width:max-content;transform:translate(-50%,-50%);background:#f97316;color:#fff;font-size:10px;font-weight:800;padding:4px 9px;border-radius:9999px;border:2px solid #fff;box-shadow:0 4px 14px rgba(0,0,0,.45);">🏍️ ${escapeHtml(ride.name.split(' ').slice(0, 2).join(' '))}</div>`,
        iconSize: [0, 0],
      });
      L.marker([ride.lat, ride.lng], { icon }).addTo(layer);
    }

    if (pts.length > 0) {
      map.fitBounds(L.latLngBounds(pts).pad(0.25), { maxZoom: 10 });
    }
  }, [filteredRides]);

  return (
    <div className="h-full flex flex-col rp-surface">
      <header className="px-4 pt-safe pb-3 rp-card border-x-0 border-t-0 shrink-0 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-orange-400 flex items-center gap-1.5">
              <span>Public Convoys</span>
              <span
                className={`px-1.5 py-0.5 rounded normal-case tracking-normal font-bold text-[9px] ${
                  cloudSyncEnabled
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : 'bg-slate-500/20 text-slate-300'
                }`}
              >
                {cloudSyncEnabled ? 'Live Sync' : 'Local Only'}
              </span>
            </div>
            <h1 className="text-xl font-extrabold tracking-tight">Discover Rides</h1>
          </div>
          <button
            onClick={() => {
              setRoomPrivacy('public');
              setPhase('create');
              setActiveScreen('ride');
            }}
            className="min-h-[42px] px-3.5 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer shadow-md"
          >
            <Plus className="w-4 h-4" /> Host a public ride
          </button>
        </div>

        {/* Filter Chips */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {([
            { id: 'near', label: 'Near me' },
            { id: 'today', label: 'Today' },
            { id: 'all', label: 'All' },
          ] as { id: DiscoverFilter; label: string }[]).map((chip) => (
            <button
              key={chip.id}
              onClick={() => setFilter(chip.id)}
              className={`shrink-0 min-h-[38px] px-3.5 rounded-full text-xs font-bold border transition cursor-pointer ${
                filter === chip.id
                  ? 'bg-orange-500 text-white border-orange-500'
                  : 'rp-subtle rp-secondary rp-border'
              }`}
            >
              {chip.label}
            </button>
          ))}
          <span className="text-xs rp-muted pl-1 shrink-0">Radius:</span>
          {RADIUS_OPTIONS.map((km) => (
            <button
              key={km}
              onClick={() => {
                setRadiusKm(km);
                setFilter('near');
              }}
              className={`shrink-0 min-h-[36px] px-2.5 rounded-full text-[11px] font-mono-num font-bold border cursor-pointer ${
                filter === 'near' && radiusKm === km
                  ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                  : 'rp-subtle rp-muted rp-border'
              }`}
            >
              {km} km
            </button>
          ))}
        </div>
      </header>

      {/* Public Rides Map */}
      <div ref={mapElRef} className="h-[34%] w-full shrink-0 border-b rp-border" />

      {/* Public Ride Cards */}
      <main className="flex-1 overflow-y-auto thin-scroll px-4 py-3 space-y-3 pb-6">
        {filteredRides.length === 0 ? (
          <div className="rp-card rounded-3xl p-6 text-center space-y-2">
            <Globe className="w-9 h-9 mx-auto text-orange-400" />
            <div className="text-sm font-bold">
              {publicRides.length === 0 ? 'No public rides posted yet' : `No public rides within ${radiusKm} km`}
            </div>
            <p className="text-xs rp-muted">
              {publicRides.length === 0
                ? 'Tap "Host a public ride" above to list the first convoy on this map.'
                : 'Try increasing the radius, switching to "All", or host one yourself!'}
            </p>
          </div>
        ) : (
          filteredRides.map(({ ride, distFromMeKm }) => (
            <article key={ride.id} className="rp-card rounded-3xl p-4 space-y-2.5 shadow-sm">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="font-mono-num text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-orange-500/15 text-orange-400">
                      {ride.code}
                    </span>
                    <span className="text-[11px] rp-muted flex items-center gap-1">
                      <Calendar className="w-3 h-3" /> {ride.timeLabel}
                    </span>
                  </div>
                  <h2 className="text-[15px] font-extrabold mt-1 leading-snug">{ride.name}</h2>
                  <div className="text-[11px] rp-muted mt-0.5">
                    Led by <strong className="rp-secondary">{ride.leaderName}</strong> ({ride.leaderUsername})
                  </div>
                </div>
                <span className="text-[11px] font-mono-num font-bold text-emerald-400 shrink-0">
                  {distFromMeKm} km away
                </span>
              </div>

              <div className="text-xs rp-secondary flex items-center gap-3 flex-wrap">
                <span className="inline-flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-orange-400" /> {ride.startName.split(',')[0]} → {ride.endName.split(',')[0]}
                </span>
                <span className="font-mono-num">• {ride.distanceKm} km</span>
                <span className="inline-flex items-center gap-1 font-mono-num">
                  <Users className="w-3.5 h-3.5 text-sky-400" /> {ride.riderCount}/{ride.maxRiders}
                </span>
              </div>

              <div className="flex items-center justify-between gap-2 pt-1">
                <div className="flex gap-1 flex-wrap">
                  {ride.tags.slice(0, 2).map((t) => (
                    <span key={t} className="text-[10px] font-semibold px-2 py-0.5 rounded-full rp-subtle rp-muted">
                      {t}
                    </span>
                  ))}
                </div>
                <button
                  onClick={() => joinPublicRide(ride)}
                  className="min-h-[40px] px-4 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-xs font-extrabold cursor-pointer shrink-0"
                >
                  Join Ride
                </button>
              </div>
            </article>
          ))
        )}
      </main>
    </div>
  );
};
