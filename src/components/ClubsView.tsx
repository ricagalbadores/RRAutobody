import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import type { User } from 'firebase/auth';
import {
  Calendar,
  Camera,
  Check,
  Crown,
  ImagePlus,
  Lock,
  MapPin,
  Plus,
  Shield,
  Sparkles,
  Trash2,
  UserMinus,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  createClub,
  createClubPost,
  deleteClub,
  deleteClubPost,
  DIRECTORY_IMAGE_ASSETS,
  fetchClubJoinRequests,
  fetchClubMembers,
  fetchClubPosts,
  isSafeMediaUrl,
  joinPublicClub,
  leaveClub,
  presidentApproveJoinRequest,
  presidentRejectJoinRequest,
  presidentRemoveClubMember,
  presidentUpdateClubMemberRole,
  submitClubJoinRequest,
  updateClubInfo,
  uploadMediaFile,
} from '../lib/platformFirebase';
import {
  CLUB_CATEGORIES,
  CLUB_TITLES,
  type AutomotiveClub,
  type ClubJoinRequest,
  type ClubMember,
  type ClubPostItem,
  type EventListing,
  type PublicProfile,
} from '../types/platform';

interface ClubsViewProps {
  user: User | null;
  myProfile: PublicProfile | null;
  isOwner: boolean;
  clubs: AutomotiveClub[];
  events: EventListing[];
  onRefreshClubs: () => Promise<void>;
  onOpenProfile: (uid: string) => void;
  onNavigateTab: (tab: 'events') => void;
  onOpenReport: (targetType: 'club', targetId: string, label: string) => void;
  onRequireAuth: () => void;
}

