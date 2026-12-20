import React, { useState } from 'react';
import {
  Award,
  Camera,
  Edit3,
  LogOut,
  Moon,
  Share2,
  Star,
  Sun,
  X,
} from 'lucide-react';
import { DRIVING_AVATARS } from '../data/communityData';
import { useSuite } from '../store/SuiteContext';
import { useTrip } from '../store/TripContext';
import { AvatarPickerModal, MemberAvatar } from './AvatarPickerModal';

export const ProfileScreen: React.FC = () => {
  const {
    userProfile,
    trip,
    isDark,
    toggleDarkMode,
    signOut,
    updateMemberAvatar,
    setActiveScreen,
    pushToast,
  } = useTrip();

  const {
    username,
    bio,
    drivingAvatar,
    ridesHostedCount,
    kmTracked,
    qualifyingRides,
    ratingAvg,
    followersCount,
    followingCount,
    clubs,
    posts,
    rideHistory,
    updateProfileMeta,
  } = useSuite();

  const [tab, setTab] = useState<'rides' | 'posts' | 'media'>('rides');
  const [editOpen, setEditOpen] = useState(false);
  const [avatarOpen, setAvatarOpen] = useState(false);
  const [editUsername, setEditUsername] = useState(username);
  const [editBio, setEditBio] = useState(bio);

  const me = trip.members.find((m) => m.isCurrentUser);

  // Bronze badge progression: 12 qualifying rides >= 2 km
  const bronzeTarget = 12;
  const remaining = Math.max(0, bronzeTarget - qualifyingRides);
  const badgePct = Math.min(100, Math.round((qualifyingRides / bronzeTarget) * 100));

  const joinedLabel = userProfile?.signedInAt
    ? new Date(userProfile.signedInAt).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' })
    : 'Dec 2026';

  const handleShareProfile = () => {
    const text = `Follow ${userProfile?.name || 'Rider'} (${username || '@rider'}) on RidePack — ${ridesHostedCount} rides hosted • ${kmTracked} km tracked!`;
    if (navigator.clipboard?.writeText) navigator.clipboard.writeText(text).catch(() => {});
    pushToast('Profile link copied to clipboard!', 'success');
  };

  return (
    <div className="h-full flex flex-col rp-surface overflow-y-auto thin-scroll pb-6">
      {/* Top Profile Banner */}
      <header className="px-4 pt-safe pb-4 bg-gradient-to-br from-[#141c2c] via-[#0f172a] to-orange-950/70 text-white border-b border-slate-800 space-y-4">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-bold uppercase tracking-wider text-orange-400">
            Rider Profile
          </span>
          <div className="flex items-center gap-1.5">
            <button onClick={toggleDarkMode} className="w-9 h-9 rounded-xl bg-white/10 flex items-center justify-center cursor-pointer" title="Toggle theme">
              {isDark ? <Sun className="w-4 h-4 text-amber-300" /> : <Moon className="w-4 h-4 text-slate-200" />}
            </button>
            <button onClick={signOut} className="h-9 px-2.5 rounded-xl bg-red-500/18 text-red-300 text-xs font-bold flex items-center gap-1 cursor-pointer">
              <LogOut className="w-3.5 h-3.5" /> Out
            </button>
          </div>
        </div>

        <div className="flex items-center gap-3.5">
          <div className="relative shrink-0">
            <MemberAvatar
              member={{
                name: userProfile?.name || 'Rider',
                avatarInitials: (userProfile?.name || 'RP').slice(0, 2).toUpperCase(),
                avatarColor: '#f97316',
                avatarPhoto: userProfile?.avatarPhoto,
                avatarEmoji: userProfile?.avatarEmoji,
              }}
              sizeClass="w-16 h-16 ring-2 ring-orange-500/60"
              onClick={() => setAvatarOpen(true)}
            />
            <span className="pointer-events-none absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-orange-500 text-white flex items-center justify-center border-2 border-[#090e17]">
              <Camera className="w-3 h-3" />
            </span>
          </div>
          <div className="min-w-0 flex-1">
            <h1 className="text-xl font-extrabold leading-tight truncate text-white">{userProfile?.name || 'Rider'}</h1>
            <div className="text-xs text-orange-400 font-semibold">{username || '@rider'}</div>
            <div className="text-[11px] text-slate-300 mt-0.5">Joined {joinedLabel}</div>
          </div>
        </div>

        <p className={`text-xs leading-relaxed ${bio ? 'text-slate-200' : 'text-slate-400 italic'}`}>
          {bio || 'Tap Edit to add a short bio and choose your live map driving avatar.'}
        </p>

        {/* Followers / Following + Buttons */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-4 text-xs text-white">
            <span><strong className="font-mono-num text-sm">{followingCount}</strong> <span className="text-slate-300">Following</span></span>
            <span><strong className="font-mono-num text-sm">{followersCount}</strong> <span className="text-slate-300">Followers</span></span>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              onClick={handleShareProfile}
              className="min-h-[38px] px-3 rounded-xl bg-white/12 border border-white/20 text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5" /> Share
            </button>
            <button
              onClick={() => {
                setEditUsername(username);
                setEditBio(bio);
                setEditOpen(true);
              }}
              className="min-h-[38px] px-3 rounded-xl bg-orange-500 text-white text-xs font-extrabold flex items-center gap-1 cursor-pointer"
            >
              <Edit3 className="w-3.5 h-3.5" /> Edit
            </button>
          </div>
        </div>
      </header>

      <main className="px-4 py-4 space-y-4">
        {/* 3 Stat Cards */}
        <div className="grid grid-cols-3 gap-2">
          <div className="rp-card rounded-2xl p-3 text-center">
            <div className="font-mono-num text-xl font-extrabold text-orange-400">{ridesHostedCount}</div>
            <div className="text-[10px] font-bold uppercase rp-muted mt-0.5">Rides hosted</div>
          </div>
          <div className="rp-card rounded-2xl p-3 text-center">
            <div className="font-mono-num text-xl font-extrabold text-amber-400 inline-flex items-center gap-0.5 justify-center">
              {ratingAvg !== null ? (
                <>
                  {ratingAvg.toFixed(1)} <Star className="w-3.5 h-3.5 fill-amber-400" />
                </>
              ) : (
                '—'
              )}
            </div>
            <div className="text-[10px] font-bold uppercase rp-muted mt-0.5">Ratings</div>
          </div>
          <div className="rp-card rounded-2xl p-3 text-center">
            <div className="font-mono-num text-xl font-extrabold text-emerald-400">{kmTracked}</div>
            <div className="text-[10px] font-bold uppercase rp-muted mt-0.5">km Tracked</div>
          </div>
        </div>

        {/* Badge Progress Bar */}
        <section className="rp-card rounded-3xl p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Award className="w-5 h-5 text-amber-400" />
              <span className="text-sm font-extrabold">Road Captain Badge</span>
            </div>
            <span className="font-mono-num text-xs font-bold text-orange-400">{badgePct}%</span>
          </div>
          <div className="w-full h-2.5 rounded-full rp-subtle overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-orange-500 to-amber-400 transition-all"
              style={{ width: `${badgePct}%` }}
            />
          </div>
          <div className="text-xs rp-muted">
            {remaining > 0
              ? `${remaining} more ride${remaining === 1 ? '' : 's'} ≥ 2 km → Bronze`
              : 'Bronze badge unlocked! Keep riding for Silver.'}
          </div>
        </section>

        {/* My Clubs strip */}
        <section className="space-y-2">
          <div className="flex items-center justify-between">
            <div className="text-[11px] font-bold uppercase tracking-wider rp-muted">Clubs</div>
            <button
              onClick={() => setActiveScreen('social')}
              className="text-[11px] font-bold text-orange-400 cursor-pointer hover:underline"
            >
              Browse Clubs
            </button>
          </div>
          {clubs.filter((c) => c.joined).length === 0 ? (
            <div className="rp-card rounded-2xl px-3.5 py-3 text-xs rp-muted flex items-center justify-between gap-2">
              <span>No clubs joined yet.</span>
              <button
                onClick={() => setActiveScreen('social')}
                className="text-orange-400 font-bold cursor-pointer shrink-0"
              >
                Explore →
              </button>
            </div>
          ) : (
            <div className="flex gap-2 overflow-x-auto no-scrollbar">
              {clubs.filter((c) => c.joined).map((club) => (
                <div key={club.id} className="shrink-0 rp-card rounded-2xl px-3.5 py-2.5 flex items-center gap-2">
                  <span className="w-7 h-7 rounded-lg text-white text-[11px] font-extrabold flex items-center justify-center" style={{ backgroundColor: club.accent }}>
                    {club.name.slice(0, 2).toUpperCase()}
                  </span>
                  <div>
                    <div className="text-xs font-extrabold leading-tight">{club.name}</div>
                    <div className="text-[10px] rp-muted">{club.weeklyRideDay}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Tabs: Rides / Posts / Media */}
        <div className="grid grid-cols-3 gap-1.5 rp-subtle p-1 rounded-2xl">
          {(['rides', 'posts', 'media'] as const).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`min-h-[38px] rounded-xl text-xs font-extrabold capitalize cursor-pointer ${
                tab === t ? 'bg-orange-500 text-white' : 'rp-muted'
              }`}
            >
              {t}
            </button>
          ))}
        </div>

        {tab === 'rides' && (
          rideHistory.length === 0 ? (
            <div className="rp-card rounded-2xl p-5 text-center space-y-2">
              <div className="text-sm font-extrabold">No rides completed yet</div>
              <p className="text-xs rp-muted">Start a group ride and tap END to log distance, duration, top speed, and badge progress here.</p>
              <button
                onClick={() => setActiveScreen('ride')}
                className="min-h-[40px] px-4 rounded-xl bg-orange-500 text-white text-xs font-extrabold cursor-pointer"
              >
                Go to Ride Hub
              </button>
            </div>
          ) : (
            <div className="space-y-2.5">
              {rideHistory.map((r) => (
                <div key={r.id} className="rp-card rounded-2xl p-3.5 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-extrabold truncate">{r.rideName}</span>
                    <span className="text-[11px] rp-muted shrink-0">{r.dateLabel}</span>
                  </div>
                  <div className="text-xs rp-secondary">{r.routeLabel}</div>
                  <div className="text-[11px] font-mono-num text-orange-400 font-bold pt-0.5">
                    {r.distanceKm} km • {r.durationLabel} • Top {r.topSpeedKmh} km/h • {r.riderCount} riders
                  </div>
                </div>
              ))}
            </div>
          )
        )}

        {tab === 'posts' && (() => {
          const myPosts = posts.filter(
            (p) =>
              (username && p.authorUsername.toLowerCase() === username.toLowerCase()) ||
              (userProfile?.name && p.authorName.toLowerCase() === userProfile.name.toLowerCase())
          );
          return myPosts.length === 0 ? (
            <div className="rp-card rounded-2xl p-5 text-center space-y-2">
              <div className="text-sm font-extrabold">No posts yet</div>
              <p className="text-xs rp-muted">Share a road condition tip, fuel bunk, or scenic stop with the community.</p>
              <button
                onClick={() => setActiveScreen('social')}
                className="min-h-[40px] px-4 rounded-xl bg-orange-500 text-white text-xs font-extrabold cursor-pointer"
              >
                Create First Post
              </button>
            </div>
          ) : (
            <div className="space-y-2.5">
              {myPosts.map((p) => (
                <div key={p.id} className="rp-card rounded-2xl p-3.5 text-xs space-y-1">
                  <div className="font-bold">{p.routeTag || 'Ride Note'} • <span className="rp-muted font-normal">{p.createdAt}</span></div>
                  <p className="rp-secondary">{p.text}</p>
                </div>
              ))}
            </div>
          );
        })()}

        {tab === 'media' && (
          <div className="rp-card rounded-2xl p-5 text-center space-y-1.5">
            <div className="text-sm font-extrabold">No ride media yet</div>
            <p className="text-xs rp-muted">Shared photo spots and ride snapshots will appear here once you complete trips.</p>
          </div>
        )}
      </main>

      {/* Avatar Picker */}
      <AvatarPickerModal
        open={avatarOpen}
        personName={userProfile?.name || 'Rider'}
        currentPhoto={userProfile?.avatarPhoto}
        currentEmoji={userProfile?.avatarEmoji}
        currentColor="#f97316"
        currentInitials={(userProfile?.name || 'RP').slice(0, 2).toUpperCase()}
        onClose={() => setAvatarOpen(false)}
        onSave={(upd) => {
          if (me) updateMemberAvatar(me.id, upd);
        }}
      />

      {/* Edit Profile & Driving Avatar Modal */}
      {editOpen && (
        <div className="fixed inset-0 z-[940] bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              updateProfileMeta({ username: editUsername.trim() || '@rider', bio: editBio.trim() });
              setEditOpen(false);
            }}
            className="rp-card w-full max-w-[400px] rounded-t-[28px] sm:rounded-[28px] p-5 space-y-3"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-extrabold">Edit Profile</h2>
              <button type="button" onClick={() => setEditOpen(false)} className="w-9 h-9 rounded-full rp-subtle flex items-center justify-center cursor-pointer">
                <X className="w-4.5 h-4.5" />
              </button>
            </div>
            <div>
              <label className="text-[11px] font-bold uppercase rp-muted block mb-1">@username</label>
              <input type="text" value={editUsername} onChange={(e) => setEditUsername(e.target.value)} className="w-full min-h-[46px] px-3.5 rounded-2xl rp-subtle border rp-border text-sm font-semibold" />
            </div>
            <div>
              <label className="text-[11px] font-bold uppercase rp-muted block mb-1">Bio</label>
              <textarea rows={2} value={editBio} onChange={(e) => setEditBio(e.target.value)} className="w-full px-3.5 py-2 rounded-2xl rp-subtle border rp-border text-sm resize-none" />
            </div>
            <div>
              <div className="text-[11px] font-bold uppercase rp-muted mb-1.5">Live Map Driving Avatar</div>
              <div className="grid grid-cols-3 gap-2">
                {DRIVING_AVATARS.map((av) => (
                  <button
                    type="button"
                    key={av.id}
                    onClick={() => updateProfileMeta({ drivingAvatar: av.id })}
                    className={`min-h-[52px] rounded-2xl border flex flex-col items-center justify-center cursor-pointer ${
                      drivingAvatar === av.id ? 'border-orange-500 bg-orange-500/15' : 'rp-border rp-subtle'
                    }`}
                  >
                    <span className="text-xl">{av.emoji}</span>
                    <span className="text-[10px] font-bold">{av.label}</span>
                  </button>
                ))}
              </div>
            </div>
            <button type="submit" className="min-h-[50px] w-full rounded-2xl bg-orange-500 text-white font-extrabold text-sm cursor-pointer">
              Save Profile
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
