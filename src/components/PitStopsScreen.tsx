import React, { useMemo, useState } from 'react';
import {
  ArrowUpDown,
  BedDouble,
  Camera,
  Check,
  Clock,
  Coffee,
  Flag,
  Fuel,
  MapPin,
  Minus,
  Navigation,
  Plus,
  Star,
  Users,
} from 'lucide-react';
import { useTrip } from '../store/TripContext';
import type { RouteStopTemplate, StopCategory } from '../types';

type FilterChip = 'all' | StopCategory;
type SortMode = 'nearest' | 'rating';

const FILTER_CHIPS: { id: FilterChip; label: string; icon: React.FC<{ className?: string }> }[] = [
  { id: 'all', label: 'All', icon: Navigation },
  { id: 'petrol', label: 'Petrol Bunks', icon: Fuel },
  { id: 'rest', label: 'Rest Areas', icon: Coffee },
  { id: 'place', label: 'Places to Visit', icon: Camera },
  { id: 'hotel', label: 'Hotels & Motels', icon: BedDouble },
];

const CATEGORY_LABEL: Record<StopCategory, string> = {
  petrol: 'Petrol Bunk',
  rest: 'Rest Area',
  place: 'Place to Visit',
  hotel: 'Hotel & Motel',
};

const StopArtBanner: React.FC<{ stop: RouteStopTemplate }> = ({ stop }) => {
  const Icon =
    stop.category === 'petrol'
      ? Fuel
      : stop.category === 'rest'
        ? Coffee
        : stop.category === 'place'
          ? Camera
          : BedDouble;

  return (
    <div
      className="relative h-32 w-full overflow-hidden rounded-t-[22px]"
      style={{
        background: `linear-gradient(135deg, ${stop.accentFrom} 0%, ${stop.accentTo} 100%)`,
      }}
    >
      {/* Subtle scenic geometric SVG art — 100% offline-safe */}
      <svg
        viewBox="0 0 400 130"
        preserveAspectRatio="none"
        className="absolute inset-0 w-full h-full opacity-22"
        aria-hidden="true"
      >
        <circle cx="330" cy="30" r="46" fill="white" fillOpacity="0.45" />
        <path d="M0 105 Q90 60 185 92 T400 72 L400 130 L0 130 Z" fill="black" fillOpacity="0.28" />
        <path d="M0 118 Q130 78 240 108 T400 94 L400 130 L0 130 Z" fill="white" fillOpacity="0.18" />
        <line x1="0" y1="118" x2="400" y2="118" stroke="white" strokeWidth="2" strokeDasharray="10 8" strokeOpacity="0.5" />
      </svg>

      {/* Top row badges */}
      <div className="relative z-10 p-3 flex items-start justify-between gap-2">
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="inline-flex items-center gap-1 bg-black/35 backdrop-blur-sm text-white text-[11px] font-bold px-2.5 py-1 rounded-full">
            <Icon className="w-3.5 h-3.5" /> {CATEGORY_LABEL[stop.category]}
          </span>
          {stop.recommended && (
            <span className="inline-flex items-center gap-1 bg-amber-400 text-slate-950 text-[10px] font-extrabold uppercase tracking-wide px-2 py-1 rounded-full shadow-sm">
              Top Pick
            </span>
          )}
        </div>

        <span className="inline-flex items-center gap-1 bg-white text-slate-900 font-mono-num text-[12px] font-extrabold px-2.5 py-1 rounded-full shadow-md shrink-0">
          <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
          {stop.rating.toFixed(1)}
        </span>
      </div>

      {/* Bottom tagline & price */}
      <div className="absolute bottom-2.5 left-3 right-3 z-10 flex items-end justify-between gap-2">
        <span className="text-[11px] font-semibold text-white/95 drop-shadow truncate">{stop.tagline}</span>
        {stop.priceLabel && (
          <span className="text-[10px] font-bold bg-black/40 backdrop-blur-sm text-white px-2 py-0.5 rounded-full shrink-0">
            {stop.priceLabel}
          </span>
        )}
      </div>
    </div>
  );
};

