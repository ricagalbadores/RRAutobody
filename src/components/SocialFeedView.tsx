import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import type { User } from 'firebase/auth';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Flag,
  Heart,
  ImagePlus,
  MapPin,
  MessageCircle,
  MessageSquare,
  Send,
  Share2,
  ShieldBan,
  Sparkles,
  Trash2,
  Video,
  X,
} from 'lucide-react';
import {
  addComment,
  blockUser,
  checkLikedDoc,
  createSocialPost,
  deleteComment,
  deleteSocialPost,
  fetchComments,
  incrementShareCount,
  isSafeMediaUrl,
  toggleLikeTarget,
  toggleSavePost,
  uploadMediaFile,
} from '../lib/platformFirebase';
import {
  ACCOUNT_TYPE_LABELS,
  type AccountType,
  type PublicProfile,
  type SocialComment,
  type SocialPost,
} from '../types/platform';

interface SocialFeedViewProps {
  user: User | null;
  myProfile: PublicProfile | null;
  isOwner: boolean;
  posts: SocialPost[];
  followingIds: string[];
  blockedUids: string[];
  savedPostIds: string[];
  profiles: PublicProfile[];
  onRefreshPosts: () => Promise<void>;
  onRefreshSocialMeta: () => Promise<void>;
  onOpenProfile: (uid: string) => void;
  onStartChat: (uid: string, name: string) => void;
  onOpenReport: (targetType: 'user' | 'post', targetId: string, label: string) => void;
  onClickHashtag?: (tag: string) => void;
  onRequireAuth: () => void;
}

