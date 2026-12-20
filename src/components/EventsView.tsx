import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import type { User } from 'firebase/auth';
import {
  Bookmark,
  Calendar,
  CheckCircle2,
  ExternalLink,
  Heart,
  ImagePlus,
  MapPin,
  MessageCircle,
  Plus,
  Send,
  Share2,
  Sparkles,
  Trash2,
  UserPlus,
  Video,
  X,
} from 'lucide-react';
import {
  addEventComment,
  checkEventLiked,
  createEvent,
  deleteEvent,
  DIRECTORY_IMAGE_ASSETS,
  fetchEventComments,
  fetchEventRsvp,
  incrementEventShare,
  isSafeMediaUrl,
  setEventRsvp,
  toggleFollowUser,
  toggleLikeEvent,
  toggleSaveEvent,
  uploadMediaFile,
} from '../lib/platformFirebase';
import {
  EVENT_CATEGORIES,
  type AutomotiveClub,
  type EventListing,
  type EventRsvp,
  type PublicProfile,
  type SocialComment,
} from '../types/platform';

interface EventsViewProps {
  user: User | null;
  myProfile: PublicProfile | null;
  isOwner: boolean;
  events: EventListing[];
  clubs: AutomotiveClub[];
  profiles: PublicProfile[];
  followingIds: string[];
  savedEventIds: string[];
  onRefreshEvents: () => Promise<void>;
  onRefreshSocialMeta: () => Promise<void>;
  onOpenProfile: (uid: string) => void;
  onOpenReport: (targetType: 'event', targetId: string, label: string) => void;
  onRequireAuth: () => void;
}

