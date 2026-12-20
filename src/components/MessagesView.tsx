import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import type { User } from 'firebase/auth';
import {
  CheckCheck,
  ImagePlus,
  MessageSquare,
  Plus,
  Send,
  ShoppingBag,
  Users,
  Video,
  X,
} from 'lucide-react';
import {
  createOrGetGroupThread,
  getDirectThreadId,
  isSafeMediaUrl,
  markThreadRead,
  sendThreadMessage,
  subscribeToMessages,
  subscribeToThreads,
  uploadMediaFile,
} from '../lib/platformFirebase';
import type {
  ChatMessage,
  ChatThread,
  MarketplaceListing,
  PublicProfile,
} from '../types/platform';

interface MessagesViewProps {
  user: User | null;
  myProfile: PublicProfile | null;
  profiles: PublicProfile[];
  listings: MarketplaceListing[];
  onlineUserIds: string[];
  typingByThread: Record<string, string[]>;
  initialPeer: { uid: string; name: string; sharedListing?: MarketplaceListing | null } | null;
  onClearInitialPeer: () => void;
  onSendTyping: (threadId: string, recipientIds: string[], isTyping: boolean) => void;
  onOpenListing: (listing: MarketplaceListing) => void;
  onRequireAuth: () => void;
}

export function MessagesView({
  user,
  myProfile,
  profiles,
  listings,
  onlineUserIds,
  typingByThread,
  initialPeer,
  onClearInitialPeer,
  onSendTyping,
  onOpenListing,
  onRequireAuth,
}: MessagesViewProps) {
  const [threads, setThreads] = useState<ChatThread[]>([]);
  const [activeThreadId, setActiveThreadId] = useState<string | null>(null);
  const [draftThread, setDraftThread] = useState<ChatThread | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [text, setText] = useState('');
  const [mediaUrl, setMediaUrl] = useState('');
  const [mediaType, setMediaType] = useState<'none' | 'image' | 'video'>('none');
  const [attachedListing, setAttachedListing] = useState<MarketplaceListing | null>(null);
  const [uploading, setUploading] = useState(false);

  const [groupModalOpen, setGroupModalOpen] = useState(false);
  const [groupName, setGroupName] = useState('');
  const [selectedGroupUids, setSelectedGroupUids] = useState<string[]>([]);
  const [sharePickerOpen, setSharePickerOpen] = useState(false);

  useEffect(() => {
    if (!user || !user.emailVerified) return;
    return subscribeToThreads(user.uid, (nextThreads) => {
      setThreads(nextThreads);
    });
  }, [user]);

  useEffect(() => {
    if (!initialPeer || !myProfile) return;
    const tid = getDirectThreadId(myProfile.uid, initialPeer.uid);
    const existing = threads.find((t) => t.id === tid);
    if (!existing) {
      setDraftThread({
        id: tid,
        isGroup: false,
        groupName: '',
        participantIds: [myProfile.uid, initialPeer.uid],
        participantNames: {
          [myProfile.uid]: myProfile.displayName,
          [initialPeer.uid]: initialPeer.name,
        },
        readBy: {},
        lastMessageText: '',
        lastSenderId: '',
      });
    } else {
      setDraftThread(null);
    }
    setActiveThreadId(tid);
    if (initialPeer.sharedListing) {
      setAttachedListing(initialPeer.sharedListing);
    }
    onClearInitialPeer();
  }, [initialPeer, myProfile, threads, onClearInitialPeer]);

  const activeThread =
    threads.find((t) => t.id === activeThreadId) ||
    (draftThread && draftThread.id === activeThreadId ? draftThread : null);

  const threadExistsInDb = Boolean(threads.find((t) => t.id === activeThreadId));

  useEffect(() => {
    if (!activeThreadId || !threadExistsInDb || !myProfile) {
      if (!threadExistsInDb) setMessages([]);
      return;
    }
    return subscribeToMessages(activeThreadId, (msgs) => {
      setMessages(msgs);
      if (activeThread) {
        void markThreadRead(activeThread.id, activeThread.readBy || {}, myProfile.uid);
      }
    });
  }, [activeThreadId, threadExistsInDb, myProfile, activeThread]);

  if (!user || !myProfile) {
    return (
      <div className="bg-[#12141a] border border-white/10 rounded-xl p-10 text-center space-y-3">
        <MessageSquare className="w-8 h-8 mx-auto text-[#3b82f6]" />
        <h3 className="text-lg font-bold text-white">Automotive Messenger</h3>
        <p className="text-xs text-[#9ca3af] max-w-md mx-auto">
          Sign in to chat privately with auto body shops, sellers, and car enthusiasts, share listing cards, or start group build threads.
        </p>
        <button
          type="button"
          onClick={onRequireAuth}
          className="px-5 py-2.5 rounded-lg bg-[#dc2626] text-white text-sm font-semibold"
        >
          Sign In to Open Messenger
        </button>
      </div>
    );
  }

  const otherMembers = profiles.filter((p) => p.uid !== myProfile.uid);

  const startDirectChat = (peer: PublicProfile) => {
    const tid = getDirectThreadId(myProfile.uid, peer.uid);
    const existing = threads.find((t) => t.id === tid);
    if (!existing) {
      setDraftThread({
        id: tid,
        isGroup: false,
        groupName: '',
        participantIds: [myProfile.uid, peer.uid],
        participantNames: {
          [myProfile.uid]: myProfile.displayName,
          [peer.uid]: peer.businessName || peer.displayName,
        },
        readBy: {},
        lastMessageText: '',
        lastSenderId: '',
      });
    } else {
      setDraftThread(null);
    }
    setActiveThreadId(tid);
  };

  const handleUploadMedia = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const uploaded = await uploadMediaFile(file, user);
      setMediaUrl(uploaded.url);
      setMediaType(uploaded.mediaType);
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleSend = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeThread || (!text.trim() && !mediaUrl && !attachedListing)) return;
    const recipientIds = activeThread.participantIds.filter((id) => id !== myProfile.uid);
    onSendTyping(activeThread.id, recipientIds, false);
    await sendThreadMessage({
      sender: myProfile,
      threadId: activeThread.id,
      participantIds: activeThread.participantIds,
      participantNames: activeThread.participantNames,
      isGroup: activeThread.isGroup,
      groupName: activeThread.groupName,
      existingReadBy: activeThread.readBy || {},
      threadExists: threadExistsInDb,
      text,
      mediaUrl,
      mediaType,
      sharedListing: attachedListing,
    });
    setText('');
    setMediaUrl('');
    setMediaType('none');
    setAttachedListing(null);
    setDraftThread(null);
  };

  const handleCreateGroup = async (e: FormEvent) => {
    e.preventDefault();
    const chosen = profiles.filter((p) => selectedGroupUids.includes(p.uid));
    if (chosen.length === 0) return;
    const created = await createOrGetGroupThread({
      creator: myProfile,
      members: chosen,
      groupName: groupName || 'Garage Crew Chat',
    });
    setGroupModalOpen(false);
    setGroupName('');
    setSelectedGroupUids([]);
    setActiveThreadId(created.id);
  };

  const threadDisplayTitle = (t: ChatThread) => {
    if (t.isGroup) return t.groupName || 'Group Conversation';
    const peerId = t.participantIds.find((id) => id !== myProfile.uid);
    return (peerId && t.participantNames[peerId]) || 'Direct Message';
  };

  const isThreadOnline = (t: ChatThread) => {
    return t.participantIds.some((id) => id !== myProfile.uid && onlineUserIds.includes(id));
  };

  const typingUsers = activeThread ? typingByThread[activeThread.id] || [] : [];

  return (
    <div className="bg-[#12141a] border border-white/10 rounded-xl overflow-hidden grid grid-cols-1 md:grid-cols-12 min-h-[72vh]">
      {/* Left Conversation Sidebar */}
      <aside className="md:col-span-4 border-b md:border-b-0 md:border-r border-white/10 flex flex-col">
        <div className="p-4 border-b border-white/10 flex items-center justify-between">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <MessageSquare className="w-4 h-4 text-[#dc2626]" />
            Messenger
          </h3>
          <button
            type="button"
            onClick={() => setGroupModalOpen(true)}
            className="px-2.5 py-1.5 rounded-lg bg-[#1a1d24] hover:bg-[#252a36] border border-white/10 text-xs text-white flex items-center gap-1"
          >
            <Plus className="w-3.5 h-3.5" /> Group
          </button>
        </div>

        <div className="p-3 border-b border-white/10">
          <p className="text-[11px] font-mono uppercase text-[#6b7280] mb-2">Start Direct Chat</p>
          <div className="flex gap-2 overflow-x-auto pb-1">
            {otherMembers.slice(0, 12).map((member) => {
              const online = onlineUserIds.includes(member.uid);
              return (
                <button
                  key={member.uid}
                  type="button"
                  onClick={() => startDirectChat(member)}
                  className="shrink-0 flex flex-col items-center gap-1 w-14"
                >
                  <div className="relative w-10 h-10 rounded-full bg-[#1a1d24] border border-white/10 flex items-center justify-center text-xs font-bold text-white overflow-hidden">
                    {member.avatarUrl && isSafeMediaUrl(member.avatarUrl) ? (
                      <img src={member.avatarUrl} alt={member.displayName} className="w-full h-full object-cover" />
                    ) : (
                      member.displayName.slice(0, 2).toUpperCase()
                    )}
                    {online && (
                      <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-emerald-400 border border-[#12141a]" />
                    )}
                  </div>
                  <span className="text-[11px] text-[#d1d5db] truncate w-full text-center">
                    {member.displayName.split(' ')[0]}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-white/5">
          {threads.length === 0 && !draftThread ? (
            <p className="p-6 text-xs text-[#6b7280] text-center">
              No conversations yet. Select a shop or member above to start chatting.
            </p>
          ) : (
            [...(draftThread && !threads.find((t) => t.id === draftThread.id) ? [draftThread] : []), ...threads].map(
              (thread) => {
                const selected = thread.id === activeThreadId;
                const online = isThreadOnline(thread);
                return (
                  <button
                    key={thread.id}
                    type="button"
                    onClick={() => setActiveThreadId(thread.id)}
                    className={`w-full text-left p-3.5 transition-colors ${
                      selected ? 'bg-[#1a1e28]' : 'hover:bg-white/5'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-white truncate flex items-center gap-1.5">
                        {thread.isGroup && <Users className="w-3.5 h-3.5 text-[#3b82f6]" />}
                        {threadDisplayTitle(thread)}
                      </span>
                      {online && <span className="text-[10px] font-mono text-emerald-400">Online</span>}
                    </div>
                    <p className="text-xs text-[#9ca3af] truncate mt-0.5">
                      {thread.lastMessageText || 'New conversation'}
                    </p>
                  </button>
                );
              },
            )
          )}
        </div>
      </aside>

      {/* Right Chat Stream */}
      <section className="md:col-span-8 flex flex-col">
        {!activeThread ? (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-2">
            <MessageSquare className="w-10 h-10 text-[#6b7280]" />
            <p className="text-sm font-semibold text-white">Select a conversation</p>
            <p className="text-xs text-[#9ca3af]">
              Send photos, videos, marketplace listing cards, or coordinate group car meets.
            </p>
          </div>
        ) : (
          <>
            <div className="p-4 border-b border-white/10 flex items-center justify-between">
              <div>
                <h4 className="text-sm font-bold text-white">{threadDisplayTitle(activeThread)}</h4>
                <p className="text-[11px] text-[#9ca3af]">
                  {typingUsers.length > 0
                    ? 'Typing...'
                    : isThreadOnline(activeThread)
                      ? 'Active now'
                      : `${activeThread.participantIds.length} participants`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSharePickerOpen((v) => !v)}
                className="px-3 py-1.5 rounded-lg bg-[#1a1d24] hover:bg-[#242936] border border-white/10 text-xs text-white flex items-center gap-1.5"
              >
                <ShoppingBag className="w-3.5 h-3.5 text-emerald-400" />
                Share Listing
              </button>
            </div>

            {sharePickerOpen && (
              <div className="p-3 bg-[#0d0f14] border-b border-white/10 flex gap-2 overflow-x-auto">
                {listings.slice(0, 10).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setAttachedListing(item);
                      setSharePickerOpen(false);
                    }}
                    className="shrink-0 px-3 py-1.5 rounded-lg bg-[#161922] border border-white/10 text-xs text-white hover:border-emerald-400"
                  >
                    {item.title} (${item.price})
                  </button>
                ))}
              </div>
            )}

            <div className="flex-1 p-4 space-y-3 overflow-y-auto max-h-[52vh]">
              {messages.map((msg) => {
                const mine = msg.senderId === myProfile.uid;
                const ts = (msg.createdAt as { seconds?: number } | undefined)?.seconds;
                const timeLabel = ts
                  ? new Date(ts * 1000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                  : '';
                const peerReadCount = Object.keys(activeThread.readBy || {}).filter(
                  (uid) => uid !== myProfile.uid,
                ).length;

                return (
                  <div key={msg.id} className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}>
                    <div
                      className={`max-w-[82%] rounded-xl px-3.5 py-2.5 space-y-2 text-sm ${
                        mine
                          ? 'bg-[#dc2626] text-white'
                          : 'bg-[#1a1d24] border border-white/10 text-[#f4f5f7]'
                      }`}
                    >
                      {!mine && (
                        <p className="text-[11px] font-semibold text-[#9ca3af]">{msg.senderName}</p>
                      )}
                      {msg.mediaUrl && isSafeMediaUrl(msg.mediaUrl) && (
                        <div className="rounded-lg overflow-hidden bg-black">
                          {msg.mediaType === 'video' ? (
                            <video src={msg.mediaUrl} controls className="max-h-56 w-full" />
                          ) : (
                            <img src={msg.mediaUrl} alt="Attachment" className="max-h-56 w-full object-cover" />
                          )}
                        </div>
                      )}
                      {msg.sharedListingId && (
                        <button
                          type="button"
                          onClick={() => {
                            const found = listings.find((l) => l.id === msg.sharedListingId);
                            if (found) onOpenListing(found);
                          }}
                          className="w-full text-left p-2.5 rounded-lg bg-black/30 border border-white/15 flex items-center gap-2.5"
                        >
                          {msg.sharedListingImage && isSafeMediaUrl(msg.sharedListingImage) && (
                            <img
                              src={msg.sharedListingImage}
                              alt={msg.sharedListingTitle}
                              className="w-11 h-11 rounded object-cover shrink-0"
                            />
                          )}
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-white truncate">
                              {msg.sharedListingTitle}
                            </p>
                            <p className="text-xs font-mono text-emerald-300 tabular-nums">
                              ${msg.sharedListingPrice.toFixed(2)} · View Listing
                            </p>
                          </div>
                        </button>
                      )}
                      {msg.text && <p className="leading-snug whitespace-pre-wrap">{msg.text}</p>}
                    </div>
                    <div className="flex items-center gap-1 mt-1 text-[10px] text-[#6b7280] font-mono">
                      <span>{timeLabel}</span>
                      {mine && peerReadCount > 0 && (
                        <span title="Seen" className="inline-flex">
                          <CheckCheck className="w-3 h-3 text-[#3b82f6]" />
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Composer */}
            <form onSubmit={(e) => void handleSend(e)} className="p-3.5 border-t border-white/10 space-y-2">
              {(mediaUrl || attachedListing) && (
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  {mediaUrl && (
                    <span className="px-2.5 py-1 rounded bg-[#1a1d24] border border-white/15 text-white flex items-center gap-1.5">
                      Attached {mediaType}
                      <button
                        type="button"
                        onClick={() => {
                          setMediaUrl('');
                          setMediaType('none');
                        }}
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </span>
                  )}
                  {attachedListing && (
                    <span className="px-2.5 py-1 rounded bg-emerald-500/15 border border-emerald-500/30 text-emerald-200 flex items-center gap-1.5">
                      Listing: {attachedListing.title}
                      <button type="button" onClick={() => setAttachedListing(null)}>
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </span>
                  )}
                </div>
              )}

              <div className="flex items-center gap-2">
                <label className="p-2 rounded-lg bg-[#1a1d24] hover:bg-[#252a36] text-[#9ca3af] hover:text-white cursor-pointer">
                  <ImagePlus className="w-4 h-4" />
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(e) => void handleUploadMedia(e)}
                    disabled={uploading}
                    className="hidden"
                  />
                </label>
                <label className="p-2 rounded-lg bg-[#1a1d24] hover:bg-[#252a36] text-[#9ca3af] hover:text-white cursor-pointer">
                  <Video className="w-4 h-4" />
                  <input
                    type="file"
                    accept="video/mp4,video/webm,video/quicktime"
                    onChange={(e) => void handleUploadMedia(e)}
                    disabled={uploading}
                    className="hidden"
                  />
                </label>
                <input
                  type="text"
                  value={text}
                  onChange={(e) => {
                    setText(e.target.value);
                    const recipients = activeThread.participantIds.filter((id) => id !== myProfile.uid);
                    onSendTyping(activeThread.id, recipients, e.target.value.length > 0);
                  }}
                  placeholder={uploading ? 'Uploading media...' : 'Write a message...'}
                  className="flex-1 px-3.5 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-sm text-white focus:outline-none focus:border-[#dc2626]"
                />
                <button
                  type="submit"
                  disabled={uploading}
                  className="px-4 py-2 rounded-lg bg-[#dc2626] hover:bg-[#b91c1c] text-white"
                >
                  <Send className="w-4 h-4" />
                </button>
              </div>
            </form>
          </>
        )}
      </section>

      {/* Group Chat Creation Modal */}
      {groupModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <form
            onSubmit={(e) => void handleCreateGroup(e)}
            className="w-full max-w-md bg-[#12141a] border border-white/15 rounded-xl p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h4 className="text-base font-bold text-white">Create Group Conversation</h4>
              <button
                type="button"
                onClick={() => setGroupModalOpen(false)}
                className="p-1 text-[#9ca3af] hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="block text-xs text-[#9ca3af] mb-1">Group Name</label>
              <input
                type="text"
                required
                value={groupName}
                onChange={(e) => setGroupName(e.target.value)}
                placeholder="Sunday Track & Paint Crew"
                className="w-full px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-sm text-white"
              />
            </div>
            <div className="max-h-56 overflow-y-auto space-y-1.5 border border-white/10 rounded-lg p-2 bg-[#0a0b0e]">
              {otherMembers.map((m) => {
                const checked = selectedGroupUids.includes(m.uid);
                return (
                  <label
                    key={m.uid}
                    className="flex items-center gap-2.5 p-2 rounded hover:bg-white/5 text-xs text-white cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() =>
                        setSelectedGroupUids((prev) =>
                          checked ? prev.filter((id) => id !== m.uid) : [...prev, m.uid],
                        )
                      }
                      className="accent-[#dc2626]"
                    />
                    <span>{m.businessName || m.displayName}</span>
                    <span className="text-[#6b7280] font-mono">@{m.username}</span>
                  </label>
                );
              })}
            </div>
            <button
              type="submit"
              disabled={selectedGroupUids.length === 0}
              className="w-full py-2.5 rounded-lg bg-[#dc2626] hover:bg-[#b91c1c] text-white text-sm font-semibold disabled:opacity-50"
            >
              Create Group Chat ({selectedGroupUids.length} selected)
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
