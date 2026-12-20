import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import { Bell, CheckCircle2, X } from 'lucide-react';
import { AuthLandingView } from './components/AuthLandingView';
import { ClubsView } from './components/ClubsView';
import { ProfileView } from './components/DiscoverAndProfileView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { EventsView } from './components/EventsView';
import { HomeRnRView } from './components/HomeRnRView';
import { MarketplaceView } from './components/MarketplaceView';
import { MessagesView } from './components/MessagesView';
import { OwnerAdminView } from './components/OwnerAdminView';
import { PlatformShell, type AccountMenuAction } from './components/PlatformShell';
import { ReelsView } from './components/ReelsView';
import { SearchDirectoryView } from './components/SearchDirectoryView';
import { SellerDashboardView } from './components/SellerDashboardView';
import { ServicesDirectoryView } from './components/ServicesDirectoryView';
import { SocialFeedView } from './components/SocialFeedView';
import { StorefrontPortfolioView } from './components/StorefrontPortfolioView';
import { StoriesBar } from './components/StoriesBar';
import { VipCustomsView } from './components/VipCustomsView';
import {
  auth,
  DEFAULT_PLATFORM_CONFIG,
  DEFAULT_SERVICE_CATALOG_RATES,
  ensureUserAccountDocs,
  fetchActiveStories,
  fetchAllPublicProfiles,
  fetchAnnouncements,
  fetchBlockedUids,
  fetchClubs,
  fetchEvents,
  fetchFeedPosts,
  fetchFollowingIds,
  fetchMarketplaceListings,
  fetchMyClientBookings,
  fetchMyProviderBookings,
  fetchPlatformConfig,
  fetchReels,
  fetchSavedEventIds,
  fetchSavedPostIds,
  fetchSavedShowcaseIds,
  fetchServiceCatalogRates,
  fetchServiceDirectoryProfiles,
  fetchShopAds,
  fetchStorefrontItems,
  fetchUserStorefronts,
  fetchVipMemberships,
  fetchVipServices,
  fetchVipShowcases,
  markNotificationRead,
  resolveOwnerStatus,
  submitModerationReport,
  subscribeToNotifications,
  toggleFollowUser,
} from './lib/platformFirebase';
import type {
  AccountType,
  AnnouncementItem,
  AutomotiveClub,
  DirectoryBookingRequest,
  EventListing,
  MarketplaceListing,
  ModerationReport,
  NavTab,
  NotificationItem,
  PlatformCommerceConfig,
  PublicProfile,
  ReelItem,
  ServiceCatalogRates,
  ServiceDirectoryProfile,
  ShopAdvertisement,
  SiteOwnersConfig,
  SocialPost,
  StorefrontItem,
  StoryItem,
  UserPrivateAccount,
  UserStorefront,
  VipBusinessMembership,
  VipProjectShowcase,
  VipServiceListing,
} from './types/platform';