export const PitStopsScreen: React.FC = () => {
  const { trip, route, currentUser, setGroupStop, setActiveScreen } = useTrip();

  const [category, setCategory] = useState<FilterChip>('all');
  const [sortOverride, setSortOverride] = useState<SortMode | null>(null);
  const [guestFilter, setGuestFilter] = useState<number>(trip.totalTravelers);
  const [showGroupEdit, setShowGroupEdit] = useState(false);

  // Smart default sort: Highest Rated for hotels, Nearest Along Route otherwise
  const effectiveSort: SortMode = sortOverride ?? (category === 'hotel' ? 'rating' : 'nearest');

  const myVehicle = trip.vehicles.find((v) => v.id === currentUser.vehicleId) ?? trip.vehicles[0];
  const myKm = (myVehicle?.progress ?? 0.35) * route.totalDistanceKm;

  const filteredStops = useMemo(() => {
    let items = route.stops.filter((s) => {
      if (category !== 'all' && s.category !== category) return false;
      // Filter hotels and group rest stops by capacity
      if (s.category === 'hotel' && s.maxGroupSize < guestFilter) return false;
      return true;
    });

    items = [...items].sort((a, b) => {
      if (effectiveSort === 'rating') {
        if (b.rating !== a.rating) return b.rating - a.rating;
        return b.reviewCount - a.reviewCount;
      }
      // Nearest along route (prioritize upcoming stops ahead of user)
      const aDelta = a.distanceAlongKm - myKm;
      const bDelta = b.distanceAlongKm - myKm;
      const aAhead = aDelta >= -2;
      const bAhead = bDelta >= -2;
      if (aAhead && !bAhead) return -1;
      if (!aAhead && bAhead) return 1;
      return Math.abs(aDelta) - Math.abs(bDelta);
    });

    return items;
  }, [route.stops, category, guestFilter, effectiveSort, myKm]);

  const hiddenSmallHotelsCount = useMemo(() => {
    if (category !== 'hotel' && category !== 'all') return 0;
    return route.stops.filter((s) => s.category === 'hotel' && s.maxGroupSize < guestFilter).length;
  }, [route.stops, category, guestFilter]);

  const handleSelectChip = (id: FilterChip) => {
    setCategory(id);
    setSortOverride(null); // reset to smart default for each tab
  };

  return (
    <div className="h-full flex flex-col rp-surface">
      {/* Header */}
      <header className="rp-card border-x-0 border-t-0 pt-safe shrink-0 z-10 shadow-sm">
        <div className="px-4 pb-2.5 flex items-center justify-between gap-2">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-orange-600 dark:text-orange-400">
              {route.startShort} → {route.endShort}
            </div>
            <h1 className="text-xl font-extrabold tracking-tight">Pit Stops &amp; Stays</h1>
          </div>
          <button
            onClick={() => setActiveScreen('map')}
            className="min-h-[42px] px-3 rounded-xl rp-subtle border rp-border text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <MapPin className="w-4 h-4 text-orange-500" /> Map
          </button>
        </div>

        {/* Horizontal Filter Chips */}
        <div className="flex gap-2 overflow-x-auto no-scrollbar px-4 pb-3">
          {FILTER_CHIPS.map(({ id, label, icon: Icon }) => {
            const active = category === id;
            return (
              <button
                key={id}
                onClick={() => handleSelectChip(id)}
                className={`shrink-0 min-h-[44px] px-3.5 rounded-full text-xs font-bold flex items-center gap-1.5 transition border cursor-pointer ${
                  active
                    ? 'bg-slate-900 text-white border-slate-900 dark:bg-orange-500 dark:border-orange-500 shadow-sm'
                    : 'rp-subtle rp-secondary rp-border hover:border-orange-400'
                }`}
              >
                <Icon className="w-4 h-4" />
                {label}
              </button>
            );
          })}
        </div>

        {/* Sort & Group Filter Bar */}
        <div className="px-4 pb-3 flex items-center justify-between gap-2 border-t rp-border pt-2.5">
          <button
            onClick={() => setShowGroupEdit((v) => !v)}
            className="min-h-[40px] px-3 rounded-xl bg-blue-500/10 dark:bg-blue-500/18 text-blue-700 dark:text-blue-300 border border-blue-500/25 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <Users className="w-3.5 h-3.5" />
            <span>{guestFilter} guests</span>
          </button>

          <button
            onClick={() => setSortOverride(effectiveSort === 'rating' ? 'nearest' : 'rating')}
            className="min-h-[40px] px-3 rounded-xl rp-subtle border rp-border text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <ArrowUpDown className="w-3.5 h-3.5 text-orange-500" />
            <span>{effectiveSort === 'rating' ? 'Highest Rated' : 'Nearest Along Route'}</span>
          </button>
        </div>

        {showGroupEdit && (
          <div className="px-4 pb-3 flex items-center justify-between gap-3 border-t rp-border pt-2.5 animate-fade-up">
            <span className="text-xs font-semibold rp-secondary">Filter stays fitting at least:</span>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setGuestFilter((g) => Math.max(1, g - 1))}
                className="w-10 h-10 rounded-xl rp-subtle border rp-border flex items-center justify-center cursor-pointer"
                aria-label="Fewer guests"
              >
                <Minus className="w-4 h-4" />
              </button>
              <span className="font-mono-num text-sm font-extrabold w-7 text-center">{guestFilter}</span>
              <button
                onClick={() => setGuestFilter((g) => Math.min(30, g + 1))}
                className="w-10 h-10 rounded-xl bg-slate-900 dark:bg-orange-500 text-white flex items-center justify-center cursor-pointer"
                aria-label="More guests"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </header>

      {/* Scrollable Results List */}
      <main className="flex-1 overflow-y-auto thin-scroll px-4 py-3.5 space-y-3.5 pb-8">
        {hiddenSmallHotelsCount > 0 && (
          <div className="rounded-2xl bg-indigo-500/10 dark:bg-indigo-500/15 border border-indigo-500/25 px-3.5 py-2.5 text-xs text-indigo-800 dark:text-indigo-200 flex items-center justify-between gap-2">
            <span>
              Hiding <strong>{hiddenSmallHotelsCount}</strong> small stay{hiddenSmallHotelsCount > 1 ? 's' : ''} that
              can&apos;t fit {guestFilter} guests.
            </span>
            <button
              onClick={() => setGuestFilter(2)}
              className="font-bold underline shrink-0 cursor-pointer"
            >
              Show all
            </button>
          </div>
        )}

        {filteredStops.length === 0 ? (
          <div className="rp-card rounded-3xl p-8 text-center">
            <BedDouble className="w-10 h-10 mx-auto rp-muted mb-2" />
            <div className="font-bold text-sm">No matching stops for {guestFilter} guests</div>
            <p className="text-xs rp-muted mt-1">Try lowering the group size filter or switching category.</p>
          </div>
        ) : (
          filteredStops.map((stop) => {
            const isActiveStop = trip.activeGroupStopId === stop.id;
            const deltaKm = Math.round(stop.distanceAlongKm - myKm);
            const distText =
              deltaKm >= 0
                ? `${deltaKm} km ahead`
                : `${Math.abs(deltaKm)} km behind`;

            return (
              <article
                key={stop.id}
                className={`rp-card rounded-[24px] overflow-hidden shadow-sm transition ${
                  isActiveStop ? 'ring-2 ring-amber-500 border-amber-500' : ''
                }`}
              >
                <StopArtBanner stop={stop} />

                <div className="p-3.5 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h2 className="text-[15px] font-extrabold leading-snug">{stop.name}</h2>
                      <div className="text-[12px] rp-muted flex items-center gap-1.5 mt-0.5 flex-wrap">
                        <span className="font-mono-num font-semibold text-orange-600 dark:text-orange-400">
                          +{stop.detourMinutes} min off route
                        </span>
                        <span>•</span>
                        <span className="font-mono-num">{distText}</span>
                      </div>
                    </div>
                    <span className="text-[11px] rp-muted font-medium shrink-0">
                      {stop.reviewCount.toLocaleString('en-IN')} reviews
                    </span>
                  </div>

                  {/* Metadata row */}
                  <div className="flex items-center gap-3 text-[11px] rp-secondary font-medium flex-wrap">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 rp-muted" /> {stop.openHours}
                    </span>
                    {stop.category === 'hotel' && (
                      <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-semibold">
                        <Users className="w-3.5 h-3.5" /> Fits up to {stop.maxGroupSize} guests
                      </span>
                    )}
                  </div>

                  {/* Highlight amenity pills */}
                  <div className="flex flex-wrap gap-1.5">
                    {stop.highlights.map((h) => (
                      <span
                        key={h}
                        className="text-[11px] font-semibold px-2.5 py-1 rounded-full rp-subtle rp-secondary"
                      >
                        {h}
                      </span>
                    ))}
                  </div>

                  {/* Action button */}
                  <div className="flex items-center gap-2 pt-1">
                    <button
                      onClick={() => setGroupStop(isActiveStop ? null : stop.id)}
                      className={`flex-1 min-h-[48px] rounded-2xl text-sm font-bold flex items-center justify-center gap-2 transition cursor-pointer active:scale-[0.98] ${
                        isActiveStop
                          ? 'bg-amber-500 text-slate-950 shadow-sm'
                          : 'bg-slate-900 text-white hover:bg-slate-800 dark:bg-orange-500 dark:hover:bg-orange-600'
                      }`}
                    >
                      {isActiveStop ? (
                        <>
                          <Check className="w-4.5 h-4.5 stroke-[2.6]" /> Group Stop Active (Tap to Clear)
                        </>
                      ) : (
                        <>
                          <Flag className="w-4 h-4" /> Set as Group Stop
                        </>
                      )}
                    </button>

                    {isActiveStop && (
                      <button
                        onClick={() => setActiveScreen('map')}
                        className="min-h-[48px] px-3.5 rounded-2xl rp-subtle border rp-border text-xs font-bold cursor-pointer hover:opacity-90 shrink-0"
                      >
                        View
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })
        )}
      </main>
    </div>
  );
};