export function ClubsView({
  user,
  myProfile,
  isOwner,
  clubs,
  events,
  onRefreshClubs,
  onOpenProfile,
  onNavigateTab,
  onOpenReport,
  onRequireAuth,
}: ClubsViewProps) {
  const [catFilter, setCatFilter] = useState<string>('All');
  const [selectedClub, setSelectedClub] = useState<AutomotiveClub | null>(null);
  const [members, setMembers] = useState<ClubMember[]>([]);
  const [joinRequests, setJoinRequests] = useState<ClubJoinRequest[]>([]);
  const [clubPosts, setClubPosts] = useState<ClubPostItem[]>([]);
  const [clubSubTab, setClubSubTab] = useState<'feed' | 'announcements' | 'gallery' | 'events' | 'roster'>('feed');

  // Create/Edit Club Modal
  const [showClubForm, setShowClubForm] = useState(false);
  const [editingClub, setEditingClub] = useState<AutomotiveClub | null>(null);
  const [clubName, setClubName] = useState('');
  const [clubCategory, setClubCategory] = useState<string>(CLUB_CATEGORIES[0]);
  const [clubLocation, setClubLocation] = useState('');
  const [clubDescription, setClubDescription] = useState('');
  const [clubLogo, setClubLogo] = useState('');
  const [clubCover, setClubCover] = useState<string>(DIRECTORY_IMAGE_ASSETS.clubRally);
  const [clubIsPrivate, setClubIsPrivate] = useState(false);
  const [savingClub, setSavingClub] = useState(false);

  // Club Post Composer
  const [postType, setPostType] = useState<ClubPostItem['postType']>('post');
  const [postTitle, setPostTitle] = useState('');
  const [postBody, setPostBody] = useState('');
  const [postImages, setPostImages] = useState<string[]>([]);
  const [uploadingMedia, setUploadingMedia] = useState(false);
  const [postingContent, setPostingContent] = useState(false);

  // Join Request Note
  const [joinNote, setJoinNote] = useState('');
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Leadership Assignment Editor
  const [editingMember, setEditingMember] = useState<ClubMember | null>(null);
  const [memberRole, setMemberRole] = useState<'vice_president' | 'member'>('member');
  const [memberTitle, setMemberTitle] = useState('Club Member');
  const [vpCanApprove, setVpCanApprove] = useState(false);
  const [vpCanManage, setVpCanManage] = useState(false);
  const [vpCanEvents, setVpCanEvents] = useState(false);

  const loadClubDetails = async (club: AutomotiveClub) => {
    setSelectedClub(club);
    const [mems, psts, reqs] = await Promise.all([
      fetchClubMembers(club.id),
      fetchClubPosts(club.id),
      fetchClubJoinRequests(club.id),
    ]);
    setMembers(mems);
    setClubPosts(psts);
    setJoinRequests(reqs);
  };

  useEffect(() => {
    if (!selectedClub) return;
    const updated = clubs.find((c) => c.id === selectedClub.id);
    if (updated) setSelectedClub(updated);
  }, [clubs, selectedClub]);

  const myMemberRecord = members.find((m) => m.uid === myProfile?.uid) || null;
  const isPresident = Boolean(selectedClub && myProfile && selectedClub.presidentId === myProfile.uid);
  const isVicePresident = myMemberRecord?.role === 'vice_president';
  const canApproveMembers = Boolean(isPresident || (isVicePresident && myMemberRecord?.vpCanApproveMembers));
  const canManageContent = Boolean(isPresident || (isVicePresident && myMemberRecord?.vpCanManageContent));

  const filteredClubs = clubs.filter((c) => catFilter === 'All' || c.category === catFilter);

  const openCreateModal = (club?: AutomotiveClub) => {
    if (!myProfile) {
      onRequireAuth();
      return;
    }
    if (club) {
      setEditingClub(club);
      setClubName(club.name);
      setClubCategory(club.category);
      setClubLocation(club.location);
      setClubDescription(club.description);
      setClubLogo(club.logoUrl);
      setClubCover(club.coverUrl || DIRECTORY_IMAGE_ASSETS.clubRally);
      setClubIsPrivate(club.isPrivate);
    } else {
      setEditingClub(null);
      setClubName('');
      setClubCategory(CLUB_CATEGORIES[0]);
      setClubLocation(myProfile.location || myProfile.businessLocation || '');
      setClubDescription('');
      setClubLogo('');
      setClubCover(DIRECTORY_IMAGE_ASSETS.clubRally);
      setClubIsPrivate(false);
    }
    setShowClubForm(true);
  };

  const handleUploadAsset = async (
    target: 'logo' | 'cover' | 'post',
    e: ChangeEvent<HTMLInputElement>,
  ) => {
    const files = Array.from(e.target.files || []);
    if (!files.length || !user) return;
    setUploadingMedia(true);
    try {
      if (target === 'post') {
        const next = [...postImages];
        for (const f of files.slice(0, 10 - next.length)) {
          const up = await uploadMediaFile(f, user);
          if (up.mediaType === 'image') next.push(up.url);
        }
        setPostImages(next);
      } else {
        const up = await uploadMediaFile(files[0], user);
        if (target === 'logo') setClubLogo(up.url);
        if (target === 'cover') setClubCover(up.url);
      }
    } catch (err) {
      setToastMsg(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploadingMedia(false);
      e.target.value = '';
    }
  };

  const handleSaveClub = async (e: FormEvent) => {
    e.preventDefault();
    if (!myProfile) return;
    setSavingClub(true);
    try {
      if (editingClub) {
        await updateClubInfo({
          clubId: editingClub.id,
          name: clubName,
          logoUrl: clubLogo,
          coverUrl: clubCover,
          description: clubDescription,
          category: clubCategory,
          location: clubLocation,
          isPrivate: clubIsPrivate,
        });
        setToastMsg('Club updated.');
      } else {
        await createClub({
          president: myProfile,
          name: clubName,
          logoUrl: clubLogo,
          coverUrl: clubCover,
          description: clubDescription,
          category: clubCategory,
          location: clubLocation,
          isPrivate: clubIsPrivate,
        });
        setToastMsg('Club created! You are the Club President.');
      }
      setShowClubForm(false);
      await onRefreshClubs();
    } catch (err) {
      setToastMsg(err instanceof Error ? err.message : 'Unable to save club.');
    } finally {
      setSavingClub(false);
    }
  };

  const handlePublishClubPost = async (e: FormEvent) => {
    e.preventDefault();
    if (!myProfile || !selectedClub) return;
    setPostingContent(true);
    try {
      await createClubPost({
        clubId: selectedClub.id,
        author: myProfile,
        authorTitle: myMemberRecord?.title || 'Club Member',
        postType,
        title: postTitle,
        body: postBody,
        imageUrls: postImages,
      });
      setPostTitle('');
      setPostBody('');
      setPostImages([]);
      await loadClubDetails(selectedClub);
    } finally {
      setPostingContent(false);
    }
  };

  const handleSaveMemberRole = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedClub || !editingMember) return;
    await presidentUpdateClubMemberRole({
      clubId: selectedClub.id,
      targetUid: editingMember.uid,
      role: memberRole,
      title: memberTitle,
      vpCanApproveMembers: vpCanApprove,
      vpCanManageContent: vpCanManage,
      vpCanCreateEvents: vpCanEvents,
    });
    setEditingMember(null);
    await loadClubDetails(selectedClub);
  };

  // Club Detail View
  if (selectedClub) {
    const clubEvents = events.filter((ev) => ev.clubId === selectedClub.id);
    const pendingReqs = joinRequests.filter((r) => r.status === 'pending');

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

        <button
          type="button"
          onClick={() => setSelectedClub(null)}
          className="text-xs text-[#9ca3af] hover:text-white font-semibold"
        >
          ← Back to All Clubs
        </button>

        {/* Club Header Card */}
        <div className="bg-[#12141a] border border-white/10 rounded-xl overflow-hidden">
          <div className="relative h-44 sm:h-52 bg-black">
            <img
              src={selectedClub.coverUrl || DIRECTORY_IMAGE_ASSETS.clubRally}
              alt={selectedClub.name}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover opacity-80"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#12141a] via-black/30 to-transparent" />
            {selectedClub.isFeatured && (
              <span className="absolute top-3 left-3 px-2.5 py-1 rounded bg-[#d4af37] text-black text-[11px] font-bold flex items-center gap-1">
                <Sparkles className="w-3 h-3" /> Owner Featured Club
              </span>
            )}
          </div>

          <div className="p-5 -mt-10 relative z-10 space-y-4">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="flex items-end gap-4">
                <div className="w-20 h-20 rounded-xl border-4 border-[#12141a] bg-[#1a1d24] overflow-hidden flex items-center justify-center text-xl font-bold text-white shrink-0">
                  {selectedClub.logoUrl && isSafeMediaUrl(selectedClub.logoUrl) ? (
                    <img
                      src={selectedClub.logoUrl}
                      alt={selectedClub.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    selectedClub.name.slice(0, 2).toUpperCase()
                  )}
                </div>
                <div>
                  <h2 className="text-xl font-bold text-white flex items-center gap-2">
                    {selectedClub.name}
                    {selectedClub.isPrivate && <Lock className="w-4 h-4 text-amber-300" />}
                  </h2>
                  <p className="text-xs font-mono text-[#9ca3af]">
                    {selectedClub.category} · {selectedClub.membersCount} Members · President: {selectedClub.presidentName}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {!myMemberRecord && (
                  selectedClub.isPrivate ? (
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={joinNote}
                        onChange={(e) => setJoinNote(e.target.value)}
                        placeholder="Vehicle / intro note..."
                        className="px-3 py-1.5 rounded-lg bg-[#0a0b0e] border border-white/15 text-xs text-white"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (!myProfile) {
                            onRequireAuth();
                            return;
                          }
                          void submitClubJoinRequest({
                            club: selectedClub,
                            requester: myProfile,
                            message: joinNote,
                          }).then(() => setToastMsg('Join request sent to Club President!'));
                        }}
                        className="px-4 py-2 rounded-lg bg-[#dc2626] hover:bg-[#b91c1c] text-white text-xs font-semibold whitespace-nowrap"
                      >
                        Request to Join Private Club
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        if (!myProfile) {
                          onRequireAuth();
                          return;
                        }
                        void joinPublicClub(selectedClub.id, myProfile)
                          .then(onRefreshClubs)
                          .then(() => loadClubDetails(selectedClub));
                      }}
                      className="px-4 py-2 rounded-lg bg-[#dc2626] hover:bg-[#b91c1c] text-white text-xs font-semibold flex items-center gap-1.5"
                    >
                      <UserPlus className="w-4 h-4" /> Join Club
                    </button>
                  )
                )}

                {myMemberRecord && !isPresident && (
                  <button
                    type="button"
                    onClick={() =>
                      void leaveClub(selectedClub.id, myMemberRecord.uid)
                        .then(onRefreshClubs)
                        .then(() => loadClubDetails(selectedClub))
                    }
                    className="px-3 py-2 rounded-lg bg-[#1a1d24] border border-white/15 text-xs text-rose-300"
                  >
                    Leave Club
                  </button>
                )}

                {(isPresident || canManageContent) && (
                  <button
                    type="button"
                    onClick={() => openCreateModal(selectedClub)}
                    className="px-3.5 py-2 rounded-lg bg-[#1a1d24] border border-white/15 text-xs font-semibold text-white"
                  >
                    Edit Club Info
                  </button>
                )}

                {(isPresident || isOwner) && (
                  <button
                    type="button"
                    onClick={() =>
                      void deleteClub(selectedClub.id)
                        .then(() => setSelectedClub(null))
                        .then(onRefreshClubs)
                    }
                    className="p-2 rounded-lg bg-rose-500/15 text-rose-300"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}

                {!isPresident && (
                  <button
                    type="button"
                    onClick={() => onOpenReport('club', selectedClub.id, selectedClub.name)}
                    className="px-3 py-2 rounded-lg bg-[#1a1d24] text-xs text-[#9ca3af] hover:text-amber-300"
                  >
                    Report
                  </button>
                )}
              </div>
            </div>

            <p className="text-sm text-[#d1d5db]">{selectedClub.description}</p>
            <p className="text-xs text-[#9ca3af] flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-[#dc2626]" />
              {selectedClub.location}
            </p>
          </div>
        </div>

        {/* Sub-Tabs */}
        <div className="flex flex-wrap gap-2 bg-[#12141a] border border-white/10 rounded-xl p-2">
          {(
            [
              ['feed', 'Club Posts'],
              ['announcements', 'Announcements'],
              ['gallery', 'Gallery Photos'],
              ['events', `Club Events (${clubEvents.length})`],
              ['roster', `Members & Leadership (${members.length})`],
            ] as const
          ).map(([k, lbl]) => (
            <button
              key={k}
              type="button"
              onClick={() => setClubSubTab(k)}
              className={`px-3 py-2 rounded-lg text-xs font-semibold whitespace-nowrap ${
                clubSubTab === k ? 'bg-[#dc2626] text-white' : 'text-[#9ca3af] hover:text-white'
              }`}
            >
              {lbl}
            </button>
          ))}
        </div>

        {/* Club Post / Announcement Composer (Members Only; Announcements President/VP Only) */}
        {myMemberRecord && (clubSubTab === 'feed' || clubSubTab === 'announcements' || clubSubTab === 'gallery') && (
          <form
            onSubmit={(e) => void handlePublishClubPost(e)}
            className="bg-[#12141a] border border-white/10 rounded-xl p-4 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-white">
                Post as {myMemberRecord.title}
              </span>
              <div className="flex gap-1.5">
                {(['post', 'gallery', ...(canManageContent ? ['announcement'] : [])] as ClubPostItem['postType'][]).map(
                  (pt) => (
                    <button
                      key={pt}
                      type="button"
                      onClick={() => setPostType(pt)}
                      className={`px-2.5 py-1 rounded text-[11px] font-semibold capitalize ${
                        postType === pt ? 'bg-[#d4af37] text-black' : 'bg-[#0a0b0e] text-[#9ca3af]'
                      }`}
                    >
                      {pt}
                    </button>
                  ),
                )}
              </div>
            </div>

            {postType === 'announcement' && (
              <input
                type="text"
                required
                value={postTitle}
                onChange={(e) => setPostTitle(e.target.value)}
                placeholder="Announcement headline (e.g. Monthly Cruise Route Update)"
                className="w-full px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-xs text-white"
              />
            )}

            <textarea
              rows={2}
              required
              value={postBody}
              onChange={(e) => setPostBody(e.target.value)}
              placeholder="Share club meet photos, cruise routes, or member build highlights..."
              className="w-full px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-xs text-white"
            />

            <div className="flex items-center justify-between gap-2">
              <label className="px-3 py-1.5 rounded-lg bg-[#1a1d24] text-xs text-white cursor-pointer flex items-center gap-1.5">
                <ImagePlus className="w-4 h-4 text-[#dc2626]" />
                {uploadingMedia ? 'Uploading...' : `Photos (${postImages.length})`}
                <input
                  type="file"
                  multiple
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => void handleUploadAsset('post', e)}
                  className="hidden"
                />
              </label>

              <button
                type="submit"
                disabled={postingContent || uploadingMedia}
                className="px-4 py-1.5 rounded-lg bg-[#dc2626] text-xs font-semibold text-white"
              >
                {postingContent ? 'Posting...' : 'Publish to Club'}
              </button>
            </div>
          </form>
        )}

        {/* Tab Body */}
        {clubSubTab === 'roster' && (
          <div className="space-y-4">
            {/* President & Delegated VP Approval Queue */}
            {canApproveMembers && pendingReqs.length > 0 && (
              <div className="bg-[#12141a] border border-amber-500/30 rounded-xl p-4 space-y-2.5">
                <h4 className="text-xs font-bold text-amber-300 uppercase">
                  Pending Join Requests ({pendingReqs.length})
                </h4>
                {pendingReqs.map((req) => (
                  <div
                    key={req.uid}
                    className="p-3 rounded-lg bg-[#0a0b0e] border border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <p className="font-semibold text-white">
                        {req.displayName} <span className="font-mono text-[#9ca3af]">@{req.username}</span>
                      </p>
                      <p className="text-[#9ca3af]">{req.message}</p>
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          myProfile &&
                          void presidentApproveJoinRequest({ club: selectedClub, req, approver: myProfile })
                            .then(onRefreshClubs)
                            .then(() => loadClubDetails(selectedClub))
                        }
                        className="px-3 py-1 rounded bg-emerald-600 text-white font-semibold flex items-center gap-1"
                      >
                        <Check className="w-3.5 h-3.5" /> Approve
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void presidentRejectJoinRequest(selectedClub.id, req.uid).then(() =>
                            loadClubDetails(selectedClub),
                          )
                        }
                        className="px-3 py-1 rounded bg-rose-600 text-white font-semibold"
                      >
                        Decline
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="bg-[#12141a] border border-white/10 rounded-xl p-4 space-y-2.5">
              <h4 className="text-sm font-bold text-white flex items-center gap-2">
                <Crown className="w-4 h-4 text-[#d4af37]" /> Club Leadership &amp; Members
              </h4>
              <div className="space-y-2">
                {members.map((m) => (
                  <div
                    key={m.uid}
                    className="p-3 rounded-lg bg-[#0a0b0e] border border-white/10 flex flex-wrap items-center justify-between gap-3 text-xs"
                  >
                    <button
                      type="button"
                      onClick={() => onOpenProfile(m.uid)}
                      className="flex items-center gap-3 text-left"
                    >
                      <div className="w-9 h-9 rounded-full bg-[#1a1d24] overflow-hidden flex items-center justify-center font-bold text-white">
                        {m.avatarUrl && isSafeMediaUrl(m.avatarUrl) ? (
                          <img src={m.avatarUrl} alt={m.displayName} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                        ) : (
                          m.displayName.slice(0, 2).toUpperCase()
                        )}
                      </div>
                      <div>
                        <p className="font-semibold text-white flex items-center gap-1.5">
                          {m.displayName}
                          {m.role === 'president' && <Crown className="w-3.5 h-3.5 text-[#d4af37]" />}
                          {m.role === 'vice_president' && <Shield className="w-3.5 h-3.5 text-[#3b82f6]" />}
                        </p>
                        <p className="font-mono text-[#9ca3af]">
                          @{m.username} · {m.title}
                        </p>
                      </div>
                    </button>

                    <div className="flex items-center gap-2">
                      {isPresident && m.uid !== selectedClub.presidentId && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingMember(m);
                            setMemberRole(m.role === 'vice_president' ? 'vice_president' : 'member');
                            setMemberTitle(m.title);
                            setVpCanApprove(m.vpCanApproveMembers);
                            setVpCanManage(m.vpCanManageContent);
                            setVpCanEvents(m.vpCanCreateEvents);
                          }}
                          className="px-2.5 py-1 rounded bg-[#1a1d24] border border-white/15 text-white font-semibold"
                        >
                          Appoint / Assign Title
                        </button>
                      )}
                      {m.uid !== selectedClub.presidentId &&
                        (isPresident || (canApproveMembers && m.role === 'member')) && (
                          <button
                            type="button"
                            onClick={() =>
                              void presidentRemoveClubMember(selectedClub.id, m.uid)
                                .then(onRefreshClubs)
                                .then(() => loadClubDetails(selectedClub))
                            }
                            className="p-1.5 rounded bg-rose-500/15 text-rose-300"
                          >
                            <UserMinus className="w-3.5 h-3.5" />
                          </button>
                        )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {clubSubTab === 'events' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between bg-[#12141a] border border-white/10 rounded-xl p-4">
              <p className="text-xs text-[#9ca3af]">
                Club Presidents &amp; authorized Vice Presidents can publish events linked directly to this club in the Events Center.
              </p>
              <button
                type="button"
                onClick={() => onNavigateTab('events')}
                className="px-3.5 py-2 rounded-lg bg-[#dc2626] text-xs font-semibold text-white whitespace-nowrap"
              >
                Open Events Center
              </button>
            </div>
            {clubEvents.map((ev) => (
              <div key={ev.id} className="bg-[#12141a] border border-white/10 rounded-xl p-4 flex gap-3">
                <img
                  src={ev.flyerUrl || DIRECTORY_IMAGE_ASSETS.carShowEvent}
                  alt={ev.title}
                  referrerPolicy="no-referrer"
                  className="w-24 h-24 rounded-lg object-cover bg-black shrink-0"
                />
                <div>
                  <p className="text-xs font-mono text-[#d4af37]">{ev.eventDate} · {ev.location}</p>
                  <h4 className="text-sm font-bold text-white">{ev.title}</h4>
                  <p className="text-xs text-[#9ca3af] line-clamp-2 mt-1">{ev.description}</p>
                </div>
              </div>
            ))}
          </div>
        )}

        {(clubSubTab === 'feed' || clubSubTab === 'announcements' || clubSubTab === 'gallery') && (
          <div className="space-y-3">
            {clubPosts
              .filter((p) =>
                clubSubTab === 'announcements'
                  ? p.postType === 'announcement'
                  : clubSubTab === 'gallery'
                    ? p.postType === 'gallery' || p.imageUrls.length > 0
                    : true,
              )
              .map((p) => (
                <div key={p.id} className="bg-[#12141a] border border-white/10 rounded-xl p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-bold text-white">
                        {p.authorName} · <span className="text-[#d4af37] font-mono">{p.authorTitle}</span>
                      </p>
                      {p.title && <h4 className="text-sm font-bold text-white mt-0.5">{p.title}</h4>}
                    </div>
                    {(p.authorId === myProfile?.uid || canManageContent || isOwner) && (
                      <button
                        type="button"
                        onClick={() =>
                          void deleteClubPost(selectedClub.id, p.id).then(() => loadClubDetails(selectedClub))
                        }
                        className="p-1.5 rounded bg-rose-500/15 text-rose-300"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                  <p className="text-xs text-[#d1d5db] whitespace-pre-wrap">{p.body}</p>
                  {p.imageUrls.length > 0 && (
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {p.imageUrls.map((url, idx) =>
                        isSafeMediaUrl(url) ? (
                          <img
                            key={`${p.id}-img-${idx}`}
                            src={url}
                            alt="Club photo"
                            referrerPolicy="no-referrer"
                            className="w-full h-36 object-cover rounded-lg bg-black"
                          />
                        ) : null,
                      )}
                    </div>
                  )}
                </div>
              ))}
          </div>
        )}

        {/* Member Title & VP Delegation Modal (President Exclusive) */}
        {editingMember && isPresident && (
          <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
            <form
              onSubmit={(e) => void handleSaveMemberRole(e)}
              className="w-full max-w-md bg-[#12141a] border border-white/15 rounded-xl p-6 space-y-4"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-white">
                  Assign Club Role · {editingMember.displayName}
                </h3>
                <button type="button" onClick={() => setEditingMember(null)}>
                  <X className="w-4 h-4 text-[#9ca3af]" />
                </button>
              </div>

              <div>
                <label className="block text-xs text-[#9ca3af] mb-1">Hierarchy Role</label>
                <select
                  value={memberRole}
                  onChange={(e) => setMemberRole(e.target.value as 'vice_president' | 'member')}
                  className="w-full px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-sm text-white"
                >
                  <option value="member">Club Member</option>
                  <option value="vice_president">Vice President</option>
                </select>
              </div>

              <div>
                <label className="block text-xs text-[#9ca3af] mb-1">Official Club Title (or custom)</label>
                <input
                  type="text"
                  required
                  list="club-title-suggestions"
                  value={memberTitle}
                  onChange={(e) => setMemberTitle(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-sm text-white"
                />
                <datalist id="club-title-suggestions">
                  {CLUB_TITLES.filter((t) => t !== 'President').map((t) => (
                    <option key={t} value={t} />
                  ))}
                </datalist>
              </div>

              {memberRole === 'vice_president' && (
                <div className="space-y-2 p-3 rounded-lg bg-[#0a0b0e] border border-white/10 text-xs text-white">
                  <p className="font-bold text-[#3b82f6]">Delegate Vice President Permissions</p>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={vpCanApprove}
                      onChange={(e) => setVpCanApprove(e.target.checked)}
                      className="accent-[#dc2626]"
                    />
                    Approve join requests &amp; remove standard members
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={vpCanManage}
                      onChange={(e) => setVpCanManage(e.target.checked)}
                      className="accent-[#dc2626]"
                    />
                    Publish announcements &amp; moderate club posts
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={vpCanEvents}
                      onChange={(e) => setVpCanEvents(e.target.checked)}
                      className="accent-[#dc2626]"
                    />
                    Create &amp; manage linked Club Events
                  </label>
                </div>
              )}

              <button
                type="submit"
                className="w-full py-2.5 rounded-lg bg-[#dc2626] text-white text-sm font-semibold"
              >
                Save Club Role &amp; Title
              </button>
            </form>
          </div>
        )}
      </div>
    );
  }

  // Main Clubs Directory View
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

      {/* Hero Header */}
      <div className="relative rounded-2xl overflow-hidden border border-white/10 bg-[#12141a]">
        <img
          src={DIRECTORY_IMAGE_ASSETS.clubRally}
          alt="Automotive Clubs Directory"
          referrerPolicy="no-referrer"
          className="w-full h-44 sm:h-52 object-cover opacity-50"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#0a0b0e] via-[#0a0b0e]/85 to-transparent p-5 sm:p-6 flex flex-col justify-between">
          <div className="space-y-1.5 max-w-2xl">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider text-[#dc2626]">
              <Users className="w-3.5 h-3.5" /> Automotive &amp; Creator Chapters
            </span>
            <h2 className="text-xl sm:text-2xl font-bold text-white">Car Clubs &amp; Enthusiast Crews</h2>
            <p className="text-xs sm:text-sm text-[#d1d5db]">
              Launch public or private car clubs with hierarchical leadership — appoint Vice Presidents, Treasurer, Secretary, Event Coordinators, and Official Photographers.
            </p>
          </div>

          <button
            type="button"
            onClick={() => openCreateModal()}
            className="self-start px-4 py-2 rounded-lg bg-[#dc2626] hover:bg-[#b91c1c] text-white text-xs font-semibold flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" /> Create a Club (Become President)
          </button>
        </div>
      </div>

      {/* Category Filter */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {['All', ...CLUB_CATEGORIES].map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => setCatFilter(c)}
            className={`shrink-0 px-3 py-1.5 rounded-lg text-xs font-medium ${
              catFilter === c ? 'bg-[#dc2626] text-white' : 'bg-[#12141a] text-[#9ca3af] hover:text-white'
            }`}
          >
            {c}
          </button>
        ))}
      </div>

      {/* Clubs Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filteredClubs.map((club) => (
          <div
            key={club.id}
            className="bg-[#12141a] border border-white/10 rounded-xl overflow-hidden flex flex-col justify-between"
          >
            <div>
              <button
                type="button"
                onClick={() => void loadClubDetails(club)}
                className="w-full h-40 bg-black relative block text-left"
              >
                <img
                  src={club.coverUrl || DIRECTORY_IMAGE_ASSETS.clubRally}
                  alt={club.name}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover hover:opacity-90 transition-opacity"
                />
                {club.isFeatured && (
                  <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded bg-[#d4af37] text-black text-[11px] font-bold">
                    Featured Club
                  </span>
                )}
                {club.isPrivate && (
                  <span className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded bg-black/75 text-amber-300 text-[11px] flex items-center gap-1">
                    <Lock className="w-3 h-3" /> Private
                  </span>
                )}
              </button>

              <div className="p-4 space-y-2">
                <p className="text-[11px] font-mono text-[#93c5fd]">{club.category}</p>
                <h3 className="text-base font-bold text-white">{club.name}</h3>
                <p className="text-xs text-[#9ca3af] line-clamp-2">{club.description}</p>
                <div className="flex items-center justify-between text-xs text-[#6b7280] pt-1 font-mono">
                  <span>{club.location}</span>
                  <span className="text-white tabular-nums">{club.membersCount} Members</span>
                </div>
              </div>
            </div>

            <div className="px-4 py-3 border-t border-white/10 flex items-center justify-between gap-2">
              <span className="text-xs text-[#9ca3af] truncate">
                President: <strong className="text-white">{club.presidentName}</strong>
              </span>
              <button
                type="button"
                onClick={() => void loadClubDetails(club)}
                className="px-3.5 py-1.5 rounded-lg bg-[#dc2626] hover:bg-[#b91c1c] text-white text-xs font-semibold whitespace-nowrap"
              >
                Open Club HQ
              </button>
            </div>
          </div>
        ))}

        {filteredClubs.length === 0 && (
          <div className="col-span-full bg-[#12141a] border border-white/10 rounded-xl p-10 text-center space-y-2">
            <Users className="w-8 h-8 mx-auto text-[#6b7280]" />
            <p className="text-sm font-semibold text-white">No clubs created in this category yet</p>
            <p className="text-xs text-[#9ca3af]">Start your own automotive or creator club and invite members.</p>
          </div>
        )}
      </div>

      {/* Create / Edit Club Modal */}
      {showClubForm && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4 overflow-y-auto">
          <form
            onSubmit={(e) => void handleSaveClub(e)}
            className="w-full max-w-lg bg-[#12141a] border border-white/15 rounded-xl p-6 space-y-4 my-8"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-white">
                {editingClub ? 'Edit Club Details' : 'Create a New Club'}
              </h3>
              <button type="button" onClick={() => setShowClubForm(false)}>
                <X className="w-5 h-5 text-[#9ca3af]" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <label className="p-3 rounded-lg bg-[#0a0b0e] border border-white/15 text-xs text-white cursor-pointer flex items-center gap-2">
                <Camera className="w-4 h-4 text-[#dc2626]" />
                {uploadingMedia ? 'Uploading...' : 'Upload Club Logo'}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => void handleUploadAsset('logo', e)}
                  className="hidden"
                />
              </label>
              <label className="p-3 rounded-lg bg-[#0a0b0e] border border-white/15 text-xs text-white cursor-pointer flex items-center gap-2">
                <ImagePlus className="w-4 h-4 text-[#3b82f6]" />
                {uploadingMedia ? 'Uploading...' : 'Upload Cover Photo'}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => void handleUploadAsset('cover', e)}
                  className="hidden"
                />
              </label>
            </div>

            <div>
              <label className="block text-xs text-[#9ca3af] mb-1">Club Name</label>
              <input
                type="text"
                required
                value={clubName}
                onChange={(e) => setClubName(e.target.value)}
                placeholder="e.g. West Coast VIP Society"
                className="w-full px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-sm text-white"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-[#9ca3af] mb-1">Category</label>
                <select
                  value={clubCategory}
                  onChange={(e) => setClubCategory(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-sm text-white"
                >
                  {CLUB_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-[#9ca3af] mb-1">Location / Chapter</label>
                <input
                  type="text"
                  required
                  value={clubLocation}
                  onChange={(e) => setClubLocation(e.target.value)}
                  placeholder="Los Angeles, CA"
                  className="w-full px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-sm text-white"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs text-[#9ca3af] mb-1">Club Description &amp; Rules</label>
              <textarea
                rows={3}
                required
                value={clubDescription}
                onChange={(e) => setClubDescription(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-sm text-white"
              />
            </div>

            <label className="flex items-center gap-2 text-xs text-white cursor-pointer">
              <input
                type="checkbox"
                checked={clubIsPrivate}
                onChange={(e) => setClubIsPrivate(e.target.checked)}
                className="accent-[#dc2626]"
              />
              Private Club (new members must be approved by President or delegated VP)
            </label>

            <button
              type="submit"
              disabled={savingClub || uploadingMedia}
              className="w-full py-2.5 rounded-lg bg-[#dc2626] hover:bg-[#b91c1c] text-white text-sm font-semibold disabled:opacity-50"
            >
              {savingClub ? 'Saving...' : editingClub ? 'Save Club Info' : 'Launch Club as President'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