export function SocialFeedView({
  user,
  myProfile,
  isOwner,
  posts,
  followingIds,
  blockedUids,
  savedPostIds,
  profiles,
  onRefreshPosts,
  onRefreshSocialMeta,
  onOpenProfile,
  onStartChat,
  onOpenReport,
  onClickHashtag,
  onRequireAuth,
}: SocialFeedViewProps) {
  const [feedMode, setFeedMode] = useState<'discover' | 'following' | 'saved'>('discover');
  const [caption, setCaption] = useState('');
  const [vehicleTag, setVehicleTag] = useState('');
  const [postLocation, setPostLocation] = useState('');
  const [taggedUsersRaw, setTaggedUsersRaw] = useState('');
  const [taggedBrandsRaw, setTaggedBrandsRaw] = useState('');
  const [hashtagsRaw, setHashtagsRaw] = useState('');
  const [mediaUrls, setMediaUrls] = useState<string[]>([]);
  const [mediaType, setMediaType] = useState<'text' | 'image' | 'video'>('text');
  const [uploading, setUploading] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [composerError, setComposerError] = useState<string | null>(null);

  const [likedIds, setLikedIds] = useState<Record<string, boolean>>({});
  const [carouselIdx, setCarouselIdx] = useState<Record<string, number>>({});
  const [touchStartX, setTouchStartX] = useState<Record<string, number>>({});
  const [openCommentsPostId, setOpenCommentsPostId] = useState<string | null>(null);
  const [commentsByPost, setCommentsByPost] = useState<Record<string, SocialComment[]>>({});
  const [commentText, setCommentText] = useState('');
  const [replyParentId, setReplyParentId] = useState<string>('');
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const profileMap = new Map(profiles.map((p) => [p.uid, p]));

  const visiblePosts = posts.filter((post) => {
    if (blockedUids.includes(post.authorId)) return false;
    const authorProf = profileMap.get(post.authorId);
    if (authorProf?.isPrivate && post.authorId !== myProfile?.uid && !followingIds.includes(post.authorId) && !isOwner) {
      return false;
    }
    if (feedMode === 'following') {
      return post.authorId === myProfile?.uid || followingIds.includes(post.authorId);
    }
    if (feedMode === 'saved') {
      return savedPostIds.includes(post.id);
    }
    return true;
  });

  useEffect(() => {
    if (!myProfile || posts.length === 0) return;
    let cancelled = false;
    const checkLikes = async () => {
      const checks = await Promise.all(
        posts.slice(0, 25).map(async (p) => [p.id, await checkLikedDoc('posts', p.id, myProfile.uid)] as const),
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
  }, [myProfile, posts]);

  const handleUploadMedia = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (!files.length || !user) return;
    setUploading(true);
    setComposerError(null);
    try {
      const nextUrls = [...mediaUrls];
      let nextType: 'text' | 'image' | 'video' = mediaType;
      for (const file of files.slice(0, 10 - nextUrls.length)) {
        const res = await uploadMediaFile(file, user);
        if (res.mediaType === 'video') {
          nextUrls.splice(0, nextUrls.length, res.url);
          nextType = 'video';
          break;
        }
        nextUrls.push(res.url);
        nextType = 'image';
      }
      setMediaUrls(nextUrls);
      setMediaType(nextType);
    } catch (err) {
      setComposerError(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleMoveMedia = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= mediaUrls.length) return;
    const copy = [...mediaUrls];
    const [moved] = copy.splice(idx, 1);
    copy.splice(target, 0, moved);
    setMediaUrls(copy);
  };

  const handlePublishPost = async (e: FormEvent) => {
    e.preventDefault();
    if (!myProfile) {
      onRequireAuth();
      return;
    }
    if (!caption.trim()) {
      setComposerError('Write a caption or build update before posting.');
      return;
    }
    setPublishing(true);
    setComposerError(null);
    try {
      await createSocialPost({
        author: myProfile,
        caption,
        mediaUrls,
        mediaType,
        vehicleTag,
        location: postLocation,
        taggedUsers: taggedUsersRaw
          .split(',')
          .map((s) => s.trim().replace(/^@/, ''))
          .filter(Boolean),
        taggedBrands: taggedBrandsRaw
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        hashtags: hashtagsRaw
          .split(/[\s,]+/)
          .map((s) => s.trim().replace(/^#/, ''))
          .filter(Boolean),
      });
      setCaption('');
      setVehicleTag('');
      setPostLocation('');
      setTaggedUsersRaw('');
      setTaggedBrandsRaw('');
      setHashtagsRaw('');
      setMediaUrls([]);
      setMediaType('text');
      await onRefreshPosts();
    } catch (err) {
      setComposerError(err instanceof Error ? err.message : 'Unable to create post.');
    } finally {
      setPublishing(false);
    }
  };

  const handleToggleLike = async (post: SocialPost) => {
    if (!myProfile) {
      onRequireAuth();
      return;
    }
    const current = Boolean(likedIds[post.id]);
    setLikedIds((prev) => ({ ...prev, [post.id]: !current }));
    await toggleLikeTarget({
      collectionName: 'posts',
      targetId: post.id,
      targetAuthorId: post.authorId,
      actor: myProfile,
      currentlyLiked: current,
    });
    await onRefreshPosts();
  };

  const handleToggleSave = async (postId: string) => {
    if (!myProfile) {
      onRequireAuth();
      return;
    }
    await toggleSavePost(myProfile.uid, postId, savedPostIds.includes(postId));
    await onRefreshSocialMeta();
  };

  const handleSharePost = async (post: SocialPost) => {
    await incrementShareCount('posts', post.id, post.authorId, myProfile);
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/?post=${post.id}`);
      setToastMsg('Post link copied & share recorded.');
    } catch {
      setToastMsg('Post share recorded.');
    }
    setTimeout(() => setToastMsg(null), 2000);
    await onRefreshPosts();
  };

  const handleToggleComments = async (postId: string) => {
    if (openCommentsPostId === postId) {
      setOpenCommentsPostId(null);
      return;
    }
    setOpenCommentsPostId(postId);
    setReplyParentId('');
    const list = await fetchComments('posts', postId);
    setCommentsByPost((prev) => ({ ...prev, [postId]: list }));
  };

  const handleSendComment = async (post: SocialPost, e: FormEvent) => {
    e.preventDefault();
    if (!myProfile) {
      onRequireAuth();
      return;
    }
    if (!commentText.trim()) return;
    await addComment({
      collectionName: 'posts',
      targetId: post.id,
      targetAuthorId: post.authorId,
      parentCommentId: replyParentId,
      text: commentText,
      actor: myProfile,
    });
    setCommentText('');
    setReplyParentId('');
    const updated = await fetchComments('posts', post.id);
    setCommentsByPost((prev) => ({ ...prev, [post.id]: updated }));
    await onRefreshPosts();
  };

  const handleBlockAuthor = async (authorId: string, authorName: string) => {
    if (!myProfile) return;
    await blockUser(myProfile.uid, authorId);
    setToastMsg(`Blocked ${authorName}`);
    setTimeout(() => setToastMsg(null), 2000);
    await onRefreshSocialMeta();
  };

  return (
    <div className="space-y-5">
      {toastMsg && (
        <div className="p-3 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-xs text-emerald-200">
          {toastMsg}
        </div>
      )}

      {/* Feed Filter Bar */}
      <div className="flex items-center gap-2 bg-[#12141a] border border-white/10 rounded-xl p-2">
        {(
          [
            ['discover', 'Discover Feed'],
            ['following', 'Following'],
            ['saved', `Saved (${savedPostIds.length})`],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setFeedMode(key)}
            className={`flex-1 py-2 px-3 rounded-lg text-xs sm:text-sm font-semibold transition-colors ${
              feedMode === key
                ? 'bg-[#dc2626] text-white'
                : 'text-[#9ca3af] hover:text-white hover:bg-[#1a1d24]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Post Composer */}
      <form
        onSubmit={(e) => void handlePublishPost(e)}
        className="bg-[#12141a] border border-white/10 rounded-xl p-4 sm:p-5 space-y-3.5"
      >
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-full bg-[#1f2430] overflow-hidden shrink-0 flex items-center justify-center text-xs font-bold text-white">
            {myProfile?.avatarUrl && isSafeMediaUrl(myProfile.avatarUrl) ? (
              <img src={myProfile.avatarUrl} alt={myProfile.displayName} className="w-full h-full object-cover" />
            ) : (
              (myProfile?.displayName || 'AX').slice(0, 2).toUpperCase()
            )}
          </div>
          <textarea
            rows={3}
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            onFocus={() => {
              if (!myProfile) onRequireAuth();
            }}
            placeholder={
              myProfile
                ? 'Share a paint transformation, engine tear-down, parts review, or car show build...'
                : 'Sign in to post photos, videos, and build logs...'
            }
            className="w-full bg-[#0a0b0e] border border-white/15 rounded-lg px-3.5 py-2.5 text-sm text-white placeholder-[#6b7280] focus:outline-none focus:border-[#dc2626]"
          />
        </div>

        {composerError && (
          <div className="p-2.5 rounded-lg bg-rose-500/10 border border-rose-500/30 text-xs text-rose-200">
            {composerError}
          </div>
        )}

        {mediaUrls.length > 0 && (
          <div className="space-y-2">
            <div className="flex items-center justify-between text-[11px] text-[#9ca3af]">
              <span>
                {mediaType === 'video'
                  ? 'Video attached'
                  : `${mediaUrls.length} / 10 photos selected — reorder before publishing`}
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {mediaUrls.map((url, idx) => (
                <div key={`${url}-${idx}`} className="relative rounded-lg overflow-hidden border border-white/10 bg-black h-28 group">
                  {mediaType === 'video' ? (
                    <video src={url} controls className="w-full h-full object-cover" />
                  ) : (
                    <img
                      src={url}
                      alt={`Upload ${idx + 1}`}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  )}
                  <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-black/75 text-[10px] font-mono text-white">
                    {idx + 1}
                  </span>
                  {mediaType === 'image' && mediaUrls.length > 1 && (
                    <div className="absolute bottom-1.5 left-1.5 flex items-center gap-1">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => handleMoveMedia(idx, -1)}
                        className="p-1 rounded bg-black/75 text-white disabled:opacity-30 hover:bg-[#dc2626]"
                        title="Move left"
                      >
                        <ArrowLeft className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === mediaUrls.length - 1}
                        onClick={() => handleMoveMedia(idx, 1)}
                        className="p-1 rounded bg-black/75 text-white disabled:opacity-30 hover:bg-[#dc2626]"
                        title="Move right"
                      >
                        <ArrowRight className="w-3 h-3" />
                      </button>
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      const next = mediaUrls.filter((_, i) => i !== idx);
                      setMediaUrls(next);
                      if (next.length === 0) setMediaType('text');
                    }}
                    className="absolute top-1.5 right-1.5 p-1 rounded-full bg-black/75 text-white hover:bg-rose-600"
                    title="Remove photo"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <input
            type="text"
            value={vehicleTag}
            onChange={(e) => setVehicleTag(e.target.value)}
            placeholder="Vehicle (e.g. 2021 Supra GR / widebody)"
            className="px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/10 text-xs text-white focus:outline-none focus:border-[#3b82f6]"
          />
          <input
            type="text"
            value={postLocation}
            onChange={(e) => setPostLocation(e.target.value)}
            placeholder="Location (e.g. Los Angeles, CA)"
            className="px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/10 text-xs text-white focus:outline-none focus:border-[#3b82f6]"
          />
          <input
            type="text"
            value={taggedBrandsRaw}
            onChange={(e) => setTaggedBrandsRaw(e.target.value)}
            placeholder="Tag brands (e.g. Brembo, PPG, HKS)"
            className="px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/10 text-xs text-white focus:outline-none focus:border-[#3b82f6]"
          />
          <input
            type="text"
            value={taggedUsersRaw}
            onChange={(e) => setTaggedUsersRaw(e.target.value)}
            placeholder="Tag users (@handle1, @handle2)"
            className="px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/10 text-xs text-white focus:outline-none focus:border-[#3b82f6]"
          />
          <input
            type="text"
            value={hashtagsRaw}
            onChange={(e) => setHashtagsRaw(e.target.value)}
            placeholder="Hashtags (#paintjob #autobody)"
            className="sm:col-span-2 px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/10 text-xs text-white focus:outline-none focus:border-[#3b82f6]"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex items-center gap-2">
            <label className="px-3 py-1.5 rounded-lg bg-[#1a1d24] hover:bg-[#242834] border border-white/10 text-xs font-medium text-white cursor-pointer flex items-center gap-1.5">
              <ImagePlus className="w-4 h-4 text-[#3b82f6]" />
              {uploading ? 'Uploading...' : `Photos (${mediaUrls.length}/10)`}
              <input
                type="file"
                multiple
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => void handleUploadMedia(e)}
                disabled={!user || uploading || (mediaType === 'image' && mediaUrls.length >= 10)}
                className="hidden"
              />
            </label>
            <label className="px-3 py-1.5 rounded-lg bg-[#1a1d24] hover:bg-[#242834] border border-white/10 text-xs font-medium text-white cursor-pointer flex items-center gap-1.5">
              <Video className="w-4 h-4 text-[#f87171]" />
              Video
              <input
                type="file"
                accept="video/mp4,video/webm,video/quicktime"
                onChange={(e) => void handleUploadMedia(e)}
                disabled={!user || uploading}
                className="hidden"
              />
            </label>
          </div>
          <button
            type="submit"
            disabled={publishing || uploading}
            className="px-5 py-2 rounded-lg bg-[#dc2626] hover:bg-[#b91c1c] text-white text-xs sm:text-sm font-semibold transition-colors disabled:opacity-50"
          >
            {publishing ? 'Publishing...' : 'Publish Post'}
          </button>
        </div>
      </form>

      {/* Posts Stream */}
      {visiblePosts.length === 0 ? (
        <div className="bg-[#12141a] border border-white/10 rounded-xl p-10 text-center space-y-2">
          <p className="text-base font-semibold text-white">No posts in this feed yet</p>
          <p className="text-xs text-[#9ca3af]">
            {feedMode === 'following'
              ? 'Follow auto body shops, mechanics, and builders from Search to see their posts here.'
              : feedMode === 'saved'
                ? 'Bookmark builds and tutorials to find them later.'
                : 'Be the first member to post a build photo or shop update above.'}
          </p>
        </div>
      ) : (
        visiblePosts.map((post) => {
          const authorProf = profileMap.get(post.authorId);
          const isLiked = Boolean(likedIds[post.id]);
          const isSaved = savedPostIds.includes(post.id);
          const postComments = commentsByPost[post.id] || [];
          const topComments = postComments.filter((c) => !c.parentCommentId);
          const repliesFor = (parentId: string) =>
            postComments.filter((c) => c.parentCommentId === parentId);
          const activeSlide = Math.min(carouselIdx[post.id] ?? 0, Math.max(0, post.mediaUrls.length - 1));

          return (
            <article
              key={post.id}
              className="bg-[#12141a] border border-white/10 rounded-xl overflow-hidden"
            >
              {/* Post Header */}
              <div className="p-4 flex items-start justify-between gap-3">
                <button
                  type="button"
                  onClick={() => onOpenProfile(post.authorId)}
                  className="flex items-center gap-3 text-left group min-w-0"
                >
                  <div className="w-10 h-10 rounded-full bg-[#1f2430] overflow-hidden flex items-center justify-center text-xs font-bold text-white shrink-0">
                    {post.authorAvatar && isSafeMediaUrl(post.authorAvatar) ? (
                      <img
                        src={post.authorAvatar}
                        alt={post.authorName}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      post.authorName.slice(0, 2).toUpperCase()
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-sm font-semibold text-white group-hover:underline truncate">
                        {post.authorName}
                      </span>
                      {authorProf?.verifiedBadge && (
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#3b82f6]" />
                      )}
                      {post.isFeatured && (
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#d4af37]/20 text-[#f3d478] inline-flex items-center gap-1">
                          <Sparkles className="w-2.5 h-2.5" /> Featured
                        </span>
                      )}
                      <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-white/5 text-[#9ca3af]">
                        {ACCOUNT_TYPE_LABELS[(post.authorAccountType as AccountType) || 'enthusiast'] || 'Member'}
                      </span>
                    </div>
                    <p className="text-xs text-[#6b7280] font-mono flex flex-wrap items-center gap-1.5">
                      <span>@{post.authorUsername}</span>
                      {post.vehicleTag && <span>· {post.vehicleTag}</span>}
                      {post.location && (
                        <span className="inline-flex items-center gap-0.5 text-[#9ca3af]">
                          · <MapPin className="w-3 h-3 text-[#dc2626]" /> {post.location}
                        </span>
                      )}
                    </p>
                  </div>
                </button>

                <div className="flex items-center gap-1.5 shrink-0">
                  {myProfile && post.authorId !== myProfile.uid && (
                    <>
                      <button
                        type="button"
                        onClick={() => onStartChat(post.authorId, post.authorName)}
                        className="p-1.5 rounded-lg text-[#9ca3af] hover:text-white hover:bg-white/5"
                        title="Message author"
                      >
                        <MessageSquare className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenReport('post', post.id, post.caption.slice(0, 50))}
                        className="p-1.5 rounded-lg text-[#9ca3af] hover:text-amber-300 hover:bg-white/5"
                        title="Report post"
                      >
                        <Flag className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleBlockAuthor(post.authorId, post.authorName)}
                        className="p-1.5 rounded-lg text-[#9ca3af] hover:text-rose-400 hover:bg-white/5"
                        title="Block user"
                      >
                        <ShieldBan className="w-4 h-4" />
                      </button>
                    </>
                  )}
                  {(myProfile?.uid === post.authorId || isOwner) && (
                    <button
                      type="button"
                      onClick={() => void deleteSocialPost(post.id).then(onRefreshPosts)}
                      className="p-1.5 rounded-lg text-rose-400 hover:bg-rose-500/15"
                      title="Delete post"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>

              {/* Caption & Tags */}
              <div className="px-4 pb-3 space-y-2">
                <p className="text-sm text-[#e5e7eb] leading-relaxed whitespace-pre-wrap">
                  {post.caption}
                </p>

                {(post.taggedBrands.length > 0 ||
                  post.taggedUsers.length > 0 ||
                  post.hashtags.length > 0) && (
                  <div className="flex flex-wrap gap-1.5 text-xs">
                    {post.taggedBrands.map((b) => (
                      <span
                        key={`br-${b}`}
                        className="px-2 py-0.5 rounded bg-[#1a1d24] border border-white/10 text-[#d1d5db]"
                      >
                        Brand: {b}
                      </span>
                    ))}
                    {post.taggedUsers.map((u) => (
                      <span
                        key={`us-${u}`}
                        className="px-2 py-0.5 rounded bg-[#3b82f6]/15 text-[#93c5fd] font-mono"
                      >
                        @{u}
                      </span>
                    ))}
                    {post.hashtags.map((h) => (
                      <button
                        key={`ht-${h}`}
                        type="button"
                        onClick={() => onClickHashtag?.(`#${h}`)}
                        className="text-[#f87171] hover:underline font-mono"
                      >
                        #{h}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Swipeable Carousel / Single Photo / Video */}
              {post.mediaUrls.length > 0 && (
                <div className="bg-black relative">
                  {post.mediaType === 'video' && isSafeMediaUrl(post.mediaUrls[0]) ? (
                    <video
                      src={post.mediaUrls[0]}
                      controls
                      className="w-full max-h-[480px] object-contain bg-black"
                    />
                  ) : post.mediaUrls.length === 1 && isSafeMediaUrl(post.mediaUrls[0]) ? (
                    <img
                      src={post.mediaUrls[0]}
                      alt="Post media"
                      referrerPolicy="no-referrer"
                      className="w-full max-h-[480px] object-cover"
                    />
                  ) : (
                    <div
                      className="relative select-none"
                      onTouchStart={(e) =>
                        setTouchStartX((prev) => ({ ...prev, [post.id]: e.touches[0].clientX }))
                      }
                      onTouchEnd={(e) => {
                        const startX = touchStartX[post.id];
                        if (startX === undefined) return;
                        const delta = e.changedTouches[0].clientX - startX;
                        if (Math.abs(delta) > 40) {
                          setCarouselIdx((prev) => {
                            const cur = prev[post.id] ?? 0;
                            const next =
                              delta < 0
                                ? Math.min(post.mediaUrls.length - 1, cur + 1)
                                : Math.max(0, cur - 1);
                            return { ...prev, [post.id]: next };
                          });
                        }
                      }}
                    >
                      {isSafeMediaUrl(post.mediaUrls[activeSlide]) && (
                        <img
                          src={post.mediaUrls[activeSlide]}
                          alt={`Slide ${activeSlide + 1}`}
                          referrerPolicy="no-referrer"
                          className="w-full h-[360px] sm:h-[440px] object-cover"
                        />
                      )}

                      <span className="absolute top-3 right-3 px-2.5 py-1 rounded-full bg-black/75 border border-white/15 text-[11px] font-mono text-white tabular-nums">
                        {activeSlide + 1} / {post.mediaUrls.length}
                      </span>

                      {activeSlide > 0 && (
                        <button
                          type="button"
                          onClick={() =>
                            setCarouselIdx((prev) => ({ ...prev, [post.id]: activeSlide - 1 }))
                          }
                          className="absolute left-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/70 hover:bg-black text-white flex items-center justify-center"
                          title="Previous photo"
                        >
                          <ChevronLeft className="w-5 h-5" />
                        </button>
                      )}
                      {activeSlide < post.mediaUrls.length - 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setCarouselIdx((prev) => ({ ...prev, [post.id]: activeSlide + 1 }))
                          }
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/70 hover:bg-black text-white flex items-center justify-center"
                          title="Next photo"
                        >
                          <ChevronRight className="w-5 h-5" />
                        </button>
                      )}

                      <div className="absolute bottom-3 inset-x-0 flex items-center justify-center gap-1.5">
                        {post.mediaUrls.map((_, idx) => (
                          <button
                            key={`${post.id}-dot-${idx}`}
                            type="button"
                            onClick={() => setCarouselIdx((prev) => ({ ...prev, [post.id]: idx }))}
                            className={`h-2 rounded-full transition-all ${
                              idx === activeSlide ? 'w-5 bg-[#dc2626]' : 'w-2 bg-white/50 hover:bg-white'
                            }`}
                            aria-label={`Photo ${idx + 1}`}
                          />
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Actions Bar */}
              <div className="px-4 py-3 border-t border-white/10 flex items-center justify-between text-xs text-[#9ca3af]">
                <div className="flex items-center gap-4">
                  <button
                    type="button"
                    onClick={() => void handleToggleLike(post)}
                    className={`flex items-center gap-1.5 font-medium transition-colors tabular-nums ${
                      isLiked ? 'text-[#f87171]' : 'hover:text-white'
                    }`}
                  >
                    <Heart className={`w-4 h-4 ${isLiked ? 'fill-current' : ''}`} />
                    {post.likesCount}
                  </button>

                  <button
                    type="button"
                    onClick={() => void handleToggleComments(post.id)}
                    className="flex items-center gap-1.5 font-medium hover:text-white tabular-nums"
                  >
                    <MessageCircle className="w-4 h-4" />
                    {post.commentsCount}
                  </button>

                  <button
                    type="button"
                    onClick={() => void handleSharePost(post)}
                    className="flex items-center gap-1.5 font-medium hover:text-white tabular-nums"
                  >
                    <Share2 className="w-4 h-4" />
                    {post.sharesCount}
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => void handleToggleSave(post.id)}
                  className={`flex items-center gap-1.5 font-medium ${
                    isSaved ? 'text-amber-400' : 'hover:text-white'
                  }`}
                >
                  <Bookmark className={`w-4 h-4 ${isSaved ? 'fill-current' : ''}`} />
                  {isSaved ? 'Saved' : 'Save'}
                </button>
              </div>

              {/* Threaded Comments Drawer */}
              {openCommentsPostId === post.id && (
                <div className="px-4 pb-4 pt-3 border-t border-white/10 bg-[#0d0f14] space-y-3">
                  {topComments.length === 0 ? (
                    <p className="text-xs text-[#6b7280]">No comments yet. Start the discussion.</p>
                  ) : (
                    <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
                      {topComments.map((cmt) => {
                        const childReplies = repliesFor(cmt.id);
                        return (
                          <div key={cmt.id} className="space-y-1.5">
                            <div className="p-2.5 rounded-lg bg-[#14171f] border border-white/5 text-xs">
                              <div className="flex items-center justify-between gap-2">
                                <button
                                  type="button"
                                  onClick={() => onOpenProfile(cmt.authorId)}
                                  className="font-semibold text-white hover:underline"
                                >
                                  {cmt.authorName}{' '}
                                  <span className="font-mono text-[#6b7280]">@{cmt.authorUsername}</span>
                                </button>
                                <div className="flex items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() => setReplyParentId(cmt.id)}
                                    className="text-[#3b82f6] hover:underline"
                                  >
                                    Reply
                                  </button>
                                  {(myProfile?.uid === cmt.authorId || isOwner) && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        void deleteComment('posts', post.id, cmt.id).then(async () => {
                                          const list = await fetchComments('posts', post.id);
                                          setCommentsByPost((prev) => ({ ...prev, [post.id]: list }));
                                        })
                                      }
                                      className="text-rose-400 hover:underline"
                                    >
                                      Delete
                                    </button>
                                  )}
                                </div>
                              </div>
                              <p className="text-[#d1d5db] mt-1">{cmt.text}</p>
                            </div>

                            {childReplies.map((rep) => (
                              <div
                                key={rep.id}
                                className="ml-6 p-2 rounded-lg bg-[#171b24] border border-white/5 text-xs"
                              >
                                <div className="flex items-center justify-between">
                                  <span className="font-semibold text-white">
                                    {rep.authorName}{' '}
                                    <span className="font-mono text-[#6b7280]">@{rep.authorUsername}</span>
                                  </span>
                                  {(myProfile?.uid === rep.authorId || isOwner) && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        void deleteComment('posts', post.id, rep.id).then(async () => {
                                          const list = await fetchComments('posts', post.id);
                                          setCommentsByPost((prev) => ({ ...prev, [post.id]: list }));
                                        })
                                      }
                                      className="text-rose-400"
                                    >
                                      Delete
                                    </button>
                                  )}
                                </div>
                                <p className="text-[#d1d5db] mt-0.5">{rep.text}</p>
                              </div>
                            ))}
                          </div>
                        );
                      })}
                    </div>
                  )}

                  <form onSubmit={(e) => void handleSendComment(post, e)} className="space-y-1.5">
                    {replyParentId && (
                      <div className="flex items-center justify-between text-[11px] text-[#93c5fd]">
                        <span>Replying to comment</span>
                        <button type="button" onClick={() => setReplyParentId('')} className="underline">
                          Cancel reply
                        </button>
                      </div>
                    )}
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={commentText}
                        onChange={(e) => setCommentText(e.target.value)}
                        placeholder={replyParentId ? 'Write a reply...' : 'Add a comment...'}
                        className="flex-1 px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-xs text-white focus:outline-none focus:border-[#dc2626]"
                      />
                      <button
                        type="submit"
                        className="px-3.5 py-2 rounded-lg bg-[#dc2626] hover:bg-[#b91c1c] text-white"
                      >
                        <Send className="w-4 h-4" />
                      </button>
                    </div>
                  </form>
                </div>
              )}
            </article>
          );
        })
      )}
    </div>
  );
}
