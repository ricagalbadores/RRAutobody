import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import type { User } from 'firebase/auth';
import {
  Crown,
  ExternalLink,
  Film,
  Flag,
  Heart,
  MessageCircle,
  MessageSquare,
  Plus,
  Send,
  Share2,
  ShoppingBag,
  Sparkles,
  Store,
  Tag,
  Trash2,
  Upload,
  UserCheck,
  UserPlus,
  X,
} from 'lucide-react';
import {
  addComment,
  checkLikedDoc,
  createReel,
  deleteReel,
  fetchComments,
  incrementShareCount,
  isSafeMediaUrl,
  toggleFollowUser,
  toggleLikeTarget,
  uploadMediaFile,
} from '../lib/platformFirebase';
import {
  REEL_CATEGORIES,
  type MarketplaceListing,
  type NavTab,
  type PublicProfile,
  type ReelAttachedType,
  type ReelItem,
  type ServiceDirectoryProfile,
  type SocialComment,
  type StorefrontItem,
  type VipServiceListing,
} from '../types/platform';

interface ReelsViewProps {
  user: User | null;
  myProfile: PublicProfile | null;
  isOwner: boolean;
  reels: ReelItem[];
  followingIds: string[];
  blockedUids: string[];
  profiles: PublicProfile[];
  listings: MarketplaceListing[];
  vipServices: VipServiceListing[];
  storefrontItems: StorefrontItem[];
  serviceProfiles: ServiceDirectoryProfile[];
  onRefreshReels: () => Promise<void>;
  onRefreshSocialMeta: () => Promise<void>;
  onOpenProfile: (uid: string) => void;
  onOpenStorefront: (uid: string) => void;
  onOpenListing: (listing: MarketplaceListing) => void;
  onStartChat: (uid: string, name: string) => void;
  onNavigateTab: (tab: NavTab) => void;
  onOpenReport: (targetType: 'reel', targetId: string, label: string) => void;
  onRequireAuth: () => void;
}

