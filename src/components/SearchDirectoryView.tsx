import { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  Camera,
  CheckCircle2,
  Clock,
  Crown,
  Hash,
  MapPin,
  Search,
  ShoppingBag,
  Store,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { isSafeMediaUrl } from '../lib/platformFirebase';
import {
  ACCOUNT_TYPE_LABELS,
  type AutomotiveClub,
  type EventListing,
  type MarketplaceListing,
  type NavTab,
  type PublicProfile,
  type ReelItem,
  type ServiceDirectoryProfile,
  type SocialPost,
  type UserStorefront,
  type VipServiceListing,
} from '../types/platform';

interface SearchDirectoryViewProps {
  query: string;
  onQueryChange: (q: string) => void;
  profiles: PublicProfile[];
  storefronts: UserStorefront[];
  clubs: AutomotiveClub[];
  serviceProfiles: ServiceDirectoryProfile[];
  listings: MarketplaceListing[];
  vipServices: VipServiceListing[];
  events: EventListing[];
  posts: SocialPost[];
  reels: ReelItem[];
  followingIds: string[];
  blockedUids: string[];
  myProfile: PublicProfile | null;
  onOpenProfile: (uid: string) => void;
  onOpenStorefront: (uid: string) => void;
  onToggleFollow: (profile: PublicProfile) => Promise<void>;
  onOpenListing: (listing: MarketplaceListing) => void;
  onNavigateTab: (tab: NavTab) => void;
}

type SearchScope =
  | 'all'
  | 'users'
  | 'storefronts'
  | 'clubs'
  | 'talent'
  | 'products'
  | 'events'
  | 'hashtags';

const RECENT_SEARCHES_KEY = 'rr_recent_searches';

export function SearchDirectoryView({
  query,
  onQueryChange,
  profiles,
  storefronts,
  clubs,
  serviceProfiles,
  listings,
  vipServices,
  events,
  posts,
  reels,
  followingIds,
  blockedUids,
  myProfile,
  onOpenProfile,
  onOpenStorefront,
  onToggleFollow,
  onOpenListing,
  onNavigateTab,
}: SearchDirectoryViewProps) {
  const [scope, setScope] = useState<SearchScope>('all');
  const [recentSearches, setRecentSearches] = useState<string[]>(() => {
    try {
      const raw = window.localStorage.getItem(RECENT_SEARCHES_KEY);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });

  const q = query.trim().toLowerCase();

  const saveRecentSearch = (term: string) => {
    const clean = term.trim();
    if (clean.length < 2) return;
    const next = [clean, ...recentSearches.filter((t) => t.toLowerCase() !== clean.toLowerCase())].slice(0, 8);
    setRecentSearches(next);
    try {
      window.localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage failures
    }
  };

  useEffect(() => {
    if (q.length >= 2) {
      const timer = setTimeout(() => saveRecentSearch(query), 800);
      return () => clearTimeout(timer);
    }
  }, [query]); // eslint-disable-line react-hooks/exhaustive-deps

  const activeProfiles = useMemo(
    () => profiles.filter((p) => !blockedUids.includes(p.uid)),
    [profiles, blockedUids],
  );

  const matchedProfiles = useMemo(() => {
    if (!q) return activeProfiles.slice(0, 8);
    return activeProfiles.filter(
      (p) =>
        p.displayName.toLowerCase().includes(q) ||
        p.username.toLowerCase().includes(q) ||
        p.businessName.toLowerCase().includes(q) ||
        (p.location || p.businessLocation).toLowerCase().includes(q) ||
        (p.roles || []).some((r) => r.toLowerCase().includes(q)) ||
        p.interests.some((i) => i.toLowerCase().includes(q)),
    );
  }, [activeProfiles, q]);

  const matchedStorefronts = useMemo(() => {
    const active = storefronts.filter((s) => !blockedUids.includes(s.uid));
    if (!q) return active.slice(0, 6);
    return active.filter(
      (s) =>
        s.storefrontName.toLowerCase().includes(q) ||
        s.ownerName.toLowerCase().includes(q) ||
        s.ownerUsername.toLowerCase().includes(q) ||
        s.description.toLowerCase().includes(q) ||
        s.location.toLowerCase().includes(q) ||
        s.portfolioCategories.some((c) => c.toLowerCase().includes(q)),
    );
  }, [storefronts, blockedUids, q]);

  const matchedClubs = useMemo(() => {
    if (!q) return clubs.slice(0, 6);
    return clubs.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.category.toLowerCase().includes(q) ||
        c.location.toLowerCase().includes(q) ||
        c.description.toLowerCase().includes(q),
    );
  }, [clubs, q]);

  const matchedTalent = useMemo(() => {
    const active = serviceProfiles.filter((s) => !blockedUids.includes(s.uid));
    if (!q) return active.slice(0, 6);
    return active.filter(
      (s) =>
        s.displayName.toLowerCase().includes(q) ||
        s.username.toLowerCase().includes(q) ||
        s.roleType.toLowerCase().includes(q) ||
        s.location.toLowerCase().includes(q) ||
        s.categories.some((c) => c.toLowerCase().includes(q)),
    );
  }, [serviceProfiles, blockedUids, q]);

  const matchedListings = useMemo(() => {
    const active = listings.filter((l) => l.status === 'active');
    if (!q) return active.slice(0, 6);
    return active.filter(
      (l) =>
        l.title.toLowerCase().includes(q) ||
        l.category.toLowerCase().includes(q) ||
        l.description.toLowerCase().includes(q) ||
        l.location.toLowerCase().includes(q),
    );
  }, [listings, q]);

  const matchedVipServices = useMemo(() => {
    const active = vipServices.filter((v) => v.status === 'active');
    if (!q) return active.slice(0, 4);
    return active.filter(
      (v) =>
        v.title.toLowerCase().includes(q) ||
        v.category.toLowerCase().includes(q) ||
        v.description.toLowerCase().includes(q) ||
        v.specialties.some((sp) => sp.toLowerCase().includes(q)),
    );
  }, [vipServices, q]);

  const matchedEvents = useMemo(() => {
    if (!q) return events.slice(0, 4);
    return events.filter(
      (e) =>
        e.title.toLowerCase().includes(q) ||
        e.category.toLowerCase().includes(q) ||
        e.location.toLowerCase().includes(q) ||
        e.organizerName.toLowerCase().includes(q),
    );
  }, [events, q]);

  const allHashtags = useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of posts) {
      for (const h of p.hashtags) {
        const clean = h.toLowerCase();
        counts.set(clean, (counts.get(clean) || 0) + 1);
      }
    }
    for (const r of reels) {
      for (const h of r.hashtags) {
        const clean = h.toLowerCase();
        counts.set(clean, (counts.get(clean) || 0) + 1);
      }
    }
    const list = Array.from(counts.entries())
      .map(([tag, count]) => ({ tag, count }))
      .sort((a, b) => b.count - a.count);
    if (!q) return list.slice(0, 18);
    const cleanedQ = q.replace(/^#/, '');
    return list.filter((item) => item.tag.includes(cleanedQ));
  }, [posts, reels, q]);

  const matchedTaggedPosts = useMemo(() => {
    if (!q) return [];
    const cleanedQ = q.replace(/^#/, '');
    return posts.filter(
      (p) =>
        p.caption.toLowerCase().includes(q) ||
        p.vehicleTag.toLowerCase().includes(q) ||
        p.hashtags.some((h) => h.toLowerCase().includes(cleanedQ)),
    );
  }, [posts, q]);

  const quickSuggestions = ['Candy Paint', 'Widebody', 'VIP Trunk', 'Photographer', 'Car Show Model', 'Bumper'];

  return (
    <div className="space-y-5">
      {/* Global Search Header */}
      <div className="bg-[#12141a] border border-white/10 rounded-xl p-4 sm:p-5 space-y-3">
        <div className="relative">
          <Search className="w-4 h-4 text-[#9ca3af] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            placeholder="Search people, shops, storefronts, clubs, models, photographers, parts, events, #hashtags..."
            className="w-full pl-10 pr-9 py-2.5 rounded-lg bg-[#0a0b0e] border border-white/15 text-sm text-white focus:outline-none focus:border-[#dc2626]"
          />
          {query && (
            <button
              type="button"
              onClick={() => onQueryChange('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-[#9ca3af] hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Category Filter Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {(
            [
              ['all', 'All Results'],
              ['users', `People & Shops (${matchedProfiles.length})`],
              ['storefronts', `Storefronts (${matchedStorefronts.length})`],
              ['clubs', `Clubs (${matchedClubs.length})`],
              ['talent', `Models & Photo (${matchedTalent.length})`],
              ['products', `Products & VIP (${matchedListings.length + matchedVipServices.length})`],
              ['events', `Events (${matchedEvents.length})`],
              ['hashtags', `Hashtags (${allHashtags.length})`],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setScope(key)}
              className={`shrink-0 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap ${
                scope === key
                  ? 'bg-[#dc2626] text-white'
                  : 'bg-[#1a1d24] text-[#9ca3af] hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Recent Searches & Suggestions */}
        {!q && (
          <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
            {recentSearches.length > 0 && (
              <>
                <span className="text-[#9ca3af] flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5" /> Recent:
                </span>
                {recentSearches.map((term) => (
                  <button
                    key={term}
                    type="button"
                    onClick={() => onQueryChange(term)}
                    className="px-2.5 py-1 rounded-md bg-[#0a0b0e] border border-white/10 text-[#d1d5db] hover:text-white"
                  >
                    {term}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    setRecentSearches([]);
                    window.localStorage.removeItem(RECENT_SEARCHES_KEY);
                  }}
                  className="text-[11px] text-[#6b7280] hover:text-white underline"
                >
                  Clear
                </button>
              </>
            )}
            <span className="text-[#9ca3af] ml-auto hidden sm:inline">Popular:</span>
            {quickSuggestions.map((sug) => (
              <button
                key={sug}
                type="button"
                onClick={() => onQueryChange(sug)}
                className="px-2 py-0.5 rounded bg-white/5 text-[#93c5fd] hover:bg-white/10 text-[11px]"
              >
                {sug}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* People & Shops */}
      {(scope === 'all' || scope === 'users') && (
        <section className="space-y-3">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Users className="w-4 h-4 text-[#dc2626]" />
            People, Auto Body Shops &amp; Builders ({matchedProfiles.length})
          </h3>
          {matchedProfiles.length === 0 ? (
            <p className="text-xs text-[#6b7280] bg-[#12141a] border border-white/10 rounded-xl p-4">
              No matching user or business accounts found.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {matchedProfiles.map((prof) => {
                const isFollowing = followingIds.includes(prof.uid);
                const isSelf = myProfile?.uid === prof.uid;
                return (
                  <div
                    key={prof.uid}
                    className="bg-[#12141a] border border-white/10 rounded-xl p-4 flex items-center justify-between gap-3"
                  >
                    <button
                      type="button"
                      onClick={() => onOpenProfile(prof.uid)}
                      className="flex items-center gap-3 text-left min-w-0"
                    >
                      <div className="w-12 h-12 rounded-full bg-[#1a1d24] overflow-hidden shrink-0 flex items-center justify-center text-sm font-bold text-white">
                        {prof.avatarUrl && isSafeMediaUrl(prof.avatarUrl) ? (
                          <img
                            src={prof.avatarUrl}
                            alt={prof.displayName}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          prof.displayName.slice(0, 2).toUpperCase()
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-sm font-semibold text-white truncate hover:underline">
                            {prof.businessName || prof.displayName}
                          </span>
                          {prof.verifiedBadge && <CheckCircle2 className="w-3.5 h-3.5 text-[#3b82f6] shrink-0" />}
                        </div>
                        <p className="text-xs text-[#9ca3af] font-mono truncate">
                          @{prof.username} · {ACCOUNT_TYPE_LABELS[prof.accountType]}
                        </p>
                        {(prof.location || prof.businessLocation) && (
                          <p className="text-[11px] text-[#6b7280] flex items-center gap-1 truncate">
                            <MapPin className="w-3 h-3 shrink-0" />
                            {prof.location || prof.businessLocation}
                          </p>
                        )}
                      </div>
                    </button>

                    <div className="flex flex-col sm:flex-row items-end sm:items-center gap-1.5 shrink-0">
                      {!isSelf && (
                        <button
                          type="button"
                          onClick={() => void onToggleFollow(prof)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 whitespace-nowrap ${
                            isFollowing
                              ? 'bg-[#1a1d24] border border-white/15 text-white'
                              : 'bg-[#dc2626] hover:bg-[#b91c1c] text-white'
                          }`}
                        >
                          {isFollowing ? <UserCheck className="w-3.5 h-3.5" /> : <UserPlus className="w-3.5 h-3.5" />}
                          {isFollowing ? 'Following' : 'Follow'}
                        </button>
                      )}
                      {prof.storefrontEnabled && (
                        <button
                          type="button"
                          onClick={() => onOpenStorefront(prof.uid)}
                          className="p-2 rounded-lg bg-[#1a1d24] border border-white/10 text-[#9ca3af] hover:text-white"
                          title="Visit Storefront"
                        >
                          <Store className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Personal Storefronts */}
      {(scope === 'all' || scope === 'storefronts') && (
        <section className="space-y-3">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Store className="w-4 h-4 text-[#f3d478]" />
            Member Storefronts &amp; Portfolios ({matchedStorefronts.length})
          </h3>
          {matchedStorefronts.length === 0 ? (
            <p className="text-xs text-[#6b7280] bg-[#12141a] border border-white/10 rounded-xl p-4">
              No matching storefronts found.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {matchedStorefronts.map((sf) => (
                <button
                  key={sf.uid}
                  type="button"
                  onClick={() => onOpenStorefront(sf.uid)}
                  className="bg-[#12141a] border border-white/10 hover:border-white/25 rounded-xl p-4 text-left flex items-center gap-3"
                >
                  <div className="w-12 h-12 rounded-xl bg-[#0a0b0e] overflow-hidden shrink-0 flex items-center justify-center text-sm font-bold text-white">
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
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold text-white truncate">{sf.storefrontName}</p>
                    <p className="text-xs text-[#9ca3af] truncate">
                      @{sf.ownerUsername} · {sf.location || 'Automotive Portfolio'}
                    </p>
                    {sf.description && (
                      <p className="text-[11px] text-[#6b7280] line-clamp-1 mt-0.5">{sf.description}</p>
                    )}
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Clubs */}
      {(scope === 'all' || scope === 'clubs') && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <Users className="w-4 h-4 text-[#3b82f6]" />
              Automotive Clubs ({matchedClubs.length})
            </h3>
            <button
              type="button"
              onClick={() => onNavigateTab('clubs')}
              className="text-xs text-[#3b82f6] hover:underline"
            >
              Open Clubs Hub
            </button>
          </div>
          {matchedClubs.length === 0 ? (
            <p className="text-xs text-[#6b7280] bg-[#12141a] border border-white/10 rounded-xl p-4">
              No matching automotive clubs found.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {matchedClubs.map((club) => (
                <button
                  key={club.id}
                  type="button"
                  onClick={() => onNavigateTab('clubs')}
                  className="bg-[#12141a] border border-white/10 hover:border-white/25 rounded-xl p-4 text-left space-y-1.5"
                >
                  <p className="text-[11px] font-mono text-[#93c5fd]">
                    {club.category} · {club.isPrivate ? 'Private Club' : 'Public Club'}
                  </p>
                  <p className="text-sm font-bold text-white">{club.name}</p>
                  <p className="text-xs text-[#9ca3af] line-clamp-1">
                    {club.location} · {club.membersCount} members · Pres. {club.presidentName}
                  </p>
                </button>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Models & Photographers */}
      {(scope === 'all' || scope === 'talent') && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <Camera className="w-4 h-4 text-[#f3d478]" />
              Models &amp; Photographers ({matchedTalent.length})
            </h3>
            <button
              type="button"
              onClick={() => onNavigateTab('services')}
              className="text-xs text-[#f3d478] hover:underline"
            >
              Open Services Directory
            </button>
          </div>
          {matchedTalent.length === 0 ? (
            <p className="text-xs text-[#6b7280] bg-[#12141a] border border-white/10 rounded-xl p-4">
              No matching models or photographers found.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {matchedTalent.map((talent) => (
                <button
                  key={talent.uid}
                  type="button"
                  onClick={() => onNavigateTab('services')}
                  className="bg-[#12141a] border border-white/10 hover:border-[#d4af37]/40 rounded-xl p-4 text-left flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-[11px] font-mono text-[#f3d478] uppercase">
                      {talent.roleType}
                    </p>
                    <p className="text-sm font-bold text-white truncate">{talent.displayName}</p>
                    <p className="text-xs text-[#9ca3af] truncate">
                      {talent.categories.join(', ')} · {talent.location}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    {talent.pricingApproved && talent.approvedPriceUsd > 0 ? (
                      <p className="text-sm font-bold text-emerald-400 tabular-nums">
                        ${talent.approvedPriceUsd.toFixed(0)}
                      </p>
                    ) : (
                      <p className="text-[11px] text-[#6b7280]">Owner Rate</p>
                    )}
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Marketplace Products & VIP Services */}
      {(scope === 'all' || scope === 'products') && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <ShoppingBag className="w-4 h-4 text-emerald-400" />
              Products &amp; Automotive Services ({matchedListings.length + matchedVipServices.length})
            </h3>
            <button
              type="button"
              onClick={() => onNavigateTab('marketplace')}
              className="text-xs text-[#3b82f6] hover:underline"
            >
              Marketplace
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {matchedListings.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onOpenListing(item)}
                className="bg-[#12141a] border border-white/10 rounded-xl overflow-hidden text-left hover:border-white/25"
              >
                <div className="h-28 bg-black">
                  {item.imageUrls[0] && isSafeMediaUrl(item.imageUrls[0]) && (
                    <img
                      src={item.imageUrls[0]}
                      alt={item.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  )}
                </div>
                <div className="p-3">
                  <p className="text-[11px] font-mono text-[#9ca3af] truncate">{item.category}</p>
                  <p className="text-xs font-bold text-white truncate mt-0.5">{item.title}</p>
                  <p className="text-sm font-bold text-emerald-400 tabular-nums mt-1">
                    ${item.price.toFixed(2)}
                  </p>
                </div>
              </button>
            ))}

            {matchedVipServices.map((svc) => (
              <button
                key={svc.id}
                type="button"
                onClick={() => onNavigateTab('vip_customs')}
                className="bg-[#12141a] border border-[#d4af37]/30 rounded-xl overflow-hidden text-left hover:border-[#d4af37]/60"
              >
                <div className="h-28 bg-black">
                  {svc.imageUrls[0] && isSafeMediaUrl(svc.imageUrls[0]) && (
                    <img
                      src={svc.imageUrls[0]}
                      alt={svc.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  )}
                </div>
                <div className="p-3">
                  <p className="text-[11px] font-mono text-[#d4af37] flex items-center gap-1 truncate">
                    <Crown className="w-3 h-3" /> {svc.category}
                  </p>
                  <p className="text-xs font-bold text-white truncate mt-0.5">{svc.title}</p>
                  <p className="text-sm font-bold text-white tabular-nums mt-1">
                    From ${svc.startingPrice.toFixed(0)}
                  </p>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Events */}
      {(scope === 'all' || scope === 'events') && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <Calendar className="w-4 h-4 text-[#f87171]" />
              Car Shows &amp; Events ({matchedEvents.length})
            </h3>
            <button
              type="button"
              onClick={() => onNavigateTab('events')}
              className="text-xs text-[#f87171] hover:underline"
            >
              View All Events
            </button>
          </div>
          {matchedEvents.length === 0 ? (
            <p className="text-xs text-[#6b7280] bg-[#12141a] border border-white/10 rounded-xl p-4">
              No matching events found.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {matchedEvents.map((ev) => (
                <button
                  key={ev.id}
                  type="button"
                  onClick={() => onNavigateTab('events')}
                  className="bg-[#12141a] border border-white/10 hover:border-white/25 rounded-xl p-4 text-left space-y-1"
                >
                  <p className="text-[11px] font-mono text-[#f87171]">
                    {ev.eventDate} · {ev.category}
                  </p>
                  <p className="text-sm font-bold text-white">{ev.title}</p>
                  <p className="text-xs text-[#9ca3af] truncate">{ev.location}</p>
                </button>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Hashtags & Tagged Posts */}
      {(scope === 'all' || scope === 'hashtags') && (
        <section className="space-y-3">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Hash className="w-4 h-4 text-[#f87171]" />
            Trending Hashtags &amp; Posts
          </h3>
          <div className="bg-[#12141a] border border-white/10 rounded-xl p-4 flex flex-wrap gap-2">
            {allHashtags.length === 0 ? (
              <p className="text-xs text-[#6b7280]">No matching hashtags yet.</p>
            ) : (
              allHashtags.map(({ tag, count }) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => onQueryChange(`#${tag}`)}
                  className="px-3 py-1.5 rounded-lg bg-[#0a0b0e] border border-white/10 hover:border-[#dc2626] text-xs font-mono text-[#f87171] tabular-nums"
                >
                  #{tag} ({count})
                </button>
              ))
            )}
          </div>

          {matchedTaggedPosts.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {matchedTaggedPosts.slice(0, 6).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onOpenProfile(p.authorId)}
                  className="bg-[#12141a] border border-white/10 rounded-xl p-3 text-left space-y-1.5 hover:border-white/25"
                >
                  <p className="text-xs font-semibold text-white">{p.authorName}</p>
                  <p className="text-xs text-[#9ca3af] line-clamp-2">{p.caption}</p>
                </button>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