export function EventsView({
  user,
  myProfile,
  isOwner,
  events,
  clubs,
  profiles,
  followingIds,
  savedEventIds,
  onRefreshEvents,
  onRefreshSocialMeta,
  onOpenProfile,
  onOpenReport,
  onRequireAuth,
}: EventsViewProps) {
  const [catFilter, setCatFilter] = useState<string>('All');
  const [viewMode, setViewMode] = useState<'all' | 'flyers' | 'saved'>('all');
  const [showCreateModal, setShowCreateModal] = useState(false);

  const [likedMap, setLikedMap] = useState<Record<string, boolean>>({});
  const [rsvpMap, setRsvpMap] = useState<Record<string, EventRsvp | null>>({});
  const [openCommentsId, setOpenCommentsId] = useState<string | null>(null);
  const [commentsMap, setCommentsMap] = useState<Record<string, SocialComment[]>>({});
  const [commentInput, setCommentInput] = useState('');
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Create Event Form State
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<string>(EVENT_CATEGORIES[0]);
  const [organizerName, setOrganizerName] = useState(myProfile?.businessName || myProfile?.displayName || '');
  const [clubId, setClubId] = useState('');
  const [eventDate, setEventDate] = useState('');
  const [startTime, setStartTime] = useState('10:00 AM');
  const [endTime, setEndTime] = useState('5:00 PM');
  const [location, setLocation] = useState('');
  const [contactInfo, setContactInfo] = useState('');
  const [admissionPrice, setAdmissionPrice] = useState('0');
  const [registrationUrl, setRegistrationUrl] = useState('');
  const [description, setDescription] = useState('');
  const [flyerUrl, setFlyerUrl] = useState<string>(DIRECTORY_IMAGE_ASSETS.carShowEvent);
  const [mediaUrls, setMediaUrls] = useState<string[]>([]);
  const [videoUrl, setVideoUrl] = useState('');
  const [uploading, setUploading] = useState(false);
  const [creating, setCreating] = useState(false);

  const profileMap = new Map(profiles.map((p) => [p.uid, p]));

  useEffect(() => {
    if (!myProfile || events.length === 0) return;
    let cancelled = false;
    const syncEngagement = async () => {
      const results = await Promise.all(
        events.slice(0, 25).map(async (ev) => ({
          id: ev.id,
          liked: await checkEventLiked(ev.id, myProfile.uid),
          rsvp: await fetchEventRsvp(ev.id, myProfile.uid),
        })),
      );
      if (!cancelled) {
        const nextLikes: Record<string, boolean> = {};
        const nextRsvps: Record<string, EventRsvp | null> = {};
        for (const r of results) {
          nextLikes[r.id] = r.liked;
          nextRsvps[r.id] = r.rsvp;
        }
        setLikedMap(nextLikes);
        setRsvpMap(nextRsvps);
      }
    };
    void syncEngagement();
    return () => {
      cancelled = true;
    };
  }, [myProfile, events]);

  const filteredEvents = events.filter((ev) => {
    if (viewMode === 'saved' && !savedEventIds.includes(ev.id)) return false;
    if (catFilter !== 'All' && ev.category !== catFilter) return false;
    return true;
  });

  const handleUploadEventMedia = async (
    kind: 'flyer' | 'gallery' | 'video',
    e: ChangeEvent<HTMLInputElement>,
  ) => {
    const files = Array.from(e.target.files || []);
    if (!files.length || !user) return;
    setUploading(true);
    try {
      if (kind === 'gallery') {
        const next = [...mediaUrls];
        for (const f of files.slice(0, 10 - next.length)) {
          const up = await uploadMediaFile(f, user);
          if (up.mediaType === 'image') next.push(up.url);
        }
        setMediaUrls(next);
      } else {
        const up = await uploadMediaFile(files[0], user);
        if (kind === 'flyer') setFlyerUrl(up.url);
        if (kind === 'video' && up.mediaType === 'video') setVideoUrl(up.url);
      }
    } catch (err) {
      setToastMsg(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleCreateEvent = async (e: FormEvent) => {
    e.preventDefault();
    if (!myProfile) {
      onRequireAuth();
      return;
    }
    setCreating(true);
    try {
      await createEvent({
        creator: myProfile,
        clubId,
        organizerName: organizerName || myProfile.displayName,
        title,
        description,
        category,
        eventDate,
        startTime,
        endTime,
        location,
        contactInfo,
        admissionPrice: Number(admissionPrice) || 0,
        registrationUrl,
        flyerUrl,
        mediaUrls,
        videoUrl,
      });
      setShowCreateModal(false);
      setTitle('');
      setDescription('');
      setMediaUrls([]);
      setVideoUrl('');
      setToastMsg('Event flyer & announcement published!');
      await onRefreshEvents();
    } catch (err) {
      setToastMsg(err instanceof Error ? err.message : 'Unable to publish event.');
    } finally {
      setCreating(false);
    }
  };

  const handleToggleComments = async (eventId: string) => {
    if (openCommentsId === eventId) {
      setOpenCommentsId(null);
      return;
    }
    setOpenCommentsId(eventId);
    const list = await fetchEventComments(eventId);
    setCommentsMap((prev) => ({ ...prev, [eventId]: list }));
  };

  const handleSendComment = async (ev: EventListing, e: FormEvent) => {
    e.preventDefault();
    if (!myProfile) {
      onRequireAuth();
      return;
    }
    if (!commentInput.trim()) return;
    await addEventComment({ event: ev, actor: myProfile, text: commentInput });
    setCommentInput('');
    const list = await fetchEventComments(ev.id);
    setCommentsMap((prev) => ({ ...prev, [ev.id]: list }));
    await onRefreshEvents();
  };

  return (
    <div className="space-y-5">
      {toastMsg && (
        <div className="p-3 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-xs text-emerald-200 flex justify-between">
          <span>{toastMsg}</span>
          <button type="button" onClick={() => setToastMsg(null)}>
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Events Hero Banner */}
      <div className="relative rounded-2xl overflow-hidden border border-white/10 bg-[#12141a]">
        <img
          src={DIRECTORY_IMAGE_ASSETS.carShowEvent}
          alt="Car Shows and Events Center"
          referrerPolicy="no-referrer"
          className="w-full h-44 sm:h-52 object-cover opacity-55"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#0a0b0e] via-[#0a0b0e]/85 to-transparent p-5 sm:p-6 flex flex-col justify-between">
          <div className="space-y-1.5 max-w-2xl">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider text-[#d4af37]">
              <Calendar className="w-3.5 h-3.5" /> Events &amp; Promotional Flyer Hub
            </span>
            <h2 className="text-xl sm:text-2xl font-bold text-white">Car Shows, Meets &amp; VIP Events</h2>
            <p className="text-xs sm:text-sm text-[#d1d5db]">
              Discover upcoming car shows, automotive photography sessions, modeling events, and club gatherings. Post flyers, promotional videos, RSVP, and save events.
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              if (!myProfile) {
                onRequireAuth();
                return;
              }
              setOrganizerName(myProfile.businessName || myProfile.displayName);
              setShowCreateModal(true);
            }}
            className="self-start px-4 py-2 rounded-lg bg-[#dc2626] hover:bg-[#b91c1c] text-white text-xs font-semibold flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" /> Post Event / Flyer Ad
          </button>
        </div>
      </div>

      {/* Mode & Category Filters */}
      <div className="bg-[#12141a] border border-white/10 rounded-xl p-3 space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              ['all', `All Events (${events.length})`],
              ['flyers', 'Flyer Gallery'],
              ['saved', `Saved Events (${savedEventIds.length})`],
            ] as const
          ).map(([m, lbl]) => (
            <button
              key={m}
              type="button"
              onClick={() => setViewMode(m)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold ${
                viewMode === m ? 'bg-[#dc2626] text-white' : 'bg-[#1a1d24] text-[#9ca3af] hover:text-white'
              }`}
            >
              {lbl}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {['All', ...EVENT_CATEGORIES].map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCatFilter(c)}
              className={`shrink-0 px-2.5 py-1 rounded text-[11px] font-medium ${
                catFilter === c
                  ? 'bg-[#d4af37] text-black font-bold'
                  : 'bg-[#0a0b0e] border border-white/10 text-[#9ca3af] hover:text-white'
              }`}
            >
              {c}
            </button>
          ))}
        </div>
      </div>

      {/* Flyer Gallery Mode vs Full Event Cards */}
      {viewMode === 'flyers' ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {filteredEvents.map((ev) => (
            <div key={ev.id} className="bg-[#12141a] border border-white/10 rounded-xl overflow-hidden">
              <img
                src={ev.flyerUrl || DIRECTORY_IMAGE_ASSETS.carShowEvent}
                alt={ev.title}
                referrerPolicy="no-referrer"
                className="w-full h-56 object-cover bg-black"
              />
              <div className="p-3 space-y-1">
                <p className="text-[11px] font-mono text-[#d4af37]">{ev.eventDate}</p>
                <p className="text-xs font-bold text-white truncate">{ev.title}</p>
                <p className="text-[11px] text-[#9ca3af] truncate">{ev.location}</p>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="space-y-4">
          {filteredEvents.map((ev) => {
            const isLiked = Boolean(likedMap[ev.id]);
            const isSaved = savedEventIds.includes(ev.id);
            const myRsvp = rsvpMap[ev.id] || null;
            const orgProf = profileMap.get(ev.creatorId);
            const isFollowingOrg = followingIds.includes(ev.creatorId);
            const evComments = commentsMap[ev.id] || [];

            return (
              <article key={ev.id} className="bg-[#12141a] border border-white/10 rounded-xl overflow-hidden">
                <div className="grid grid-cols-1 md:grid-cols-12">
                  {/* Flyer Visual */}
                  <div className="md:col-span-5 bg-black relative min-h-[220px]">
                    <img
                      src={ev.flyerUrl || DIRECTORY_IMAGE_ASSETS.carShowEvent}
                      alt={ev.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                    {ev.isFeatured && (
                      <span className="absolute top-3 left-3 px-2.5 py-0.5 rounded bg-[#d4af37] text-black text-[11px] font-bold flex items-center gap-1">
                        <Sparkles className="w-3 h-3" /> Featured Event
                      </span>
                    )}
                    <span className="absolute bottom-3 left-3 px-2.5 py-1 rounded bg-black/80 text-white text-[11px] font-mono">
                      {ev.admissionPrice > 0 ? `Admission: $${ev.admissionPrice.toFixed(0)}` : 'Free Admission'}
                    </span>
                  </div>

                  {/* Event Details & Engagement */}
                  <div className="md:col-span-7 p-4 sm:p-5 flex flex-col justify-between space-y-3">
                    <div className="space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-[11px] font-mono text-[#93c5fd] uppercase">{ev.category}</p>
                          <h3 className="text-lg font-bold text-white">{ev.title}</h3>
                        </div>

                        <div className="flex items-center gap-1.5">
                          {(ev.creatorId === myProfile?.uid || isOwner) && (
                            <button
                              type="button"
                              onClick={() => void deleteEvent(ev.id).then(onRefreshEvents)}
                              className="p-1.5 rounded bg-rose-500/15 text-rose-300"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onOpenReport('event', ev.id, ev.title)}
                            className="px-2 py-1 rounded bg-[#1a1d24] text-[11px] text-[#9ca3af] hover:text-amber-300"
                          >
                            Report
                          </button>
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-3 text-xs text-[#d1d5db]">
                        <span className="flex items-center gap-1.5 font-mono text-[#d4af37]">
                          <Calendar className="w-3.5 h-3.5" />
                          {ev.eventDate} {ev.startTime ? `(${ev.startTime}${ev.endTime ? ` - ${ev.endTime}` : ''})` : ''}
                        </span>
                        <span className="flex items-center gap-1.5">
                          <MapPin className="w-3.5 h-3.5 text-[#dc2626]" />
                          {ev.location}
                        </span>
                      </div>

                      <p className="text-xs sm:text-sm text-[#d1d5db] whitespace-pre-wrap">{ev.description}</p>

                      {ev.mediaUrls.length > 0 && (
                        <div className="flex gap-2 overflow-x-auto pb-1">
                          {ev.mediaUrls.map((url, idx) =>
                            isSafeMediaUrl(url) ? (
                              <img
                                key={`${ev.id}-m-${idx}`}
                                src={url}
                                alt="Event preview"
                                referrerPolicy="no-referrer"
                                className="w-20 h-20 rounded-lg object-cover bg-black shrink-0"
                              />
                            ) : null,
                          )}
                        </div>
                      )}

                      {ev.videoUrl && isSafeMediaUrl(ev.videoUrl) && (
                        <video src={ev.videoUrl} controls className="w-full max-h-48 rounded-lg bg-black" />
                      )}

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onOpenProfile(ev.creatorId)}
                            className="text-white font-semibold hover:underline"
                          >
                            Host: {ev.organizerName}
                          </button>
                          {orgProf && ev.creatorId !== myProfile?.uid && (
                            <button
                              type="button"
                              onClick={() => {
                                if (!myProfile) {
                                  onRequireAuth();
                                  return;
                                }
                                void toggleFollowUser({
                                  myProfile,
                                  targetProfile: orgProf,
                                  currentlyFollowing: isFollowingOrg,
                                }).then(onRefreshSocialMeta);
                              }}
                              className={`px-2 py-0.5 rounded text-[11px] font-semibold flex items-center gap-1 ${
                                isFollowingOrg ? 'bg-[#1a1d24] text-white' : 'bg-[#dc2626] text-white'
                              }`}
                            >
                              <UserPlus className="w-3 h-3" />
                              {isFollowingOrg ? 'Following Host' : 'Follow Host'}
                            </button>
                          )}
                        </div>
                        {ev.contactInfo && <span className="font-mono text-[#9ca3af]">{ev.contactInfo}</span>}
                      </div>
                    </div>

                    {/* RSVP & Social Actions */}
                    <div className="pt-3 border-t border-white/10 space-y-2.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            if (!myProfile) {
                              onRequireAuth();
                              return;
                            }
                            const nextStatus = myRsvp?.status === 'going' ? null : 'going';
                            void setEventRsvp({
                              event: ev,
                              actor: myProfile,
                              status: nextStatus,
                              existing: myRsvp,
                            }).then(onRefreshEvents);
                          }}
                          className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 ${
                            myRsvp?.status === 'going'
                              ? 'bg-emerald-600 text-white'
                              : 'bg-[#1a1d24] text-white hover:bg-emerald-600/80'
                          }`}
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          {myRsvp?.status === 'going' ? 'Going ✓' : 'RSVP Going'}
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            if (!myProfile) {
                              onRequireAuth();
                              return;
                            }
                            const nextStatus = myRsvp?.status === 'interested' ? null : 'interested';
                            void setEventRsvp({
                              event: ev,
                              actor: myProfile,
                              status: nextStatus,
                              existing: myRsvp,
                            }).then(onRefreshEvents);
                          }}
                          className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                            myRsvp?.status === 'interested'
                              ? 'bg-[#3b82f6] text-white'
                              : 'bg-[#1a1d24] text-[#d1d5db] hover:text-white'
                          }`}
                        >
                          Interested ({ev.rsvpCount})
                        </button>

                        {ev.registrationUrl && ev.registrationUrl.startsWith('https://') && (
                          <a
                            href={ev.registrationUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-3 py-1.5 rounded-lg bg-[#d4af37] text-black text-xs font-bold flex items-center gap-1"
                          >
                            Register <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        )}
                      </div>

                      <div className="flex items-center justify-between text-xs text-[#9ca3af]">
                        <div className="flex items-center gap-4">
                          <button
                            type="button"
                            onClick={() => {
                              if (!myProfile) {
                                onRequireAuth();
                                return;
                              }
                              setLikedMap((prev) => ({ ...prev, [ev.id]: !isLiked }));
                              void toggleLikeEvent({
                                event: ev,
                                actor: myProfile,
                                currentlyLiked: isLiked,
                              }).then(onRefreshEvents);
                            }}
                            className={`flex items-center gap-1 tabular-nums ${isLiked ? 'text-[#f87171]' : 'hover:text-white'}`}
                          >
                            <Heart className={`w-4 h-4 ${isLiked ? 'fill-current' : ''}`} />
                            {ev.likesCount}
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleToggleComments(ev.id)}
                            className="flex items-center gap-1 hover:text-white tabular-nums"
                          >
                            <MessageCircle className="w-4 h-4" />
                            {ev.commentsCount}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              void incrementEventShare(ev.id).then(() => {
                                setToastMsg('Event shared!');
                                return onRefreshEvents();
                              })
                            }
                            className="flex items-center gap-1 hover:text-white tabular-nums"
                          >
                            <Share2 className="w-4 h-4" />
                            {ev.sharesCount}
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            if (!myProfile) {
                              onRequireAuth();
                              return;
                            }
                            void toggleSaveEvent(myProfile.uid, ev.id, isSaved).then(onRefreshSocialMeta);
                          }}
                          className={`flex items-center gap-1 ${isSaved ? 'text-amber-400' : 'hover:text-white'}`}
                        >
                          <Bookmark className={`w-4 h-4 ${isSaved ? 'fill-current' : ''}`} />
                          {isSaved ? 'Saved' : 'Save'}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Event Comments Drawer */}
                {openCommentsId === ev.id && (
                  <div className="p-4 border-t border-white/10 bg-[#0d0f14] space-y-3">
                    <div className="max-h-48 overflow-y-auto space-y-2">
                      {evComments.length === 0 ? (
                        <p className="text-xs text-[#6b7280]">No comments yet.</p>
                      ) : (
                        evComments.map((c) => (
                          <div key={c.id} className="p-2 rounded bg-[#14171f] text-xs">
                            <span className="font-bold text-white">{c.authorName}: </span>
                            <span className="text-[#d1d5db]">{c.text}</span>
                          </div>
                        ))
                      )}
                    </div>
                    <form onSubmit={(e) => void handleSendComment(ev, e)} className="flex gap-2">
                      <input
                        type="text"
                        value={commentInput}
                        onChange={(e) => setCommentInput(e.target.value)}
                        placeholder="Ask about roll-in time or event parking..."
                        className="flex-1 px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-xs text-white"
                      />
                      <button type="submit" className="px-3.5 py-2 rounded-lg bg-[#dc2626] text-white">
                        <Send className="w-4 h-4" />
                      </button>
                    </form>
                  </div>
                )}
              </article>
            );
          })}

          {filteredEvents.length === 0 && (
            <div className="bg-[#12141a] border border-white/10 rounded-xl p-10 text-center space-y-2">
              <Calendar className="w-8 h-8 mx-auto text-[#6b7280]" />
              <p className="text-sm font-semibold text-white">No events posted in this view yet</p>
              <p className="text-xs text-[#9ca3af]">Post an upcoming car show, meet, or photoshoot flyer above.</p>
            </div>
          )}
        </div>
      )}

      {/* Create Event Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4 overflow-y-auto">
          <form
            onSubmit={(e) => void handleCreateEvent(e)}
            className="w-full max-w-lg bg-[#12141a] border border-white/15 rounded-xl p-6 space-y-4 my-8"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-white">Post Automotive Event / Flyer Ad</h3>
              <button type="button" onClick={() => setShowCreateModal(false)}>
                <X className="w-5 h-5 text-[#9ca3af]" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-[#9ca3af] mb-1">Event Name</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-[#9ca3af] mb-1">Category</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-sm text-white"
                >
                  {EVENT_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-[#9ca3af] mb-1">Organizer / Host</label>
                <input
                  type="text"
                  required
                  value={organizerName}
                  onChange={(e) => setOrganizerName(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-[#9ca3af] mb-1">Hosted by My Club (optional)</label>
                <select
                  value={clubId}
                  onChange={(e) => setClubId(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-sm text-white"
                >
                  <option value="">Independent Event</option>
                  {clubs
                    .filter((c) => c.presidentId === myProfile?.uid)
                    .map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-xs text-[#9ca3af] mb-1">Date</label>
                <input
                  type="date"
                  required
                  value={eventDate}
                  onChange={(e) => setEventDate(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-xs text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-[#9ca3af] mb-1">Start Time</label>
                <input
                  type="text"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-xs text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-[#9ca3af] mb-1">End Time</label>
                <input
                  type="text"
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-xs text-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-[#9ca3af] mb-1">Location / Venue</label>
                <input
                  type="text"
                  required
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-[#9ca3af] mb-1">Admission Price ($0 if free)</label>
                <input
                  type="number"
                  min="0"
                  step="1"
                  value={admissionPrice}
                  onChange={(e) => setAdmissionPrice(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-sm text-white tabular-nums"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-[#9ca3af] mb-1">Contact Info</label>
                <input
                  type="text"
                  value={contactInfo}
                  onChange={(e) => setContactInfo(e.target.value)}
                  placeholder="events@rrautobody.com"
                  className="w-full px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-xs text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-[#9ca3af] mb-1">Registration Link (optional https://)</label>
                <input
                  type="url"
                  value={registrationUrl}
                  onChange={(e) => setRegistrationUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-xs text-white"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs text-[#9ca3af] mb-1">Description</label>
              <textarea
                rows={3}
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-sm text-white"
              />
            </div>

            <div className="grid grid-cols-3 gap-2">
              <label className="p-2.5 rounded-lg bg-[#0a0b0e] border border-white/15 text-xs text-white cursor-pointer flex items-center justify-center gap-1.5">
                <ImagePlus className="w-4 h-4 text-[#dc2626]" />
                {uploading ? '...' : 'Event Flyer'}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => void handleUploadEventMedia('flyer', e)}
                  className="hidden"
                />
              </label>
              <label className="p-2.5 rounded-lg bg-[#0a0b0e] border border-white/15 text-xs text-white cursor-pointer flex items-center justify-center gap-1.5">
                <ImagePlus className="w-4 h-4 text-[#3b82f6]" />
                Extra Photos ({mediaUrls.length})
                <input
                  type="file"
                  multiple
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => void handleUploadEventMedia('gallery', e)}
                  className="hidden"
                />
              </label>
              <label className="p-2.5 rounded-lg bg-[#0a0b0e] border border-white/15 text-xs text-white cursor-pointer flex items-center justify-center gap-1.5">
                <Video className="w-4 h-4 text-amber-400" />
                {videoUrl ? 'Video ✓' : 'Promo Video'}
                <input
                  type="file"
                  accept="video/mp4,video/webm,video/quicktime"
                  onChange={(e) => void handleUploadEventMedia('video', e)}
                  className="hidden"
                />
              </label>
            </div>

            <button
              type="submit"
              disabled={creating || uploading}
              className="w-full py-2.5 rounded-lg bg-[#dc2626] hover:bg-[#b91c1c] text-white text-sm font-semibold disabled:opacity-50"
            >
              {creating ? 'Publishing Event...' : 'Publish Event & Flyer'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
