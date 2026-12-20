import { useState, type FormEvent } from 'react';
import type { User } from 'firebase/auth';
import {
  ArrowRight,
  Calendar,
  Crown,
  Film,
  Megaphone,
  Plus,
  ShoppingBag,
  Sparkles,
  Store,
  Trash2,
  Upload,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import {
  DEFAULT_VIP_IMAGES,
  deleteShopAd,
  DIRECTORY_IMAGE_ASSETS,
  isSafeMediaUrl,
  RNR_SHOWCASE_IMAGES,
  saveShopAd,
  uploadMediaFile,
} from '../lib/platformFirebase';
import type {
  AnnouncementItem,
  AutomotiveClub,
  EventListing,
  MarketplaceListing,
  NavTab,
  PlatformCommerceConfig,
  PublicProfile,
  ReelItem,
  ShopAdvertisement,
  SocialPost,
  UserStorefront,
  VipBusinessMembership,
  VipProjectShowcase,
  VipServiceListing,
} from '../types/platform';

interface HomeRnRViewProps {
  user: User | null;
  myProfile: PublicProfile | null;
  isOwner: boolean;
  platformConfig: PlatformCommerceConfig;
  announcements: AnnouncementItem[];
  shopAds: ShopAdvertisement[];
  listings: MarketplaceListing[];
  vipServices: VipServiceListing[];
  vipShowcases: VipProjectShowcase[];
  vipMemberships: VipBusinessMembership[];
  posts: SocialPost[];
  reels: ReelItem[];
  storefronts: UserStorefront[];
  clubs: AutomotiveClub[];
  events: EventListing[];
  onRefreshHome: () => Promise<void>;
  onNavigateTab: (tab: NavTab) => void;
  onOpenMarketplaceListing: (listing: MarketplaceListing) => void;
  onOpenVipCategory: (category?: string) => void;
  onOpenStorefront: (uid: string) => void;
  onOpenProfile: (uid: string) => void;
  onRequireAuth: () => void;
}

const SHOP_CAPABILITIES = [
  {
    title: 'Show-Quality Paint Booth',
    subtitle: 'Tri-stage metallic, candy, pearl & color-matched OEM refinishing.',
    image: RNR_SHOWCASE_IMAGES.carshowPaint,
    tab: 'vip_customs' as NavTab,
  },
  {
    title: 'Precision Collision & Frame',
    subtitle: 'Laser frame alignment, panel restoration, and OEM-certified body repairs.',
    image: RNR_SHOWCASE_IMAGES.paintBooth,
    tab: 'marketplace' as NavTab,
  },
  {
    title: 'Ceramic & Paint Correction',
    subtitle: 'Multi-stage mirror polish, PPF, and hydrophobic ceramic coating.',
    image: RNR_SHOWCASE_IMAGES.ceramicDetail,
    tab: 'marketplace' as NavTab,
  },
  {
    title: 'Car Show & VIP Builds',
    subtitle: 'Widebody conversions, custom trunks, and executive starlight interiors.',
    image: DEFAULT_VIP_IMAGES.widebodyShowcar,
    tab: 'vip_customs' as NavTab,
  },
];

export function HomeRnRView({
  user,
  myProfile,
  isOwner,
  platformConfig,
  announcements,
  shopAds,
  listings,
  vipServices,
  vipShowcases,
  vipMemberships,
  posts,
  reels,
  storefronts,
  clubs,
  events,
  onRefreshHome,
  onNavigateTab,
  onOpenMarketplaceListing,
  onOpenVipCategory,
  onOpenStorefront,
  onOpenProfile,
  onRequireAuth,
}: HomeRnRViewProps) {
  const [catalogFilter, setCatalogFilter] = useState<'all' | 'parts' | 'services' | 'vip'>('all');
  const [adModalOpen, setAdModalOpen] = useState(false);
  const [savingAd, setSavingAd] = useState(false);
  const [uploadingAdImg, setUploadingAdImg] = useState(false);
  const [adError, setAdError] = useState<string | null>(null);

  const [adBusinessName, setAdBusinessName] = useState('R&R AUTOBODY');
  const [adTitle, setAdTitle] = useState('');
  const [adSubtitle, setAdSubtitle] = useState('');
  const [adBadgeLabel, setAdBadgeLabel] = useState('Shop Promo');
  const [adImageUrl, setAdImageUrl] = useState<string>(RNR_SHOWCASE_IMAGES.carshowPaint);
  const [adCtaLabel, setAdCtaLabel] = useState('Explore Offer');
  const [adTargetTab, setAdTargetTab] = useState<ShopAdvertisement['targetTab']>('vip_customs');
  const [adIsSponsored, setAdIsSponsored] = useState(false);

  const activeAds = shopAds.filter((a) => a.active);
  const activeListings = listings.filter((l) => l.status === 'active');
  const activeVip = vipServices.filter((v) => v.status === 'active');

  // Owner-curated featured slices (with clean fallback to top items when owners haven't pinned yet)
  const featuredPosts = (() => {
    const pinned = posts.filter((p) => p.isFeatured);
    return (pinned.length > 0 ? pinned : [...posts].sort((a, b) => b.likesCount - a.likesCount)).slice(0, 4);
  })();

  const featuredReels = (() => {
    const pinned = reels.filter((r) => r.isFeatured);
    return (pinned.length > 0 ? pinned : [...reels].sort((a, b) => b.likesCount - a.likesCount)).slice(0, 3);
  })();

  const featuredStorefronts = (() => {
    const pinned = storefronts.filter((s) => s.isFeatured);
    return (pinned.length > 0 ? pinned : storefronts).slice(0, 4);
  })();

  const featuredClubs = (() => {
    const pinned = clubs.filter((c) => c.isFeatured);
    return (pinned.length > 0 ? pinned : clubs).slice(0, 2);
  })();

  const featuredEvents = (() => {
    const pinned = events.filter((e) => e.isFeatured);
    return (pinned.length > 0 ? pinned : events).slice(0, 2);
  })();

  const featuredShowcases = [...vipShowcases]
    .sort((a, b) => Number(b.isAwardWinner) - Number(a.isAwardWinner) || b.likesCount - a.likesCount)
    .slice(0, 4);

  const sponsoredBusinesses = vipMemberships.filter((m) => m.isSponsoredBusiness);

  const filteredPartsAndServices = activeListings.filter((item) => {
    if (catalogFilter === 'parts') return item.condition !== 'Service';
    if (catalogFilter === 'services') return item.condition === 'Service';
    return true;
  });

  const handleUploadAdImage = async (file: File | undefined) => {
    if (!file || !user) return;
    setUploadingAdImg(true);
    setAdError(null);
    try {
      const res = await uploadMediaFile(file, user);
      if (res.mediaType !== 'image') {
        setAdError('Please select a JPG, PNG, or WebP image for the advertisement.');
      } else {
        setAdImageUrl(res.url);
      }
    } catch (err) {
      setAdError(err instanceof Error ? err.message : 'Unable to upload ad image.');
    } finally {
      setUploadingAdImg(false);
    }
  };

  const handleCreateAd = async (e: FormEvent) => {
    e.preventDefault();
    if (!myProfile || !isOwner) return;
    setSavingAd(true);
    setAdError(null);
    try {
      await saveShopAd({
        ownerId: myProfile.uid,
        businessName: adBusinessName,
        title: adTitle,
        subtitle: adSubtitle,
        badgeLabel: adBadgeLabel,
        imageUrl: adImageUrl,
        ctaLabel: adCtaLabel,
        targetTab: adTargetTab,
        targetId: '',
        isSponsored: adIsSponsored,
        active: true,
      });
      setAdTitle('');
      setAdSubtitle('');
      setAdModalOpen(false);
      await onRefreshHome();
    } catch (err) {
      setAdError(err instanceof Error ? err.message : 'Could not publish advertisement.');
    } finally {
      setSavingAd(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Official R&R AUTOBODY Flagship Hero */}
      <section className="relative overflow-hidden rounded-2xl bg-[#101218] border border-white/10">
        <div className="grid grid-cols-1 lg:grid-cols-12">
          <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between space-y-6">
            <div className="space-y-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-[#dc2626] flex items-center justify-center font-extrabold text-white text-xs tracking-tighter">
                  R&amp;R
                </div>
                <p className="text-xs font-mono uppercase tracking-[0.2em] text-[#f87171]">
                  Official Platform Home · Collision · Paint · Community
                </p>
              </div>
              <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white leading-tight font-display">
                {platformConfig.platformName || 'R&R AUTOBODY'}
              </h1>
              <p className="text-sm sm:text-base text-[#d1d5db] leading-relaxed max-w-xl">
                {platformConfig.heroHeadline}
              </p>
              <p className="text-xs text-[#9ca3af] leading-relaxed max-w-xl">
                {platformConfig.heroSubheadline}
              </p>
            </div>

            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={() => onNavigateTab('marketplace')}
                className="px-4 py-2.5 rounded-lg bg-[#dc2626] hover:bg-[#b91c1c] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap"
              >
                <ShoppingBag className="w-4 h-4" />
                Order Parts &amp; Services
              </button>
              <button
                type="button"
                onClick={() => onNavigateTab('vip_customs')}
                className="px-4 py-2.5 rounded-lg bg-[#d4af37]/15 hover:bg-[#d4af37]/25 border border-[#d4af37]/50 text-[#f3d478] text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap"
              >
                <Crown className="w-4 h-4" />
                CAR SHOW &amp; VIP CUSTOMS
              </button>
              <button
                type="button"
                onClick={() => onNavigateTab('feed')}
                className="px-4 py-2.5 rounded-lg bg-[#191d26] hover:bg-[#232834] border border-white/10 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap"
              >
                Community Feed
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="lg:col-span-5 relative min-h-[220px] sm:min-h-[260px] bg-[#0a0b0e]">
            <img
              src={RNR_SHOWCASE_IMAGES.heroBay}
              alt="R&R AUTOBODY Paint and Collision Bay"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#101218] via-transparent to-transparent lg:bg-gradient-to-r lg:from-[#101218] lg:via-[#101218]/20 lg:to-transparent" />
          </div>
        </div>
      </section>

      {/* Live Owner Announcements */}
      {announcements.length > 0 && (
        <section className="rounded-xl bg-[#12141a] border border-[#dc2626]/30 p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-mono uppercase tracking-wider text-[#f87171] flex items-center gap-1.5">
              <Megaphone className="w-3.5 h-3.5" />
              Official R&amp;R AUTOBODY Announcements
            </h2>
            {isOwner && (
              <button
                type="button"
                onClick={() => onNavigateTab('admin')}
                className="text-[11px] text-[#9ca3af] hover:text-white underline"
              >
                Curate Homepage
              </button>
            )}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {announcements.slice(0, 2).map((a) => (
              <div key={a.id} className="p-3 rounded-lg bg-[#0a0b0e] border border-white/10">
                <p className="text-xs font-bold text-white">{a.title}</p>
                <p className="text-xs text-[#9ca3af] mt-0.5 line-clamp-2">{a.message}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Shop Advertisements & Sponsored Promotions */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <Megaphone className="w-4 h-4 text-[#f87171]" />
              Shop Advertisements &amp; Featured Promotions
            </h2>
            <p className="text-xs text-[#9ca3af]">
              Current specials, seasonal paint packages, and sponsored automotive partner offers.
            </p>
          </div>
          {isOwner && (
            <button
              type="button"
              onClick={() => setAdModalOpen(true)}
              className="px-3.5 py-2 rounded-lg bg-[#dc2626] hover:bg-[#b91c1c] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              Post Shop Advertisement
            </button>
          )}
        </div>

        {activeAds.length === 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {SHOP_CAPABILITIES.map((cap) => (
              <button
                key={cap.title}
                type="button"
                onClick={() => onNavigateTab(cap.tab)}
                className="group relative overflow-hidden rounded-xl bg-[#12141a] border border-white/10 text-left hover:border-white/25 transition-colors"
              >
                <div className="aspect-[16/9] bg-[#0a0b0e] overflow-hidden">
                  <img
                    src={cap.image}
                    alt={cap.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                  />
                </div>
                <div className="p-4 space-y-1">
                  <p className="text-sm font-bold text-white flex items-center justify-between">
                    <span>{cap.title}</span>
                    <ArrowRight className="w-3.5 h-3.5 text-[#9ca3af] group-hover:text-white" />
                  </p>
                  <p className="text-xs text-[#9ca3af]">{cap.subtitle}</p>
                </div>
              </button>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {activeAds.map((ad) => (
              <div
                key={ad.id}
                className="group relative overflow-hidden rounded-xl bg-[#12141a] border border-white/10 flex flex-col justify-between"
              >
                {ad.imageUrl && isSafeMediaUrl(ad.imageUrl) && (
                  <div className="aspect-[16/9] bg-[#0a0b0e] overflow-hidden">
                    <img
                      src={ad.imageUrl}
                      alt={ad.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                )}
                <div className="p-4 space-y-2 flex-1 flex flex-col justify-between">
                  <div>
                    <p className="text-[11px] font-mono uppercase tracking-wider text-[#f3d478]">
                      {ad.isSponsored ? 'Sponsored · ' : ''}
                      {ad.businessName}
                      {ad.badgeLabel ? ` · ${ad.badgeLabel}` : ''}
                    </p>
                    <h3 className="text-base font-bold text-white mt-0.5">{ad.title}</h3>
                    <p className="text-xs text-[#9ca3af] mt-1 leading-relaxed">{ad.subtitle}</p>
                  </div>
                  <div className="pt-2 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onNavigateTab(ad.targetTab)}
                      className="px-3.5 py-2 rounded-lg bg-[#dc2626] hover:bg-[#b91c1c] text-white text-xs font-semibold inline-flex items-center gap-1.5"
                    >
                      {ad.ctaLabel}
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                    {isOwner && (
                      <button
                        type="button"
                        onClick={() => void deleteShopAd(ad.id).then(onRefreshHome)}
                        className="p-2 rounded-lg bg-rose-500/15 text-rose-300 hover:bg-rose-500/25"
                        title="Remove advertisement"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Owner-Curated Featured Automotive Content & Trending Reels (#21) */}
      {(featuredPosts.length > 0 || featuredReels.length > 0) && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#f3d478]" />
                Featured Community Content &amp; Trending Reels
              </h2>
              <p className="text-xs text-[#9ca3af]">
                Selected builds, shop transformations, and shoppable reels curated for the Official Home.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('reels')}
              className="text-xs font-semibold text-[#f87171] hover:text-white inline-flex items-center gap-1"
            >
              Watch All Reels <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {featuredPosts.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {featuredPosts.map((post) => (
                <button
                  key={post.id}
                  type="button"
                  onClick={() => onOpenProfile(post.authorId)}
                  className="bg-[#12141a] border border-white/10 hover:border-white/25 rounded-xl overflow-hidden text-left"
                >
                  {post.mediaUrls[0] && isSafeMediaUrl(post.mediaUrls[0]) && post.mediaType === 'image' && (
                    <div className="h-36 bg-[#0a0b0e]">
                      <img
                        src={post.mediaUrls[0]}
                        alt={post.caption}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </div>
                  )}
                  <div className="p-3.5 space-y-1">
                    <p className="text-[11px] font-mono text-[#f3d478]">
                      {post.isFeatured ? 'Owner Featured · ' : ''}
                      {post.authorName}
                    </p>
                    <p className="text-xs text-[#e5e7eb] line-clamp-2">{post.caption}</p>
                    <p className="text-[11px] text-[#6b7280] tabular-nums">
                      {post.likesCount} likes · {post.commentsCount} comments
                    </p>
                  </div>
                </button>
              ))}
            </div>
          )}

          {featuredReels.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {featuredReels.map((reel) => (
                <button
                  key={reel.id}
                  type="button"
                  onClick={() => onNavigateTab('reels')}
                  className="bg-[#12141a] border border-white/10 hover:border-[#dc2626]/50 rounded-xl p-3 text-left space-y-1.5"
                >
                  <p className="text-[11px] font-mono text-[#f87171] flex items-center gap-1">
                    <Film className="w-3 h-3" /> {reel.category}
                  </p>
                  <p className="text-xs font-bold text-white line-clamp-1">{reel.authorName}</p>
                  <p className="text-xs text-[#9ca3af] line-clamp-2">{reel.caption}</p>
                  {reel.attachedTitle && (reel.attachedPrice ?? 0) > 0 && (
                    <p className="text-xs font-bold text-emerald-400 tabular-nums">
                      {reel.attachedTitle} · ${Number(reel.attachedPrice).toFixed(2)}
                    </p>
                  )}
                </button>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Featured Businesses, Member Storefronts, Clubs & Events (#21) */}
      {(featuredStorefronts.length > 0 || sponsoredBusinesses.length > 0 || featuredClubs.length > 0 || featuredEvents.length > 0) && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <Store className="w-4 h-4 text-[#f3d478]" />
              Featured Businesses, Clubs &amp; Events
            </h2>
            <div className="flex items-center gap-3 text-xs">
              <button
                type="button"
                onClick={() => onNavigateTab('clubs')}
                className="text-[#93c5fd] hover:underline"
              >
                Clubs
              </button>
              <button
                type="button"
                onClick={() => onNavigateTab('events')}
                className="text-[#f87171] hover:underline"
              >
                Events
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {featuredStorefronts.map((sf) => (
              <button
                key={sf.uid}
                type="button"
                onClick={() => onOpenStorefront(sf.uid)}
                className="bg-[#12141a] border border-white/10 hover:border-[#d4af37]/50 rounded-xl p-3.5 text-left flex items-center gap-3"
              >
                <div className="w-11 h-11 rounded-lg bg-[#0a0b0e] overflow-hidden shrink-0 flex items-center justify-center text-xs font-bold text-white">
                  {sf.logoUrl && isSafeMediaUrl(sf.logoUrl) ? (
                    <img
                      src={sf.logoUrl}
                      alt={sf.storefrontName}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    sf.storefrontName.slice(0, 2).toUpperCase()
                  )}
                </div>
                <div className="min-w-0">
                  <p className="text-[10px] font-mono text-[#f3d478] uppercase">
                    {sf.isFeatured ? 'Featured Storefront' : 'Creator Portfolio'}
                  </p>
                  <p className="text-sm font-bold text-white truncate">{sf.storefrontName}</p>
                  <p className="text-xs text-[#9ca3af] truncate">{sf.location || `@${sf.ownerUsername}`}</p>
                </div>
              </button>
            ))}

            {featuredClubs.map((club) => (
              <button
                key={club.id}
                type="button"
                onClick={() => onNavigateTab('clubs')}
                className="bg-[#12141a] border border-white/10 hover:border-[#3b82f6]/50 rounded-xl p-3.5 text-left flex items-center gap-3"
              >
                <div className="w-11 h-11 rounded-lg bg-[#0a0b0e] overflow-hidden shrink-0">
                  <img
                    src={
                      club.logoUrl && isSafeMediaUrl(club.logoUrl)
                        ? club.logoUrl
                        : DIRECTORY_IMAGE_ASSETS.clubRally
                    }
                    alt={club.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="min-w-0">
                  <p className="text-[10px] font-mono text-[#93c5fd] uppercase flex items-center gap-1">
                    <Users className="w-3 h-3" /> {club.category}
                  </p>
                  <p className="text-sm font-bold text-white truncate">{club.name}</p>
                  <p className="text-xs text-[#9ca3af] truncate">
                    {club.membersCount} members · {club.location}
                  </p>
                </div>
              </button>
            ))}

            {featuredEvents.map((ev) => (
              <button
                key={ev.id}
                type="button"
                onClick={() => onNavigateTab('events')}
                className="bg-[#12141a] border border-white/10 hover:border-[#dc2626]/50 rounded-xl p-3.5 text-left flex items-center gap-3"
              >
                <div className="w-11 h-11 rounded-lg bg-[#0a0b0e] overflow-hidden shrink-0">
                  <img
                    src={
                      ev.flyerUrl && isSafeMediaUrl(ev.flyerUrl)
                        ? ev.flyerUrl
                        : DIRECTORY_IMAGE_ASSETS.carShowEvent
                    }
                    alt={ev.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="min-w-0">
                  <p className="text-[10px] font-mono text-[#f87171] uppercase flex items-center gap-1">
                    <Calendar className="w-3 h-3" /> {ev.eventDate}
                  </p>
                  <p className="text-sm font-bold text-white truncate">{ev.title}</p>
                  <p className="text-xs text-[#9ca3af] truncate">{ev.location}</p>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* CAR SHOW & VIP CUSTOMS Direct Portal Banner */}
      <section className="rounded-2xl bg-[#090a0f] border border-[#d4af37]/35 p-5 sm:p-6">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
          <div className="md:col-span-7 space-y-2.5">
            <p className="text-xs font-mono uppercase tracking-[0.2em] text-[#d4af37]">
              Bespoke Show Atelier
            </p>
            <h2 className="text-2xl sm:text-3xl font-luxury font-semibold text-white tracking-wide">
              CAR SHOW &amp; VIP CUSTOMS
            </h2>
            <p className="text-xs sm:text-sm text-[#cbd5e1] leading-relaxed">
              Specialty chameleon, candy &amp; 3D illusion paint jobs, custom LED beverage &amp; audio trunks,
              executive starlight interiors, and full VIP widebody conversions. Upload your car photos and
              request a custom quote directly.
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                onClick={() => onOpenVipCategory()}
                className="px-4 py-2 rounded-lg bg-[#d4af37] hover:bg-[#e5c158] text-[#090a0f] text-xs font-bold inline-flex items-center gap-1.5"
              >
                <Crown className="w-3.5 h-3.5" />
                Enter VIP Customs
              </button>
              <button
                type="button"
                onClick={() => onOpenVipCategory('Specialty Paint & Custom Artwork')}
                className="px-3 py-2 rounded-lg bg-white/5 hover:bg-white/10 text-xs text-white"
              >
                Specialty Paint
              </button>
              <button
                type="button"
                onClick={() => onOpenVipCategory('Trunk Customization')}
                className="px-3 py-2 rounded-lg bg-white/5 hover:bg-white/10 text-xs text-white"
              >
                Custom Trunks
              </button>
              <button
                type="button"
                onClick={() => onOpenVipCategory('VIP Car Interior Modifications')}
                className="px-3 py-2 rounded-lg bg-white/5 hover:bg-white/10 text-xs text-white"
              >
                VIP Interiors
              </button>
            </div>
          </div>
          <div className="md:col-span-5 grid grid-cols-2 gap-2">
            <div className="aspect-[4/3] rounded-xl overflow-hidden bg-[#12141a]">
              <img
                src={DEFAULT_VIP_IMAGES.specialtyPaint}
                alt="Specialty Color-Shifting Paint"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="aspect-[4/3] rounded-xl overflow-hidden bg-[#12141a]">
              <img
                src={DEFAULT_VIP_IMAGES.vipInterior}
                alt="VIP Starlight Interior"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>

        {featuredShowcases.length > 0 && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mt-5 pt-4 border-t border-white/10">
            {featuredShowcases.map((sh) => (
              <button
                key={sh.id}
                type="button"
                onClick={() => onNavigateTab('vip_customs')}
                className="rounded-lg bg-[#12141a] border border-white/10 overflow-hidden text-left hover:border-[#d4af37]/50"
              >
                <div className="h-24 bg-black">
                  {sh.afterImageUrl && isSafeMediaUrl(sh.afterImageUrl) && (
                    <img
                      src={sh.afterImageUrl}
                      alt={sh.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  )}
                </div>
                <div className="p-2">
                  <p className="text-[10px] font-mono text-[#d4af37] truncate">{sh.vehicleModel}</p>
                  <p className="text-xs font-semibold text-white truncate">{sh.title}</p>
                </div>
              </button>
            ))}
          </div>
        )}
      </section>

      {/* R&R AUTOBODY Products, Parts & Services Storefront */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <Store className="w-4 h-4 text-[#dc2626]" />
              R&amp;R AUTOBODY Products &amp; Services
            </h2>
            <p className="text-xs text-[#9ca3af]">
              Order OEM &amp; aftermarket body parts, paint packages, or schedule installation services.
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ['all', 'All'],
                ['parts', 'Parts & Products'],
                ['services', 'Body & Paint Services'],
                ['vip', 'VIP Customs'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setCatalogFilter(key)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                  catalogFilter === key
                    ? 'bg-[#dc2626] text-white'
                    : 'bg-[#12141a] text-[#9ca3af] hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {catalogFilter === 'vip' ? (
          activeVip.length === 0 ? (
            <div className="rounded-xl bg-[#12141a] border border-white/10 p-6 text-center space-y-3">
              <p className="text-sm text-[#d1d5db]">
                Browse specialty paint, trunk builds, and VIP interior custom packages in CAR SHOW &amp; VIP CUSTOMS.
              </p>
              <button
                type="button"
                onClick={() => onNavigateTab('vip_customs')}
                className="px-4 py-2 rounded-lg bg-[#d4af37] text-[#090a0f] text-xs font-bold"
              >
                Open VIP Customs Catalog
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {activeVip.slice(0, 6).map((svc) => (
                <button
                  key={svc.id}
                  type="button"
                  onClick={() => onNavigateTab('vip_customs')}
                  className="text-left rounded-xl bg-[#12141a] border border-[#d4af37]/25 hover:border-[#d4af37]/60 overflow-hidden transition-colors"
                >
                  <div className="aspect-[16/10] bg-[#0a0b0e] overflow-hidden">
                    <img
                      src={
                        svc.imageUrls[0] && isSafeMediaUrl(svc.imageUrls[0])
                          ? svc.imageUrls[0]
                          : DEFAULT_VIP_IMAGES.widebodyShowcar
                      }
                      alt={svc.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="p-4 space-y-1">
                    <p className="text-[11px] font-mono text-[#d4af37]">{svc.category}</p>
                    <div className="flex items-baseline justify-between gap-2">
                      <h3 className="text-sm font-bold text-white truncate">{svc.title}</h3>
                      <span className="text-sm font-bold text-white tabular-nums shrink-0">
                        From ${svc.startingPrice.toFixed(0)}
                      </span>
                    </div>
                    <p className="text-xs text-[#9ca3af] truncate">
                      {svc.providerName} · {svc.estimatedTime}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          )
        ) : filteredPartsAndServices.length === 0 ? (
          <div className="rounded-xl bg-[#12141a] border border-white/10 p-6 text-center space-y-3">
            <Wrench className="w-6 h-6 text-[#9ca3af] mx-auto" />
            <p className="text-sm text-[#d1d5db]">
              No active storefront items in this filter yet. Visit the Seller Hub or Marketplace to add parts and services.
            </p>
            <div className="flex justify-center gap-2">
              <button
                type="button"
                onClick={() => (myProfile ? onNavigateTab('seller') : onRequireAuth())}
                className="px-4 py-2 rounded-lg bg-[#dc2626] text-white text-xs font-semibold"
              >
                Add Product or Service
              </button>
              <button
                type="button"
                onClick={() => onNavigateTab('marketplace')}
                className="px-4 py-2 rounded-lg bg-[#191d26] text-white text-xs font-semibold"
              >
                Browse Full Marketplace
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {filteredPartsAndServices.slice(0, 8).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onOpenMarketplaceListing(item)}
                className="text-left rounded-xl bg-[#12141a] border border-white/10 hover:border-white/25 overflow-hidden transition-colors"
              >
                <div className="aspect-[16/10] bg-[#0a0b0e] overflow-hidden">
                  <img
                    src={
                      item.imageUrls[0] && isSafeMediaUrl(item.imageUrls[0])
                        ? item.imageUrls[0]
                        : RNR_SHOWCASE_IMAGES.carbonSplitter
                    }
                    alt={item.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="p-4 space-y-1">
                  <p className="text-[11px] font-mono text-[#9ca3af]">
                    {item.category} · {item.condition}
                  </p>
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="text-sm font-bold text-white truncate">{item.title}</h3>
                    <span className="text-sm font-bold text-emerald-400 tabular-nums shrink-0">
                      ${item.price.toFixed(2)}
                    </span>
                  </div>
                  <p className="text-xs text-[#9ca3af] truncate">
                    {item.sellerName} · {item.location}
                  </p>
                </div>
              </button>
            ))}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <button
            type="button"
            onClick={() => onNavigateTab('marketplace')}
            className="text-xs font-semibold text-[#f87171] hover:text-white inline-flex items-center gap-1"
          >
            View All Marketplace Listings
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => (myProfile ? onNavigateTab('seller') : onRequireAuth())}
            className="px-3.5 py-2 rounded-lg bg-[#191d26] hover:bg-[#232834] text-white text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#f3d478]" />
            List a Product or Service
          </button>
        </div>
      </section>

      {/* Owner Shop Advertisement Modal */}
      {adModalOpen && isOwner && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <form
            onSubmit={(e) => void handleCreateAd(e)}
            className="w-full max-w-lg bg-[#12141a] border border-white/15 rounded-2xl p-6 space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-white">Publish Shop Advertisement</h3>
              <button
                type="button"
                onClick={() => setAdModalOpen(false)}
                className="p-1 text-[#9ca3af] hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {adError && <p className="text-xs text-rose-400">{adError}</p>}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-[#9ca3af] mb-1">Business Name</label>
                <input
                  type="text"
                  required
                  value={adBusinessName}
                  onChange={(e) => setAdBusinessName(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-[#9ca3af] mb-1">Promo Label</label>
                <input
                  type="text"
                  value={adBadgeLabel}
                  onChange={(e) => setAdBadgeLabel(e.target.value)}
                  placeholder="Summer Special"
                  className="w-full px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-sm text-white"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs text-[#9ca3af] mb-1">Advertisement Headline</label>
              <input
                type="text"
                required
                minLength={2}
                value={adTitle}
                onChange={(e) => setAdTitle(e.target.value)}
                placeholder="Show-Quality Candy & Metallic Repaint Package"
                className="w-full px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-sm text-white"
              />
            </div>

            <div>
              <label className="block text-xs text-[#9ca3af] mb-1">Details &amp; Offer Summary</label>
              <textarea
                rows={2}
                required
                minLength={2}
                value={adSubtitle}
                onChange={(e) => setAdSubtitle(e.target.value)}
                placeholder="Book full-body color change or ceramic armor package with priority booth scheduling."
                className="w-full px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-sm text-white"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-[#9ca3af] mb-1">Destination Section</label>
                <select
                  value={adTargetTab}
                  onChange={(e) => setAdTargetTab(e.target.value as ShopAdvertisement['targetTab'])}
                  className="w-full px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-sm text-white"
                >
                  <option value="vip_customs">CAR SHOW &amp; VIP CUSTOMS</option>
                  <option value="marketplace">Marketplace</option>
                  <option value="services">Services (Models &amp; Photographers)</option>
                  <option value="clubs">Automotive Clubs</option>
                  <option value="events">Events &amp; Car Shows</option>
                  <option value="feed">Social Community Feed</option>
                  <option value="home">R&amp;R AUTOBODY Home</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-[#9ca3af] mb-1">Button Label</label>
                <input
                  type="text"
                  required
                  value={adCtaLabel}
                  onChange={(e) => setAdCtaLabel(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-sm text-white"
                />
              </div>
            </div>

            <div className="space-y-2">
              <label className="block text-xs text-[#9ca3af]">Advertisement Photo</label>
              <div className="flex flex-wrap items-center gap-2">
                <label className="px-3 py-2 rounded-lg bg-[#191d26] border border-white/15 text-xs text-white cursor-pointer inline-flex items-center gap-1.5">
                  <Upload className="w-3.5 h-3.5" />
                  {uploadingAdImg ? 'Uploading...' : 'Upload Photo'}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    onChange={(e) => void handleUploadAdImage(e.target.files?.[0])}
                  />
                </label>
                <button
                  type="button"
                  onClick={() => setAdImageUrl(RNR_SHOWCASE_IMAGES.carshowPaint)}
                  className="px-2.5 py-1.5 rounded bg-white/5 text-[11px] text-[#cbd5e1]"
                >
                  Show Paint Photo
                </button>
                <button
                  type="button"
                  onClick={() => setAdImageUrl(DEFAULT_VIP_IMAGES.trunkCustom)}
                  className="px-2.5 py-1.5 rounded bg-white/5 text-[11px] text-[#cbd5e1]"
                >
                  VIP Trunk Photo
                </button>
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs text-[#d1d5db] cursor-pointer">
              <input
                type="checkbox"
                checked={adIsSponsored}
                onChange={(e) => setAdIsSponsored(e.target.checked)}
                className="accent-[#d4af37]"
              />
              Mark as Sponsored Automotive Business Advertisement
            </label>

            <button
              type="submit"
              disabled={savingAd || uploadingAdImg}
              className="w-full py-2.5 rounded-lg bg-[#dc2626] hover:bg-[#b91c1c] disabled:opacity-50 text-white text-sm font-semibold"
            >
              {savingAd ? 'Publishing...' : 'Publish Advertisement'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