export function ReelsView({
  user,
  myProfile,
  isOwner,
  reels,
  followingIds,
  blockedUids,
  profiles,
  listings,
  vipServices,
  storefrontItems,
  serviceProfiles,
  onRefreshReels,
  onRefreshSocialMeta,
  onOpenProfile,
  onOpenStorefront,
  onOpenListing,
  onStartChat,
  onNavigateTab,
  onOpenReport,
  onRequireAuth,
}: ReelsViewProps) {
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [uploadOpen, setUploadOpen] = useState(false);
  const [videoUrl, setVideoUrl] = useState('');
  const [caption, setCaption] = useState('');
  const [category, setCategory] = useState<string>(REEL_CATEGORIES[0]);
  const [hashtagsRaw, setHashtagsRaw] = useState('');

  // Attached Priced Item / Service State
  const [attachedType, setAttachedType] = useState<ReelAttachedType>('none');
  const [attachedSelectionId, setAttachedSelectionId] = useState('');

  const [uploading, setUploading] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [likedIds, setLikedIds] = useState<Record<string, boolean>>({});
  const [commentDrawerReel, setCommentDrawerReel] = useState<ReelItem | null>(null);
  const [activeAttachedReel, setActiveAttachedReel] = useState<ReelItem | null>(null);
  const [comments, setComments] = useState<SocialComment[]>([]);
  const [commentInput, setCommentInput] = useState('');
  const [shareToast, setShareToast] = useState<string | null>(null);

  const profileMap = new Map(profiles.map((p) => [p.uid, p]));

  const filteredReels = reels.filter((r) => {
    if (blockedUids.includes(r.authorId)) return false;
    if (selectedCategory !== 'All' && r.category !== selectedCategory) return false;
    return true;
  });

  useEffect(() => {
    if (!myProfile || reels.length === 0) return;
    let cancelled = false;
    const checkLikes = async () => {
      const checks = await Promise.all(
        reels.slice(0, 25).map(async (r) => [r.id, await checkLikedDoc('reels', r.id, myProfile.uid)] as const),
      );
      if (!cancelled) {
        const next: Record<string, boolean> = {};
        for (const [id, liked] of checks) next[id] = liked;
        setLikedIds(next);
      }
    };
    void checkLikes();
    return () => {
      cancelled = true;
    };
  }, [myProfile, reels]);

  // Options available to attach in Reel creator
  const myListings = listings.filter((l) => l.status === 'active' && (l.sellerId === myProfile?.uid || isOwner));
  const myVipServices = vipServices.filter((v) => v.status === 'active' && (v.providerId === myProfile?.uid || isOwner));
  const myStorefrontPricedItems = storefrontItems.filter(
    (s) => s.status === 'active' && s.price > 0 && (s.ownerId === myProfile?.uid || isOwner),
  );
  const myServiceDirectory = serviceProfiles.find((s) => s.uid === myProfile?.uid) || null;

  const resolveAttachmentPayload = () => {
    if (attachedType === 'none') {
      return {
        attachedType: 'none' as ReelAttachedType,
        attachedItemId: '',
        attachedTitle: '',
        attachedPrice: 0,
        attachedProviderId: '',
        attachedCategory: '',
      };
    }
    if (attachedType === 'marketplace') {
      const found = myListings.find((l) => l.id === attachedSelectionId) || myListings[0];
      if (!found) return null;
      return {
        attachedType,
        attachedItemId: found.id,
        attachedTitle: found.title,
        attachedPrice: found.price,
        attachedProviderId: found.sellerId,
        attachedCategory: found.category,
      };
    }
    if (attachedType === 'vip_service') {
      const found = myVipServices.find((v) => v.id === attachedSelectionId) || myVipServices[0];
      if (!found) return null;
      return {
        attachedType,
        attachedItemId: found.id,
        attachedTitle: found.title,
        attachedPrice: found.startingPrice,
        attachedProviderId: found.providerId,
        attachedCategory: found.category,
      };
    }
    if (attachedType === 'storefront_item') {
      const found =
        myStorefrontPricedItems.find((s) => s.id === attachedSelectionId) || myStorefrontPricedItems[0];
      if (!found) return null;
      return {
        attachedType,
        attachedItemId: found.id,
        attachedTitle: found.title,
        attachedPrice: found.price,
        attachedProviderId: found.ownerId,
        attachedCategory: found.category,
      };
    }
    if (attachedType === 'directory_service') {
      if (!myServiceDirectory || !myServiceDirectory.pricingApproved || myServiceDirectory.approvedPriceUsd <= 0) {
        return null;
      }
      return {
        attachedType,
        attachedItemId: myServiceDirectory.uid,
        attachedTitle: `${myServiceDirectory.displayName} (${myServiceDirectory.roleType === 'model' ? 'Model' : 'Photographer'})`,
        attachedPrice: myServiceDirectory.approvedPriceUsd,
        attachedProviderId: myServiceDirectory.uid,
        attachedCategory: myServiceDirectory.categories[0] || myServiceDirectory.roleType,
      };
    }
    return null;
  };

  const handleVideoUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;
    setUploading(true);
    setErrorMsg(null);
    try {
      const uploaded = await uploadMediaFile(file, user);
      if (uploaded.mediaType !== 'video') {
        throw new Error('Reels require a vertical or short MP4/WebM/MOV video.');
      }
      setVideoUrl(uploaded.url);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Video upload failed.');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleCreateReel = async (e: FormEvent) => {
    e.preventDefault();
    if (!myProfile) {
      onRequireAuth();
      return;
    }
    if (!isSafeMediaUrl(videoUrl)) {
      setErrorMsg('Upload a short automotive video first.');
      return;
    }
    if (caption.trim().length < 2) {
      setErrorMsg('Add a short caption describing the build or repair.');
      return;
    }
    const attachment = resolveAttachmentPayload();
    if (attachedType !== 'none' && !attachment) {
      setErrorMsg(
        attachedType === 'directory_service'
          ? 'Your Services Directory rate must be approved by a Platform Owner before attaching it to a Reel.'
          : 'Select an active priced item/service first or switch to None.',
      );
      return;
    }

    setPublishing(true);
    setErrorMsg(null);
    try {
      await createReel({
        author: myProfile,
        videoUrl,
        caption,
        category,
        hashtags: hashtagsRaw
          .split(/[\s,]+/)
          .map((h) => h.trim().replace(/^#/, ''))
          .filter(Boolean),
        ...(attachment || {}),
      });
      setVideoUrl('');
      setCaption('');
      setHashtagsRaw('');
      setAttachedType('none');
      setAttachedSelectionId('');
      setUploadOpen(false);
      await onRefreshReels();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not upload reel.');
    } finally {
      setPublishing(false);
    }
  };

  const handleToggleLike = async (reel: ReelItem) => {
    if (!myProfile) {
      onRequireAuth();
      return;
    }
    const currentlyLiked = Boolean(likedIds[reel.id]);
    setLikedIds((prev) => ({ ...prev, [reel.id]: !currentlyLiked }));
    await toggleLikeTarget({
      collectionName: 'reels',
      targetId: reel.id,
      targetAuthorId: reel.authorId,
      actor: myProfile,
      currentlyLiked,
    });
    await onRefreshReels();
  };

  const handleOpenComments = async (reel: ReelItem) => {
    setCommentDrawerReel(reel);
    const list = await fetchComments('reels', reel.id);
    setComments(list);
  };

  const handleAddComment = async (e: FormEvent) => {
    e.preventDefault();
    if (!commentDrawerReel || !commentInput.trim()) return;
    if (!myProfile) {
      onRequireAuth();
      return;
    }
    await addComment({
      collectionName: 'reels',
      targetId: commentDrawerReel.id,
      targetAuthorId: commentDrawerReel.authorId,
      text: commentInput,
      actor: myProfile,
    });
    setCommentInput('');
    setComments(await fetchComments('reels', commentDrawerReel.id));
    await onRefreshReels();
  };

  const handleFollowCreator = async (authorId: string) => {
    if (!myProfile) {
      onRequireAuth();
      return;
    }
    const target = profileMap.get(authorId);
    if (!target || target.uid === myProfile.uid) return;
    await toggleFollowUser({
      myProfile,
      targetProfile: target,
      currentlyFollowing: followingIds.includes(target.uid),
    });
    await onRefreshSocialMeta();
  };

  const handleShareReel = async (reel: ReelItem) => {
    await incrementShareCount('reels', reel.id, reel.authorId, myProfile);
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/?reel=${reel.id}`);
      setShareToast('Reel link copied');
    } catch {
      setShareToast('Reel shared');
    }
    setTimeout(() => setShareToast(null), 1800);
    await onRefreshReels();
  };

  return (
    <div className="space-y-4">
      {/* Header & Category Filter Strip */}
      <div className="bg-[#12141a] border border-white/10 rounded-xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <Film className="w-5 h-5 text-[#dc2626]" />
              Automotive Reels &amp; Shoppable Clips
            </h2>
            <p className="text-xs text-[#9ca3af]">
              Watch vertical shop builds, paint flips, and tap tagged pricing cards to book or buy directly
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              if (!myProfile) {
                onRequireAuth();
                return;
              }
              setUploadOpen(true);
            }}
            className="px-4 py-2 rounded-lg bg-[#dc2626] hover:bg-[#b91c1c] text-white text-xs sm:text-sm font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            Upload Reel
          </button>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {['All', ...REEL_CATEGORIES].map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`shrink-0 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                selectedCategory === cat
                  ? 'bg-[#dc2626] text-white'
                  : 'bg-[#1a1d24] text-[#9ca3af] hover:text-white'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {shareToast && (
        <div className="p-2.5 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-xs text-emerald-200">
          {shareToast}
        </div>
      )}

      {/* Vertical Snap-Scrolling Reels Feed */}
      {filteredReels.length === 0 ? (
        <div className="bg-[#12141a] border border-white/10 rounded-xl p-10 text-center space-y-2">
          <Film className="w-8 h-8 mx-auto text-[#6b7280]" />
          <p className="text-base font-semibold text-white">No reels in this category yet</p>
          <p className="text-xs text-[#9ca3af]">
            Upload a vertical MP4 or WebM clip from your shop, paint booth, or garage meet.
          </p>
        </div>
      ) : (
        <div className="h-[76vh] overflow-y-auto snap-y snap-mandatory space-y-4 pr-1">
          {filteredReels.map((reel) => {
            const isLiked = Boolean(likedIds[reel.id]);
            const isFollowing = followingIds.includes(reel.authorId);
            const hasAttachedItem = Boolean(
              reel.attachedType && reel.attachedType !== 'none' && reel.attachedTitle,
            );

            return (
              <div
                key={reel.id}
                className="snap-start h-[74vh] max-w-md mx-auto relative rounded-2xl overflow-hidden bg-black border border-white/15 flex items-center justify-center"
              >
                {isSafeMediaUrl(reel.videoUrl) && (
                  <video
                    src={reel.videoUrl}
                    controls
                    loop
                    playsInline
                    className="w-full h-full object-contain bg-black"
                  />
                )}

                {/* Top Category & Featured Badges */}
                <div className="absolute top-3 left-3 right-3 flex items-center justify-between pointer-events-none gap-2">
                  <div className="flex items-center gap-1.5">
                    <span className="px-2.5 py-1 rounded-md bg-black/75 border border-white/15 text-[11px] font-mono text-white">
                      {reel.category}
                    </span>
                    {reel.isFeatured && (
                      <span className="px-2 py-1 rounded-md bg-[#d4af37]/90 text-[#090a0f] text-[10px] font-bold flex items-center gap-1">
                        <Sparkles className="w-3 h-3" /> Featured
                      </span>
                    )}
                  </div>
                  {(myProfile?.uid === reel.authorId || isOwner) && (
                    <button
                      type="button"
                      onClick={() => void deleteReel(reel.id).then(onRefreshReels)}
                      className="pointer-events-auto p-1.5 rounded-lg bg-black/75 text-rose-400 hover:bg-rose-600 hover:text-white"
                      title="Delete reel"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>

                {/* Right Vertical Action Rail */}
                <div className="absolute right-3 bottom-28 flex flex-col items-center gap-3 z-10">
                  <button
                    type="button"
                    onClick={() => void handleToggleLike(reel)}
                    className="flex flex-col items-center gap-1 text-white"
                  >
                    <div
                      className={`w-10 h-10 rounded-full flex items-center justify-center bg-black/65 border border-white/15 ${
                        isLiked ? 'text-[#f87171]' : 'text-white'
                      }`}
                    >
                      <Heart className={`w-5 h-5 ${isLiked ? 'fill-current' : ''}`} />
                    </div>
                    <span className="text-xs font-medium tabular-nums">{reel.likesCount}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => void handleOpenComments(reel)}
                    className="flex flex-col items-center gap-1 text-white"
                  >
                    <div className="w-10 h-10 rounded-full flex items-center justify-center bg-black/65 border border-white/15">
                      <MessageCircle className="w-5 h-5" />
                    </div>
                    <span className="text-xs font-medium tabular-nums">{reel.commentsCount}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => void handleShareReel(reel)}
                    className="flex flex-col items-center gap-1 text-white"
                  >
                    <div className="w-10 h-10 rounded-full flex items-center justify-center bg-black/65 border border-white/15">
                      <Share2 className="w-5 h-5" />
                    </div>
                    <span className="text-xs font-medium tabular-nums">{reel.sharesCount}</span>
                  </button>

                  {myProfile && myProfile.uid !== reel.authorId && (
                    <button
                      type="button"
                      onClick={() => onOpenReport('reel', reel.id, reel.caption.slice(0, 40))}
                      className="w-10 h-10 rounded-full flex items-center justify-center bg-black/65 border border-white/15 text-[#9ca3af] hover:text-amber-300"
                      title="Report reel"
                    >
                      <Flag className="w-4 h-4" />
                    </button>
                  )}
                </div>

                {/* Bottom Creator + Attached Pricing Card Overlay */}
                <div className="absolute bottom-0 inset-x-0 p-4 bg-gradient-to-t from-black/95 via-black/65 to-transparent pr-16 pointer-events-none space-y-2">
                  {hasAttachedItem && (
                    <button
                      type="button"
                      onClick={() => setActiveAttachedReel(reel)}
                      className="pointer-events-auto w-full max-w-[290px] p-2.5 rounded-xl bg-[#12141a]/95 hover:bg-[#191d26] border border-[#d4af37]/50 flex items-center justify-between gap-2.5 text-left transition-colors shadow-lg"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <div className="w-8 h-8 rounded-lg bg-[#d4af37]/15 text-[#f3d478] flex items-center justify-center shrink-0">
                          <Tag className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-[10px] font-mono uppercase text-[#f3d478] truncate">
                            {reel.attachedCategory || reel.attachedType?.replace('_', ' ')}
                          </p>
                          <p className="text-xs font-bold text-white truncate">{reel.attachedTitle}</p>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="text-xs font-bold text-emerald-400 tabular-nums">
                          ${Number(reel.attachedPrice || 0).toFixed(2)}
                        </p>
                        <p className="text-[10px] text-[#9ca3af] flex items-center justify-end gap-0.5">
                          View <ExternalLink className="w-2.5 h-2.5" />
                        </p>
                      </div>
                    </button>
                  )}

                  <div className="flex items-center gap-2.5 pointer-events-auto">
                    <button
                      type="button"
                      onClick={() => onOpenProfile(reel.authorId)}
                      className="flex items-center gap-2 text-left"
                    >
                      <span className="text-sm font-bold text-white hover:underline">
                        {reel.authorName}
                      </span>
                      <span className="text-xs font-mono text-[#d1d5db]">@{reel.authorUsername}</span>
                    </button>
                    {myProfile?.uid !== reel.authorId && (
                      <button
                        type="button"
                        onClick={() => void handleFollowCreator(reel.authorId)}
                        className={`px-2.5 py-1 rounded-md text-[11px] font-semibold flex items-center gap-1 whitespace-nowrap ${
                          isFollowing
                            ? 'bg-white/20 text-white'
                            : 'bg-[#dc2626] hover:bg-[#b91c1c] text-white'
                        }`}
                      >
                        {isFollowing ? (
                          <>
                            <UserCheck className="w-3 h-3" /> Following
                          </>
                        ) : (
                          <>
                            <UserPlus className="w-3 h-3" /> Follow
                          </>
                        )}
                      </button>
                    )}
                  </div>
                  <p className="text-xs sm:text-sm text-white line-clamp-2">{reel.caption}</p>
                  {reel.hashtags.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 text-[11px] font-mono text-[#f87171]">
                      {reel.hashtags.map((h) => (
                        <span key={h}>#{h}</span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Upload Reel Modal (with optional Tagged Product / Service Pricing) */}
      {uploadOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <form
            onSubmit={(e) => void handleCreateReel(e)}
            className="w-full max-w-lg bg-[#12141a] border border-white/15 rounded-xl p-6 space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-white">Upload Automotive Reel</h3>
              <button
                type="button"
                onClick={() => setUploadOpen(false)}
                className="p-1 text-[#9ca3af] hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {errorMsg && (
              <div className="p-2.5 rounded-lg bg-rose-500/10 border border-rose-500/30 text-xs text-rose-200">
                {errorMsg}
              </div>
            )}

            <label className="block border border-dashed border-white/20 rounded-xl p-6 text-center cursor-pointer hover:border-[#dc2626] bg-[#0a0b0e]">
              <Upload className="w-6 h-6 mx-auto text-[#9ca3af] mb-2" />
              <p className="text-sm font-medium text-white">
                {uploading ? 'Uploading video...' : 'Select MP4, WebM, or MOV Video (max 25MB)'}
              </p>
              <input
                type="file"
                accept="video/mp4,video/webm,video/quicktime"
                onChange={(e) => void handleVideoUpload(e)}
                className="hidden"
              />
            </label>

            {videoUrl && isSafeMediaUrl(videoUrl) && (
              <video src={videoUrl} controls className="w-full max-h-44 rounded-lg bg-black" />
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-[#9ca3af] mb-1">Category</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-sm text-white focus:outline-none focus:border-[#dc2626]"
                >
                  {REEL_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-[#9ca3af] mb-1">Hashtags</label>
                <input
                  type="text"
                  value={hashtagsRaw}
                  onChange={(e) => setHashtagsRaw(e.target.value)}
                  placeholder="#paintjob #autobody #drift"
                  className="w-full px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-sm text-white focus:outline-none focus:border-[#dc2626]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs text-[#9ca3af] mb-1">Caption</label>
              <textarea
                rows={2}
                required
                maxLength={280}
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                placeholder="Before and after quarter panel pull + metallic candy respray"
                className="w-full px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-sm text-white focus:outline-none focus:border-[#dc2626]"
              />
            </div>

            {/* Attach Priced Item or Service (#20) */}
            <div className="p-3.5 rounded-xl bg-[#0a0b0e] border border-white/10 space-y-2.5">
              <label className="block text-xs font-semibold text-[#f3d478]">
                Tag a Product or Service with Pricing (Optional)
              </label>
              <select
                value={attachedType}
                onChange={(e) => {
                  setAttachedType(e.target.value as ReelAttachedType);
                  setAttachedSelectionId('');
                }}
                className="w-full px-3 py-2 rounded-lg bg-[#12141a] border border-white/15 text-xs text-white"
              >
                <option value="none">No product/service attached</option>
                <option value="marketplace">Marketplace Listing ({myListings.length})</option>
                <option value="vip_service">VIP Custom Service ({myVipServices.length})</option>
                <option value="storefront_item">Personal Storefront Item ({myStorefrontPricedItems.length})</option>
                <option value="directory_service">My Model / Photographer Official Rate</option>
              </select>

              {attachedType === 'marketplace' && (
                <select
                  value={attachedSelectionId || myListings[0]?.id || ''}
                  onChange={(e) => setAttachedSelectionId(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#12141a] border border-white/15 text-xs text-white"
                >
                  {myListings.length === 0 ? (
                    <option value="">No active marketplace listings yet</option>
                  ) : (
                    myListings.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.title} — ${l.price.toFixed(2)}
                      </option>
                    ))
                  )}
                </select>
              )}

              {attachedType === 'vip_service' && (
                <select
                  value={attachedSelectionId || myVipServices[0]?.id || ''}
                  onChange={(e) => setAttachedSelectionId(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#12141a] border border-white/15 text-xs text-white"
                >
                  {myVipServices.length === 0 ? (
                    <option value="">No active VIP custom services yet</option>
                  ) : (
                    myVipServices.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.title} — From ${v.startingPrice.toFixed(2)}
                      </option>
                    ))
                  )}
                </select>
              )}

              {attachedType === 'storefront_item' && (
                <select
                  value={attachedSelectionId || myStorefrontPricedItems[0]?.id || ''}
                  onChange={(e) => setAttachedSelectionId(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#12141a] border border-white/15 text-xs text-white"
                >
                  {myStorefrontPricedItems.length === 0 ? (
                    <option value="">Add priced products/services in My Storefront first</option>
                  ) : (
                    myStorefrontPricedItems.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.title} ({s.itemType}) — ${s.price.toFixed(2)}
                      </option>
                    ))
                  )}
                </select>
              )}

              {attachedType === 'directory_service' && (
                <p className="text-[11px] text-[#9ca3af]">
                  {myServiceDirectory?.pricingApproved
                    ? `Official owner-approved booking rate: $${myServiceDirectory.approvedPriceUsd.toFixed(2)} (${myServiceDirectory.priceUnit})`
                    : 'Register in Services Directory and wait for a Platform Owner to set your official booking rate.'}
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={uploading || publishing || !videoUrl}
              className="w-full py-2.5 bg-[#dc2626] hover:bg-[#b91c1c] text-white text-sm font-semibold rounded-lg disabled:opacity-50"
            >
              {publishing ? 'Publishing Reel...' : 'Publish Reel'}
            </button>
          </form>
        </div>
      )}

      {/* Tagged Item / Service Drawer (#20) */}
      {activeAttachedReel && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-end sm:items-center justify-center p-4">
          <div className="w-full max-w-md bg-[#12141a] border border-[#d4af37]/40 rounded-2xl p-6 space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[11px] font-mono uppercase text-[#f3d478]">
                  {activeAttachedReel.attachedCategory || activeAttachedReel.attachedType?.replace('_', ' ')}
                </p>
                <h3 className="text-lg font-bold text-white mt-0.5">
                  {activeAttachedReel.attachedTitle}
                </h3>
                <p className="text-xl font-extrabold text-emerald-400 tabular-nums mt-1">
                  ${Number(activeAttachedReel.attachedPrice || 0).toFixed(2)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveAttachedReel(null)}
                className="p-1 text-[#9ca3af] hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-[#9ca3af]">
              Offered by <strong className="text-white">{activeAttachedReel.authorName}</strong> (@
              {activeAttachedReel.authorUsername})
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2">
              {activeAttachedReel.attachedType === 'marketplace' && (
                <button
                  type="button"
                  onClick={() => {
                    const found = listings.find((l) => l.id === activeAttachedReel.attachedItemId);
                    setActiveAttachedReel(null);
                    if (found) onOpenListing(found);
                    else onNavigateTab('marketplace');
                  }}
                  className="px-4 py-2.5 rounded-lg bg-[#dc2626] hover:bg-[#b91c1c] text-white text-xs font-semibold flex items-center justify-center gap-1.5"
                >
                  <ShoppingBag className="w-4 h-4" />
                  Buy Product
                </button>
              )}

              {activeAttachedReel.attachedType === 'vip_service' && (
                <button
                  type="button"
                  onClick={() => {
                    setActiveAttachedReel(null);
                    onNavigateTab('vip_customs');
                  }}
                  className="px-4 py-2.5 rounded-lg bg-[#d4af37] text-[#090a0f] text-xs font-bold flex items-center justify-center gap-1.5"
                >
                  <Crown className="w-4 h-4" />
                  Request VIP Quote
                </button>
              )}

              {activeAttachedReel.attachedType === 'directory_service' && (
                <button
                  type="button"
                  onClick={() => {
                    setActiveAttachedReel(null);
                    onNavigateTab('services');
                  }}
                  className="px-4 py-2.5 rounded-lg bg-[#d4af37] text-[#090a0f] text-xs font-bold flex items-center justify-center gap-1.5"
                >
                  <Sparkles className="w-4 h-4" />
                  Book in Services
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  const uid = activeAttachedReel.attachedProviderId || activeAttachedReel.authorId;
                  setActiveAttachedReel(null);
                  onOpenStorefront(uid);
                }}
                className="px-4 py-2.5 rounded-lg bg-[#1a1d24] hover:bg-[#252a36] border border-white/15 text-white text-xs font-semibold flex items-center justify-center gap-1.5"
              >
                <Store className="w-4 h-4" />
                Visit Storefront
              </button>

              <button
                type="button"
                onClick={() => {
                  const uid = activeAttachedReel.attachedProviderId || activeAttachedReel.authorId;
                  const name = activeAttachedReel.authorName;
                  setActiveAttachedReel(null);
                  onStartChat(uid, name);
                }}
                className="px-4 py-2.5 rounded-lg bg-[#1a1d24] hover:bg-[#252a36] border border-white/15 text-white text-xs font-semibold flex items-center justify-center gap-1.5"
              >
                <MessageSquare className="w-4 h-4" />
                Message Provider
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reel Comments Drawer */}
      {commentDrawerReel && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-end sm:items-center justify-center p-4">
          <div className="w-full max-w-md bg-[#12141a] border border-white/15 rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h4 className="text-sm font-bold text-white">Reel Comments</h4>
              <button
                type="button"
                onClick={() => setCommentDrawerReel(null)}
                className="p-1 text-[#9ca3af] hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="max-h-64 overflow-y-auto space-y-2">
              {comments.length === 0 ? (
                <p className="text-xs text-[#6b7280]">No comments yet.</p>
              ) : (
                comments.map((c) => (
                  <div key={c.id} className="p-2.5 rounded-lg bg-[#0a0b0e] border border-white/10 text-xs">
                    <p className="font-semibold text-white">
                      {c.authorName} <span className="font-mono text-[#6b7280]">@{c.authorUsername}</span>
                    </p>
                    <p className="text-[#d1d5db] mt-1">{c.text}</p>
                  </div>
                ))
              )}
            </div>

            <form onSubmit={(e) => void handleAddComment(e)} className="flex gap-2">
              <input
                type="text"
                value={commentInput}
                onChange={(e) => setCommentInput(e.target.value)}
                placeholder="Comment on this reel..."
                className="flex-1 px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-xs text-white focus:outline-none focus:border-[#dc2626]"
              />
              <button
                type="submit"
                className="px-3.5 py-2 rounded-lg bg-[#dc2626] hover:bg-[#b91c1c] text-white"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
