import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import type { User } from 'firebase/auth';
import {
  ChevronLeft,
  ChevronRight,
  Eye,
  Heart,
  Plus,
  Send,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  createStory,
  deleteStory,
  fetchStoryReactions,
  fetchStoryViews,
  getDirectThreadId,
  isSafeMediaUrl,
  reactToStory,
  recordStoryView,
  sendThreadMessage,
  uploadMediaFile,
} from '../lib/platformFirebase';
import type {
  PublicProfile,
  StoryItem,
  StoryReaction,
  StoryView,
} from '../types/platform';

interface StoriesBarProps {
  user: User | null;
  myProfile: PublicProfile | null;
  isOwner: boolean;
  stories: StoryItem[];
  onRefreshStories: () => Promise<void>;
  onOpenProfile: (uid: string) => void;
  onReplyOpenedChat: (peerUid: string, peerName: string) => void;
  onRequireAuth: () => void;
}

const STORY_REACTIONS = ['🔥', '❤️', '🏁', '🔧', '👏'];

export function StoriesBar({
  user,
  myProfile,
  isOwner,
  stories,
  onRefreshStories,
  onOpenProfile,
  onReplyOpenedChat,
  onRequireAuth,
}: StoriesBarProps) {
  const [composerOpen, setComposerOpen] = useState(false);
  const [mediaUrl, setMediaUrl] = useState('');
  const [mediaType, setMediaType] = useState<'image' | 'video'>('image');
  const [caption, setCaption] = useState('');
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const [views, setViews] = useState<StoryView[]>([]);
  const [reactions, setReactions] = useState<StoryReaction[]>([]);
  const [showViewersModal, setShowViewersModal] = useState(false);
  const [replyText, setReplyText] = useState('');
  const [replyFeedback, setReplyFeedback] = useState<string | null>(null);

  const activeStory = activeIndex !== null ? stories[activeIndex] || null : null;

  useEffect(() => {
    if (!activeStory) return;
    let cancelled = false;
    const load = async () => {
      if (myProfile && activeStory.authorId !== myProfile.uid) {
        await recordStoryView(activeStory.id, myProfile);
      }
      if (myProfile && (activeStory.authorId === myProfile.uid || isOwner)) {
        const [v, r] = await Promise.all([
          fetchStoryViews(activeStory.id),
          fetchStoryReactions(activeStory.id),
        ]);
        if (!cancelled) {
          setViews(v);
          setReactions(r);
        }
      } else if (!cancelled) {
        setViews([]);
        setReactions([]);
      }
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, [activeStory, myProfile, isOwner]);

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;
    setUploading(true);
    setErrorMsg(null);
    try {
      const uploaded = await uploadMediaFile(file, user);
      setMediaUrl(uploaded.url);
      setMediaType(uploaded.mediaType);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Story media upload failed.');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleCreateStory = async (e: FormEvent) => {
    e.preventDefault();
    if (!myProfile) {
      onRequireAuth();
      return;
    }
    if (!isSafeMediaUrl(mediaUrl)) {
      setErrorMsg('Upload a photo or short video first.');
      return;
    }
    setSubmitting(true);
    setErrorMsg(null);
    try {
      await createStory({
        author: myProfile,
        mediaUrl,
        mediaType,
        caption,
      });
      setMediaUrl('');
      setCaption('');
      setComposerOpen(false);
      await onRefreshStories();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not publish story.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleReact = async (emoji: string) => {
    if (!activeStory) return;
    if (!myProfile) {
      onRequireAuth();
      return;
    }
    await reactToStory({ story: activeStory, actor: myProfile, reaction: emoji });
    setReplyFeedback(`Reacted ${emoji}`);
    setTimeout(() => setReplyFeedback(null), 1600);
  };

  const handlePrivateReply = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeStory || !replyText.trim()) return;
    if (!myProfile) {
      onRequireAuth();
      return;
    }
    const threadId = getDirectThreadId(myProfile.uid, activeStory.authorId);
    await sendThreadMessage({
      sender: myProfile,
      threadId,
      participantIds: [myProfile.uid, activeStory.authorId],
      participantNames: {
        [myProfile.uid]: myProfile.displayName,
        [activeStory.authorId]: activeStory.authorName,
      },
      isGroup: false,
      groupName: '',
      existingReadBy: {},
      threadExists: false,
      text: `Replied to your 24h story: "${replyText.trim()}"`,
    });
    setReplyText('');
    setReplyFeedback('Private reply sent to Messenger');
    setTimeout(() => {
      setReplyFeedback(null);
      setActiveIndex(null);
      onReplyOpenedChat(activeStory.authorId, activeStory.authorName);
    }, 800);
  };

  const handleDeleteActive = async () => {
    if (!activeStory) return;
    await deleteStory(activeStory.id);
    setActiveIndex(null);
    await onRefreshStories();
  };

  return (
    <div className="bg-[#12141a] border border-white/10 rounded-xl p-4">
      <div className="flex items-center justify-between mb-3">
        <span className="text-xs font-mono uppercase tracking-wider text-[#9ca3af]">
          24-Hour Garage Stories
        </span>
        <span className="text-[11px] text-[#6b7280] tabular-nums">{stories.length} active</span>
      </div>

      <div className="flex items-center gap-3.5 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => {
            if (!myProfile) {
              onRequireAuth();
              return;
            }
            setComposerOpen(true);
          }}
          className="shrink-0 flex flex-col items-center gap-1.5 group"
        >
          <div className="w-16 h-16 rounded-full bg-[#1a1d24] border-2 border-dashed border-[#dc2626]/70 flex items-center justify-center text-[#f87171] group-hover:bg-[#dc2626]/15 transition-colors">
            <Plus className="w-6 h-6" />
          </div>
          <span className="text-xs text-[#d1d5db] font-medium">Add Story</span>
        </button>

        {stories.map((story, idx) => (
          <button
            key={story.id}
            type="button"
            onClick={() => {
              setActiveIndex(idx);
              setShowViewersModal(false);
            }}
            className="shrink-0 flex flex-col items-center gap-1.5 w-16 group"
          >
            <div className="p-[2px] rounded-full bg-gradient-to-tr from-[#dc2626] via-amber-500 to-[#3b82f6]">
              <div className="w-[58px] h-[58px] rounded-full overflow-hidden bg-[#0a0b0e] border-2 border-[#12141a]">
                {story.mediaType === 'image' && isSafeMediaUrl(story.mediaUrl) ? (
                  <img
                    src={story.mediaUrl}
                    alt={story.authorName}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center bg-[#1a1d24] text-xs font-bold text-white">
                    {story.authorName.slice(0, 2).toUpperCase()}
                  </div>
                )}
              </div>
            </div>
            <span className="text-xs text-[#d1d5db] truncate w-full text-center">
              {story.authorUsername}
            </span>
          </button>
        ))}

        {stories.length === 0 && (
          <p className="text-xs text-[#6b7280] pl-2">
            No active stories yet. Share a booth snapshot or build clip — stories auto-expire after 24 hours.
          </p>
        )}
      </div>

      {/* Add Story Modal */}
      {composerOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <form
            onSubmit={(e) => void handleCreateStory(e)}
            className="w-full max-w-md bg-[#12141a] border border-white/10 rounded-xl p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-white">Share 24-Hour Story</h3>
              <button
                type="button"
                onClick={() => setComposerOpen(false)}
                className="p-1.5 text-[#9ca3af] hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {errorMsg && (
              <div className="p-2.5 rounded-lg bg-rose-500/10 border border-rose-500/30 text-xs text-rose-200">
                {errorMsg}
              </div>
            )}

            <label className="block border border-dashed border-white/20 rounded-xl p-6 text-center cursor-pointer hover:border-[#dc2626] transition-colors bg-[#0a0b0e]">
              <Upload className="w-6 h-6 mx-auto text-[#9ca3af] mb-2" />
              <p className="text-sm font-medium text-white">
                {uploading ? 'Uploading media...' : 'Upload Photo or Short Video (max 25MB)'}
              </p>
              <p className="text-xs text-[#6b7280] mt-1">JPG, PNG, WebP, MP4, WebM</p>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,video/mp4,video/webm,video/quicktime"
                onChange={(e) => void handleFileChange(e)}
                className="hidden"
              />
            </label>

            {mediaUrl && isSafeMediaUrl(mediaUrl) && (
              <div className="rounded-lg overflow-hidden border border-white/10 bg-black max-h-56 flex items-center justify-center">
                {mediaType === 'video' ? (
                  <video src={mediaUrl} controls className="max-h-56 w-full object-contain" />
                ) : (
                  <img src={mediaUrl} alt="Story preview" className="max-h-56 w-full object-contain" />
                )}
              </div>
            )}

            <div>
              <label className="block text-xs text-[#9ca3af] mb-1">Caption (optional)</label>
              <input
                type="text"
                maxLength={180}
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                placeholder="Wet sanding clearcoat on the GT-R..."
                className="w-full px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-sm text-white focus:outline-none focus:border-[#dc2626]"
              />
            </div>

            <button
              type="submit"
              disabled={submitting || uploading || !mediaUrl}
              className="w-full py-2.5 bg-[#dc2626] hover:bg-[#b91c1c] text-white text-sm font-semibold rounded-lg disabled:opacity-50"
            >
              {submitting ? 'Publishing...' : 'Publish 24h Story'}
            </button>
          </form>
        </div>
      )}

      {/* Fullscreen Story Viewer */}
      {activeStory && (
        <div className="fixed inset-0 z-50 bg-black/95 flex items-center justify-center p-4">
          <div className="relative w-full max-w-md h-[84vh] bg-[#0e1015] border border-white/15 rounded-2xl overflow-hidden flex flex-col">
            {/* Header */}
            <div className="p-4 flex items-center justify-between bg-gradient-to-b from-black/80 to-transparent z-10">
              <button
                type="button"
                onClick={() => {
                  setActiveIndex(null);
                  onOpenProfile(activeStory.authorId);
                }}
                className="flex items-center gap-2.5 text-left"
              >
                <div className="w-9 h-9 rounded-full bg-[#1f2430] overflow-hidden flex items-center justify-center text-xs font-bold text-white">
                  {activeStory.authorAvatar && isSafeMediaUrl(activeStory.authorAvatar) ? (
                    <img
                      src={activeStory.authorAvatar}
                      alt={activeStory.authorName}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    activeStory.authorName.slice(0, 2).toUpperCase()
                  )}
                </div>
                <div>
                  <p className="text-sm font-semibold text-white">{activeStory.authorName}</p>
                  <p className="text-[11px] text-[#9ca3af] font-mono">@{activeStory.authorUsername}</p>
                </div>
              </button>

              <div className="flex items-center gap-2">
                {(myProfile?.uid === activeStory.authorId || isOwner) && (
                  <>
                    <button
                      type="button"
                      onClick={() => setShowViewersModal((prev) => !prev)}
                      className="px-2.5 py-1 rounded-md bg-white/10 hover:bg-white/20 text-xs text-white flex items-center gap-1.5 tabular-nums"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      {Math.max(activeStory.viewsCount, views.length)}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteActive()}
                      className="p-1.5 rounded-md bg-rose-500/20 text-rose-300 hover:bg-rose-500/30"
                      title="Delete story"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => setActiveIndex(null)}
                  className="p-1.5 rounded-md bg-white/10 text-white hover:bg-white/20"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Media Canvas */}
            <div className="flex-1 relative flex items-center justify-center bg-black overflow-hidden">
              {activeStory.mediaType === 'video' && isSafeMediaUrl(activeStory.mediaUrl) ? (
                <video
                  src={activeStory.mediaUrl}
                  controls
                  autoPlay
                  className="w-full h-full object-contain"
                />
              ) : isSafeMediaUrl(activeStory.mediaUrl) ? (
                <img
                  src={activeStory.mediaUrl}
                  alt={activeStory.caption || activeStory.authorName}
                  className="w-full h-full object-contain"
                />
              ) : null}

              {activeIndex !== null && activeIndex > 0 && (
                <button
                  type="button"
                  onClick={() => setActiveIndex(activeIndex - 1)}
                  className="absolute left-2 top-1/2 -translate-y-1/2 p-2 rounded-full bg-black/60 text-white hover:bg-black/80"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
              )}
              {activeIndex !== null && activeIndex < stories.length - 1 && (
                <button
                  type="button"
                  onClick={() => setActiveIndex(activeIndex + 1)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-2 rounded-full bg-black/60 text-white hover:bg-black/80"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              )}

              {showViewersModal && (
                <div className="absolute inset-0 bg-[#0d0f14]/95 p-5 overflow-y-auto z-20 space-y-4">
                  <div className="flex items-center justify-between border-b border-white/10 pb-2">
                    <h4 className="text-sm font-bold text-white">Story Viewers &amp; Reactions</h4>
                    <button
                      type="button"
                      onClick={() => setShowViewersModal(false)}
                      className="text-xs text-[#9ca3af] hover:text-white"
                    >
                      Close
                    </button>
                  </div>
                  <div className="space-y-2">
                    {views.length === 0 ? (
                      <p className="text-xs text-[#6b7280]">No recorded views yet.</p>
                    ) : (
                      views.map((v) => {
                        const react = reactions.find((r) => r.uid === v.uid);
                        return (
                          <div
                            key={v.uid}
                            className="flex items-center justify-between py-2 border-b border-white/5 text-xs"
                          >
                            <div>
                              <p className="text-white font-medium">{v.displayName}</p>
                              <p className="text-[#6b7280] font-mono">@{v.username}</p>
                            </div>
                            {react && <span className="text-base">{react.reaction}</span>}
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Footer Caption, Reactions & Private Reply */}
            <div className="p-4 bg-[#12141a] border-t border-white/10 space-y-3">
              {activeStory.caption && (
                <p className="text-sm text-white leading-snug">{activeStory.caption}</p>
              )}

              {replyFeedback && (
                <p className="text-xs text-emerald-400 font-medium">{replyFeedback}</p>
              )}

              {myProfile?.uid !== activeStory.authorId && (
                <>
                  <div className="flex items-center gap-2">
                    {STORY_REACTIONS.map((emoji) => (
                      <button
                        key={emoji}
                        type="button"
                        onClick={() => void handleReact(emoji)}
                        className="px-2.5 py-1 rounded-full bg-[#1a1d24] hover:bg-[#252a36] text-sm transition-colors"
                      >
                        {emoji}
                      </button>
                    ))}
                    <span className="ml-auto text-xs text-[#6b7280] flex items-center gap-1">
                      <Heart className="w-3.5 h-3.5" /> Quick react
                    </span>
                  </div>

                  <form onSubmit={(e) => void handlePrivateReply(e)} className="flex gap-2">
                    <input
                      type="text"
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                      placeholder={`Reply privately to ${activeStory.authorName}...`}
                      className="flex-1 px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-xs text-white focus:outline-none focus:border-[#dc2626]"
                    />
                    <button
                      type="submit"
                      className="px-3 py-2 rounded-lg bg-[#dc2626] hover:bg-[#b91c1c] text-white"
                      title="Send private reply"
                    >
                      <Send className="w-4 h-4" />
                    </button>
                  </form>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
