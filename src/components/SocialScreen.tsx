import React, { useState } from 'react';
import { Bell, BellOff, Heart, MapPin, MessageCircle, Plus, Receipt, Users, X } from 'lucide-react';
import { useSuite } from '../store/SuiteContext';
import { useTrip } from '../store/TripContext';

export const SocialScreen: React.FC = () => {
  const { setActiveScreen, cloudSyncEnabled } = useTrip();
  const {
    clubs,
    posts,
    toggleJoinClub,
    toggleClubReminder,
    createClub,
    createPost,
    toggleLikePost,
    setMessagesTab,
    setSelectedClubId,
  } = useSuite();

  const [tab, setTab] = useState<'feed' | 'clubs'>('clubs');
  const [postText, setPostText] = useState('');
  const [routeTag, setRouteTag] = useState('');
  const [newClubOpen, setNewClubOpen] = useState(false);
  const [clubName, setClubName] = useState('');
  const [clubCity, setClubCity] = useState('');
  const [clubDay, setClubDay] = useState('Sundays • 6:00 AM');
  const [clubDesc, setClubDesc] = useState('');

  return (
    <div className="h-full flex flex-col rp-surface">
      <header className="px-4 pt-safe pb-3 rp-card border-x-0 border-t-0 shrink-0 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-orange-400 flex items-center gap-1.5">
              <span>Community</span>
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
            <h1 className="text-xl font-extrabold tracking-tight">Social &amp; Clubs</h1>
          </div>
          <div className="flex items-center gap-1.5">
            <button onClick={() => setActiveScreen('stops')} className="h-9 px-2.5 rounded-xl rp-subtle border rp-border text-[11px] font-bold flex items-center gap-1 cursor-pointer">
              <MapPin className="w-3.5 h-3.5 text-emerald-400" /> Stops
            </button>
            <button onClick={() => setActiveScreen('expenses')} className="h-9 px-2.5 rounded-xl rp-subtle border rp-border text-[11px] font-bold flex items-center gap-1 cursor-pointer">
              <Receipt className="w-3.5 h-3.5 text-amber-400" /> Split
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-1.5 rp-subtle p-1 rounded-2xl">
          <button
            onClick={() => setTab('clubs')}
            className={`min-h-[40px] rounded-xl text-xs font-extrabold cursor-pointer ${
              tab === 'clubs' ? 'bg-orange-500 text-white shadow-sm' : 'rp-muted'
            }`}
          >
            Riding Clubs ({clubs.length})
          </button>
          <button
            onClick={() => setTab('feed')}
            className={`min-h-[40px] rounded-xl text-xs font-extrabold cursor-pointer ${
              tab === 'feed' ? 'bg-orange-500 text-white shadow-sm' : 'rp-muted'
            }`}
          >
            Community Posts ({posts.length})
          </button>
        </div>
      </header>

      <main className="flex-1 overflow-y-auto thin-scroll px-4 py-3.5 space-y-3 pb-6">
        {tab === 'clubs' ? (
          <>
            <button
              onClick={() => setNewClubOpen(true)}
              className="w-full min-h-[48px] rounded-2xl border-2 border-dashed border-orange-500/45 bg-orange-500/8 text-orange-400 text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" /> Start a Riding Club
            </button>

            {clubs.length === 0 ? (
              <div className="rp-card rounded-3xl p-6 text-center space-y-2">
                <Users className="w-9 h-9 mx-auto text-orange-400" />
                <div className="text-sm font-extrabold">No riding clubs yet</div>
                <p className="text-xs rp-muted">
                  {cloudSyncEnabled
                    ? 'Start the first riding club — it will sync live to all RidePack riders.'
                    : 'Start a club locally, or connect Supabase keys to share clubs across phones.'}
                </p>
              </div>
            ) : clubs.map((club) => (
              <article key={club.id} className="rp-card rounded-3xl p-4 space-y-2.5 shadow-sm">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-3 min-w-0">
                    <div
                      className="w-11 h-11 rounded-2xl text-white font-extrabold text-sm flex items-center justify-center shrink-0"
                      style={{ backgroundColor: club.accent }}
                    >
                      {club.name.slice(0, 2).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <h2 className="text-[15px] font-extrabold truncate">{club.name}</h2>
                      <div className="text-[11px] rp-muted flex items-center gap-2">
                        <span>{club.city}</span>
                        <span>•</span>
                        <span className="inline-flex items-center gap-0.5 font-mono-num">
                          <Users className="w-3 h-3" /> {club.memberCount}
                        </span>
                      </div>
                    </div>
                  </div>
                  <button
                    onClick={() => toggleClubReminder(club.id)}
                    className={`w-9 h-9 rounded-xl flex items-center justify-center cursor-pointer border ${
                      club.reminderEnabled
                        ? 'bg-orange-500/15 border-orange-500/40 text-orange-400'
                        : 'rp-subtle rp-border rp-muted'
                    }`}
                    title="Weekly ride reminder"
                  >
                    {club.reminderEnabled ? <Bell className="w-4 h-4" /> : <BellOff className="w-4 h-4" />}
                  </button>
                </div>

                <p className="text-xs rp-secondary leading-relaxed">{club.description}</p>
                <div className="text-[11px] text-emerald-400 font-semibold">📅 {club.weeklyRideDay}</div>
                <div className="rp-subtle rounded-xl px-3 py-2 text-[11px] rp-muted truncate">
                  💬 {club.lastMessage}
                </div>

                <div className="grid grid-cols-2 gap-2 pt-0.5">
                  <button
                    onClick={() => toggleJoinClub(club.id)}
                    className={`min-h-[42px] rounded-xl text-xs font-extrabold cursor-pointer transition ${
                      club.joined
                        ? 'rp-subtle border rp-border rp-secondary'
                        : 'bg-orange-500 hover:bg-orange-600 text-white'
                    }`}
                  >
                    {club.joined ? 'Joined ✓' : 'Join Club'}
                  </button>
                  <button
                    onClick={() => {
                      setMessagesTab('clubs');
                      setSelectedClubId(club.id);
                      setActiveScreen('messages');
                    }}
                    className="min-h-[42px] rounded-xl rp-subtle border rp-border text-xs font-bold flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <MessageCircle className="w-3.5 h-3.5 text-sky-400" /> Group Chat
                  </button>
                </div>
              </article>
            ))}
          </>
        ) : (
          <>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!postText.trim()) return;
                createPost(postText, routeTag || undefined);
                setPostText('');
                setRouteTag('');
              }}
              className="rp-card rounded-3xl p-3.5 space-y-2.5"
            >
              <textarea
                rows={2}
                value={postText}
                onChange={(e) => setPostText(e.target.value)}
                placeholder="Share a road condition tip, scenic spot, or ride recap…"
                className="w-full px-3 py-2.5 rounded-2xl rp-subtle border rp-border text-sm resize-none focus:outline-none focus:ring-2 focus:ring-orange-500"
              />
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={routeTag}
                  onChange={(e) => setRouteTag(e.target.value)}
                  placeholder="Route tag (optional)"
                  className="flex-1 min-h-[40px] px-3 rounded-xl rp-subtle border rp-border text-xs"
                />
                <button
                  type="submit"
                  className="min-h-[40px] px-4 rounded-xl bg-orange-500 text-white text-xs font-extrabold cursor-pointer"
                >
                  Post
                </button>
              </div>
            </form>

            {posts.length === 0 ? (
              <div className="rp-card rounded-3xl p-6 text-center space-y-2">
                <MessageCircle className="w-9 h-9 mx-auto text-orange-400" />
                <div className="text-sm font-extrabold">No community posts yet</div>
                <p className="text-xs rp-muted">
                  {cloudSyncEnabled
                    ? 'Share a road condition tip or scenic spot with all riders!'
                    : 'Create your first post above. Connect Supabase keys to sync posts across phones.'}
                </p>
              </div>
            ) : posts.map((post) => (
              <article key={post.id} className="rp-card rounded-3xl overflow-hidden shadow-sm">
                <div
                  className="h-1.5 w-full"
                  style={{ background: `linear-gradient(90deg, ${post.accentFrom}, ${post.accentTo})` }}
                />
                <div className="p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div className="w-9 h-9 rounded-full bg-orange-500/18 flex items-center justify-center text-lg">
                        {post.authorEmoji}
                      </div>
                      <div>
                        <div className="text-sm font-extrabold leading-tight">{post.authorName}</div>
                        <div className="text-[11px] rp-muted">{post.authorUsername} • {post.createdAt}</div>
                      </div>
                    </div>
                    {post.routeTag && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-orange-500/12 text-orange-400">
                        {post.routeTag}
                      </span>
                    )}
                  </div>
                  <p className="text-[13px] rp-secondary leading-relaxed">{post.text}</p>
                  <div className="flex items-center gap-4 pt-1 border-t rp-border">
                    <button
                      onClick={() => toggleLikePost(post.id)}
                      className={`text-xs font-bold flex items-center gap-1 cursor-pointer ${
                        post.likedByMe ? 'text-red-400' : 'rp-muted'
                      }`}
                    >
                      <Heart className={`w-4 h-4 ${post.likedByMe ? 'fill-red-400' : ''}`} /> {post.likes}
                    </button>
                    <span className="text-xs rp-muted flex items-center gap-1">
                      <MessageCircle className="w-4 h-4" /> {post.comments}
                    </span>
                  </div>
                </div>
              </article>
            ))}
          </>
        )}
      </main>

      {newClubOpen && (
        <div className="fixed inset-0 z-[940] bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!clubName.trim()) return;
              createClub(clubName, clubCity, clubDay, clubDesc);
              setClubName('');
              setClubCity('');
              setClubDesc('');
              setNewClubOpen(false);
            }}
            className="rp-card w-full max-w-[400px] rounded-t-[28px] sm:rounded-[28px] p-5 space-y-3"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-extrabold">Start a Riding Club</h2>
              <button type="button" onClick={() => setNewClubOpen(false)} className="w-9 h-9 rounded-full rp-subtle flex items-center justify-center cursor-pointer">
                <X className="w-4.5 h-4.5" />
              </button>
            </div>
            <input required type="text" value={clubName} onChange={(e) => setClubName(e.target.value)} placeholder="Club name (e.g., Deccan Riders)" className="w-full min-h-[46px] px-3.5 rounded-2xl rp-subtle border rp-border text-sm font-semibold" />
            <input type="text" value={clubCity} onChange={(e) => setClubCity(e.target.value)} placeholder="City / Region" className="w-full min-h-[46px] px-3.5 rounded-2xl rp-subtle border rp-border text-sm font-semibold" />
            <input type="text" value={clubDay} onChange={(e) => setClubDay(e.target.value)} placeholder="Weekly ride schedule" className="w-full min-h-[46px] px-3.5 rounded-2xl rp-subtle border rp-border text-sm font-semibold" />
            <textarea rows={2} value={clubDesc} onChange={(e) => setClubDesc(e.target.value)} placeholder="Short club description" className="w-full px-3.5 py-2 rounded-2xl rp-subtle border rp-border text-sm resize-none" />
            <button type="submit" className="min-h-[50px] w-full rounded-2xl bg-orange-500 text-white font-extrabold text-sm cursor-pointer">
              Create Club
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
