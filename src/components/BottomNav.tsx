import React from 'react';
import { Compass, Map, PlusCircle, Receipt, Users } from 'lucide-react';
import { useTrip } from '../store/TripContext';
import type { ScreenId } from '../types';

interface NavItem {
  id: ScreenId;
  label: string;
  icon: React.FC<{ className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'map', label: 'Map', icon: Map },
  { id: 'stops', label: 'Pit Stops', icon: Compass },
  { id: 'expenses', label: 'Expenses', icon: Receipt },
  { id: 'crew', label: 'Crew', icon: Users },
  { id: 'setup', label: 'Setup', icon: PlusCircle },
];

export const BottomNav: React.FC = () => {
  const { activeScreen, setActiveScreen, trip, pendingSyncCount } = useTrip();

  const stoppedCount = trip.vehicles.filter((v) => v.status !== 'moving').length;
  const lowBatCount = trip.members.filter((m) => m.batteryPct <= 20).length;

  return (
    <nav
      className="relative z-[500] rp-card border-x-0 border-b-0 px-1.5 pt-1.5 pb-safe shrink-0 shadow-[0_-4px_20px_rgba(15,23,42,0.06)] dark:shadow-[0_-4px_24px_rgba(0,0,0,0.45)]"
      aria-label="Primary navigation"
    >
      <div className="grid grid-cols-5 gap-1">
        {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
          const active = activeScreen === id;
          const badge =
            id === 'map' && stoppedCount > 0
              ? { count: stoppedCount, color: 'bg-red-500 text-white' }
              : id === 'crew' && lowBatCount > 0
                ? { count: lowBatCount, color: 'bg-amber-500 text-slate-950' }
                : id === 'expenses' && pendingSyncCount > 0
                  ? { count: pendingSyncCount, color: 'bg-amber-500 text-slate-950' }
                  : null;

          return (
            <button
              key={id}
              onClick={() => setActiveScreen(id)}
              className={`relative flex flex-col items-center justify-center gap-0.5 min-h-[54px] rounded-2xl transition-all cursor-pointer select-none ${
                active
                  ? 'text-orange-600 dark:text-orange-400 bg-orange-500/10 dark:bg-orange-500/15 font-semibold'
                  : 'rp-muted hover:bg-slate-500/8 font-medium'
              }`}
              aria-current={active ? 'page' : undefined}
            >
              <div className="relative">
                <Icon className={`w-5 h-5 transition-transform ${active ? 'scale-105 stroke-[2.4]' : 'stroke-[2]'}`} />
                {badge && (
                  <span
                    className={`absolute -top-1.5 -right-2.5 min-w-[17px] h-[17px] px-1 rounded-full text-[10px] font-bold flex items-center justify-center leading-none shadow-sm ${badge.color}`}
                  >
                    {badge.count}
                  </span>
                )}
              </div>
              <span className="text-[11px] leading-tight tracking-tight">{label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
