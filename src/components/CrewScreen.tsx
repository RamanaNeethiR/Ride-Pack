import React, { useState } from 'react';
import {
  Battery,
  BatteryLow,
  BatteryMedium,
  Camera,
  CheckCircle2,
  Cloud,
  CloudOff,
  Crosshair,
  Fuel,
  LogOut,
  Mail,
  Moon,
  Pencil,
  Phone,
  Plus,
  Share2,
  ShieldCheck,
  Signal,
  SignalLow,
  Sun,
  Sunset,
  Trash2,
  UserPlus,
  WifiOff,
  X,
} from 'lucide-react';
import { useTrip } from '../store/TripContext';
import type { Member, ThemeMode, Vehicle, VehicleType } from '../types';
import { formatRelativeSync, formatTimeShort } from '../utils/geo';
import { AvatarPickerModal, MemberAvatar } from './AvatarPickerModal';
import { VEHICLE_META, VehicleIcon } from './VehicleBadge';

export const CrewScreen: React.FC = () => {
  const {
    userProfile,
    signOut,
    trip,
    route,
    isOffline,
    setIsOffline,
    pendingSyncCount,
    cloudSyncEnabled,
    themeMode,
    setThemeMode,
    focusVehicleOnMap,
    triggerCall,
    shareLocation,
    toggleVehicleStatus,
    updateMemberAvatar,
    addMemberToVehicle,
    updateMemberDetails,
    removeMember,
    reassignMemberVehicle,
    addVehicle,
    updateVehicleDetails,
  } = useTrip();

  const [editingMemberId, setEditingMemberId] = useState<string | null>(null);
  const editingMember = editingMemberId ? trip.members.find((m) => m.id === editingMemberId) ?? null : null;
  const [manageMember, setManageMember] = useState<Member | null>(null);
  const [manageVehicle, setManageVehicle] = useState<Vehicle | null>(null);
  const [addPersonOpen, setAddPersonOpen] = useState(false);
  const [addVehicleOpen, setAddVehicleOpen] = useState(false);

  const [mName, setMName] = useState('');
  const [mPhone, setMPhone] = useState('');
  const [mVehicleId, setMVehicleId] = useState(trip.vehicles[0]?.id ?? '');
  const [mRole, setMRole] = useState<Member['role']>('passenger');
  const [vName, setVName] = useState('');
  const [vPlate, setVPlate] = useState('');
  const [vType, setVType] = useState<VehicleType>('car');
  const [vFuel, setVFuel] = useState('80');

  const lowBatteryMembers = trip.members.filter((m) => m.batteryPct <= 20);

  return (
    <div className="h-full flex flex-col rp-surface">
      {/* Header */}
      <header className="px-4 pt-safe pb-3 rp-card border-x-0 border-t-0 shrink-0 shadow-sm">
        <div className="flex items-center justify-between gap-2">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-orange-600 dark:text-orange-400">
              {trip.vehicles.length} Vehicles • {trip.members.length} Travelers
            </div>
            <h1 className="text-xl font-extrabold tracking-tight">Crew &amp; Vehicle Status</h1>
          </div>
          <span
            className={`min-h-[36px] px-3 rounded-full text-[11px] font-bold flex items-center gap-1.5 border ${
              isOffline
                ? 'bg-amber-500/18 text-amber-700 dark:text-amber-300 border-amber-500/35'
                : 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-400 border-emerald-500/25'
            }`}
          >
            {isOffline ? <CloudOff className="w-3.5 h-3.5" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
            {isOffline ? 'Offline Cache' : 'All Synced'}
          </span>
        </div>
      </header>

      <main className="flex-1 overflow-y-auto thin-scroll px-4 py-3.5 space-y-3.5 pb-8">
        {/* Logged-in Rider Profile Card */}
        {userProfile && (
          <section className="rp-card rounded-[24px] p-3.5 shadow-sm flex items-start justify-between gap-3">
            <div className="flex items-start gap-3 min-w-0">
              <div className="relative shrink-0">
                <MemberAvatar
                  member={{
                    name: userProfile.name,
                    avatarInitials: userProfile.name.slice(0, 2).toUpperCase(),
                    avatarColor: '#f97316',
                    avatarPhoto: userProfile.avatarPhoto,
                    avatarEmoji: userProfile.avatarEmoji,
                  }}
                  sizeClass="w-12 h-12"
                  onClick={() => {
                    const me = trip.members.find((m) => m.isCurrentUser);
                    if (me) setEditingMemberId(me.id);
                  }}
                  title="Tap to change photo or emoji"
                />
                <span className="pointer-events-none absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-orange-500 text-white flex items-center justify-center border-2 border-white dark:border-slate-900">
                  <Camera className="w-2.5 h-2.5" />
                </span>
              </div>
              <div className="min-w-0 space-y-1">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-orange-600 dark:text-orange-400">
                    Signed In Rider
                  </div>
                  <span className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded-full bg-emerald-500/14 text-emerald-700 dark:text-emerald-300">
                    Verified • {userProfile.authMethod === 'gmail' ? 'Gmail' : 'Phone'}
                  </span>
                </div>
                <div className="text-[15px] font-extrabold truncate">{userProfile.name}</div>
                {userProfile.phone && (
                  <div className="text-[11px] rp-muted font-mono-num flex items-center gap-1.5">
                    <Phone className="w-3 h-3" /> {userProfile.phone}
                  </div>
                )}
                {userProfile.email && (
                  <div className="text-[11px] rp-muted flex items-center gap-1.5 truncate">
                    <Mail className="w-3 h-3 shrink-0" /> <span className="truncate">{userProfile.email}</span>
                  </div>
                )}
                {(userProfile.emergencyContactName || userProfile.emergencyContactPhone) && (
                  <div className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold flex items-center gap-1.5 pt-0.5">
                    <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">
                      SOS: {userProfile.emergencyContactName || 'Contact'}{' '}
                      {userProfile.emergencyContactPhone ? `(${userProfile.emergencyContactPhone})` : ''}
                    </span>
                  </div>
                )}
              </div>
            </div>

            <button
              onClick={signOut}
              className="min-h-[42px] px-3 rounded-xl bg-red-500/10 hover:bg-red-500/18 text-red-600 dark:text-red-400 border border-red-500/25 text-xs font-bold flex items-center gap-1.5 cursor-pointer shrink-0 transition"
              title="Sign out and start fresh"
            >
              <LogOut className="w-3.5 h-3.5" /> Sign Out
            </button>
          </section>
        )}

        {/* Manage Pack Quick Actions */}
        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={() => {
              setMName('');
              setMPhone('');
              setMVehicleId(trip.vehicles[0]?.id ?? '');
              setMRole('passenger');
              setAddPersonOpen(true);
            }}
            className="min-h-[46px] rounded-2xl bg-orange-500 hover:bg-orange-600 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer shadow-sm transition"
          >
            <UserPlus className="w-4 h-4" /> Add Traveler
          </button>
          <button
            onClick={() => {
              setVName('');
              setVPlate('');
              setVType('car');
              setAddVehicleOpen(true);
            }}
            className="min-h-[46px] rounded-2xl rp-card border rp-border text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer hover:border-orange-400 transition"
          >
            <Plus className="w-4 h-4 text-orange-500" /> Add Vehicle
          </button>
        </div>

        {/* Low Battery Alert Callout */}
        {lowBatteryMembers.length > 0 && (
          <div className="rounded-2xl bg-amber-500/14 dark:bg-amber-500/18 border border-amber-500/35 p-3 flex items-start gap-2.5">
            <BatteryLow className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <div className="text-xs leading-snug">
              <strong className="text-amber-800 dark:text-amber-200">
                Low phone battery alert ({lowBatteryMembers.length})
              </strong>
              <div className="rp-secondary mt-0.5">
                {lowBatteryMembers.map((m) => `${m.name} (${m.batteryPct}%)`).join(', ')} — if GPS freezes, their
                phone may be out of charge rather than stopped.
              </div>
            </div>
          </div>
        )}

        {/* Vehicle Cards */}
        {trip.vehicles.map((v) => {
          const meta = VEHICLE_META[v.type];
          const occupants = trip.members.filter((m) => m.vehicleId === v.id);
          const driver = occupants.find((m) => m.id === v.driverId) ?? occupants[0];
          const isStopped = v.status !== 'moving';

          return (
            <section
              key={v.id}
              className={`rp-card rounded-[24px] overflow-hidden shadow-sm transition ${
                isStopped ? 'border-red-500/45 ring-1 ring-red-500/30' : ''
              }`}
            >
              {/* Vehicle Card Header */}
              <div className="p-3.5 flex items-center justify-between gap-2.5 border-b rp-border">
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${
                      isStopped
                        ? 'bg-red-500/16 text-red-600 dark:text-red-400'
                        : `${meta.bgSoft} ${meta.textColor}`
                    }`}
                  >
                    <VehicleIcon type={v.type} className="w-6 h-6" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <h2 className="text-[15px] font-extrabold truncate">{v.name}</h2>
                    </div>
                    <div className="text-[11px] rp-muted font-mono-num flex items-center gap-2 mt-0.5">
                      <span>{v.plate}</span>
                      <span>•</span>
                      <span className="inline-flex items-center gap-0.5">
                        <Fuel className="w-3 h-3 text-orange-500" /> {Math.round(v.fuelPct)}% (~{v.fuelRangeKm} km)
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    onClick={() => {
                      setManageVehicle(v);
                      setVName(v.name);
                      setVPlate(v.plate);
                      setVType(v.type);
                      setVFuel(String(Math.round(v.fuelPct)));
                    }}
                    className="w-9 h-9 rounded-xl rp-subtle border rp-border flex items-center justify-center cursor-pointer rp-muted hover:text-orange-500"
                    aria-label={`Edit ${v.name}`}
                    title="Edit vehicle & fuel"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => toggleVehicleStatus(v.id)}
                    className={`shrink-0 px-2.5 py-1.5 rounded-full text-[11px] font-extrabold cursor-pointer transition ${
                      isStopped
                        ? 'bg-red-600 text-white'
                        : 'bg-emerald-500/14 text-emerald-700 dark:text-emerald-400'
                    }`}
                    title="Tap to toggle stopped/moving state"
                  >
                    {isStopped ? 'STOPPED' : `${Math.round(v.speedKmh)} km/h`}
                  </button>
                </div>
              </div>

              {/* Occupants list with battery & GPS sync health */}
              <div className="divide-y rp-border">
                {occupants.map((m) => {
                  const lowBat = m.batteryPct <= 20;
                  const medBat = m.batteryPct > 20 && m.batteryPct <= 50;
                  const BatIcon = lowBat ? BatteryLow : medBat ? BatteryMedium : Battery;
                  const isWeak = m.signalStrength === 'weak' || isOffline;

                  return (
                    <div key={m.id} className="px-3.5 py-3 flex items-center justify-between gap-2.5">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="relative shrink-0">
                          <MemberAvatar
                            member={m}
                            sizeClass="w-10 h-10"
                            onClick={() => setEditingMemberId(m.id)}
                            title={`Tap to add photo or emoji for ${m.name}`}
                          />
                          {!m.avatarPhoto && !m.avatarEmoji && (
                            <span className="pointer-events-none absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full bg-slate-800 text-white flex items-center justify-center border border-white">
                              <Camera className="w-2.5 h-2.5" />
                            </span>
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="text-[13px] font-bold truncate">
                              {m.name} {m.isCurrentUser ? '(You)' : ''}
                            </span>
                            <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded rp-subtle rp-muted">
                              {m.role}
                            </span>
                          </div>
                          <div className="flex items-center gap-2.5 mt-0.5 text-[11px] flex-wrap">
                            <span
                              className={`inline-flex items-center gap-1 font-mono-num font-bold ${
                                lowBat
                                  ? 'text-red-600 dark:text-red-400'
                                  : medBat
                                    ? 'text-amber-600 dark:text-amber-400'
                                    : 'text-emerald-600 dark:text-emerald-400'
                              }`}
                            >
                              <BatIcon className="w-3.5 h-3.5" /> {m.batteryPct}%
                            </span>

                            <span
                              className={`inline-flex items-center gap-1 font-medium ${
                                isWeak ? 'text-amber-600 dark:text-amber-400' : 'rp-muted'
                              }`}
                            >
                              {isWeak ? <SignalLow className="w-3.5 h-3.5" /> : <Signal className="w-3.5 h-3.5" />}
                              {isOffline ? 'Cached' : formatRelativeSync(m.lastSyncSecondsAgo)}
                              {m.signalStrength === 'weak' && !isOffline ? ' • Weak' : ''}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          onClick={() => {
                            setManageMember(m);
                            setMName(m.name);
                            setMPhone(m.phone);
                            setMVehicleId(m.vehicleId);
                            setMRole(m.role);
                          }}
                          className="w-9 h-9 rounded-xl rp-subtle border rp-border flex items-center justify-center cursor-pointer rp-muted hover:text-orange-500"
                          aria-label={`Edit ${m.name}`}
                          title={`Edit ${m.name}`}
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        {!m.isCurrentUser && (
                          <button
                            onClick={() => triggerCall(m)}
                            className="w-9 h-9 rounded-xl rp-subtle border rp-border flex items-center justify-center cursor-pointer hover:bg-emerald-500/15 hover:text-emerald-600 transition shrink-0"
                            aria-label={`Call ${m.name}`}
                            title={`Call ${m.name}`}
                          >
                            <Phone className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Emergency & Quick Actions Bar */}
              <div className="px-3 pb-3 pt-2 grid grid-cols-3 gap-2 rp-subtle/50 border-t rp-border">
                <button
                  onClick={() => focusVehicleOnMap(v.id)}
                  className="min-h-[44px] rounded-xl rp-subtle border rp-border text-[11px] font-bold flex items-center justify-center gap-1.5 cursor-pointer hover:opacity-90"
                >
                  <Crosshair className="w-3.5 h-3.5 text-blue-500" /> Locate
                </button>
                <button
                  onClick={() => driver && triggerCall(driver)}
                  className="min-h-[44px] rounded-xl bg-emerald-500/14 text-emerald-700 dark:text-emerald-400 border border-emerald-500/25 text-[11px] font-bold flex items-center justify-center gap-1.5 cursor-pointer hover:bg-emerald-500/22"
                >
                  <Phone className="w-3.5 h-3.5" /> Call Rider
                </button>
                <button
                  onClick={() => driver && shareLocation(driver)}
                  className="min-h-[44px] rounded-xl bg-orange-500/14 text-orange-700 dark:text-orange-300 border border-orange-500/25 text-[11px] font-bold flex items-center justify-center gap-1.5 cursor-pointer hover:bg-orange-500/22"
                >
                  <Share2 className="w-3.5 h-3.5" /> Share Live
                </button>
              </div>
            </section>
          );
        })}

        {/* Offline-First Resilience & Dead-Zone Simulator Card */}
        <section className="rp-card rounded-[24px] p-4 space-y-3 shadow-sm">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <div
                className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                  isOffline
                    ? 'bg-amber-500/20 text-amber-600 dark:text-amber-400'
                    : 'bg-emerald-500/14 text-emerald-600 dark:text-emerald-400'
                }`}
              >
                {isOffline ? <WifiOff className="w-5 h-5" /> : <CheckCircle2 className="w-5 h-5" />}
              </div>
              <div>
                <h3 className="text-sm font-extrabold">Offline-First Vault</h3>
                <p className="text-[11px] rp-muted leading-snug mt-0.5">
                  {route.startShort} → {route.endShort} route, last vehicle pins &amp; expenses are cached on device.
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="rp-subtle rounded-xl p-2.5">
              <div className="text-[10px] font-bold uppercase rp-muted">Last Synced</div>
              <div className="font-mono-num font-bold mt-0.5">{formatTimeShort(trip.lastSyncedAt)}</div>
            </div>
            <div className="rp-subtle rounded-xl p-2.5">
              <div className="text-[10px] font-bold uppercase rp-muted">Pending / Sync</div>
              <div className={`font-bold mt-0.5 flex items-center gap-1 ${pendingSyncCount > 0 ? 'text-amber-500' : ''}`}>
                {cloudSyncEnabled ? (
                  <>
                    <Cloud className="w-3.5 h-3.5 text-emerald-500" /> Cloud • {pendingSyncCount}q
                  </>
                ) : (
                  <span className="font-mono-num">{pendingSyncCount} item{pendingSyncCount === 1 ? '' : 's'}</span>
                )}
              </div>
            </div>
          </div>

          <button
            onClick={() => setIsOffline(!isOffline)}
            className={`min-h-[48px] w-full rounded-2xl text-xs font-extrabold cursor-pointer transition flex items-center justify-center gap-2 ${
              isOffline
                ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                : 'rp-subtle border rp-border hover:border-amber-500'
            }`}
          >
            {isOffline ? (
              <>
                <CheckCircle2 className="w-4 h-4" /> Reconnect Signal &amp; Auto-Sync Queue
              </>
            ) : (
              <>
                <WifiOff className="w-4 h-4 text-amber-500" /> Simulate Highway Dead Zone (Offline)
              </>
            )}
          </button>
        </section>

        {/* High-Contrast Night Mode Theme Card */}
        <section className="rp-card rounded-[24px] p-4 space-y-2.5 shadow-sm">
          <div className="text-xs font-extrabold">Display &amp; Night Ride Mode</div>
          <div className="grid grid-cols-3 gap-2">
            {([
              { id: 'light', label: 'Day', icon: Sun },
              { id: 'dark', label: 'Night', icon: Moon },
              { id: 'auto', label: 'Auto Sunset', icon: Sunset },
            ] as { id: ThemeMode; label: string; icon: React.FC<{ className?: string }> }[]).map((opt) => {
              const Icon = opt.icon;
              const active = themeMode === opt.id;
              return (
                <button
                  key={opt.id}
                  onClick={() => setThemeMode(opt.id)}
                  className={`min-h-[48px] rounded-2xl border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition ${
                    active
                      ? 'bg-slate-900 text-white border-slate-900 dark:bg-orange-500 dark:border-orange-500'
                      : 'rp-subtle rp-secondary rp-border'
                  }`}
                >
                  <Icon className="w-4 h-4" /> {opt.label}
                </button>
              );
            })}
          </div>
          <p className="text-[11px] rp-muted">
            Auto Sunset switches to high-contrast dark mode between 6:00 PM and 6:00 AM to reduce glare.
          </p>
        </section>
      </main>

      <AvatarPickerModal
        open={Boolean(editingMember)}
        personName={editingMember?.name ?? ''}
        currentPhoto={editingMember?.avatarPhoto}
        currentEmoji={editingMember?.avatarEmoji}
        currentColor={editingMember?.avatarColor}
        currentInitials={editingMember?.avatarInitials}
        onClose={() => setEditingMemberId(null)}
        onSave={(upd) => {
          if (editingMember) updateMemberAvatar(editingMember.id, upd);
        }}
      />

      {addPersonOpen && (
        <div className="fixed inset-0 z-[940] bg-slate-950/65 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!mName.trim()) return;
              addMemberToVehicle(mName, mPhone, mVehicleId || trip.vehicles[0]?.id || '', mRole);
              setAddPersonOpen(false);
            }}
            className="animate-fade-up rp-card w-full max-w-[400px] rounded-t-[28px] sm:rounded-[28px] p-5 shadow-2xl space-y-3"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-extrabold">Add Traveler</h2>
              <button type="button" onClick={() => setAddPersonOpen(false)} className="w-10 h-10 rounded-full rp-subtle flex items-center justify-center cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <input type="text" required value={mName} onChange={(e) => setMName(e.target.value)} placeholder="Friend's full name" className="w-full min-h-[48px] px-3.5 rounded-2xl rp-subtle border rp-border text-sm font-semibold" />
            <input type="tel" value={mPhone} onChange={(e) => setMPhone(e.target.value)} placeholder="Phone number (for quick call)" className="w-full min-h-[48px] px-3.5 rounded-2xl rp-subtle border rp-border text-sm font-mono-num font-semibold" />
            <select value={mVehicleId} onChange={(e) => setMVehicleId(e.target.value)} className="w-full min-h-[48px] px-3.5 rounded-2xl rp-subtle border rp-border text-sm font-bold">
              {trip.vehicles.map((v) => (
                <option key={v.id} value={v.id}>{v.name}</option>
              ))}
            </select>
            <select value={mRole} onChange={(e) => setMRole(e.target.value as Member['role'])} className="w-full min-h-[48px] px-3.5 rounded-2xl rp-subtle border rp-border text-sm font-bold">
              <option value="passenger">Passenger</option>
              <option value="rider">Rider</option>
              <option value="driver">Driver</option>
            </select>
            <button type="submit" className="min-h-[50px] w-full rounded-2xl bg-orange-500 text-white font-extrabold text-sm cursor-pointer">
              Add to Pack
            </button>
          </form>
        </div>
      )}

      {manageMember && (
        <div className="fixed inset-0 z-[940] bg-slate-950/65 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              updateMemberDetails(manageMember.id, { name: mName, phone: mPhone, role: mRole });
              if (mVehicleId && mVehicleId !== manageMember.vehicleId) {
                reassignMemberVehicle(manageMember.id, mVehicleId);
              }
              setManageMember(null);
            }}
            className="animate-fade-up rp-card w-full max-w-[400px] rounded-t-[28px] sm:rounded-[28px] p-5 shadow-2xl space-y-3"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-extrabold">Edit Traveler</h2>
              <button type="button" onClick={() => setManageMember(null)} className="w-10 h-10 rounded-full rp-subtle flex items-center justify-center cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <input type="text" required value={mName} onChange={(e) => setMName(e.target.value)} placeholder="Name" className="w-full min-h-[48px] px-3.5 rounded-2xl rp-subtle border rp-border text-sm font-semibold" />
            <input type="tel" value={mPhone} onChange={(e) => setMPhone(e.target.value)} placeholder="Phone number" className="w-full min-h-[48px] px-3.5 rounded-2xl rp-subtle border rp-border text-sm font-mono-num font-semibold" />
            <select value={mVehicleId} onChange={(e) => setMVehicleId(e.target.value)} className="w-full min-h-[48px] px-3.5 rounded-2xl rp-subtle border rp-border text-sm font-bold">
              {trip.vehicles.map((v) => (
                <option key={v.id} value={v.id}>{v.name}</option>
              ))}
            </select>
            <select value={mRole} onChange={(e) => setMRole(e.target.value as Member['role'])} className="w-full min-h-[48px] px-3.5 rounded-2xl rp-subtle border rp-border text-sm font-bold">
              <option value="host">Host</option>
              <option value="rider">Rider</option>
              <option value="driver">Driver</option>
              <option value="passenger">Passenger</option>
            </select>
            <button type="submit" className="min-h-[50px] w-full rounded-2xl bg-orange-500 text-white font-extrabold text-sm cursor-pointer">
              Save Changes
            </button>
            {!manageMember.isCurrentUser && (
              <button
                type="button"
                onClick={() => {
                  removeMember(manageMember.id);
                  setManageMember(null);
                }}
                className="min-h-[44px] w-full rounded-2xl bg-red-500/12 text-red-600 dark:text-red-400 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" /> Remove Traveler
              </button>
            )}
          </form>
        </div>
      )}

      {addVehicleOpen && (
        <div className="fixed inset-0 z-[940] bg-slate-950/65 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              addVehicle(vName, vPlate, vType);
              setAddVehicleOpen(false);
            }}
            className="animate-fade-up rp-card w-full max-w-[400px] rounded-t-[28px] sm:rounded-[28px] p-5 shadow-2xl space-y-3"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-extrabold">Add Vehicle</h2>
              <button type="button" onClick={() => setAddVehicleOpen(false)} className="w-10 h-10 rounded-full rp-subtle flex items-center justify-center cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <input type="text" required value={vName} onChange={(e) => setVName(e.target.value)} placeholder="e.g., Bike 2 – Classic 350" className="w-full min-h-[48px] px-3.5 rounded-2xl rp-subtle border rp-border text-sm font-semibold" />
            <input type="text" value={vPlate} onChange={(e) => setVPlate(e.target.value)} placeholder="Number plate (optional)" className="w-full min-h-[48px] px-3.5 rounded-2xl rp-subtle border rp-border text-sm font-mono-num uppercase font-semibold" />
            <select value={vType} onChange={(e) => setVType(e.target.value as VehicleType)} className="w-full min-h-[48px] px-3.5 rounded-2xl rp-subtle border rp-border text-sm font-bold">
              <option value="bike">Bike</option>
              <option value="car">Car</option>
              <option value="suv">SUV</option>
            </select>
            <button type="submit" className="min-h-[50px] w-full rounded-2xl bg-orange-500 text-white font-extrabold text-sm cursor-pointer">
              Add Vehicle
            </button>
          </form>
        </div>
      )}

      {manageVehicle && (
        <div className="fixed inset-0 z-[940] bg-slate-950/65 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              updateVehicleDetails(manageVehicle.id, {
                name: vName.trim() || manageVehicle.name,
                shortLabel: vName.split('–').pop()?.trim() || manageVehicle.shortLabel,
                plate: vPlate.trim().toUpperCase() || manageVehicle.plate,
                type: vType,
                fuelPct: Math.max(0, Math.min(100, Number(vFuel) || manageVehicle.fuelPct)),
              });
              setManageVehicle(null);
            }}
            className="animate-fade-up rp-card w-full max-w-[400px] rounded-t-[28px] sm:rounded-[28px] p-5 shadow-2xl space-y-3"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-extrabold">Edit Vehicle</h2>
              <button type="button" onClick={() => setManageVehicle(null)} className="w-10 h-10 rounded-full rp-subtle flex items-center justify-center cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <input type="text" required value={vName} onChange={(e) => setVName(e.target.value)} placeholder="Vehicle name" className="w-full min-h-[48px] px-3.5 rounded-2xl rp-subtle border rp-border text-sm font-semibold" />
            <input type="text" value={vPlate} onChange={(e) => setVPlate(e.target.value)} placeholder="Number plate" className="w-full min-h-[48px] px-3.5 rounded-2xl rp-subtle border rp-border text-sm font-mono-num uppercase font-semibold" />
            <div className="grid grid-cols-2 gap-2">
              <select value={vType} onChange={(e) => setVType(e.target.value as VehicleType)} className="min-h-[48px] px-3 rounded-2xl rp-subtle border rp-border text-sm font-bold">
                <option value="bike">Bike</option>
                <option value="car">Car</option>
                <option value="suv">SUV</option>
              </select>
              <input type="number" min={0} max={100} value={vFuel} onChange={(e) => setVFuel(e.target.value)} placeholder="Fuel %" className="min-h-[48px] px-3 rounded-2xl rp-subtle border rp-border font-mono-num text-sm font-bold" />
            </div>
            <button type="submit" className="min-h-[50px] w-full rounded-2xl bg-orange-500 text-white font-extrabold text-sm cursor-pointer">
              Save Vehicle
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
