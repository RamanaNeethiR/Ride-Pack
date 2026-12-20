import React, { useState } from 'react';
import { ArrowLeft, Coffee, Fuel, Mic, Send, Wrench } from 'lucide-react';
import { useSuite } from '../store/SuiteContext';
import { useTrip } from '../store/TripContext';
import { formatTimeShort } from '../utils/geo';

export const MessagesScreen: React.FC = () => {
  const { trip, currentUser, sendMessage, isOffline } = useTrip();
  const {
    motoCode,
    hazards,
    sendPttClip,
    clubs,
    clubChats,
    messagesTab,
    setMessagesTab,
    selectedClubId,
    setSelectedClubId,
    sendClubMessage,
  } = useSuite();

  const [text, setText] = useState('');
  const [clubText, setClubText] = useState('');

  const activeClub = selectedClubId ? clubs.find((c) => c.id === selectedClubId) : undefined;

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    sendMessage(text, 'chat');
    setText('');
  };

  const handleSendClub = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeClub || !clubText.trim()) return;
    sendClubMessage(activeClub.id, clubText);
    setClubText('');
  };

  // Individual Club Chat Thread View
  if (messagesTab === 'clubs' && activeClub) {
    const msgs = clubChats[activeClub.id] ?? [];
    return (
      <div className="h-full flex flex-col rp-surface">
        <header className="px-4 pt-safe pb-3 rp-card border-x-0 border-t-0 shrink-0 flex items-center gap-2.5">
          <button
            onClick={() => setSelectedClubId(null)}
            className="w-10 h-10 rounded-xl rp-subtle flex items-center justify-center cursor-pointer"
            aria-label="Back to clubs"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div
            className="w-9 h-9 rounded-xl text-white font-extrabold text-xs flex items-center justify-center shrink-0"
            style={{ backgroundColor: activeClub.accent }}
          >
            {activeClub.name.slice(0, 2).toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <h1 className="text-sm font-extrabold truncate">{activeClub.name}</h1>
            <div className="text-[11px] rp-muted truncate">{activeClub.memberCount} riders • {activeClub.weeklyRideDay}</div>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto thin-scroll px-4 py-3 space-y-2.5">
          <div className="rp-card rounded-2xl p-3 text-xs rp-secondary">
            {activeClub.lastMessage}
          </div>
          {msgs.map((m) => (
            <div key={m.id} className="rounded-2xl px-3.5 py-2.5 text-[13px] bg-orange-500 text-white ml-8">
              <div className="flex items-center justify-between gap-2 text-[10px] opacity-85 mb-0.5 font-bold">
                <span>{m.senderName}</span>
                <span>{formatTimeShort(m.timestamp)}</span>
              </div>
              <div className="leading-snug">{m.text}</div>
            </div>
          ))}
        </div>

        <form onSubmit={handleSendClub} className="shrink-0 p-3 rp-card border-x-0 border-b-0 flex items-center gap-2">
          <input
            type="text"
            value={clubText}
            onChange={(e) => setClubText(e.target.value)}
            placeholder={`Message ${activeClub.name}…`}
            className="flex-1 min-h-[48px] px-4 rounded-2xl rp-subtle border rp-border text-sm focus:outline-none focus:ring-2 focus:ring-orange-500"
          />
          <button
            type="submit"
            className="w-12 h-12 rounded-2xl bg-orange-500 hover:bg-orange-600 text-white flex items-center justify-center shrink-0 cursor-pointer"
            aria-label="Send club message"
          >
            <Send className="w-5 h-5" />
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col rp-surface">
      <header className="px-4 pt-safe pb-3 rp-card border-x-0 border-t-0 shrink-0 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-orange-400">
              Radio &amp; Chat • {motoCode}
            </div>
            <h1 className="text-xl font-extrabold tracking-tight">Messages</h1>
          </div>
          <button
            onClick={() => sendPttClip(3)}
            className="min-h-[40px] px-3 rounded-xl bg-orange-500/18 border border-orange-500/45 text-orange-400 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
          >
            <Mic className="w-4 h-4" /> Quick PTT
          </button>
        </div>

        <div className="grid grid-cols-2 gap-1.5 rp-subtle p-1 rounded-2xl">
          <button
            onClick={() => setMessagesTab('group')}
            className={`min-h-[38px] rounded-xl text-xs font-extrabold cursor-pointer ${
              messagesTab === 'group' ? 'bg-orange-500 text-white' : 'rp-muted'
            }`}
          >
            Group Ride ({trip.messages.length})
          </button>
          <button
            onClick={() => setMessagesTab('clubs')}
            className={`min-h-[38px] rounded-xl text-xs font-extrabold cursor-pointer ${
              messagesTab === 'clubs' ? 'bg-orange-500 text-white' : 'rp-muted'
            }`}
          >
            Clubs ({clubs.filter((c) => c.joined).length})
          </button>
        </div>
      </header>

      {messagesTab === 'group' ? (
        <>
          <div className="flex-1 overflow-y-auto thin-scroll px-4 py-3 space-y-2.5">
            {/* Quick Pings */}
            <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
              <button onClick={() => sendMessage('Stopping for fuel', 'ping', 'fuel')} className="shrink-0 min-h-[38px] px-3 rounded-full bg-orange-500/15 text-orange-300 text-xs font-bold flex items-center gap-1 cursor-pointer">
                <Fuel className="w-3.5 h-3.5" /> Fuel stop
              </button>
              <button onClick={() => sendMessage('Need a chai break', 'ping', 'break')} className="shrink-0 min-h-[38px] px-3 rounded-full bg-sky-500/15 text-sky-300 text-xs font-bold flex items-center gap-1 cursor-pointer">
                <Coffee className="w-3.5 h-3.5" /> Break
              </button>
              <button onClick={() => sendMessage('Flat tyre — pulling over!', 'ping', 'flat')} className="shrink-0 min-h-[38px] px-3 rounded-full bg-red-500/15 text-red-300 text-xs font-bold flex items-center gap-1 cursor-pointer">
                <Wrench className="w-3.5 h-3.5" /> Flat tyre
              </button>
            </div>

            {hazards.length > 0 && (
              <div className="rounded-2xl bg-red-500/12 border border-red-500/30 p-2.5 text-[11px] text-red-300 font-semibold">
                Latest hazard alert: {hazards[0].label} • {hazards[0].reportedBy}
              </div>
            )}

            {trip.messages.length === 0 ? (
              <div className="rp-card rounded-3xl p-6 text-center text-xs rp-muted">
                No group messages yet. Send a text or quick-ping to your pack!
              </div>
            ) : (
              trip.messages.map((msg) => {
                const mine = msg.senderId === currentUser.id;
                return (
                  <div
                    key={msg.id}
                    className={`rounded-2xl px-3.5 py-2.5 text-[13px] ${
                      msg.type === 'system'
                        ? 'bg-orange-500/12 border border-orange-500/25 text-orange-200 text-center text-xs'
                        : mine
                          ? 'bg-orange-500 text-white ml-8'
                          : 'rp-card mr-8'
                    }`}
                  >
                    {msg.type !== 'system' && (
                      <div className="flex items-center justify-between gap-2 text-[10px] opacity-80 mb-0.5 font-bold">
                        <span>{msg.senderName} • {msg.vehicleLabel}</span>
                        <span>{msg.pendingSync ? 'Queued • ' : ''}{formatTimeShort(msg.timestamp)}</span>
                      </div>
                    )}
                    <div className="leading-snug">{msg.text}</div>
                  </div>
                );
              })
            )}
          </div>

          <form onSubmit={handleSend} className="shrink-0 p-3 rp-card border-x-0 border-b-0 flex items-center gap-2">
            <input
              type="text"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={isOffline ? 'Queue message offline…' : 'Message the ride group…'}
              className="flex-1 min-h-[48px] px-4 rounded-2xl rp-subtle border rp-border text-sm focus:outline-none focus:ring-2 focus:ring-orange-500"
            />
            <button
              type="submit"
              className="w-12 h-12 rounded-2xl bg-orange-500 hover:bg-orange-600 text-white flex items-center justify-center shrink-0 cursor-pointer"
              aria-label="Send message"
            >
              <Send className="w-5 h-5" />
            </button>
          </form>
        </>
      ) : (
        <main className="flex-1 overflow-y-auto thin-scroll px-4 py-3 space-y-2.5">
          {clubs.length === 0 ? (
            <div className="rp-card rounded-3xl p-6 text-center space-y-1.5">
              <div className="text-sm font-extrabold">No clubs yet</div>
              <p className="text-xs rp-muted">Start or join a riding club in the Social tab to chat here.</p>
            </div>
          ) : clubs.map((club) => (
            <button
              key={club.id}
              onClick={() => setSelectedClubId(club.id)}
              className="w-full text-left rp-card rounded-2xl p-3.5 flex items-center gap-3 cursor-pointer hover:border-orange-500/40 transition"
            >
              <div
                className="w-11 h-11 rounded-2xl text-white font-extrabold text-sm flex items-center justify-center shrink-0"
                style={{ backgroundColor: club.accent }}
              >
                {club.name.slice(0, 2).toUpperCase()}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-extrabold truncate">{club.name}</span>
                  <span className="text-[10px] rp-muted">{club.joined ? 'Member' : 'Open'}</span>
                </div>
                <div className="text-xs rp-muted truncate mt-0.5">{club.lastMessage}</div>
              </div>
            </button>
          ))}
        </main>
      )}
    </div>
  );
};
