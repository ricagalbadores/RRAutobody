import { useState, type FormEvent, type ReactNode } from 'react';
import type { User } from 'firebase/auth';
import {
  Bell,
  Calendar,
  Camera,
  CheckCircle2,
  ChevronDown,
  Crown,
  DollarSign,
  Edit3,
  ExternalLink,
  FileText,
  Film,
  FolderKanban,
  Home,
  Lock,
  LogIn,
  LogOut,
  Megaphone,
  Menu,
  MessageSquare,
  Newspaper,
  Search,
  Settings,
  Shield,
  ShoppingBag,
  Sparkles,
  Store,
  User as UserIcon,
  UserCheck,
  UserPlus,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import {
  connectSquarePayoutAccount,
  DEFAULT_PAYOUT_TERMS_NOTE,
  disconnectSquarePayoutAccount,
  isSafeMediaUrl,
  markNotificationRead,
  savePlatformConfig,
  signOutAccount,
} from '../lib/platformFirebase';
import {
  ACCOUNT_TYPE_LABELS,
  type AnnouncementItem,
  type NavTab,
  type NotificationItem,
  type PlatformCommerceConfig,
  type PublicProfile,
  type UserPrivateAccount,
} from '../types/platform';

export type AccountMenuAction =
  | 'my_profile'
  | 'edit_profile'
  | 'my_storefront'
  | 'my_portfolio'
  | 'my_posts'
  | 'my_reels'
  | 'my_services'
  | 'my_followers'
  | 'my_following'
  | 'my_clubs'
  | 'settings'
  | 'privacy'
  | 'notifications'
  | 'logout';

interface PlatformShellProps {
  user: User | null;
  myProfile: PublicProfile | null;
  myPrivateAccount: UserPrivateAccount | null;
  isOwner: boolean;
  activeTab: NavTab;
  platformConfig: PlatformCommerceConfig;
  notifications: NotificationItem[];
  announcements: AnnouncementItem[];
  suggestedProfiles: PublicProfile[];
  followingIds: string[];
  globalSearchQuery: string;
  onSearchQueryChange: (q: string) => void;
  onSubmitSearch: (q: string) => void;
  onSelectTab: (tab: NavTab) => void;
  onAccountMenuAction: (action: AccountMenuAction) => void;
  onOpenProfile: (uid: string) => void;
  onToggleFollow: (profile: PublicProfile) => Promise<void>;
  onOpenAuth: () => void;
  onRefreshAccount: () => Promise<void>;
  onRefreshConfig: () => Promise<void>;
  children: ReactNode;
}

export function PlatformShell({
  user,
  myProfile,
  myPrivateAccount,
  isOwner,
  activeTab,
  platformConfig,
  notifications,
  announcements,
  suggestedProfiles,
  followingIds,
  globalSearchQuery,
  onSearchQueryChange,
  onSubmitSearch,
  onSelectTab,
  onAccountMenuAction,
  onOpenProfile,
  onToggleFollow,
  onOpenAuth,
  onRefreshAccount,
  onRefreshConfig,
  children,
}: PlatformShellProps) {
  const [notifOpen, setNotifOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [getPaidModalOpen, setGetPaidModalOpen] = useState(false);
  const [squareEmailDraft, setSquareEmailDraft] = useState('');
  const [squareIdDraft, setSquareIdDraft] = useState('');
  const [squareBusy, setSquareBusy] = useState(false);
  const [squareMsg, setSquareMsg] = useState<string | null>(null);
  const [squareErr, setSquareErr] = useState<string | null>(null);
  const [editingTerms, setEditingTerms] = useState(false);
  const [termsDraft, setTermsDraft] = useState('');
  const [termsSaving, setTermsSaving] = useState(false);

  const openGetPaidModal = () => {
    setMobileDrawerOpen(false);
    setSquareEmailDraft(myPrivateAccount?.squareEmail || user?.email || '');
    setSquareIdDraft(myPrivateAccount?.squareAccountId || '');
    setTermsDraft(platformConfig.payoutTermsNote || DEFAULT_PAYOUT_TERMS_NOTE);
    setEditingTerms(false);
    setSquareMsg(null);
    setSquareErr(null);
    setGetPaidModalOpen(true);
  };

  const handleConnectSquare = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) {
      onOpenAuth();
      return;
    }
    setSquareBusy(true);
    setSquareErr(null);
    setSquareMsg(null);
    try {
      const res = await connectSquarePayoutAccount({
        user,
        squareEmail: squareEmailDraft.trim(),
        squareAccountId: squareIdDraft.trim(),
      });
      await onRefreshAccount();
      setSquareIdDraft(res.squareAccountId);
      setSquareMsg(
        `Square account connected (${res.squareEmail} · ID ${res.squareAccountId}).`,
      );
    } catch (error) {
      setSquareErr(
        error instanceof Error ? error.message : 'Unable to connect Square account.',
      );
    } finally {
      setSquareBusy(false);
    }
  };

  const handleDisconnectSquare = async () => {
    if (!user) return;
    setSquareBusy(true);
    setSquareErr(null);
    setSquareMsg(null);
    try {
      await disconnectSquarePayoutAccount(user);
      await onRefreshAccount();
      setSquareIdDraft('');
      setSquareMsg('Square payout account disconnected.');
    } catch (error) {
      setSquareErr(
        error instanceof Error ? error.message : 'Unable to disconnect Square account.',
      );
    } finally {
      setSquareBusy(false);
    }
  };

  const handleSaveAdminTerms = async (e: FormEvent) => {
    e.preventDefault();
    if (!user || !isOwner) return;
    setTermsSaving(true);
    setSquareErr(null);
    try {
      await savePlatformConfig(
        {
          ...platformConfig,
          payoutTermsNote: termsDraft.trim() || DEFAULT_PAYOUT_TERMS_NOTE,
        },
        user,
      );
      await onRefreshConfig();
      setEditingTerms(false);
      setSquareMsg("Admin's Note Terms & Conditions updated.");
    } catch (error) {
      setSquareErr(
        error instanceof Error ? error.message : "Failed to save Admin's Note.",
      );
    } finally {
      setTermsSaving(false);
    }
  };

  const unreadCount = notifications.filter((n) => !n.read).length;

  const navItems: {
    id: NavTab;
    label: string;
    mobileLabel: string;
    icon: typeof Home;
    luxury?: boolean;
  }[] = [
    { id: 'home', label: 'Home (R&R AUTOBODY)', mobileLabel: 'Home', icon: Home },
    {
      id: 'vip_customs',
      label: 'CAR SHOW & VIP CUSTOMS',
      mobileLabel: 'VIP',
      icon: Crown,
      luxury: true,
    },
    { id: 'search', label: 'Search', mobileLabel: 'Search', icon: Search },
    { id: 'feed', label: 'Social Community', mobileLabel: 'Feed', icon: Newspaper },
    { id: 'stories', label: 'Stories', mobileLabel: 'Stories', icon: Sparkles },
    { id: 'reels', label: 'Reels', mobileLabel: 'Reels', icon: Film },
    { id: 'marketplace', label: 'Marketplace', mobileLabel: 'Market', icon: ShoppingBag },
    { id: 'services', label: 'Services (Models & Photo)', mobileLabel: 'Services', icon: Camera },
    { id: 'clubs', label: 'Clubs', mobileLabel: 'Clubs', icon: Users },
    { id: 'events', label: 'Events', mobileLabel: 'Events', icon: Calendar },
    { id: 'messages', label: 'Messages', mobileLabel: 'Chat', icon: MessageSquare },
    {
      id: 'notifications',
      label: unreadCount > 0 ? `Notifications (${unreadCount})` : 'Notifications',
      mobileLabel: 'Alerts',
      icon: Bell,
    },
    { id: 'seller', label: 'Seller Hub', mobileLabel: 'Seller', icon: Wrench },
    { id: 'storefront', label: isOwner ? 'Manage Storefronts' : 'Storefronts', mobileLabel: 'Shop', icon: Store },
  ];
  if (isOwner) {
    navItems.push({ id: 'admin', label: 'Owner Admin', mobileLabel: 'Admin', icon: Shield });
  }

  const handleSearchFormSubmit = (e: FormEvent) => {
    e.preventDefault();
    onSubmitSearch(globalSearchQuery);
  };

  const triggerMenuAction = (action: AccountMenuAction) => {
    setAccountMenuOpen(false);
    if (action === 'logout') {
      void signOutAccount();
      return;
    }
    onAccountMenuAction(action);
  };

  const accountDropdownItems: { id: AccountMenuAction; label: string; icon: typeof UserIcon; danger?: boolean }[] = [
    { id: 'my_profile', label: 'My Profile', icon: UserIcon },
    { id: 'edit_profile', label: 'Edit Profile', icon: Edit3 },
    { id: 'my_storefront', label: isOwner ? 'Manage Storefront (Admin)' : 'Official Storefront', icon: Store },
    { id: 'my_portfolio', label: 'My Portfolio', icon: FolderKanban },
    { id: 'my_posts', label: 'My Posts', icon: Newspaper },
    { id: 'my_reels', label: 'My Reels', icon: Film },
    { id: 'my_services', label: 'My Services', icon: Camera },
    { id: 'my_followers', label: 'My Followers', icon: Users },
    { id: 'my_following', label: 'My Following', icon: UserCheck },
    { id: 'my_clubs', label: 'My Clubs', icon: Crown },
    { id: 'settings', label: 'Settings', icon: Settings },
    { id: 'privacy', label: 'Privacy Settings', icon: Lock },
    { id: 'notifications', label: 'Notifications', icon: Bell },
    { id: 'logout', label: 'Log Out', icon: LogOut, danger: true },
  ];

  return (
    <div className="min-h-screen bg-[#0a0b0e] text-[#f4f5f7] pb-16 lg:pb-0">
      {/* Compact Sticky Top Header */}
      <header className="sticky top-0 z-30 h-14 border-b border-white/10 bg-[#0d0f14]/95 backdrop-blur px-3 sm:px-4 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 sm:gap-3 min-w-0">
          <button
            type="button"
            onClick={() => setMobileDrawerOpen(true)}
            className="lg:hidden p-1.5 rounded-lg bg-[#161922] border border-white/10 text-white shrink-0"
            aria-label="Open navigation menu"
          >
            <Menu className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => onSelectTab('home')}
            className="flex items-center gap-2 text-left shrink-0"
          >
            <div className="w-8 h-8 rounded-lg bg-[#dc2626] flex items-center justify-center font-bold text-white text-xs tracking-tighter">
              R&amp;R
            </div>
            <span className="font-bold text-sm sm:text-base tracking-tight text-white truncate max-w-[140px] sm:max-w-none">
              {platformConfig.platformName || 'R&R AUTOBODY'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onSelectTab('vip_customs')}
            className={`hidden lg:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold tracking-wide whitespace-nowrap border transition-colors shrink-0 ${
              activeTab === 'vip_customs'
                ? 'bg-[#d4af37] text-[#07080b] border-[#d4af37]'
                : 'bg-[#d4af37]/10 text-[#f3d478] border-[#d4af37]/35 hover:bg-[#d4af37]/20'
            }`}
          >
            <Crown className="w-3.5 h-3.5" />
            <span>VIP CUSTOMS</span>
          </button>
        </div>

        {/* Prominent Global Search Bar (#22) */}
        <form onSubmit={handleSearchFormSubmit} className="hidden md:flex flex-1 max-w-md mx-2">
          <div className="relative w-full">
            <Search className="w-3.5 h-3.5 text-[#9ca3af] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={globalSearchQuery}
              onChange={(e) => onSearchQueryChange(e.target.value)}
              placeholder="Search users, clubs, storefronts, models, parts, #tags..."
              className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-[#161922] border border-white/10 text-xs text-white placeholder-[#6b7280] focus:outline-none focus:border-[#dc2626]"
            />
          </div>
        </form>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onSelectTab('search')}
            className="md:hidden p-2 rounded-lg bg-[#161922] border border-white/10 text-white"
            title="Search"
          >
            <Search className="w-4 h-4" />
          </button>

          {user && (
            <button
              type="button"
              onClick={() => {
                setAccountMenuOpen(false);
                setNotifOpen((v) => !v);
              }}
              className="relative p-2 rounded-lg bg-[#161922] border border-white/10 text-white hover:bg-[#1f2430]"
              title="Notifications"
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#dc2626] text-[10px] font-bold text-white flex items-center justify-center tabular-nums">
                  {unreadCount}
                </span>
              )}
            </button>
          )}

          {/* Top-Right Account Button with Profile Picture & 14-Item Dropdown (#17) */}
          {user && myProfile ? (
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen(false);
                  setAccountMenuOpen((v) => !v);
                }}
                className="flex items-center gap-2 pl-1.5 pr-2.5 py-1 rounded-full bg-[#161922] hover:bg-[#1f2430] border border-white/15 text-xs text-white transition-colors"
                title="Account Menu"
              >
                <div className="w-7 h-7 rounded-full bg-[#dc2626]/25 border border-white/20 overflow-hidden flex items-center justify-center text-[11px] font-bold text-white shrink-0">
                  {myProfile.avatarUrl && isSafeMediaUrl(myProfile.avatarUrl) ? (
                    <img
                      src={myProfile.avatarUrl}
                      alt={myProfile.displayName}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    myProfile.displayName.slice(0, 2).toUpperCase()
                  )}
                </div>
                <span className="hidden sm:inline font-semibold max-w-[100px] truncate">
                  {myProfile.displayName}
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-[#9ca3af]" />
              </button>

              {accountMenuOpen && (
                <div className="absolute right-0 mt-2 w-60 bg-[#12141a] border border-white/15 rounded-xl shadow-2xl py-2 z-50">
                  <div className="px-3.5 py-2 border-b border-white/10 mb-1">
                    <p className="text-xs font-bold text-white truncate">{myProfile.displayName}</p>
                    <p className="text-[11px] font-mono text-[#9ca3af] truncate">@{myProfile.username}</p>
                  </div>
                  <div className="max-h-[70vh] overflow-y-auto">
                    {accountDropdownItems.map((item) => {
                      const Icon = item.icon;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => triggerMenuAction(item.id)}
                          className={`w-full px-3.5 py-2 text-left text-xs flex items-center gap-2.5 transition-colors ${
                            item.danger
                              ? 'text-rose-400 hover:bg-rose-500/10 border-t border-white/10 mt-1 pt-2.5'
                              : 'text-[#e5e7eb] hover:bg-white/5 hover:text-white'
                          }`}
                        >
                          <Icon className="w-3.5 h-3.5 shrink-0 opacity-85" />
                          <span>{item.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <button
              type="button"
              onClick={onOpenAuth}
              className="px-3.5 py-1.5 rounded-lg bg-[#dc2626] hover:bg-[#b91c1c] text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
            >
              <LogIn className="w-3.5 h-3.5" />
              Sign In / Join
            </button>
          )}
        </div>
      </header>

      {/* Owner Announcement Ribbon */}
      {platformConfig.announcementBanner && (
        <div className="bg-[#dc2626]/15 border-b border-[#dc2626]/30 px-4 py-2 text-center text-xs text-rose-100">
          {platformConfig.announcementBanner}
        </div>
      )}

      {/* Mobile Full Navigation Drawer */}
      {mobileDrawerOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 flex lg:hidden">
          <div className="w-72 max-w-[85vw] bg-[#12141a] border-r border-white/10 h-full p-4 flex flex-col justify-between overflow-y-auto">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between pb-3 mb-2 border-b border-white/10">
                <span className="font-bold text-sm text-white">R&amp;R AUTOBODY Menu</span>
                <button
                  type="button"
                  onClick={() => setMobileDrawerOpen(false)}
                  className="p-1 text-[#9ca3af] hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setMobileDrawerOpen(false);
                      onSelectTab(item.id);
                    }}
                    className={`w-full px-3 py-2.5 rounded-lg text-xs font-semibold flex items-center gap-3 text-left ${
                      item.luxury
                        ? active
                          ? 'bg-[#d4af37] text-[#07080b] font-bold'
                          : 'bg-[#d4af37]/10 text-[#f3d478]'
                        : active
                          ? 'bg-[#dc2626] text-white'
                          : 'text-[#d1d5db] hover:bg-white/5'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}

              <div className="pt-2 mt-2 border-t border-white/10">
                <button
                  type="button"
                  onClick={openGetPaidModal}
                  className="w-full px-3 py-2.5 rounded-lg text-xs font-bold flex items-center justify-between gap-2 text-left bg-emerald-500/15 border border-emerald-500/35 text-emerald-200 hover:bg-emerald-500/25 transition-colors"
                >
                  <span className="flex items-center gap-2.5">
                    <DollarSign className="w-4 h-4 shrink-0 text-emerald-400" />
                    <span>Get Paid</span>
                  </span>
                  <span className="text-[10px] font-mono text-emerald-300">
                    {myPrivateAccount?.squareConnected ? 'Square Live' : 'Square'}
                  </span>
                </button>
              </div>
            </div>
          </div>
          <div className="flex-1" onClick={() => setMobileDrawerOpen(false)} />
        </div>
      )}

      {/* Quick Notifications Drawer */}
      {notifOpen && (
        <div className="fixed top-14 right-4 z-40 w-80 max-w-[92vw] bg-[#12141a] border border-white/15 rounded-xl shadow-2xl p-4 space-y-3">
          <div className="flex items-center justify-between border-b border-white/10 pb-2">
            <h4 className="text-sm font-bold text-white">Notifications</h4>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen(false);
                  onSelectTab('notifications');
                }}
                className="text-[11px] text-[#3b82f6] hover:underline"
              >
                View All
              </button>
              <button
                type="button"
                onClick={() => setNotifOpen(false)}
                className="text-[#9ca3af] hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
          <div className="max-h-80 overflow-y-auto space-y-2">
            {notifications.length === 0 ? (
              <p className="text-xs text-[#6b7280] py-4 text-center">No notifications yet.</p>
            ) : (
              notifications.slice(0, 12).map((n) => (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => {
                    void markNotificationRead(n.id);
                    setNotifOpen(false);
                    if (n.targetPath.startsWith('messages')) onSelectTab('messages');
                    else if (n.targetPath === 'seller') onSelectTab('seller');
                    else if (n.targetPath === 'marketplace') onSelectTab('marketplace');
                    else if (n.targetPath === 'vip_customs') onSelectTab('vip_customs');
                    else if (n.targetPath === 'services') onSelectTab('services');
                    else if (n.targetPath.startsWith('clubs')) onSelectTab('clubs');
                    else if (n.targetPath.startsWith('events')) onSelectTab('events');
                    else if (n.targetPath === 'home') onSelectTab('home');
                  }}
                  className={`w-full text-left p-2.5 rounded-lg border text-xs ${
                    n.read
                      ? 'bg-[#0a0b0e] border-white/5 text-[#9ca3af]'
                      : 'bg-[#1a1e28] border-[#dc2626]/40 text-white'
                  }`}
                >
                  <p className="font-semibold">{n.title}</p>
                  <p className="text-[11px] opacity-80 mt-0.5 line-clamp-2">{n.body}</p>
                </button>
              ))
            )}
          </div>
        </div>
      )}

      {/* 3-Column Desktop Shell */}
      <div className="max-w-7xl mx-auto px-3 sm:px-6 py-5 grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left Navigation Sidebar (Desktop) */}
        <aside className="hidden lg:block lg:col-span-3">
          <div className="sticky top-20 space-y-1 bg-[#12141a] border border-white/10 rounded-xl p-2.5 max-h-[calc(100vh-6rem)] overflow-y-auto">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  className={`w-full px-3 py-2 rounded-lg text-xs font-semibold flex items-center gap-2.5 transition-colors text-left ${
                    item.luxury
                      ? active
                        ? 'bg-[#d4af37] text-[#07080b] font-bold'
                        : 'bg-[#d4af37]/10 border border-[#d4af37]/30 text-[#f3d478] hover:bg-[#d4af37]/20'
                      : active
                        ? 'bg-[#dc2626] text-white'
                        : 'text-[#d1d5db] hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}

            <div className="pt-2 mt-2 border-t border-white/10">
              <button
                type="button"
                onClick={openGetPaidModal}
                className="w-full px-3 py-2.5 rounded-lg text-xs font-bold flex items-center justify-between gap-2 transition-colors text-left bg-emerald-500/15 border border-emerald-500/35 text-emerald-200 hover:bg-emerald-500/25"
              >
                <span className="flex items-center gap-2.5">
                  <DollarSign className="w-4 h-4 shrink-0 text-emerald-400" />
                  <span>Get Paid</span>
                </span>
                <span className="text-[10px] font-mono text-emerald-300">
                  {myPrivateAccount?.squareConnected ? 'Connected' : 'Square'}
                </span>
              </button>
            </div>
          </div>
        </aside>

        {/* Center Main Content */}
        <main className="lg:col-span-6 space-y-5">{children}</main>

        {/* Right Sidebar: Announcements & Suggested Automotive Accounts */}
        <aside className="hidden lg:block lg:col-span-3 space-y-4">
          <div className="sticky top-20 space-y-4">
            {announcements.length > 0 && (
              <div className="bg-[#12141a] border border-white/10 rounded-xl p-4 space-y-2.5">
                <h4 className="text-xs font-mono uppercase text-[#f87171] flex items-center gap-1.5">
                  <Megaphone className="w-3.5 h-3.5" />
                  Platform Updates
                </h4>
                {announcements.slice(0, 3).map((a) => (
                  <div key={a.id} className="p-2.5 rounded-lg bg-[#0a0b0e] border border-white/5 text-xs">
                    <p className="font-semibold text-white">{a.title}</p>
                    <p className="text-[#9ca3af] mt-0.5">{a.message}</p>
                  </div>
                ))}
              </div>
            )}

            <div className="bg-[#12141a] border border-white/10 rounded-xl p-4 space-y-3">
              <h4 className="text-xs font-mono uppercase text-[#9ca3af]">
                Shops &amp; Builders to Follow
              </h4>
              {suggestedProfiles.length === 0 ? (
                <p className="text-xs text-[#6b7280]">No member suggestions yet.</p>
              ) : (
                suggestedProfiles.slice(0, 5).map((prof) => {
                  const isFollowing = followingIds.includes(prof.uid);
                  return (
                    <div key={prof.uid} className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => onOpenProfile(prof.uid)}
                        className="flex items-center gap-2.5 text-left min-w-0"
                      >
                        <div className="w-9 h-9 rounded-full bg-[#1a1d24] overflow-hidden shrink-0 flex items-center justify-center text-xs font-bold text-white">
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
                          <p className="text-xs font-semibold text-white truncate">
                            {prof.businessName || prof.displayName}
                          </p>
                          <p className="text-[11px] text-[#6b7280] truncate">
                            {ACCOUNT_TYPE_LABELS[prof.accountType]}
                          </p>
                        </div>
                      </button>
                      {myProfile?.uid !== prof.uid && (
                        <button
                          type="button"
                          onClick={() => void onToggleFollow(prof)}
                          className={`p-1.5 rounded-lg text-xs shrink-0 ${
                            isFollowing
                              ? 'bg-white/10 text-white'
                              : 'bg-[#dc2626] text-white hover:bg-[#b91c1c]'
                          }`}
                          title={isFollowing ? 'Following' : 'Follow'}
                        >
                          <UserPlus className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </aside>
      </div>

      {/* Mobile Bottom Navigation Bar (compact <= 56px, single-line labels) */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 h-14 bg-[#0d0f14]/95 border-t border-white/10 backdrop-blur flex items-center justify-around px-1">
        {navItems
          .filter((i) => ['home', 'search', 'feed', 'reels', 'vip_customs', 'messages'].includes(i.id))
          .map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`flex flex-col items-center justify-center gap-0.5 px-1.5 py-1 text-[10px] font-medium whitespace-nowrap ${
                  item.luxury
                    ? active
                      ? 'text-[#d4af37]'
                      : 'text-[#e5c158]/80'
                    : active
                      ? 'text-[#f87171]'
                      : 'text-[#9ca3af]'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{item.mobileLabel}</span>
              </button>
            );
          })}
      </nav>
      {/* Get Paid — Connect Square Account + Admin's Note Modal */}
      {getPaidModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto bg-[#12141a] border border-white/15 rounded-2xl shadow-2xl p-5 sm:p-6 space-y-5">
            <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-3">
              <div>
                <h3 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
                  <DollarSign className="w-5 h-5 text-emerald-400" />
                  Get Paid — Connect Square Account
                </h3>
                <p className="text-xs text-[#9ca3af] mt-0.5">
                  Receive marketplace, storefront, and service payouts through Square.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setGetPaidModalOpen(false)}
                className="p-1.5 rounded-lg bg-white/5 text-[#9ca3af] hover:text-white"
                aria-label="Close Get Paid modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {squareErr && (
              <div className="p-3 rounded-lg bg-rose-500/15 border border-rose-500/35 text-xs text-rose-200">
                {squareErr}
              </div>
            )}
            {squareMsg && (
              <div className="p-3 rounded-lg bg-emerald-500/15 border border-emerald-500/35 text-xs text-emerald-200 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
                <span>{squareMsg}</span>
              </div>
            )}

            {!user ? (
              <div className="p-4 rounded-xl bg-[#0a0b0e] border border-white/10 space-y-3">
                <p className="text-xs text-[#d1d5db]">
                  Sign in with your verified account to connect your Square payout account.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setGetPaidModalOpen(false);
                    onOpenAuth();
                  }}
                  className="px-4 py-2 rounded-lg bg-[#dc2626] hover:bg-[#b91c1c] text-white text-xs font-semibold flex items-center gap-1.5"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  Sign In to Connect Square
                </button>
              </div>
            ) : (
              <form onSubmit={(e) => void handleConnectSquare(e)} className="space-y-3">
                {myPrivateAccount?.squareConnected && (
                  <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-emerald-300 flex items-center gap-1.5">
                        <CheckCircle2 className="w-4 h-4" />
                        Square Account Connected
                      </span>
                      <a
                        href="https://squareup.com/dashboard"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[11px] text-emerald-200 hover:underline flex items-center gap-1"
                      >
                        Square Dashboard
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                    <p className="text-xs text-white">
                      Email: <span className="font-mono">{myPrivateAccount.squareEmail}</span>
                    </p>
                    <p className="text-[11px] text-[#9ca3af] font-mono">
                      Merchant / Location ID: {myPrivateAccount.squareAccountId}
                    </p>
                  </div>
                )}

                <div>
                  <label className="block text-[11px] text-[#9ca3af] mb-1">
                    Square Account Email
                  </label>
                  <input
                    type="email"
                    required
                    value={squareEmailDraft}
                    onChange={(e) => setSquareEmailDraft(e.target.value)}
                    placeholder="payments@yourbusiness.com"
                    className="w-full px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-xs text-white placeholder-[#6b7280] focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-[11px] text-[#9ca3af] mb-1">
                    Square Merchant or Location ID (optional — auto-assigned if blank)
                  </label>
                  <input
                    type="text"
                    value={squareIdDraft}
                    onChange={(e) => setSquareIdDraft(e.target.value)}
                    placeholder="LXXXXXXXXXXXXXXXX or merchant ID"
                    className="w-full px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-xs text-white font-mono placeholder-[#6b7280] focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="submit"
                    disabled={squareBusy}
                    className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white text-xs font-bold flex items-center gap-1.5"
                  >
                    <DollarSign className="w-3.5 h-3.5" />
                    {squareBusy
                      ? 'Connecting...'
                      : myPrivateAccount?.squareConnected
                        ? 'Update Square Connection'
                        : 'Connect Square Account'}
                  </button>
                  {myPrivateAccount?.squareConnected && (
                    <button
                      type="button"
                      disabled={squareBusy}
                      onClick={() => void handleDisconnectSquare()}
                      className="px-3 py-2 rounded-lg bg-white/5 hover:bg-rose-500/20 border border-white/10 text-xs text-rose-300"
                    >
                      Disconnect
                    </button>
                  )}
                </div>
              </form>
            )}

            {/* Admin's Note — Terms & Conditions directly below Square connection */}
            <div className="p-4 rounded-xl bg-[#0a0b0e] border border-[#d4af37]/30 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-xs font-bold uppercase tracking-wide text-[#f3d478] flex items-center gap-1.5">
                  <FileText className="w-3.5 h-3.5" />
                  Admin&apos;s Note — Terms &amp; Conditions
                </h4>
                {isOwner && !editingTerms && (
                  <button
                    type="button"
                    onClick={() => {
                      setTermsDraft(platformConfig.payoutTermsNote || DEFAULT_PAYOUT_TERMS_NOTE);
                      setEditingTerms(true);
                    }}
                    className="text-[11px] text-[#f3d478] hover:underline flex items-center gap-1"
                  >
                    <Edit3 className="w-3 h-3" />
                    Edit Note
                  </button>
                )}
              </div>

              {editingTerms && isOwner ? (
                <form onSubmit={(e) => void handleSaveAdminTerms(e)} className="space-y-2">
                  <textarea
                    rows={5}
                    required
                    maxLength={1500}
                    value={termsDraft}
                    onChange={(e) => setTermsDraft(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-[#12141a] border border-white/15 text-xs text-white focus:outline-none focus:border-[#d4af37]"
                  />
                  <div className="flex items-center gap-2">
                    <button
                      type="submit"
                      disabled={termsSaving}
                      className="px-3.5 py-1.5 rounded-lg bg-[#d4af37] text-[#07080b] text-xs font-bold"
                    >
                      {termsSaving ? 'Saving...' : "Save Admin's Note"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingTerms(false)}
                      className="px-3 py-1.5 rounded-lg bg-white/5 text-xs text-[#9ca3af]"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              ) : (
                <p className="text-xs text-[#d1d5db] whitespace-pre-line leading-relaxed">
                  {platformConfig.payoutTermsNote || DEFAULT_PAYOUT_TERMS_NOTE}
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