function RnRAutobodyApp() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [showAuthPortal, setShowAuthPortal] = useState(false);

  const [isOwner, setIsOwner] = useState(false);
  const [isPrimaryOwner, setIsPrimaryOwner] = useState(false);
  const [ownersConfig, setOwnersConfig] = useState<SiteOwnersConfig | null>(null);
  const [platformConfig, setPlatformConfig] = useState<PlatformCommerceConfig>(DEFAULT_PLATFORM_CONFIG);

  const [myPrivateAccount, setMyPrivateAccount] = useState<UserPrivateAccount | null>(null);
  const [myProfile, setMyProfile] = useState<PublicProfile | null>(null);

  const [activeTab, setActiveTab] = useState<NavTab>('home');
  const [globalSearchQuery, setGlobalSearchQuery] = useState('');
  const [selectedVipCategory, setSelectedVipCategory] = useState<string | undefined>(undefined);
  const [selectedProfileUid, setSelectedProfileUid] = useState<string | null>(null);
  const [storefrontTargetUid, setStorefrontTargetUid] = useState<string | null>(null);
  const [profileInitSubTab, setProfileInitSubTab] = useState<
    'posts' | 'listings' | 'reels' | 'portfolio' | 'services' | 'clubs' | 'settings' | 'privacy'
  >('portfolio');
  const [profileInitEdit, setProfileInitEdit] = useState(false);
  const [profileFollowModal, setProfileFollowModal] = useState<'followers' | 'following' | null>(null);

  const [selectedListingExternal, setSelectedListingExternal] = useState<MarketplaceListing | null>(null);
  const [initialChatPeer, setInitialChatPeer] = useState<{
    uid: string;
    name: string;
    sharedListing?: MarketplaceListing | null;
  } | null>(null);

  const [profiles, setProfiles] = useState<PublicProfile[]>([]);
  const [posts, setPosts] = useState<SocialPost[]>([]);
  const [stories, setStories] = useState<StoryItem[]>([]);
  const [reels, setReels] = useState<ReelItem[]>([]);
  const [listings, setListings] = useState<MarketplaceListing[]>([]);
  const [announcements, setAnnouncements] = useState<AnnouncementItem[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

  const [shopAds, setShopAds] = useState<ShopAdvertisement[]>([]);
  const [vipServices, setVipServices] = useState<VipServiceListing[]>([]);
  const [vipShowcases, setVipShowcases] = useState<VipProjectShowcase[]>([]);
  const [vipMemberships, setVipMemberships] = useState<VipBusinessMembership[]>([]);

  const [storefronts, setStorefronts] = useState<UserStorefront[]>([]);
  const [storefrontItems, setStorefrontItems] = useState<StorefrontItem[]>([]);
  const [serviceProfiles, setServiceProfiles] = useState<ServiceDirectoryProfile[]>([]);
  const [serviceRates, setServiceRates] = useState<ServiceCatalogRates>(DEFAULT_SERVICE_CATALOG_RATES);
  const [clientBookings, setClientBookings] = useState<DirectoryBookingRequest[]>([]);
  const [providerBookings, setProviderBookings] = useState<DirectoryBookingRequest[]>([]);
  const [clubs, setClubs] = useState<AutomotiveClub[]>([]);
  const [events, setEvents] = useState<EventListing[]>([]);

  const [followingIds, setFollowingIds] = useState<string[]>([]);
  const [blockedUids, setBlockedUids] = useState<string[]>([]);
  const [savedPostIds, setSavedPostIds] = useState<string[]>([]);
  const [savedShowcaseIds, setSavedShowcaseIds] = useState<string[]>([]);
  const [savedEventIds, setSavedEventIds] = useState<string[]>([]);

  const [onlineUserIds, setOnlineUserIds] = useState<string[]>([]);
  const [typingByThread, setTypingByThread] = useState<Record<string, string[]>>({});
  const wsRef = useRef<WebSocket | null>(null);

  const [reportTarget, setReportTarget] = useState<{
    targetType: ModerationReport['targetType'];
    targetId: string;
    label: string;
  } | null>(null);
  const [reportReason, setReportReason] = useState('');
  const [reportSent, setReportSent] = useState(false);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  const refreshPublicData = useCallback(async () => {
    const [
      cfg,
      profs,
      pst,
      str,
      rls,
      lst,
      ann,
      ads,
      vSvc,
      vShw,
      vMem,
      sfList,
      sfItems,
      svcProfs,
      svcRates,
      clubList,
      eventList,
    ] = await Promise.all([
      fetchPlatformConfig(),
      fetchAllPublicProfiles(),
      fetchFeedPosts(),
      fetchActiveStories(),
      fetchReels(),
      fetchMarketplaceListings(),
      fetchAnnouncements(),
      fetchShopAds(),
      fetchVipServices(),
      fetchVipShowcases(),
      fetchVipMemberships(),
      fetchUserStorefronts(),
      fetchStorefrontItems(),
      fetchServiceDirectoryProfiles(),
      fetchServiceCatalogRates(),
      fetchClubs(),
      fetchEvents(),
    ]);
    setPlatformConfig(cfg);
    setProfiles(profs);
    setPosts(pst);
    setStories(str);
    setReels(rls);
    setListings(lst);
    setAnnouncements(ann);
    setShopAds(ads);
    setVipServices(vSvc);
    setVipShowcases(vShw);
    setVipMemberships(vMem);
    setStorefronts(sfList);
    setStorefrontItems(sfItems);
    setServiceProfiles(svcProfs);
    setServiceRates(svcRates);
    setClubs(clubList);
    setEvents(eventList);
  }, []);

  const refreshVipData = useCallback(async () => {
    const [vSvc, vShw, vMem] = await Promise.all([
      fetchVipServices(),
      fetchVipShowcases(),
      fetchVipMemberships(),
    ]);
    setVipServices(vSvc);
    setVipShowcases(vShw);
    setVipMemberships(vMem);
    if (user?.emailVerified) {
      const svSh = await fetchSavedShowcaseIds(user.uid);
      setSavedShowcaseIds(svSh);
    }
  }, [user]);

  const refreshDirectoryData = useCallback(async () => {
    const [svcProfs, svcRates, cliBk, prvBk] = await Promise.all([
      fetchServiceDirectoryProfiles(),
      fetchServiceCatalogRates(),
      user?.emailVerified ? fetchMyClientBookings(user.uid) : Promise.resolve([]),
      user?.emailVerified ? fetchMyProviderBookings(user.uid) : Promise.resolve([]),
    ]);
    setServiceProfiles(svcProfs);
    setServiceRates(svcRates);
    setClientBookings(cliBk);
    setProviderBookings(prvBk);
  }, [user]);

  const refreshAccountAndSocial = useCallback(
    async (signupMeta?: {
      displayName: string;
      username: string;
      accountType: AccountType;
      businessName: string;
    }) => {
      if (!user || !user.emailVerified) {
        setMyProfile(null);
        setMyPrivateAccount(null);
        setIsOwner(false);
        setIsPrimaryOwner(false);
        setOwnersConfig(null);
        setFollowingIds([]);
        setBlockedUids([]);
        setSavedPostIds([]);
        setSavedShowcaseIds([]);
        setSavedEventIds([]);
        setClientBookings([]);
        setProviderBookings([]);
        return;
      }

      let pendingMeta = signupMeta;
      if (!pendingMeta) {
        try {
          const raw = window.localStorage.getItem('apexline_pending_signup');
          if (raw) pendingMeta = JSON.parse(raw) as typeof pendingMeta;
        } catch {
          // Ignore storage error
        }
      }

      const [{ privateAccount, profile }, ownerStatus, flw, blk, svd, svSh, svEv, cliBk, prvBk] =
        await Promise.all([
          ensureUserAccountDocs(user, pendingMeta),
          resolveOwnerStatus(user),
          fetchFollowingIds(user.uid),
          fetchBlockedUids(user.uid),
          fetchSavedPostIds(user.uid),
          fetchSavedShowcaseIds(user.uid),
          fetchSavedEventIds(user.uid),
          fetchMyClientBookings(user.uid),
          fetchMyProviderBookings(user.uid),
        ]);

      if (pendingMeta) {
        try {
          window.localStorage.removeItem('apexline_pending_signup');
        } catch {
          // Ignore
        }
      }

      setMyPrivateAccount(privateAccount);
      setMyProfile(profile);
      setIsOwner(ownerStatus.isOwner);
      setIsPrimaryOwner(ownerStatus.isPrimary);
      setOwnersConfig(ownerStatus.ownersConfig);
      setFollowingIds(flw);
      setBlockedUids(blk);
      setSavedPostIds(svd);
      setSavedShowcaseIds(svSh);
      setSavedEventIds(svEv);
      setClientBookings(cliBk);
      setProviderBookings(prvBk);
      setShowAuthPortal(false);
    },
    [user],
  );

  useEffect(() => {
    void refreshPublicData();
  }, [refreshPublicData]);

  useEffect(() => {
    if (!authReady) return;
    void refreshAccountAndSocial().then(() => fetchAllPublicProfiles().then(setProfiles));
  }, [authReady, refreshAccountAndSocial]);

  // Real-time Notifications Listener
  useEffect(() => {
    if (!user || !user.emailVerified) {
      setNotifications([]);
      return;
    }
    return subscribeToNotifications(user.uid, setNotifications);
  }, [user]);

  // Real-time WebSocket Presence & Typing Hub
  useEffect(() => {
    if (!user || !user.emailVerified) {
      wsRef.current?.close();
      wsRef.current = null;
      setOnlineUserIds([]);
      return;
    }

    let active = true;
    const connect = async () => {
      const token = await user.getIdToken();
      if (!active) return;
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const socket = new WebSocket(`${proto}//${window.location.host}/ws`);
      wsRef.current = socket;

      socket.onopen = () => {
        socket.send(JSON.stringify({ type: 'auth', token }));
      };

      socket.onmessage = (event) => {
        try {
          const msg = JSON.parse(String(event.data)) as {
            type?: string;
            onlineUserIds?: string[];
            threadId?: string;
            senderId?: string;
            isTyping?: boolean;
          };
          if (msg.type === 'presence:list' && Array.isArray(msg.onlineUserIds)) {
            setOnlineUserIds(msg.onlineUserIds);
          } else if (msg.type === 'typing' && msg.threadId && msg.senderId) {
            setTypingByThread((prev) => {
              const cur = prev[msg.threadId!] || [];
              const next = msg.isTyping
                ? Array.from(new Set([...cur, msg.senderId!]))
                : cur.filter((id) => id !== msg.senderId);
              return { ...prev, [msg.threadId!]: next };
            });
          }
        } catch {
          // Ignore malformed WS message
        }
      };
    };

    void connect();
    return () => {
      active = false;
      wsRef.current?.close();
      wsRef.current = null;
    };
  }, [user]);

  const handleSendTyping = (threadId: string, recipientIds: string[], isTyping: boolean) => {
    const ws = wsRef.current;
    if (!ws || ws.readyState !== WebSocket.OPEN) return;
    ws.send(JSON.stringify({ type: 'typing', threadId, recipientIds, isTyping }));
  };

  const handleToggleFollow = async (target: PublicProfile) => {
    if (!myProfile) {
      setShowAuthPortal(true);
      return;
    }
    await toggleFollowUser({
      myProfile,
      targetProfile: target,
      currentlyFollowing: followingIds.includes(target.uid),
    });
    await Promise.all([refreshAccountAndSocial(), fetchAllPublicProfiles().then(setProfiles)]);
  };

  useEffect(() => {
    if (activeTab === 'admin' && !isOwner) {
      setActiveTab('home');
    }
  }, [activeTab, isOwner]);

  const navigateTab = (tab: NavTab) => {
    if (tab === 'admin' && !isOwner) {
      setActiveTab('home');
      return;
    }
    if (tab === 'profile') {
      setSelectedProfileUid(myProfile?.uid || null);
      setProfileInitSubTab('portfolio');
      setProfileInitEdit(false);
      setProfileFollowModal(null);
    }
    if (tab === 'storefront') {
      setStorefrontTargetUid(myProfile?.uid || null);
    }
    if (tab !== 'vip_customs') setSelectedVipCategory(undefined);
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenProfile = (uid: string) => {
    setSelectedProfileUid(uid);
    setProfileInitSubTab('portfolio');
    setProfileInitEdit(false);
    setProfileFollowModal(null);
    setActiveTab('profile');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenStorefront = (uid: string) => {
    setStorefrontTargetUid(uid);
    setActiveTab('storefront');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleAccountMenuAction = (action: AccountMenuAction) => {
    if (action === 'logout') {
      void signOut(auth);
      setActiveTab('home');
      return;
    }
    if (!myProfile) {
      setShowAuthPortal(true);
      return;
    }

    setSelectedProfileUid(myProfile.uid);
    setProfileInitEdit(false);
    setProfileFollowModal(null);

    switch (action) {
      case 'my_profile':
        setProfileInitSubTab('portfolio');
        setActiveTab('profile');
        break;
      case 'edit_profile':
        setProfileInitSubTab('posts');
        setProfileInitEdit(true);
        setActiveTab('profile');
        break;
      case 'my_storefront':
        setStorefrontTargetUid(myProfile.uid);
        setActiveTab('storefront');
        break;
      case 'my_portfolio':
        setProfileInitSubTab('portfolio');
        setActiveTab('profile');
        break;
      case 'my_posts':
        setProfileInitSubTab('posts');
        setActiveTab('profile');
        break;
      case 'my_reels':
        setProfileInitSubTab('reels');
        setActiveTab('profile');
        break;
      case 'my_services':
        setProfileInitSubTab('services');
        setActiveTab('profile');
        break;
      case 'my_followers':
        setProfileInitSubTab('posts');
        setProfileFollowModal('followers');
        setActiveTab('profile');
        break;
      case 'my_following':
        setProfileInitSubTab('posts');
        setProfileFollowModal('following');
        setActiveTab('profile');
        break;
      case 'my_clubs':
        setProfileInitSubTab('clubs');
        setActiveTab('profile');
        break;
      case 'settings':
        setProfileInitSubTab('settings');
        setActiveTab('profile');
        break;
      case 'privacy':
        setProfileInitSubTab('privacy');
        setActiveTab('profile');
        break;
      case 'notifications':
        setActiveTab('notifications');
        break;
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleStartChat = (uid: string, name: string, sharedListing?: MarketplaceListing | null) => {
    if (!myProfile) {
      setShowAuthPortal(true);
      return;
    }
    setInitialChatPeer({ uid, name, sharedListing });
    setActiveTab('messages');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenReport = (
    targetType: ModerationReport['targetType'],
    targetId: string,
    label: string,
  ) => {
    if (!myProfile) {
      setShowAuthPortal(true);
      return;
    }
    setReportTarget({ targetType, targetId, label });
    setReportReason('');
    setReportSent(false);
  };

  const handleSubmitReport = async (e: FormEvent) => {
    e.preventDefault();
    if (!myProfile || !reportTarget || reportReason.trim().length < 4) return;
    await submitModerationReport({
      reporter: myProfile,
      targetType: reportTarget.targetType,
      targetId: reportTarget.targetId,
      reason: reportReason,
    });
    setReportSent(true);
    setTimeout(() => setReportTarget(null), 1200);
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#0a0b0e] flex items-center justify-center text-sm text-[#9ca3af] font-mono">
        Loading R&amp;R AUTOBODY Platform...
      </div>
    );
  }

  if ((user && !user.emailVerified && showAuthPortal) || (user && !user.emailVerified) || showAuthPortal) {
    return (
      <AuthLandingView
        user={user}
        platformConfig={platformConfig}
        onBrowsePublic={() => setShowAuthPortal(false)}
        onAuthUpdated={async (meta) => {
          await refreshAccountAndSocial(meta);
          await refreshPublicData();
        }}
      />
    );
  }

  const viewedProfile =
    selectedProfileUid
      ? profiles.find((p) => p.uid === selectedProfileUid) ||
        (myProfile?.uid === selectedProfileUid ? myProfile : null)
      : myProfile;

  const viewedStorefrontProfile =
    storefrontTargetUid
      ? profiles.find((p) => p.uid === storefrontTargetUid) ||
        (myProfile?.uid === storefrontTargetUid ? myProfile : null)
      : myProfile;

  const suggestedProfiles = profiles.filter(
    (p) => p.uid !== myProfile?.uid && !blockedUids.includes(p.uid),
  );

  return (
    <PlatformShell
      user={user}
      myProfile={myProfile}
      myPrivateAccount={myPrivateAccount}
      isOwner={isOwner}
      activeTab={activeTab}
      platformConfig={platformConfig}
      notifications={notifications}
      announcements={announcements}
      suggestedProfiles={suggestedProfiles}
      followingIds={followingIds}
      globalSearchQuery={globalSearchQuery}
      onSearchQueryChange={setGlobalSearchQuery}
      onSubmitSearch={(q) => {
        setGlobalSearchQuery(q);
        setActiveTab('search');
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }}
      onSelectTab={navigateTab}
      onAccountMenuAction={handleAccountMenuAction}
      onOpenProfile={handleOpenProfile}
      onToggleFollow={handleToggleFollow}
      onOpenAuth={() => setShowAuthPortal(true)}
      onRefreshAccount={() => refreshAccountAndSocial()}
      onRefreshConfig={() => refreshPublicData()}
    >
      {activeTab === 'home' && (
        <HomeRnRView
          user={user}
          myProfile={myProfile}
          isOwner={isOwner}
          platformConfig={platformConfig}
          announcements={announcements}
          shopAds={shopAds}
          listings={listings}
          vipServices={vipServices}
          vipShowcases={vipShowcases}
          vipMemberships={vipMemberships}
          posts={posts}
          reels={reels}
          storefronts={storefronts}
          clubs={clubs}
          events={events}
          onRefreshHome={() => refreshPublicData()}
          onNavigateTab={navigateTab}
          onOpenMarketplaceListing={(item) => {
            setSelectedListingExternal(item);
            setActiveTab('marketplace');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          onOpenVipCategory={(category) => {
            setSelectedVipCategory(category);
            setActiveTab('vip_customs');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          onOpenStorefront={handleOpenStorefront}
          onOpenProfile={handleOpenProfile}
          onRequireAuth={() => setShowAuthPortal(true)}
        />
      )}

      {activeTab === 'search' && (
        <SearchDirectoryView
          query={globalSearchQuery}
          onQueryChange={setGlobalSearchQuery}
          profiles={profiles}
          storefronts={storefronts}
          clubs={clubs}
          serviceProfiles={serviceProfiles}
          listings={listings}
          vipServices={vipServices}
          events={events}
          posts={posts}
          reels={reels}
          followingIds={followingIds}
          blockedUids={blockedUids}
          myProfile={myProfile}
          onOpenProfile={handleOpenProfile}
          onOpenStorefront={handleOpenStorefront}
          onToggleFollow={handleToggleFollow}
          onOpenListing={(item) => {
            setSelectedListingExternal(item);
            setActiveTab('marketplace');
          }}
          onNavigateTab={navigateTab}
        />
      )}

      {activeTab === 'vip_customs' && (
        <VipCustomsView
          user={user}
          myProfile={myProfile}
          myPrivateAccount={myPrivateAccount}
          isOwner={isOwner}
          platformConfig={platformConfig}
          profiles={profiles}
          vipServices={vipServices}
          vipShowcases={vipShowcases}
          vipMemberships={vipMemberships}
          followingIds={followingIds}
          savedShowcaseIds={savedShowcaseIds}
          initialCategory={selectedVipCategory}
          onRefreshVipData={refreshVipData}
          onOpenProfile={handleOpenProfile}
          onToggleFollow={handleToggleFollow}
          onStartChat={(uid, name) => handleStartChat(uid, name)}
          onOpenReport={handleOpenReport}
          onRequireAuth={() => setShowAuthPortal(true)}
        />
      )}

      {activeTab === 'feed' && (
        <>
          <StoriesBar
            user={user}
            myProfile={myProfile}
            isOwner={isOwner}
            stories={stories}
            onRefreshStories={() => fetchActiveStories().then(setStories)}
            onOpenProfile={handleOpenProfile}
            onReplyOpenedChat={(uid, name) => handleStartChat(uid, name)}
            onRequireAuth={() => setShowAuthPortal(true)}
          />
          <SocialFeedView
            user={user}
            myProfile={myProfile}
            isOwner={isOwner}
            posts={posts}
            followingIds={followingIds}
            blockedUids={blockedUids}
            savedPostIds={savedPostIds}
            profiles={profiles}
            onRefreshPosts={() => fetchFeedPosts().then(setPosts)}
            onRefreshSocialMeta={() => refreshAccountAndSocial()}
            onOpenProfile={handleOpenProfile}
            onStartChat={(uid, name) => handleStartChat(uid, name)}
            onOpenReport={handleOpenReport}
            onClickHashtag={(tag) => {
              setGlobalSearchQuery(tag.startsWith('#') ? tag : `#${tag}`);
              setActiveTab('search');
            }}
            onRequireAuth={() => setShowAuthPortal(true)}
          />
        </>
      )}

      {activeTab === 'stories' && (
        <div className="space-y-4">
          <div className="bg-[#12141a] border border-white/10 rounded-xl p-5">
            <h2 className="text-lg font-bold text-white">24-Hour Community Stories</h2>
            <p className="text-xs text-[#9ca3af] mt-0.5">
              Tap any creator ring to watch story photos and short clips, view who watched, or reply privately.
            </p>
          </div>
          <StoriesBar
            user={user}
            myProfile={myProfile}
            isOwner={isOwner}
            stories={stories}
            onRefreshStories={() => fetchActiveStories().then(setStories)}
            onOpenProfile={handleOpenProfile}
            onReplyOpenedChat={(uid, name) => handleStartChat(uid, name)}
            onRequireAuth={() => setShowAuthPortal(true)}
          />
        </div>
      )}

      {activeTab === 'reels' && (
        <ReelsView
          user={user}
          myProfile={myProfile}
          isOwner={isOwner}
          reels={reels}
          followingIds={followingIds}
          blockedUids={blockedUids}
          profiles={profiles}
          listings={listings}
          vipServices={vipServices}
          storefrontItems={storefrontItems}
          serviceProfiles={serviceProfiles}
          onRefreshReels={() => fetchReels().then(setReels)}
          onRefreshSocialMeta={() => refreshAccountAndSocial()}
          onOpenProfile={handleOpenProfile}
          onOpenStorefront={handleOpenStorefront}
          onOpenListing={(item) => {
            setSelectedListingExternal(item);
            setActiveTab('marketplace');
          }}
          onStartChat={(uid, name) => handleStartChat(uid, name)}
          onNavigateTab={navigateTab}
          onOpenReport={handleOpenReport}
          onRequireAuth={() => setShowAuthPortal(true)}
        />
      )}

      {activeTab === 'marketplace' && (
        <MarketplaceView
          user={user}
          myProfile={myProfile}
          platformConfig={platformConfig}
          listings={listings}
          selectedListingExternal={selectedListingExternal}
          onClearExternalListing={() => setSelectedListingExternal(null)}
          onRefreshListings={() => fetchMarketplaceListings().then(setListings)}
          onOpenProfile={handleOpenProfile}
          onInquireSeller={(sid, sname, listing) => handleStartChat(sid, sname, listing)}
          onOpenReport={handleOpenReport}
          onOpenSellerHub={() => setActiveTab('seller')}
          onRequireAuth={() => setShowAuthPortal(true)}
        />
      )}

      {activeTab === 'services' && (
        <ServicesDirectoryView
          user={user}
          myProfile={myProfile}
          profiles={profiles}
          serviceProfiles={serviceProfiles}
          serviceRates={serviceRates}
          clientBookings={clientBookings}
          providerBookings={providerBookings}
          onRefreshDirectory={refreshDirectoryData}
          onOpenProfile={handleOpenProfile}
          onStartChat={(uid, name) => handleStartChat(uid, name)}
          onOpenReport={handleOpenReport}
          onRequireAuth={() => setShowAuthPortal(true)}
        />
      )}

      {activeTab === 'clubs' && (
        <ClubsView
          user={user}
          myProfile={myProfile}
          isOwner={isOwner}
          clubs={clubs}
          events={events}
          onRefreshClubs={() => fetchClubs().then(setClubs)}
          onOpenProfile={handleOpenProfile}
          onNavigateTab={() => navigateTab('events')}
          onOpenReport={handleOpenReport}
          onRequireAuth={() => setShowAuthPortal(true)}
        />
      )}

      {activeTab === 'events' && (
        <EventsView
          user={user}
          myProfile={myProfile}
          isOwner={isOwner}
          events={events}
          clubs={clubs}
          profiles={profiles}
          followingIds={followingIds}
          savedEventIds={savedEventIds}
          onRefreshEvents={() => fetchEvents().then(setEvents)}
          onRefreshSocialMeta={() => refreshAccountAndSocial()}
          onOpenProfile={handleOpenProfile}
          onOpenReport={handleOpenReport}
          onRequireAuth={() => setShowAuthPortal(true)}
        />
      )}

      {activeTab === 'messages' && (
        <MessagesView
          user={user}
          myProfile={myProfile}
          profiles={profiles}
          listings={listings}
          onlineUserIds={onlineUserIds}
          typingByThread={typingByThread}
          initialPeer={initialChatPeer}
          onClearInitialPeer={() => setInitialChatPeer(null)}
          onSendTyping={handleSendTyping}
          onOpenListing={(item) => {
            setSelectedListingExternal(item);
            setActiveTab('marketplace');
          }}
          onRequireAuth={() => setShowAuthPortal(true)}
        />
      )}

      {activeTab === 'notifications' && (
        <div className="bg-[#12141a] border border-white/10 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <Bell className="w-5 h-5 text-[#dc2626]" />
              Notifications ({notifications.filter((n) => !n.read).length} unread)
            </h2>
            {notifications.some((n) => !n.read) && (
              <button
                type="button"
                onClick={() =>
                  void Promise.all(
                    notifications.filter((n) => !n.read).map((n) => markNotificationRead(n.id)),
                  )
                }
                className="px-3 py-1.5 rounded-lg bg-[#1a1d24] hover:bg-white/10 text-xs text-white flex items-center gap-1.5"
              >
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                Mark All Read
              </button>
            )}
          </div>
          {notifications.length === 0 ? (
            <p className="text-xs text-[#9ca3af] py-8 text-center">No notifications yet.</p>
          ) : (
            <div className="space-y-2">
              {notifications.map((n) => (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => void markNotificationRead(n.id)}
                  className={`w-full text-left p-3.5 rounded-xl border transition-colors ${
                    n.read
                      ? 'bg-[#0a0b0e] border-white/10 text-[#9ca3af]'
                      : 'bg-[#dc2626]/10 border-[#dc2626]/30 text-white'
                  }`}
                >
                  <p className="text-sm font-semibold">{n.title}</p>
                  <p className="text-xs text-[#9ca3af] mt-0.5">{n.body}</p>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'storefront' && (
        <StorefrontPortfolioView
          user={user}
          myProfile={myProfile}
          isOwner={isOwner}
          targetProfile={viewedStorefrontProfile}
          profiles={profiles}
          storefronts={storefronts}
          storefrontItems={storefrontItems}
          onRefreshStorefronts={() =>
            Promise.all([
              fetchUserStorefronts().then(setStorefronts),
              fetchStorefrontItems().then(setStorefrontItems),
            ]).then(() => undefined)
          }
          onStartChat={(uid, name) => handleStartChat(uid, name)}
          onOpenProfile={handleOpenProfile}
          onOpenReport={handleOpenReport}
          onRequireAuth={() => setShowAuthPortal(true)}
        />
      )}

      {activeTab === 'seller' && (
        <SellerDashboardView
          user={user}
          myProfile={myProfile}
          myPrivateAccount={myPrivateAccount}
          isOwner={isOwner}
          platformConfig={platformConfig}
          listings={listings}
          onRefreshListings={() => fetchMarketplaceListings().then(setListings)}
          onRefreshAccount={() => refreshAccountAndSocial()}
          onRequireAuth={() => setShowAuthPortal(true)}
        />
      )}

      {activeTab === 'profile' && (
        <ProfileView
          user={user}
          profile={viewedProfile}
          myProfile={myProfile}
          myPrivateAccount={myPrivateAccount}
          isOwner={isOwner}
          platformConfig={platformConfig}
          profiles={profiles}
          posts={posts}
          reels={reels}
          listings={listings}
          followingIds={followingIds}
          blockedUids={blockedUids}
          userStorefront={
            viewedProfile ? storefronts.find((s) => s.uid === viewedProfile.uid) || null : null
          }
          storefrontItems={
            viewedProfile ? storefrontItems.filter((i) => i.ownerId === viewedProfile.uid) : []
          }
          serviceProfile={
            viewedProfile ? serviceProfiles.find((s) => s.uid === viewedProfile.uid) || null : null
          }
          clubs={clubs}
          initialSubTab={profileInitSubTab}
          initialOpenEdit={profileInitEdit}
          initialFollowModal={profileFollowModal}
          onRefreshProfiles={() =>
            Promise.all([refreshAccountAndSocial(), fetchAllPublicProfiles().then(setProfiles)]).then(
              () => undefined,
            )
          }
          onRefreshSocialMeta={() =>
            Promise.all([refreshAccountAndSocial(), fetchAllPublicProfiles().then(setProfiles)]).then(
              () => undefined,
            )
          }
          onRefreshAll={() =>
            Promise.all([refreshPublicData(), refreshAccountAndSocial()]).then(() => undefined)
          }
          onOpenProfile={handleOpenProfile}
          onOpenStorefront={handleOpenStorefront}
          onNavigateTab={navigateTab}
          onStartChat={(uid, name) => handleStartChat(uid, name)}
          onOpenListing={(item) => {
            setSelectedListingExternal(item);
            setActiveTab('marketplace');
          }}
          onOpenReport={handleOpenReport}
          onRequireAuth={() => setShowAuthPortal(true)}
        />
      )}

      {activeTab === 'admin' && isOwner && user && myProfile && (
        <OwnerAdminView
          user={user}
          myProfile={myProfile}
          isPrimaryOwner={isPrimaryOwner}
          ownersConfig={ownersConfig}
          platformConfig={platformConfig}
          profiles={profiles}
          posts={posts}
          stories={stories}
          reels={reels}
          listings={listings}
          announcements={announcements}
          shopAds={shopAds}
          vipServices={vipServices}
          vipShowcases={vipShowcases}
          storefronts={storefronts}
          clubs={clubs}
          events={events}
          serviceProfiles={serviceProfiles}
          serviceRates={serviceRates}
          onRefreshAll={() => Promise.all([refreshPublicData(), refreshAccountAndSocial()]).then(() => undefined)}
        />
      )}

      {/* Moderation Report Modal */}
      {reportTarget && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <form
            onSubmit={(e) => void handleSubmitReport(e)}
            className="w-full max-w-md bg-[#12141a] border border-white/15 rounded-xl p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h4 className="text-base font-bold text-white">Report {reportTarget.targetType}</h4>
              <button
                type="button"
                onClick={() => setReportTarget(null)}
                className="p-1 text-[#9ca3af] hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-[#9ca3af] truncate">Target: {reportTarget.label}</p>
            {reportSent ? (
              <p className="text-xs text-emerald-400 font-semibold">
                Report submitted to platform owners for moderation review.
              </p>
            ) : (
              <>
                <textarea
                  rows={3}
                  required
                  minLength={4}
                  value={reportReason}
                  onChange={(e) => setReportReason(e.target.value)}
                  placeholder="Describe why this violates platform guidelines..."
                  className="w-full px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-sm text-white"
                />
                <button
                  type="submit"
                  className="w-full py-2.5 rounded-lg bg-[#dc2626] hover:bg-[#b91c1c] text-white text-sm font-semibold"
                >
                  Submit Moderation Report
                </button>
              </>
            )}
          </form>
        </div>
      )}
    </PlatformShell>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <RnRAutobodyApp />
    </ErrorBoundary>
  );
}
