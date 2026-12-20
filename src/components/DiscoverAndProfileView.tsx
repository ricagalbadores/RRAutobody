import { useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import type { User } from 'firebase/auth';
import {
  Camera,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Edit3,
  Film,
  Flag,
  Lock,
  MapPin,
  MessageSquare,
  Phone,
  Plus,
  ShieldBan,
  ShoppingBag,
  Sparkles,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { AccountUploadModal, type AccountUploadMode } from './AccountUploadModal';
import {
  blockUser,
  DEFAULT_COVER_BANNER,
  DEFAULT_PLATFORM_CONFIG,
  deleteReel,
  deleteSocialPost,
  deleteStorefrontItem,
  fetchProfileFollowers,
  isSafeMediaUrl,
  ownerUpdateAnyUserProfile,
  toggleFollowUser,
  unblockUser,
  updateMyProfile,
  uploadMediaFile,
} from '../lib/platformFirebase';
import type {
  AutomotiveClub,
  FollowEdge,
  MarketplaceListing,
  NavTab,
  PlatformCommerceConfig,
  PublicProfile,
  ReelItem,
  ServiceDirectoryProfile,
  SocialPost,
  StorefrontItem,
  UserPrivateAccount,
  UserStorefront,
} from '../types/platform';
import { ACCOUNT_TYPE_LABELS, USER_EXTRA_ROLES, type AccountType } from '../types/platform';

interface ProfileViewProps {
  user: User | null;
  profile: PublicProfile | null;
  myProfile: PublicProfile | null;
  myPrivateAccount: UserPrivateAccount | null;
  isOwner?: boolean;
  platformConfig?: PlatformCommerceConfig;
  profiles: PublicProfile[];
  posts: SocialPost[];
  reels: ReelItem[];
  listings: MarketplaceListing[];
  followingIds: string[];
  blockedUids: string[];
  userStorefront?: UserStorefront | null;
  storefrontItems?: StorefrontItem[];
  serviceProfile?: ServiceDirectoryProfile | null;
  clubs?: AutomotiveClub[];
  initialSubTab?: 'posts' | 'listings' | 'reels' | 'portfolio' | 'services' | 'clubs' | 'settings' | 'privacy';
  initialOpenEdit?: boolean;
  initialFollowModal?: 'followers' | 'following' | null;
  onRefreshProfiles: () => Promise<void>;
  onRefreshSocialMeta: () => Promise<void>;
  onRefreshAll?: () => Promise<void>;
  onOpenProfile: (uid: string) => void;
  onOpenStorefront?: (uid: string) => void;
  onNavigateTab?: (tab: NavTab) => void;
  onStartChat: (uid: string, name: string) => void;
  onOpenListing: (listing: MarketplaceListing) => void;
  onOpenReport: (targetType: 'user', targetId: string, label: string) => void;
  onRequireAuth: () => void;
}

function toTimestampMs(ts: unknown): number {
  if (!ts) return 0;
  if (typeof ts === 'number') return ts;
  if (typeof ts === 'object' && ts !== null && 'toMillis' in ts) {
    const fn = (ts as { toMillis?: () => number }).toMillis;
    if (typeof fn === 'function') return fn.call(ts);
  }
  return 0;
}

export function ProfileView({
  user,
  profile,
  myProfile,
  myPrivateAccount,
  isOwner = false,
  platformConfig = DEFAULT_PLATFORM_CONFIG,
  profiles,
  posts,
  reels,
  listings,
  followingIds,
  blockedUids,
  userStorefront,
  storefrontItems = [],
  serviceProfile,
  clubs = [],
  initialSubTab = 'portfolio',
  initialOpenEdit = false,
  initialFollowModal = null,
  onRefreshProfiles,
  onRefreshSocialMeta,
  onRefreshAll,
  onOpenProfile,
  onOpenStorefront,
  onNavigateTab,
  onStartChat,
  onOpenListing,
  onOpenReport,
  onRequireAuth,
}: ProfileViewProps) {
  const [editing, setEditing] = useState(initialOpenEdit);
  const [followersModal, setFollowersModal] = useState<'followers' | 'following' | null>(initialFollowModal);
  const [followersList, setFollowersList] = useState<FollowEdge[]>([]);
  const [subTab, setSubTab] = useState<
    'posts' | 'listings' | 'reels' | 'portfolio' | 'services' | 'clubs' | 'settings' | 'privacy'
  >(initialSubTab);
  const [addModalMode, setAddModalMode] = useState<AccountUploadMode | null>(null);
  const [postCarouselIdx, setPostCarouselIdx] = useState<Record<string, number>>({});

  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [accountType, setAccountType] = useState<AccountType>('enthusiast');
  const [roles, setRoles] = useState<string[]>([]);
  const [locationText, setLocationText] = useState('');
  const [storefrontEnabled, setStorefrontEnabled] = useState(false);
  const [bio, setBio] = useState('');
  const [interestsRaw, setInterestsRaw] = useState('');
  const [isPrivate, setIsPrivate] = useState(false);
  const [avatarUrl, setAvatarUrl] = useState('');
  const [coverUrl, setCoverUrl] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [businessLocation, setBusinessLocation] = useState('');
  const [businessPhone, setBusinessPhone] = useState('');
  const [businessHours, setBusinessHours] = useState('');
  const [servicesRaw, setServicesRaw] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);

  const isOwn = Boolean(profile && myProfile && profile.uid === myProfile.uid);

  useEffect(() => {
    setSubTab(initialSubTab);
  }, [initialSubTab]);

  useEffect(() => {
    setEditing(initialOpenEdit);
  }, [initialOpenEdit]);

  useEffect(() => {
    setFollowersModal(initialFollowModal);
    if (initialFollowModal === 'followers' && profile) {
      void fetchProfileFollowers(profile.uid).then(setFollowersList);
    }
  }, [initialFollowModal, profile]);

  useEffect(() => {
    if (!profile) return;
    setDisplayName(profile.displayName);
    setUsername(profile.username);
    setAccountType(profile.accountType);
    setRoles(profile.roles || []);
    setLocationText(profile.location || profile.businessLocation || '');
    setStorefrontEnabled(Boolean(profile.storefrontEnabled));
    setBio(profile.bio);
    setInterestsRaw(profile.interests.join(', '));
    setIsPrivate(profile.isPrivate);
    setAvatarUrl(profile.avatarUrl);
    setCoverUrl(profile.coverUrl || DEFAULT_COVER_BANNER);
    setBusinessName(profile.businessName);
    setBusinessLocation(profile.businessLocation);
    setBusinessPhone(profile.businessPhone);
    setBusinessHours(profile.businessHours);
    setServicesRaw(profile.servicesOffered.join(', '));
  }, [profile]);

  if (!profile) {
    return (
      <div className="bg-[#12141a] border border-white/10 rounded-xl p-10 text-center space-y-3">
        <p className="text-base font-semibold text-white">Sign in to view or customize your profile</p>
        <button
          type="button"
          onClick={onRequireAuth}
          className="px-5 py-2.5 rounded-lg bg-[#dc2626] text-white text-sm font-semibold"
        >
          Sign In / Create Account
        </button>
      </div>
    );
  }

  const isFollowing = followingIds.includes(profile.uid);
  const isBlocked = blockedUids.includes(profile.uid);
  const canViewContent = !profile.isPrivate || isOwn || isFollowing || isOwner;
  const canEditProfile = isOwn || isOwner;

  const userPosts = useMemo(
    () => posts.filter((p) => p.authorId === profile.uid),
    [posts, profile.uid],
  );
  const userListings = useMemo(
    () => listings.filter((l) => l.sellerId === profile.uid),
    [listings, profile.uid],
  );
  const userReels = useMemo(
    () => reels.filter((r) => r.authorId === profile.uid),
    [reels, profile.uid],
  );
  const userPortfolio = useMemo(
    () => storefrontItems.filter((s) => s.ownerId === profile.uid),
    [storefrontItems, profile.uid],
  );
  const userClubs = useMemo(
    () => clubs.filter((c) => c.presidentId === profile.uid),
    [clubs, profile.uid],
  );

  // Combined Posts feed (includes BOTH picture/video Posts AND Reels)
  const combinedPostsAndReels = useMemo(() => {
    const postEntries = userPosts.map((post) => ({
      kind: 'post' as const,
      id: `post_${post.id}`,
      createdAtMs: toTimestampMs(post.createdAt),
      post,
    }));
    const reelEntries = userReels.map((reel) => ({
      kind: 'reel' as const,
      id: `reel_${reel.id}`,
      createdAtMs: toTimestampMs(reel.createdAt),
      reel,
    }));
    return [...postEntries, ...reelEntries].sort((a, b) => b.createdAtMs - a.createdAtMs);
  }, [userPosts, userReels]);

  const openAddModal = (mode: AccountUploadMode) => {
    if (!user || !myProfile) {
      onRequireAuth();
      return;
    }
    setAddModalMode(mode);
  };

  const refreshProfileViewData = async () => {
    if (onRefreshAll) {
      await onRefreshAll();
    } else {
      await onRefreshProfiles();
    }
  };

  const handleOpenFollowList = async (mode: 'followers' | 'following') => {
    setFollowersModal(mode);
    if (mode === 'followers') {
      setFollowersList(await fetchProfileFollowers(profile.uid));
    }
  };

  const handleImageUpload = async (field: 'avatar' | 'cover', e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;
    setSaving(true);
    try {
      const res = await uploadMediaFile(file, user);
      if (field === 'avatar') setAvatarUrl(res.url);
      else setCoverUrl(res.url);
    } finally {
      setSaving(false);
      e.target.value = '';
    }
  };

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    if (!user || !profile) return;
    setSaving(true);
    setSaveMessage(null);
    try {
      const parsedInterests = interestsRaw
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const parsedServices = servicesRaw
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      if (isOwn) {
        await updateMyProfile(
          user,
          {
            displayName,
            username,
            accountType,
            roles,
            location: locationText,
            storefrontEnabled,
            bio,
            interests: parsedInterests,
            isPrivate,
            avatarUrl,
            coverUrl,
            businessName,
            businessLocation: businessLocation || locationText,
            businessPhone,
            businessHours,
            servicesOffered: parsedServices,
          },
          {
            phone: businessPhone,
            location: locationText || businessLocation,
          },
        );
      } else if (isOwner) {
        await ownerUpdateAnyUserProfile(profile.uid, {
          displayName,
          accountType,
          roles,
          location: locationText,
          storefrontEnabled,
          bio,
          interests: parsedInterests,
          isPrivate,
          avatarUrl,
          coverUrl,
          businessName,
          businessLocation: businessLocation || locationText,
          businessPhone,
          businessHours,
          servicesOffered: parsedServices,
        });
      }
      setEditing(false);
      setSaveMessage(isOwn ? 'Profile updated.' : 'User profile & media updated by Owner Admin.');
      await onRefreshProfiles();
    } catch (err) {
      setSaveMessage(err instanceof Error ? err.message : 'Unable to save profile.');
    } finally {
      setSaving(false);
    }
  };

  const followingProfiles = profiles.filter((p) => followingIds.includes(p.uid));

  const toggleRoleOption = (roleLabel: string) => {
    setRoles((prev) =>
      prev.includes(roleLabel) ? prev.filter((r) => r !== roleLabel) : [...prev, roleLabel],
    );
  };

  return (
    <div className="space-y-5">
      {/* Cover & Identity Card */}
      <div className="bg-[#12141a] border border-white/10 rounded-xl overflow-hidden">
        <div className="relative h-44 sm:h-56 bg-[#0a0b0e]">
          {isSafeMediaUrl(profile.coverUrl || DEFAULT_COVER_BANNER) && (
            <img
              src={profile.coverUrl || DEFAULT_COVER_BANNER}
              alt={`${profile.displayName} cover`}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover opacity-85"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-[#12141a] via-transparent to-transparent" />
        </div>

        <div className="px-5 pb-5 -mt-12 relative z-10 space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="flex items-end gap-4">
              <div className="w-24 h-24 rounded-full border-4 border-[#12141a] bg-[#1f2430] overflow-hidden flex items-center justify-center text-2xl font-bold text-white shrink-0">
                {profile.avatarUrl && isSafeMediaUrl(profile.avatarUrl) ? (
                  <img
                    src={profile.avatarUrl}
                    alt={profile.displayName}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  profile.displayName.slice(0, 2).toUpperCase()
                )}
              </div>
              <div className="pb-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-xl font-bold text-white">
                    {profile.businessName || profile.displayName}
                  </h2>
                  {profile.verifiedBadge && <CheckCircle2 className="w-4 h-4 text-[#3b82f6]" />}
                  {profile.isFeatured && (
                    <span className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 text-[11px] font-medium flex items-center gap-1">
                      <Sparkles className="w-3 h-3" /> Featured
                    </span>
                  )}
                  {profile.isPrivate && (
                    <span className="px-2 py-0.5 rounded bg-white/10 text-[#d1d5db] text-[11px] flex items-center gap-1">
                      <Lock className="w-3 h-3" /> Private
                    </span>
                  )}
                </div>
                <p className="text-xs text-[#9ca3af] font-mono">
                  @{profile.username} · {ACCOUNT_TYPE_LABELS[profile.accountType]}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {onOpenStorefront && (
                <button
                  type="button"
                  onClick={() => onOpenStorefront(profile.uid)}
                  className="px-3.5 py-2 rounded-lg bg-[#d4af37]/15 hover:bg-[#d4af37]/25 border border-[#d4af37]/40 text-[#f3d478] text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
                >
                  <ShoppingBag className="w-3.5 h-3.5" />
                  {userStorefront
                    ? 'Visit Storefront'
                    : isOwner
                      ? 'Create Storefront (Admin)'
                      : 'View Portfolio'}
                </button>
              )}

              {canEditProfile && (
                <button
                  type="button"
                  onClick={() => setEditing((v) => !v)}
                  className="px-4 py-2 rounded-lg bg-[#1a1d24] hover:bg-[#252a36] border border-white/15 text-xs font-semibold text-white flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  {editing ? 'Close Editor' : isOwn ? 'Edit Profile' : 'Edit Profile (Admin)'}
                </button>
              )}
              {!isOwn && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      if (!myProfile) {
                        onRequireAuth();
                        return;
                      }
                      void toggleFollowUser({
                        myProfile,
                        targetProfile: profile,
                        currentlyFollowing: isFollowing,
                      }).then(onRefreshSocialMeta);
                    }}
                    className={`px-4 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap ${
                      isFollowing
                        ? 'bg-[#1a1d24] border border-white/15 text-white'
                        : 'bg-[#dc2626] hover:bg-[#b91c1c] text-white'
                    }`}
                  >
                    {isFollowing ? <UserCheck className="w-3.5 h-3.5" /> : <UserPlus className="w-3.5 h-3.5" />}
                    {isFollowing ? 'Following' : 'Follow'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (!myProfile) {
                        onRequireAuth();
                        return;
                      }
                      onStartChat(profile.uid, profile.businessName || profile.displayName);
                    }}
                    className="px-3.5 py-2 rounded-lg bg-[#1a1d24] hover:bg-[#252a36] border border-white/15 text-xs font-semibold text-white flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <MessageSquare className="w-3.5 h-3.5" /> Message
                  </button>
                  {myProfile && (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          void (isBlocked
                            ? unblockUser(myProfile.uid, profile.uid)
                            : blockUser(myProfile.uid, profile.uid)
                          ).then(onRefreshSocialMeta)
                        }
                        className="p-2 rounded-lg bg-[#1a1d24] border border-white/10 text-[#9ca3af] hover:text-rose-400"
                        title={isBlocked ? 'Unblock user' : 'Block user'}
                      >
                        <ShieldBan className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenReport('user', profile.uid, profile.displayName)}
                        className="p-2 rounded-lg bg-[#1a1d24] border border-white/10 text-[#9ca3af] hover:text-amber-300"
                        title="Report user"
                      >
                        <Flag className="w-4 h-4" />
                      </button>
                    </>
                  )}
                </>
              )}
            </div>
          </div>

          {saveMessage && (
            <div className="p-2.5 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-200">
              {saveMessage}
            </div>
          )}

          {/* Bio underneath name (#17) */}
          {profile.bio && <p className="text-sm text-[#d1d5db] leading-relaxed">{profile.bio}</p>}

          {/* Roles + Optional Location + Business Details */}
          {(profile.roles && profile.roles.length > 0) && (
            <div className="flex flex-wrap gap-1.5">
              {profile.roles.map((r) => (
                <span
                  key={r}
                  className="px-2.5 py-0.5 rounded bg-[#dc2626]/15 border border-[#dc2626]/30 text-[11px] font-medium text-[#fca5a5]"
                >
                  {r}
                </span>
              ))}
            </div>
          )}

          {(profile.location || profile.businessLocation || profile.businessPhone || profile.businessHours) && (
            <div className="flex flex-wrap gap-4 text-xs text-[#9ca3af] pt-1">
              {(profile.location || profile.businessLocation) && (
                <span className="flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-[#dc2626]" />
                  {profile.location || profile.businessLocation}
                </span>
              )}
              {profile.businessPhone && (
                <span className="flex items-center gap-1.5 font-mono">
                  <Phone className="w-3.5 h-3.5 text-[#3b82f6]" />
                  {profile.businessPhone}
                </span>
              )}
              {profile.businessHours && (
                <span className="flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-emerald-400" />
                  {profile.businessHours}
                </span>
              )}
            </div>
          )}

          {profile.servicesOffered.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {profile.servicesOffered.map((svc) => (
                <span
                  key={svc}
                  className="px-2.5 py-1 rounded-md bg-[#1a1d24] border border-white/10 text-xs text-white"
                >
                  {svc}
                </span>
              ))}
            </div>
          )}

          {profile.interests.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {profile.interests.map((int) => (
                <span key={int} className="text-xs font-mono text-[#93c5fd]">
                  #{int.replace(/\s+/g, '')}
                </span>
              ))}
            </div>
          )}

          {/* Followers / Following Stats */}
          <div className="flex flex-wrap items-center gap-6 pt-2 border-t border-white/10 text-xs">
            <button
              type="button"
              onClick={() => void handleOpenFollowList('followers')}
              className="hover:underline text-[#d1d5db] tabular-nums"
            >
              <strong className="text-white text-sm">{profile.followersCount}</strong> Followers
            </button>
            <button
              type="button"
              onClick={() => void handleOpenFollowList('following')}
              className="hover:underline text-[#d1d5db] tabular-nums"
            >
              <strong className="text-white text-sm">{profile.followingCount}</strong> Following
            </button>
            {isOwn && myPrivateAccount && (
              <span className="text-[#9ca3af] font-mono">
                Seller Status: <strong className="text-white">{myPrivateAccount.sellerStatus}</strong>
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Edit Profile Form */}
      {editing && canEditProfile && (
        <form
          onSubmit={(e) => void handleSaveProfile(e)}
          className="bg-[#12141a] border border-white/10 rounded-xl p-5 space-y-4"
        >
          <h3 className="text-base font-bold text-white">
            {isOwn ? 'Edit Account & Business Profile' : `Admin Edit: ${profile.displayName} (@${profile.username})`}
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="p-3 rounded-lg bg-[#0a0b0e] border border-white/15 flex items-center gap-2 text-xs text-white cursor-pointer hover:border-[#dc2626]">
              <Camera className="w-4 h-4 text-[#dc2626]" />
              Upload Profile Picture
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => void handleImageUpload('avatar', e)}
                className="hidden"
              />
            </label>
            <label className="p-3 rounded-lg bg-[#0a0b0e] border border-white/15 flex items-center gap-2 text-xs text-white cursor-pointer hover:border-[#dc2626]">
              <Camera className="w-4 h-4 text-[#3b82f6]" />
              Upload Cover Photo
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => void handleImageUpload('cover', e)}
                className="hidden"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs text-[#9ca3af] mb-1">Display Name</label>
              <input
                type="text"
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-[#9ca3af] mb-1">Username</label>
              <input
                type="text"
                required
                disabled={!isOwn}
                value={username}
                onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ''))}
                className="w-full px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-sm text-white font-mono disabled:opacity-60"
              />
            </div>
            <div>
              <label className="block text-xs text-[#9ca3af] mb-1">Account Type</label>
              <select
                value={accountType}
                onChange={(e) => setAccountType(e.target.value as AccountType)}
                className="w-full px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-sm text-white"
              >
                {Object.entries(ACCOUNT_TYPE_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs text-[#9ca3af] mb-1">Bio</label>
            <textarea
              rows={2}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-sm text-white"
            />
          </div>

          <div>
            <label className="block text-xs text-[#9ca3af] mb-1.5">Creator &amp; Community Roles</label>
            <div className="flex flex-wrap gap-1.5">
              {USER_EXTRA_ROLES.map((r) => {
                const selected = roles.includes(r);
                return (
                  <button
                    key={r}
                    type="button"
                    onClick={() => toggleRoleOption(r)}
                    className={`px-2.5 py-1 rounded-md text-xs font-medium border ${
                      selected
                        ? 'bg-[#dc2626] border-[#dc2626] text-white'
                        : 'bg-[#0a0b0e] border-white/15 text-[#9ca3af] hover:text-white'
                    }`}
                  >
                    {r}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-[#9ca3af] mb-1">Location (optional)</label>
              <input
                type="text"
                value={locationText}
                onChange={(e) => setLocationText(e.target.value)}
                placeholder="Los Angeles, CA"
                className="w-full px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-[#9ca3af] mb-1">Automotive Interests (comma separated)</label>
              <input
                type="text"
                value={interestsRaw}
                onChange={(e) => setInterestsRaw(e.target.value)}
                placeholder="JDM, Collision Repair, Candy Paint, Track Days"
                className="w-full px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-[#9ca3af] mb-1">Business / Shop Name (optional)</label>
              <input
                type="text"
                value={businessName}
                onChange={(e) => setBusinessName(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-[#9ca3af] mb-1">Shop Address</label>
              <input
                type="text"
                value={businessLocation}
                onChange={(e) => setBusinessLocation(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-[#9ca3af] mb-1">Business Phone</label>
              <input
                type="text"
                value={businessPhone}
                onChange={(e) => setBusinessPhone(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-[#9ca3af] mb-1">Shop Hours</label>
              <input
                type="text"
                value={businessHours}
                onChange={(e) => setBusinessHours(e.target.value)}
                placeholder="Mon-Sat 8:00 AM - 6:00 PM"
                className="w-full px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-sm text-white"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs text-[#9ca3af] mb-1">Services Offered (comma separated)</label>
              <input
                type="text"
                value={servicesRaw}
                onChange={(e) => setServicesRaw(e.target.value)}
                placeholder="Full Resprays, Frame Pull, Paint Correction"
                className="w-full px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-sm text-white"
              />
            </div>
          </div>

          <div className="space-y-2">
            <label className="flex items-center gap-2 text-xs text-white cursor-pointer">
              <input
                type="checkbox"
                checked={isPrivate}
                onChange={(e) => setIsPrivate(e.target.checked)}
                className="accent-[#dc2626]"
              />
              Private Account (only approved followers can view your feed posts)
            </label>
            {isOwner ? (
              <label className="flex items-center gap-2 text-xs text-white cursor-pointer">
                <input
                  type="checkbox"
                  checked={storefrontEnabled}
                  onChange={(e) => setStorefrontEnabled(e.target.checked)}
                  className="accent-[#d4af37]"
                />
                Display Storefront / Portfolio link prominently in search &amp; profile (Admin)
              </label>
            ) : (
              <p className="text-[11px] text-[#9ca3af] flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-[#d4af37]" />
                Storefronts are created and edited strictly by Web Developer &amp; Platform Admins.
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 rounded-lg bg-[#dc2626] hover:bg-[#b91c1c] text-white text-sm font-semibold disabled:opacity-50"
          >
            {saving ? 'Saving...' : 'Save Profile Changes'}
          </button>
        </form>
      )}

      {/* Profile Content Tabs */}
      {!canViewContent ? (
        <div className="bg-[#12141a] border border-white/10 rounded-xl p-8 text-center space-y-2">
          <Lock className="w-6 h-6 mx-auto text-[#9ca3af]" />
          <p className="text-sm font-semibold text-white">This account is private</p>
          <p className="text-xs text-[#9ca3af]">Follow this member to view their build posts and media.</p>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex gap-1.5 overflow-x-auto bg-[#12141a] border border-white/10 rounded-xl p-2">
            {(
              [
                {
                  id: 'portfolio',
                  label: `Portfolio (${userPortfolio.length})`,
                  shortLabel: 'Portfolio',
                  plusMode: 'portfolio',
                },
                {
                  id: 'posts',
                  label: `Posts (${combinedPostsAndReels.length})`,
                  shortLabel: 'Post / Reel',
                  plusMode: 'posts',
                },
                {
                  id: 'reels',
                  label: `Reels (${userReels.length})`,
                  shortLabel: 'Reel',
                  plusMode: 'reels',
                },
                {
                  id: 'listings',
                  label: `Marketplace (${userListings.length})`,
                  shortLabel: 'Marketplace Listing',
                  plusMode: 'listings',
                },
                {
                  id: 'services',
                  label: 'Services',
                  shortLabel: 'Service',
                  plusMode: 'services',
                },
                {
                  id: 'clubs',
                  label: `Clubs (${userClubs.length})`,
                  shortLabel: 'Club',
                  plusMode: 'clubs',
                },
                ...(isOwn
                  ? [
                      { id: 'settings' as const, label: 'Settings', shortLabel: 'Settings', plusMode: null },
                      { id: 'privacy' as const, label: 'Privacy', shortLabel: 'Privacy', plusMode: null },
                    ]
                  : []),
              ] satisfies {
                id: typeof subTab;
                label: string;
                shortLabel: string;
                plusMode: AccountUploadMode | null;
              }[]
            ).map((tab) => {
              const active = subTab === tab.id;
              return (
                <div
                  key={tab.id}
                  className={`shrink-0 flex items-center rounded-lg border transition-colors ${
                    active
                      ? 'bg-[#dc2626] border-[#dc2626] text-white'
                      : 'bg-[#0a0b0e] border-white/10 text-[#9ca3af] hover:text-white'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setSubTab(tab.id)}
                    className="px-3 py-2 text-xs font-semibold whitespace-nowrap"
                  >
                    {tab.label}
                  </button>
                  {tab.plusMode && isOwn && user && (
                    <button
                      type="button"
                      onClick={() => openAddModal(tab.plusMode!)}
                      title={`Add / Upload ${tab.shortLabel}`}
                      aria-label={`Add / Upload ${tab.shortLabel}`}
                      className={`mr-1.5 w-6 h-6 rounded-md flex items-center justify-center transition-colors ${
                        active
                          ? 'bg-white/20 hover:bg-white/30 text-white'
                          : 'bg-white/10 hover:bg-[#dc2626] text-white'
                      }`}
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          {/* 1. PORTFOLIO TAB */}
          {subTab === 'portfolio' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 bg-[#12141a] border border-white/10 rounded-xl p-4">
                <div>
                  <p className="text-sm font-bold text-white">
                    {userStorefront?.storefrontName || `${profile.displayName}'s Portfolio`}
                  </p>
                  <p className="text-xs text-[#9ca3af]">
                    Completed builds, custom paint, before &amp; after work, and showcase projects.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {isOwn && user && (
                    <button
                      type="button"
                      onClick={() => openAddModal('portfolio')}
                      className="px-3.5 py-2 rounded-lg bg-[#dc2626] hover:bg-[#b91c1c] text-white text-xs font-bold flex items-center gap-1.5 shrink-0"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Add Portfolio
                    </button>
                  )}
                  {onOpenStorefront && (
                    <button
                      type="button"
                      onClick={() => onOpenStorefront(profile.uid)}
                      className="px-3.5 py-2 rounded-lg bg-[#d4af37] text-[#090a0f] text-xs font-bold shrink-0"
                    >
                      Open Storefront
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {userPortfolio.map((item) => (
                  <div key={item.id} className="bg-[#12141a] border border-white/10 rounded-xl overflow-hidden">
                    {(item.imageUrls[0] || item.afterImageUrl) &&
                      isSafeMediaUrl(item.imageUrls[0] || item.afterImageUrl) && (
                        <img
                          src={item.imageUrls[0] || item.afterImageUrl}
                          alt={item.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-40 object-cover"
                        />
                      )}
                    <div className="p-3 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-[11px] font-mono text-[#f3d478]">
                          {item.itemType.toUpperCase()} · {item.category}
                        </p>
                        {(isOwner || (isOwn && item.itemType === 'project' && item.price === 0)) && (
                          <button
                            type="button"
                            onClick={() =>
                              void deleteStorefrontItem(item.id).then(refreshProfileViewData)
                            }
                            className="p-1 text-[#9ca3af] hover:text-rose-400"
                            title="Delete portfolio item"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                      <p className="text-sm font-bold text-white">{item.title}</p>
                      <p className="text-xs text-[#9ca3af] line-clamp-2">{item.description}</p>
                      {item.price > 0 && (
                        <p className="text-xs font-bold text-emerald-400 tabular-nums">
                          ${item.price.toFixed(2)}
                        </p>
                      )}
                    </div>
                  </div>
                ))}
                {userPortfolio.length === 0 && (
                  <p className="text-xs text-[#6b7280] col-span-full text-center py-6">
                    No portfolio items yet.
                  </p>
                )}
              </div>
            </div>
          )}

          {/* 2. POSTS TAB (Unified Pictures/Media Posts + Reels) */}
          {subTab === 'posts' && (
            <div className="space-y-3">
              {isOwn && user && (
                <div className="flex items-center justify-between bg-[#12141a] border border-white/10 rounded-xl px-4 py-3">
                  <p className="text-xs text-[#9ca3af]">
                    Both picture posts and reels appear here in your Posts tab.
                  </p>
                  <button
                    type="button"
                    onClick={() => openAddModal('posts')}
                    className="px-3.5 py-2 rounded-lg bg-[#dc2626] hover:bg-[#b91c1c] text-white text-xs font-bold flex items-center gap-1.5 shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add Post / Reel
                  </button>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {combinedPostsAndReels.map((entry) => {
                  if (entry.kind === 'reel') {
                    const r = entry.reel;
                    return (
                      <div key={entry.id} className="bg-[#12141a] border border-white/10 rounded-xl p-4 space-y-2">
                        <div className="flex items-center justify-between gap-2 text-[11px] text-[#f3d478]">
                          <span className="flex items-center gap-1 font-semibold">
                            <Film className="w-3.5 h-3.5" />
                            Reel · {r.category}
                          </span>
                          {(isOwn || isOwner) && (
                            <button
                              type="button"
                              onClick={() => void deleteReel(r.id).then(refreshProfileViewData)}
                              className="p-1 text-[#9ca3af] hover:text-rose-400"
                              title="Delete reel"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                        {isSafeMediaUrl(r.videoUrl) && (
                          <video src={r.videoUrl} controls className="w-full h-48 object-cover rounded-lg bg-black" />
                        )}
                        <p className="text-xs text-[#e5e7eb] line-clamp-3">{r.caption}</p>
                        {r.hashtags.length > 0 && (
                          <p className="text-[11px] font-mono text-[#93c5fd] truncate">
                            {r.hashtags.map((h) => `#${h}`).join(' ')}
                          </p>
                        )}
                      </div>
                    );
                  }

                  const p = entry.post;
                  const slideIdx = Math.min(postCarouselIdx[p.id] ?? 0, Math.max(0, p.mediaUrls.length - 1));
                  const activeUrl = p.mediaUrls[slideIdx];

                  return (
                    <div key={entry.id} className="bg-[#12141a] border border-white/10 rounded-xl p-4 space-y-2">
                      <div className="flex items-center justify-between gap-2 text-[11px] text-[#9ca3af]">
                        <span>
                          {p.mediaType === 'video'
                            ? 'Video Post'
                            : p.mediaUrls.length > 1
                              ? `Photo Carousel (${p.mediaUrls.length} photos)`
                              : 'Post'}
                        </span>
                        {(isOwn || isOwner) && (
                          <button
                            type="button"
                            onClick={() => void deleteSocialPost(p.id).then(refreshProfileViewData)}
                            className="p-1 text-[#9ca3af] hover:text-rose-400"
                            title="Delete post"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>

                      {activeUrl && isSafeMediaUrl(activeUrl) && (
                        <div className="relative rounded-lg overflow-hidden bg-black">
                          {p.mediaType === 'video' ? (
                            <video src={activeUrl} controls className="w-full h-48 object-cover" />
                          ) : (
                            <img
                              src={activeUrl}
                              alt={p.caption}
                              referrerPolicy="no-referrer"
                              className="w-full h-44 object-cover"
                            />
                          )}
                          {p.mediaUrls.length > 1 && (
                            <>
                              <button
                                type="button"
                                onClick={() =>
                                  setPostCarouselIdx((prev) => ({
                                    ...prev,
                                    [p.id]: (slideIdx - 1 + p.mediaUrls.length) % p.mediaUrls.length,
                                  }))
                                }
                                className="absolute left-2 top-1/2 -translate-y-1/2 p-1 rounded-full bg-black/70 text-white"
                                aria-label="Previous photo"
                              >
                                <ChevronLeft className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setPostCarouselIdx((prev) => ({
                                    ...prev,
                                    [p.id]: (slideIdx + 1) % p.mediaUrls.length,
                                  }))
                                }
                                className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded-full bg-black/70 text-white"
                                aria-label="Next photo"
                              >
                                <ChevronRight className="w-4 h-4" />
                              </button>
                              <span className="absolute bottom-2 right-2 px-2 py-0.5 rounded bg-black/75 text-[10px] font-mono text-white">
                                {slideIdx + 1}/{p.mediaUrls.length}
                              </span>
                            </>
                          )}
                        </div>
                      )}
                      <p className="text-xs text-[#e5e7eb] line-clamp-3">{p.caption}</p>
                      {p.hashtags.length > 0 && (
                        <p className="text-[11px] font-mono text-[#93c5fd] truncate">
                          {p.hashtags.map((h) => `#${h}`).join(' ')}
                        </p>
                      )}
                    </div>
                  );
                })}
                {combinedPostsAndReels.length === 0 && (
                  <p className="text-xs text-[#6b7280] col-span-full text-center py-6">
                    No posts or reels yet.
                  </p>
                )}
              </div>
            </div>
          )}

          {/* 3. REELS TAB */}
          {subTab === 'reels' && (
            <div className="space-y-3">
              {isOwn && user && (
                <div className="flex items-center justify-between bg-[#12141a] border border-white/10 rounded-xl px-4 py-3">
                  <p className="text-xs text-[#9ca3af]">Short vertical videos (also visible in Posts).</p>
                  <button
                    type="button"
                    onClick={() => openAddModal('reels')}
                    className="px-3.5 py-2 rounded-lg bg-[#dc2626] hover:bg-[#b91c1c] text-white text-xs font-bold flex items-center gap-1.5 shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Upload Reel
                  </button>
                </div>
              )}

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {userReels.map((r) => (
                  <div key={r.id} className="bg-[#12141a] border border-white/10 rounded-xl overflow-hidden">
                    {isSafeMediaUrl(r.videoUrl) && (
                      <video src={r.videoUrl} controls className="w-full h-48 object-cover bg-black" />
                    )}
                    <div className="p-2 flex items-center justify-between gap-2">
                      <p className="text-xs text-[#d1d5db] truncate">{r.caption}</p>
                      {(isOwn || isOwner) && (
                        <button
                          type="button"
                          onClick={() => void deleteReel(r.id).then(refreshProfileViewData)}
                          className="p-1 text-[#9ca3af] hover:text-rose-400 shrink-0"
                          title="Delete reel"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
                {userReels.length === 0 && (
                  <p className="text-xs text-[#6b7280] col-span-full text-center py-6">No reels yet.</p>
                )}
              </div>
            </div>
          )}

          {/* 4. MARKETPLACE TAB */}
          {subTab === 'listings' && (
            <div className="space-y-3">
              {isOwn && user && (
                <div className="flex items-center justify-between bg-[#12141a] border border-white/10 rounded-xl px-4 py-3">
                  <p className="text-xs text-[#9ca3af]">Your automotive parts, tools, and listings.</p>
                  <button
                    type="button"
                    onClick={() => openAddModal('listings')}
                    className="px-3.5 py-2 rounded-lg bg-[#dc2626] hover:bg-[#b91c1c] text-white text-xs font-bold flex items-center gap-1.5 shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add Listing
                  </button>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {userListings.map((l) => (
                  <button
                    key={l.id}
                    type="button"
                    onClick={() => onOpenListing(l)}
                    className="bg-[#12141a] border border-white/10 rounded-xl p-3 text-left flex gap-3 hover:border-white/25"
                  >
                    <div className="w-20 h-20 rounded-lg bg-black overflow-hidden shrink-0">
                      {l.imageUrls[0] && isSafeMediaUrl(l.imageUrls[0]) && (
                        <img
                          src={l.imageUrls[0]}
                          alt={l.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-white truncate">{l.title}</p>
                      <p className="text-xs text-[#9ca3af]">{l.category}</p>
                      <p className="text-sm font-bold text-emerald-400 tabular-nums mt-1">
                        ${l.price.toFixed(2)}
                      </p>
                    </div>
                  </button>
                ))}
                {userListings.length === 0 && (
                  <p className="text-xs text-[#6b7280] col-span-full text-center py-6">No marketplace listings.</p>
                )}
              </div>
            </div>
          )}

          {/* 5. SERVICES TAB */}
          {subTab === 'services' && (
            <div className="bg-[#12141a] border border-white/10 rounded-xl p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-mono text-[#f3d478] uppercase">
                  {serviceProfile ? `${serviceProfile.roleType} Directory Profile` : 'Services & Bookings'}
                </p>
                {isOwn && user && (
                  <button
                    type="button"
                    onClick={() => openAddModal('services')}
                    className="px-3.5 py-2 rounded-lg bg-[#dc2626] hover:bg-[#b91c1c] text-white text-xs font-bold flex items-center gap-1.5"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    {serviceProfile ? 'Add Photos / Edit Service' : 'Add Service Profile'}
                  </button>
                )}
              </div>

              {serviceProfile ? (
                <div className="space-y-2">
                  <p className="text-sm font-bold text-white">{serviceProfile.categories.join(', ')}</p>
                  <p className="text-xs text-[#d1d5db]">{serviceProfile.bio}</p>
                  <p className="text-xs font-bold text-emerald-400 tabular-nums">
                    {serviceProfile.pricingApproved
                      ? `Official Booking Rate: $${serviceProfile.approvedPriceUsd.toFixed(2)} (${serviceProfile.priceUnit})`
                      : 'Booking rate managed by R&R AUTOBODY Owner Admin'}
                  </p>
                  {serviceProfile.portfolioUrls.length > 0 && (
                    <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 pt-1">
                      {serviceProfile.portfolioUrls.map((url) =>
                        isSafeMediaUrl(url) ? (
                          <img
                            key={url}
                            src={url}
                            alt=""
                            referrerPolicy="no-referrer"
                            className="h-20 w-full object-cover rounded-lg"
                          />
                        ) : null,
                      )}
                    </div>
                  )}
                  {onNavigateTab && (
                    <button
                      type="button"
                      onClick={() => onNavigateTab('services')}
                      className="px-3.5 py-2 rounded-lg bg-[#1a1d24] border border-white/15 text-white text-xs font-semibold"
                    >
                      Open in Services Directory
                    </button>
                  )}
                </div>
              ) : profile.servicesOffered.length > 0 ? (
                <div className="space-y-2">
                  <p className="text-xs font-mono text-[#9ca3af]">Services Offered</p>
                  <div className="flex flex-wrap gap-2">
                    {profile.servicesOffered.map((svc) => (
                      <span
                        key={svc}
                        className="px-3 py-1 rounded-lg bg-[#0a0b0e] border border-white/10 text-xs text-white"
                      >
                        {svc}
                      </span>
                    ))}
                  </div>
                </div>
              ) : (
                <p className="text-xs text-[#6b7280] text-center py-4">No services listed yet.</p>
              )}
            </div>
          )}

          {/* 6. CLUBS TAB */}
          {subTab === 'clubs' && (
            <div className="space-y-3">
              {isOwn && user && (
                <div className="flex items-center justify-between bg-[#12141a] border border-white/10 rounded-xl px-4 py-3">
                  <p className="text-xs text-[#9ca3af]">Create or manage your automotive clubs.</p>
                  <button
                    type="button"
                    onClick={() => openAddModal('clubs')}
                    className="px-3.5 py-2 rounded-lg bg-[#dc2626] hover:bg-[#b91c1c] text-white text-xs font-bold flex items-center gap-1.5 shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Create Club
                  </button>
                </div>
              )}

              {userClubs.length === 0 ? (
                <div className="bg-[#12141a] border border-white/10 rounded-xl p-6 text-center space-y-2">
                  <p className="text-xs text-[#6b7280]">No clubs led by this profile yet.</p>
                  {onNavigateTab && (
                    <button
                      type="button"
                      onClick={() => onNavigateTab('clubs')}
                      className="px-4 py-2 rounded-lg bg-[#1a1d24] border border-white/15 text-white text-xs font-semibold"
                    >
                      Explore All Clubs
                    </button>
                  )}
                </div>
              ) : (
                userClubs.map((club) => (
                  <button
                    key={club.id}
                    type="button"
                    onClick={() => onNavigateTab?.('clubs')}
                    className="w-full bg-[#12141a] border border-white/10 hover:border-white/25 rounded-xl p-4 text-left flex items-center justify-between"
                  >
                    <div>
                      <p className="text-[11px] font-mono text-[#f3d478]">{club.category}</p>
                      <p className="text-sm font-bold text-white">{club.name}</p>
                      <p className="text-xs text-[#9ca3af]">
                        President · {club.membersCount} members · {club.location}
                      </p>
                    </div>
                  </button>
                ))
              )}
            </div>
          )}

          {(subTab === 'settings' || subTab === 'privacy') && isOwn && (
            <div className="bg-[#12141a] border border-white/10 rounded-xl p-5 space-y-4">
              <h4 className="text-sm font-bold text-white">
                {subTab === 'privacy' ? 'Privacy Controls' : 'Account Settings'}
              </h4>
              <label className="flex items-center justify-between gap-3 p-3 rounded-lg bg-[#0a0b0e] border border-white/10 text-xs text-white cursor-pointer">
                <span>Private Account (only followers see posts)</span>
                <input
                  type="checkbox"
                  checked={isPrivate}
                  onChange={(e) => {
                    const nextVal = e.target.checked;
                    setIsPrivate(nextVal);
                    if (user) {
                      void updateMyProfile(user, { isPrivate: nextVal }).then(onRefreshProfiles);
                    }
                  }}
                  className="accent-[#dc2626]"
                />
              </label>
              {isOwner ? (
                <label className="flex items-center justify-between gap-3 p-3 rounded-lg bg-[#0a0b0e] border border-white/10 text-xs text-white cursor-pointer">
                  <span>Public Storefront &amp; Portfolio Directory Listing (Admin)</span>
                  <input
                    type="checkbox"
                    checked={storefrontEnabled}
                    onChange={(e) => {
                      const nextVal = e.target.checked;
                      setStorefrontEnabled(nextVal);
                      if (user) {
                        void updateMyProfile(user, { storefrontEnabled: nextVal }).then(onRefreshProfiles);
                      }
                    }}
                    className="accent-[#d4af37]"
                  />
                </label>
              ) : (
                <div className="p-3 rounded-lg bg-[#0a0b0e] border border-white/10 text-xs text-[#9ca3af] flex items-center gap-2">
                  <Lock className="w-4 h-4 text-[#d4af37] shrink-0" />
                  <span>Storefront setup &amp; editing are managed by Web Developer &amp; Platform Admins.</span>
                </div>
              )}
              <button
                type="button"
                onClick={() => setEditing(true)}
                className="px-4 py-2 rounded-lg bg-[#1a1d24] border border-white/15 text-xs font-semibold text-white"
              >
                Open Full Profile &amp; Business Editor
              </button>
            </div>
          )}
        </div>
      )}

      {/* Followers / Following Modal */}
      {followersModal && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-[#12141a] border border-white/15 rounded-xl p-5 space-y-3">
            <div className="flex items-center justify-between border-b border-white/10 pb-2">
              <h4 className="text-sm font-bold text-white flex items-center gap-1.5">
                <Users className="w-4 h-4 text-[#dc2626]" />
                {followersModal === 'followers' ? 'Followers' : 'Following'}
              </h4>
              <button
                type="button"
                onClick={() => setFollowersModal(null)}
                className="p-1 text-[#9ca3af] hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="max-h-72 overflow-y-auto space-y-2">
              {(followersModal === 'followers' ? followersList : isOwn ? followingProfiles : []).map((u) => (
                <button
                  key={u.uid}
                  type="button"
                  onClick={() => {
                    setFollowersModal(null);
                    onOpenProfile(u.uid);
                  }}
                  className="w-full text-left p-2 rounded-lg hover:bg-white/5 flex items-center justify-between text-xs"
                >
                  <div>
                    <p className="font-semibold text-white">{u.displayName}</p>
                    <p className="text-[#6b7280] font-mono">@{u.username}</p>
                  </div>
                </button>
              ))}
              {((followersModal === 'followers' && followersList.length === 0) ||
                (followersModal === 'following' && (!isOwn || followingProfiles.length === 0))) && (
                <p className="text-xs text-[#6b7280] py-4 text-center">No accounts to display.</p>
              )}
            </div>
          </div>
        </div>
      )}
      {/* Account Upload / Add Modal triggered from + buttons */}
      {addModalMode && user && myProfile && isOwn && (
        <AccountUploadModal
          mode={addModalMode}
          user={user}
          myProfile={myProfile}
          myPrivateAccount={myPrivateAccount}
          isOwner={isOwner}
          platformConfig={platformConfig}
          existingServiceProfile={serviceProfile || null}
          onClose={() => setAddModalMode(null)}
          onSuccess={async (targetTab, msg) => {
            setAddModalMode(null);
            setSubTab(targetTab);
            setSaveMessage(msg);
            await refreshProfileViewData();
          }}
        />
      )}
    </div>
  );
}

