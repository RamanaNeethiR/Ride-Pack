import React from 'react';
import { Compass, MessageSquare, Navigation, User, Users } from 'lucide-react';
import { useTrip } from '../store/TripContext';
import type { ScreenId } from '../types';

interface NavItem {
  id: ScreenId;
  label: string;
  icon: React.FC<{ className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'ride', label: 'Ride', icon: Navigation },
  { id: 'discover', label: 'Discover', icon: Compass },
  { id: 'social', label: 'Social', icon: Users },
  { id: 'messages', label: 'Messages', icon: MessageSquare },
  { id: 'profile', label: 'Profile', icon: User },
];

export const BottomNav: React.FC = () => {
  const { activeScreen, setActiveScreen, unreadMessagesCount } = useTrip();

  const resolvedActive: ScreenId =
    activeScreen === 'map' || activeScreen === 'setup'
      ? 'ride'
      : activeScreen === 'stops' || activeScreen === 'expenses' || activeScreen === 'crew'
        ? 'social'
        : activeScreen;

  return (
    <nav
      className="relative z-[500] rp-card border-x-0 border-b-0 px-1.5 pt-1.5 pb-safe shrink-0 shadow-[0_-4px_24px_rgba(0,0,0,0.4)]"
      aria-label="Primary navigation"
    >
      <div className="grid grid-cols-5 gap-1">
        {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
          const active = resolvedActive === id;
          const badgeCount = id === 'messages' ? unreadMessagesCount : 0;

          return (
            <button
              key={id}
              onClick={() => setActiveScreen(id)}
              className={`relative flex flex-col items-center justify-center gap-0.5 min-h-[54px] rounded-2xl transition-all cursor-pointer select-none ${
                active
                  ? 'text-orange-500 bg-orange-500/14 font-bold'
                  : 'rp-muted hover:bg-slate-500/10 font-medium'
              }`}
              aria-current={active ? 'page' : undefined}
            >
              <div className="relative">
                <Icon className={`w-5 h-5 transition-transform ${active ? 'scale-105 stroke-[2.5]' : 'stroke-[2]'}`} />
                {badgeCount > 0 && (
                  <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-[16px] px-1 rounded-full text-[9px] font-extrabold flex items-center justify-center bg-orange-500 text-white leading-none">
                    {Math.min(99, badgeCount)}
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
