import React, { Suspense, lazy, useState } from 'react';
import { Loader2, Maximize2, Minimize2, Navigation } from 'lucide-react';
import { BottomNav } from './components/BottomNav';
import { LoginScreen } from './components/LoginScreen';
import { ToastStack } from './components/Toast';
import { SuiteProvider } from './store/SuiteContext';
import { TripProvider, useTrip } from './store/TripContext';

// Lazy-load every screen so mobile load times stay ultra-fast
const RideHubScreen = lazy(() =>
  import('./components/RideHubScreen').then((m) => ({ default: m.RideHubScreen }))
);
const DiscoverScreen = lazy(() =>
  import('./components/DiscoverScreen').then((m) => ({ default: m.DiscoverScreen }))
);
const SocialScreen = lazy(() =>
  import('./components/SocialScreen').then((m) => ({ default: m.SocialScreen }))
);
const MessagesScreen = lazy(() =>
  import('./components/MessagesScreen').then((m) => ({ default: m.MessagesScreen }))
);
const ProfileScreen = lazy(() =>
  import('./components/ProfileScreen').then((m) => ({ default: m.ProfileScreen }))
);
const ConvoyMapScreen = lazy(() =>
  import('./components/ConvoyMapScreen').then((m) => ({ default: m.ConvoyMapScreen }))
);
const PitStopsScreen = lazy(() =>
  import('./components/PitStopsScreen').then((m) => ({ default: m.PitStopsScreen }))
);
const ExpensesScreen = lazy(() =>
  import('./components/ExpensesScreen').then((m) => ({ default: m.ExpensesScreen }))
);
const CrewScreen = lazy(() =>
  import('./components/CrewScreen').then((m) => ({ default: m.CrewScreen }))
);
const TripSetupScreen = lazy(() =>
  import('./components/TripSetupScreen').then((m) => ({ default: m.TripSetupScreen }))
);

const ScreenLoader: React.FC = () => (
  <div className="w-full h-full flex items-center justify-center rp-surface">
    <div className="flex flex-col items-center gap-2 rp-muted">
      <Loader2 className="w-6 h-6 animate-spin text-orange-500" />
      <span className="text-xs font-semibold">Loading…</span>
    </div>
  </div>
);

const AppShell: React.FC = () => {
  const { userProfile, activeScreen, trip, route } = useTrip();
  const [fullWidth, setFullWidth] = useState(false);

  return (
    <div
      className={`h-dvh w-full flex flex-col items-center justify-center transition-colors ${
        fullWidth
          ? 'rp-surface'
          : 'md:bg-gradient-to-br md:from-[#04070c] md:via-[#080f1a] md:to-[#1a120b] md:p-4'
      }`}
    >
      {/* Subtle Desktop Companion Label + Expand Toggle */}
      <div className="hidden md:flex items-center justify-between w-full max-w-[440px] mb-2 px-1">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-xl bg-orange-500 text-white flex items-center justify-center shadow-sm">
            <Navigation className="w-3.5 h-3.5" />
          </div>
          <div className="leading-tight">
            <span className="text-xs font-extrabold tracking-tight text-slate-100">RidePack</span>
            <span className="text-[11px] text-slate-400 ml-2 font-medium">
              {userProfile && trip.hasActiveTrip
                ? `${route.startShort} → ${route.endShort}`
                : userProfile
                  ? `Hi, ${userProfile.name}`
                  : 'Rider Login'}
            </span>
          </div>
        </div>
        <button
          onClick={() => setFullWidth((w) => !w)}
          className="h-8 px-2.5 rounded-lg bg-slate-800/80 border border-slate-700 text-[11px] font-bold text-slate-200 flex items-center gap-1 cursor-pointer hover:opacity-90"
        >
          {fullWidth ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          {fullWidth ? 'Phone' : 'Expand'}
        </button>
      </div>

      {/* Main Mobile App Container */}
      <div
        className={`relative flex flex-col w-full overflow-hidden rp-surface px-safe ${
          fullWidth
            ? 'h-full flex-1'
            : 'h-full md:h-[min(860px,calc(100dvh-64px))] md:max-w-[430px] md:rounded-[36px] md:border-[6px] md:border-slate-800 md:shadow-[0_28px_70px_-16px_rgba(0,0,0,0.75)]'
        }`}
      >
        {!userProfile ? (
          <LoginScreen />
        ) : (
          <>
            <div className="flex-1 min-h-0 overflow-hidden relative">
              <Suspense fallback={<ScreenLoader />}>
                {activeScreen === 'ride' && <RideHubScreen />}
                {activeScreen === 'discover' && <DiscoverScreen />}
                {activeScreen === 'social' && <SocialScreen />}
                {activeScreen === 'messages' && <MessagesScreen />}
                {activeScreen === 'profile' && <ProfileScreen />}
                {activeScreen === 'map' && <ConvoyMapScreen />}
                {activeScreen === 'stops' && <PitStopsScreen />}
                {activeScreen === 'expenses' && <ExpensesScreen />}
                {activeScreen === 'crew' && <CrewScreen />}
                {activeScreen === 'setup' && <TripSetupScreen />}
              </Suspense>
            </div>

            <BottomNav />
          </>
        )}
      </div>

      <ToastStack />
    </div>
  );
};

export function App() {
  return (
    <TripProvider>
      <SuiteProvider>
        <AppShell />
      </SuiteProvider>
    </TripProvider>
  );
}

export default App;
