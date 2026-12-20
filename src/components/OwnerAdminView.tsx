import { useEffect, useState, type FormEvent } from 'react';
import type { User } from 'firebase/auth';
import {
  Bell,
  Camera,
  CheckCircle2,
  Crown,
  Download,
  Edit3,
  FileText,
  Image as ImageIcon,
  KeyRound,
  Megaphone,
  MessageSquare,
  Percent,
  Receipt,
  RefreshCw,
  Search,
  Shield,
  ShieldAlert,
  Sparkles,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { ReceiptModal, type ReceiptModalData } from './ReceiptModal';
import {
  DEFAULT_PAYOUT_TERMS_NOTE,
  DEFAULT_VIP_IMAGES,
  deleteMarketplaceListing,
  deleteReel,
  deleteShopAd,
  deleteSocialPost,
  deleteStory,
  deleteVipService,
  deleteVipShowcase,
  isSafeMediaUrl,
  ownerFeatureClub,
  ownerFeatureEvent,
  ownerFeatureListing,
  ownerFeaturePost,
  ownerFeatureReel,
  ownerFeatureStorefront,
  ownerFetchAdminCopies,
  ownerFetchAllChatThreads,
  ownerFetchAllDirectoryBookings,
  ownerFetchAllNotifications,
  ownerFetchAllOrders,
  ownerFetchAllStories,
  ownerFetchAllUsers,
  ownerFetchAllVipMemberships,
  ownerFetchAllVipQuotes,
  ownerFetchReports,
  ownerFetchThreadMessages,
  ownerPublishAnnouncement,
  ownerResolveOrderDispute,
  ownerSaveServiceCatalogRates,
  ownerSetProfileBadges,
  ownerSetServiceDirectoryPricing,
  ownerUpdateAnyUserProfile,
  ownerUpdateReport,
  ownerUpdateUserPermissions,
  ownerUpdateVipMembership,
  ownerUpdateVipQuoteStatus,
  ownerUpdateVipServiceFlags,
  PRIMARY_OWNER_EMAIL,
  RNR_SHOWCASE_IMAGES,
  saveOwnerAdminEmails,
  savePlatformConfig,
  saveShopAd,
  uploadMediaFile,
} from '../lib/platformFirebase';
import {
  MARKETPLACE_CATEGORIES,
  SERVICE_MODEL_CATEGORIES,
  SERVICE_PHOTOGRAPHER_CATEGORIES,
  type AdminCopyRecord,
  type AnnouncementItem,
  type AutomotiveClub,
  type ChatMessage,
  type ChatThread,
  type DirectoryBookingRequest,
  type EventListing,
  type MarketplaceListing,
  type MarketplaceOrder,
  type ModerationReport,
  type NotificationItem,
  type PlatformCommerceConfig,
  type PublicProfile,
  type ReelItem,
  type ServiceCatalogRates,
  type ServiceDirectoryProfile,
  type ShopAdvertisement,
  type SiteOwnersConfig,
  type SocialPost,
  type StoryItem,
  type UserPrivateAccount,
  type UserStorefront,
  type VipBusinessMembership,
  type VipProjectShowcase,
  type VipQuoteRequest,
  type VipServiceListing,
} from '../types/platform';

interface OwnerAdminViewProps {
  user: User;
  myProfile: PublicProfile;
  isPrimaryOwner: boolean;
  ownersConfig: SiteOwnersConfig | null;
  platformConfig: PlatformCommerceConfig;
  profiles: PublicProfile[];
  posts: SocialPost[];
  stories: StoryItem[];
  reels: ReelItem[];
  listings: MarketplaceListing[];
  announcements: AnnouncementItem[];
  shopAds: ShopAdvertisement[];
  vipServices: VipServiceListing[];
  vipShowcases: VipProjectShowcase[];
  storefronts: UserStorefront[];
  clubs: AutomotiveClub[];
  events: EventListing[];
  serviceProfiles: ServiceDirectoryProfile[];
  serviceRates: ServiceCatalogRates;
  onRefreshAll: () => Promise<void>;
}

export function OwnerAdminView({
  user,
  myProfile,
  isPrimaryOwner,
  ownersConfig,
  platformConfig,
  profiles,
  posts,
  stories,
  reels,
  listings,
  announcements,
  shopAds,
  vipServices,
  vipShowcases,
  storefronts,
  clubs,
  events,
  serviceProfiles,
  serviceRates,
  onRefreshAll,
}: OwnerAdminViewProps) {
  const [adminTab, setAdminTab] = useState<
    | 'overview'
    | 'users'
    | 'messages_audit'
    | 'notifications_audit'
    | 'commissions'
    | 'pricing'
    | 'curation'
    | 'orders'
    | 'moderation'
    | 'vip'
  >('overview');
  const [allUsers, setAllUsers] = useState<UserPrivateAccount[]>([]);
  const [allOrders, setAllOrders] = useState<MarketplaceOrder[]>([]);
  const [allDirectoryBookings, setAllDirectoryBookings] = useState<DirectoryBookingRequest[]>([]);
  const [adminCopies, setAdminCopies] = useState<AdminCopyRecord[]>([]);
  const [reports, setReports] = useState<ModerationReport[]>([]);
  const [allVipQuotes, setAllVipQuotes] = useState<VipQuoteRequest[]>([]);
  const [allVipMemberships, setAllVipMemberships] = useState<VipBusinessMembership[]>([]);
  const [allChatThreads, setAllChatThreads] = useState<ChatThread[]>([]);
  const [selectedAuditThread, setSelectedAuditThread] = useState<ChatThread | null>(null);
  const [auditMessages, setAuditMessages] = useState<ChatMessage[]>([]);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [allNotifications, setAllNotifications] = useState<NotificationItem[]>([]);
  const [allStories, setAllStories] = useState<StoryItem[]>(stories);

  const [userSearch, setUserSearch] = useState('');
  const [messageSearch, setMessageSearch] = useState('');
  const [notifSearch, setNotifSearch] = useState('');
  const [notifTypeFilter, setNotifTypeFilter] = useState('all');

  const [editingProfileTarget, setEditingProfileTarget] = useState<PublicProfile | null>(null);
  const [editDisplayName, setEditDisplayName] = useState('');
  const [editBusinessName, setEditBusinessName] = useState('');
  const [editLocation, setEditLocation] = useState('');
  const [editBio, setEditBio] = useState('');
  const [editAvatarUrl, setEditAvatarUrl] = useState('');
  const [editCoverUrl, setEditCoverUrl] = useState('');
  const [savingUserEdit, setSavingUserEdit] = useState(false);

  const [ordersLedgerFilter, setOrdersLedgerFilter] = useState<
    'all_copies' | 'marketplace' | 'directory' | 'vip'
  >('all_copies');
  const [activeReceipt, setActiveReceipt] = useState<ReceiptModalData | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const [secondaryEmail, setSecondaryEmail] = useState(ownersConfig?.secondaryEmail || '');
  const [tertiaryEmail, setTertiaryEmail] = useState(ownersConfig?.tertiaryEmail || '');
  const [cfgDraft, setCfgDraft] = useState<PlatformCommerceConfig>(platformConfig);
  const [ratesDraft, setRatesDraft] = useState<ServiceCatalogRates>(serviceRates);
  const [providerDrafts, setProviderDrafts] = useState<
    Record<
      string,
      {
        approvedPriceUsd: string;
        pricingApproved: boolean;
        priceUnit: string;
        ownerPricingNote: string;
        isFeatured: boolean;
      }
    >
  >({});

  const [annTitle, setAnnTitle] = useState('');
  const [annMessage, setAnnMessage] = useState('');

  // Shop Ad Draft
  const [adTitle, setAdTitle] = useState('');
  const [adSubtitle, setAdSubtitle] = useState('');
  const [adBusinessName, setAdBusinessName] = useState('R&R AUTOBODY');
  const [adBadge, setAdBadge] = useState('Shop Offer');
  const [adCta, setAdCta] = useState('Explore');
  const [adTargetTab, setAdTargetTab] = useState<ShopAdvertisement['targetTab']>('vip_customs');
  const [adImg, setAdImg] = useState<string>(RNR_SHOWCASE_IMAGES.carshowPaint);
  const [adSponsored, setAdSponsored] = useState(false);

  const loadOwnerData = async () => {
    const [u, o, dbk, ac, r, vq, vm, threads, notifs, stList] = await Promise.all([
      ownerFetchAllUsers(),
      ownerFetchAllOrders(),
      ownerFetchAllDirectoryBookings(),
      ownerFetchAdminCopies(),
      ownerFetchReports(),
      ownerFetchAllVipQuotes(),
      ownerFetchAllVipMemberships(),
      ownerFetchAllChatThreads(),
      ownerFetchAllNotifications(),
      ownerFetchAllStories(),
    ]);
    setAllUsers(u);
    setAllOrders(o);
    setAllDirectoryBookings(dbk);
    setAdminCopies(ac);
    setReports(r);
    setAllVipQuotes(vq);
    setAllVipMemberships(vm);
    setAllChatThreads(threads);
    setAllNotifications(notifs);
    setAllStories(stList);
  };

  useEffect(() => {
    void loadOwnerData();
  }, []);

  useEffect(() => {
    setSecondaryEmail(ownersConfig?.secondaryEmail || '');
    setTertiaryEmail(ownersConfig?.tertiaryEmail || '');
  }, [ownersConfig]);

  useEffect(() => {
    setCfgDraft(platformConfig);
  }, [platformConfig]);

  useEffect(() => {
    setRatesDraft(serviceRates);
  }, [serviceRates]);

  useEffect(() => {
    const next: Record<
      string,
      {
        approvedPriceUsd: string;
        pricingApproved: boolean;
        priceUnit: string;
        ownerPricingNote: string;
        isFeatured: boolean;
      }
    > = {};
    for (const sp of serviceProfiles) {
      next[sp.uid] = {
        approvedPriceUsd: sp.approvedPriceUsd ? String(sp.approvedPriceUsd) : '',
        pricingApproved: sp.pricingApproved,
        priceUnit: sp.priceUnit || serviceRates.priceUnitLabel || 'per hour',
        ownerPricingNote: sp.ownerPricingNote || '',
        isFeatured: sp.isFeatured,
      };
    }
    setProviderDrafts(next);
  }, [serviceProfiles, serviceRates.priceUnitLabel]);

  const profileMap = new Map(profiles.map((p) => [p.uid, p]));

  const totalGmv = allOrders
    .filter((o) => o.paymentStatus !== 'refunded')
    .reduce((sum, o) => sum + o.grossAmount, 0);
  const totalCommission = allOrders
    .filter((o) => o.paymentStatus !== 'refunded')
    .reduce((sum, o) => sum + o.platformFee, 0);
  const totalDirectoryGross = allDirectoryBookings
    .filter((b) => b.paymentStatus !== 'refunded')
    .reduce((sum, b) => sum + b.agreedPriceUsd, 0);
  const totalDirectoryFees = allDirectoryBookings
    .filter((b) => b.paymentStatus !== 'refunded')
    .reduce((sum, b) => sum + (b.platformFee || b.agreedPriceUsd * 0.1), 0);
  const vipGrossRevenue = allVipQuotes
    .filter((q) => q.status === 'booked' || q.status === 'completed')
    .reduce((sum, q) => sum + q.quotedPrice, 0);
  const vipCommissionRevenue = allVipQuotes
    .filter((q) => q.status === 'booked' || q.status === 'completed')
    .reduce((sum, q) => sum + q.platformFee, 0);
  const combinedGrossRevenue = totalGmv + totalDirectoryGross + vipGrossRevenue;
  const combinedDeveloperFees = totalCommission + totalDirectoryFees + vipCommissionRevenue;
  const disputedOrders = allOrders.filter((o) => o.paymentStatus === 'disputed');
  const openReports = reports.filter((r) => r.status === 'open');

  const exportAdminLedgerCsv = () => {
    const header = [
      'Type',
      'Collection',
      'ReceiptNumber',
      'Title',
      'BuyerOrActor',
      'ProviderOrSeller',
      'GrossUSD',
      'FeePct',
      'AdminDevFeeUSD',
      'NetPayoutUSD',
      'PaymentProvider',
      'PaymentStatus',
      'SquarePaymentID',
    ];
    const rows = adminCopies.map((rec) => [
      rec.recordType,
      rec.sourceCollection,
      rec.receiptNumber,
      rec.title,
      rec.actorName,
      rec.providerName,
      rec.grossAmount.toFixed(2),
      String(rec.commissionPct),
      rec.platformFee.toFixed(2),
      rec.netAmount.toFixed(2),
      rec.paymentProvider,
      rec.paymentStatus,
      rec.squarePaymentId,
    ]);
    const csv = [header, ...rows]
      .map((line) => line.map((cell) => `"${String(cell ?? '').replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `rnr-autobody-admin-ledger-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const handleSaveOwners = async (e: FormEvent) => {
    e.preventDefault();
    await saveOwnerAdminEmails({
      secondaryEmailRaw: secondaryEmail,
      tertiaryEmailRaw: tertiaryEmail,
      user,
    });
    setStatusMessage('Authorized Owner Admin accounts (Owner #1, #2 & #3) updated.');
    await onRefreshAll();
  };

  const handleOpenAuditThread = async (thread: ChatThread) => {
    setSelectedAuditThread(thread);
    setLoadingMessages(true);
    try {
      const msgs = await ownerFetchThreadMessages(thread.id);
      setAuditMessages(msgs);
    } finally {
      setLoadingMessages(false);
    }
  };

  const openProfileEditorModal = (prof: PublicProfile) => {
    setEditingProfileTarget(prof);
    setEditDisplayName(prof.displayName);
    setEditBusinessName(prof.businessName || '');
    setEditLocation(prof.location || prof.businessLocation || '');
    setEditBio(prof.bio || '');
    setEditAvatarUrl(prof.avatarUrl || '');
    setEditCoverUrl(prof.coverUrl || '');
  };

  const handleAdminUploadProfilePhoto = async (field: 'avatar' | 'cover', file: File | undefined) => {
    if (!file) return;
    setSavingUserEdit(true);
    try {
      const res = await uploadMediaFile(file, user);
      if (field === 'avatar') setEditAvatarUrl(res.url);
      else setEditCoverUrl(res.url);
    } finally {
      setSavingUserEdit(false);
    }
  };

  const handleSaveAdminProfileEdit = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingProfileTarget) return;
    setSavingUserEdit(true);
    try {
      await ownerUpdateAnyUserProfile(editingProfileTarget.uid, {
        displayName: editDisplayName,
        businessName: editBusinessName,
        location: editLocation,
        businessLocation: editLocation,
        bio: editBio,
        avatarUrl: editAvatarUrl,
        coverUrl: editCoverUrl,
      });
      setStatusMessage(`Updated bio & pictures for ${editDisplayName}.`);
      setEditingProfileTarget(null);
      await onRefreshAll();
    } finally {
      setSavingUserEdit(false);
    }
  };

  const handleSavePlatformSettings = async (e: FormEvent) => {
    e.preventDefault();
    await savePlatformConfig(cfgDraft, user);
    setStatusMessage('Commission rates, VIP fees & storefront settings saved.');
    await onRefreshAll();
  };

  const handlePublishAnnouncement = async (e: FormEvent) => {
    e.preventDefault();
    if (!annTitle.trim() || !annMessage.trim()) return;
    await ownerPublishAnnouncement({
      author: myProfile,
      title: annTitle,
      message: annMessage,
    });
    setAnnTitle('');
    setAnnMessage('');
    setStatusMessage('Global platform announcement published.');
    await onRefreshAll();
  };

  const handleCreateShopAd = async (e: FormEvent) => {
    e.preventDefault();
    if (!adTitle.trim() || !adSubtitle.trim()) return;
    await saveShopAd({
      ownerId: myProfile.uid,
      businessName: adBusinessName,
      title: adTitle,
      subtitle: adSubtitle,
      badgeLabel: adBadge,
      imageUrl: adImg,
      ctaLabel: adCta,
      targetTab: adTargetTab,
      targetId: '',
      isSponsored: adSponsored,
      active: true,
    });
    setAdTitle('');
    setAdSubtitle('');
    setStatusMessage('Advertisement published to R&R AUTOBODY Home storefront.');
    await onRefreshAll();
  };

  const handleUploadAdImage = async (file: File | undefined) => {
    if (!file) return;
    const res = await uploadMediaFile(file, user);
    if (res.mediaType === 'image') setAdImg(res.url);
  };

  const handleSaveCatalogRates = async (e: FormEvent) => {
    e.preventDefault();
    await ownerSaveServiceCatalogRates(ratesDraft, user);
    setStatusMessage('Official Model & Photographer pricing catalog saved.');
    await onRefreshAll();
  };

  const handleSaveProviderPricing = async (sp: ServiceDirectoryProfile) => {
    const draft = providerDrafts[sp.uid];
    if (!draft) return;
    await ownerSetServiceDirectoryPricing({
      providerUid: sp.uid,
      approvedPriceUsd: Math.max(0, Number(draft.approvedPriceUsd) || 0),
      pricingApproved: draft.pricingApproved,
      ownerPricingNote: draft.ownerPricingNote,
      priceUnit: draft.priceUnit || ratesDraft.priceUnitLabel || 'per session',
      isFeatured: draft.isFeatured,
    });
    setStatusMessage(`Updated official rate & approval for ${sp.displayName}.`);
    await onRefreshAll();
  };

  return (
    <div className="space-y-5">
      {/* Three-Owner Super Admin Header */}
      <div className="bg-[#12141a] border border-[#dc2626]/40 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-mono uppercase tracking-wider text-[#f87171]">
              Three-Owner Super Administration
            </p>
            <h2 className="text-xl font-bold text-white flex items-center gap-2 mt-0.5">
              <Shield className="w-5 h-5 text-[#dc2626]" />
              R&amp;R AUTOBODY Control Center
            </h2>
            <div className="text-xs text-[#9ca3af] mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
              <span>Owner #1: <span className="font-mono text-white">{PRIMARY_OWNER_EMAIL}</span></span>
              <span>· Owner #2: <span className="font-mono text-white">{ownersConfig?.secondaryEmail || 'Unassigned'}</span></span>
              <span>· Owner #3: <span className="font-mono text-white">{ownersConfig?.tertiaryEmail || 'Unassigned'}</span></span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void loadOwnerData().then(onRefreshAll)}
              className="px-2.5 py-1 rounded-lg bg-[#1a1d24] hover:bg-[#242834] border border-white/15 text-xs text-white inline-flex items-center gap-1"
              title="Refresh all admin oversight data"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Refresh
            </button>
            <span className="px-3 py-1 rounded-lg bg-[#dc2626]/15 border border-[#dc2626]/40 text-xs font-mono text-[#f87171]">
              {isPrimaryOwner ? 'Primary Owner (#1)' : 'Owner Admin'}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {(
            [
              ['overview', 'Overview'],
              ['users', `Users, Bios & Pictures (${allUsers.length || profiles.length})`],
              ['messages_audit', `Messages (${allChatThreads.length})`],
              ['notifications_audit', `Notifications (${allNotifications.length})`],
              ['commissions', 'Owners & Fees'],
              ['pricing', `Models & Photo (${serviceProfiles.length})`],
              ['curation', 'Homepage Featuring'],
              ['vip', `VIP, Ads & Members (${shopAds.length})`],
              ['orders', `Admin Ledger (${adminCopies.length || allOrders.length + allDirectoryBookings.length + allVipQuotes.length})`],
              ['moderation', `Moderation (${openReports.length} open)`],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setAdminTab(key)}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold ${
                adminTab === key
                  ? 'bg-[#dc2626] text-white'
                  : 'bg-[#1a1d24] text-[#9ca3af] hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {statusMessage && (
        <div className="p-3 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-xs text-emerald-200 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" />
          <span>{statusMessage}</span>
        </div>
      )}

      {/* Overview */}
      {adminTab === 'overview' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="bg-[#12141a] border border-white/10 rounded-xl p-4">
              <p className="text-[11px] font-mono text-[#9ca3af] uppercase">Total Square Gross</p>
              <p className="text-2xl font-bold text-white tabular-nums mt-1">
                ${combinedGrossRevenue.toFixed(2)}
              </p>
            </div>
            <div className="bg-[#12141a] border border-white/10 rounded-xl p-4">
              <p className="text-[11px] font-mono text-[#9ca3af] uppercase">10%+ Dev / Admin Fees</p>
              <p className="text-2xl font-bold text-emerald-400 tabular-nums mt-1">
                ${combinedDeveloperFees.toFixed(2)}
              </p>
            </div>
            <div className="bg-[#12141a] border border-white/10 rounded-xl p-4">
              <p className="text-[11px] font-mono text-[#9ca3af] uppercase">Chats · Notifications</p>
              <p className="text-2xl font-bold text-[#f3d478] tabular-nums mt-1">
                {allChatThreads.length} <span className="text-sm text-[#9ca3af]">· {allNotifications.length}</span>
              </p>
            </div>
            <div className="bg-[#12141a] border border-white/10 rounded-xl p-4">
              <p className="text-[11px] font-mono text-[#9ca3af] uppercase">Members · Disputes</p>
              <p className="text-2xl font-bold text-white tabular-nums mt-1">
                {allUsers.length || profiles.length}{' '}
                <span className="text-sm text-amber-400">({disputedOrders.length + openReports.length})</span>
              </p>
            </div>
          </div>

          {/* Platform-Wide Full Visibility Snapshot */}
          <div className="bg-[#12141a] border border-white/10 rounded-xl p-4 space-y-3">
            <p className="text-xs font-mono uppercase tracking-wider text-[#9ca3af]">
              Full Platform Oversight Snapshot
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
              <button
                type="button"
                onClick={() => setAdminTab('users')}
                className="p-3 rounded-lg bg-[#0a0b0e] border border-white/10 hover:border-[#dc2626] text-left"
              >
                <p className="text-[#9ca3af]">User Profiles</p>
                <p className="text-base font-bold text-white tabular-nums">{profiles.length}</p>
              </button>
              <button
                type="button"
                onClick={() => setAdminTab('messages_audit')}
                className="p-3 rounded-lg bg-[#0a0b0e] border border-white/10 hover:border-[#dc2626] text-left"
              >
                <p className="text-[#9ca3af]">Private &amp; Group Chats</p>
                <p className="text-base font-bold text-white tabular-nums">{allChatThreads.length}</p>
              </button>
              <button
                type="button"
                onClick={() => setAdminTab('notifications_audit')}
                className="p-3 rounded-lg bg-[#0a0b0e] border border-white/10 hover:border-[#dc2626] text-left"
              >
                <p className="text-[#9ca3af]">All Notifications</p>
                <p className="text-base font-bold text-white tabular-nums">{allNotifications.length}</p>
              </button>
              <button
                type="button"
                onClick={() => setAdminTab('moderation')}
                className="p-3 rounded-lg bg-[#0a0b0e] border border-white/10 hover:border-[#dc2626] text-left"
              >
                <p className="text-[#9ca3af]">Posts · Reels · Stories</p>
                <p className="text-base font-bold text-white tabular-nums">
                  {posts.length} · {reels.length} · {allStories.length}
                </p>
              </button>
            </div>
          </div>

          {/* Three Owner Admin Accounts Quick Config (Visible to Primary Owner) */}
          {isPrimaryOwner && (
            <form
              onSubmit={(e) => void handleSaveOwners(e)}
              className="bg-[#12141a] border border-white/10 rounded-xl p-5 space-y-3"
            >
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-[#dc2626]" />
                3 Owner Admin Login Accounts
              </h3>
              <p className="text-xs text-[#9ca3af]">
                Assign up to 3 Owner Admin emails with full access to view everything, edit all users&apos; bios &amp;
                pictures, read all messages/notifications, and manage the storefront. Other accounts cannot access
                admin controls.
              </p>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-[11px] font-mono text-[#9ca3af] mb-1">Owner Admin #1 (Primary)</label>
                  <input
                    type="email"
                    disabled
                    value={PRIMARY_OWNER_EMAIL}
                    className="w-full px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/10 text-xs text-white/70 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-mono text-[#9ca3af] mb-1">Owner Admin #2 Email</label>
                  <input
                    type="email"
                    value={secondaryEmail}
                    onChange={(e) => setSecondaryEmail(e.target.value)}
                    placeholder="owner2@gmail.com"
                    className="w-full px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-mono text-[#9ca3af] mb-1">Owner Admin #3 Email</label>
                  <input
                    type="email"
                    value={tertiaryEmail}
                    onChange={(e) => setTertiaryEmail(e.target.value)}
                    placeholder="owner3@gmail.com"
                    className="w-full px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-xs text-white"
                  />
                </div>
              </div>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[#dc2626] hover:bg-[#b91c1c] text-white text-xs font-semibold"
              >
                Save 3 Owner Admin Accounts
              </button>
            </form>
          )}

          <div className="bg-[#12141a] border border-white/10 rounded-xl p-4 text-xs text-[#d1d5db] flex flex-wrap items-center justify-between gap-3">
            <span>
              Policy Active: Storefront edits locked to Web Developer &amp; Admins · Square Checkout &amp; Receipts
              enabled · Minimum <strong className="text-white">10%</strong> App Developer fee across all
              transactions · Models standardized at <strong className="text-[#f3d478]">$100/hr</strong> ($10/hr to
              Admin).
            </span>
            <button
              type="button"
              onClick={() => setAdminTab('orders')}
              className="px-3.5 py-2 rounded-lg bg-[#d4af37] text-black font-bold shrink-0"
            >
              Open Admin Copy Ledger
            </button>
          </div>
        </div>
      )}

      {/* Users, Bio & Picture Editor + Seller Approvals */}
      {adminTab === 'users' && (
        <div className="bg-[#12141a] border border-white/10 rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Users className="w-4 h-4 text-[#3b82f6]" />
                All User Accounts — Edit Bios, Pictures &amp; Permissions
              </h3>
              <p className="text-xs text-[#9ca3af] mt-0.5">
                View private account details and edit any user&apos;s bio, profile photo, or cover photo.
              </p>
            </div>
            <div className="relative w-full sm:w-64">
              <Search className="w-3.5 h-3.5 text-[#9ca3af] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder="Search name, @username, email..."
                className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-[#0a0b0e] border border-white/15 text-xs text-white"
              />
            </div>
          </div>

          <div className="space-y-3">
            {allUsers
              .filter((acct) => {
                if (!userSearch.trim()) return true;
                const prof = profileMap.get(acct.uid);
                const q = userSearch.toLowerCase();
                return (
                  acct.email.toLowerCase().includes(q) ||
                  acct.uid.toLowerCase().includes(q) ||
                  (prof?.displayName || '').toLowerCase().includes(q) ||
                  (prof?.username || '').toLowerCase().includes(q) ||
                  (prof?.businessName || '').toLowerCase().includes(q)
                );
              })
              .map((acct) => {
                const prof = profileMap.get(acct.uid);
                return (
                  <div
                    key={acct.uid}
                    className="p-3.5 rounded-xl bg-[#0a0b0e] border border-white/10 space-y-2.5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="flex items-start gap-3 min-w-0">
                        <div className="w-11 h-11 rounded-full bg-[#1a1d24] border border-white/15 overflow-hidden flex items-center justify-center text-xs font-bold text-white shrink-0">
                          {prof?.avatarUrl && isSafeMediaUrl(prof.avatarUrl) ? (
                            <img
                              src={prof.avatarUrl}
                              alt={prof.displayName}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            (prof?.displayName || acct.email).slice(0, 2).toUpperCase()
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-white">
                            {prof?.businessName || prof?.displayName || acct.uid}{' '}
                            {prof?.username && (
                              <span className="text-xs font-mono text-[#9ca3af]">@{prof.username}</span>
                            )}
                          </p>
                          <p className="text-xs font-mono text-[#93c5fd]">{acct.email}</p>
                          <p className="text-[11px] text-[#6b7280] font-mono">
                            Status: {acct.accountStatus} · Seller: {acct.sellerStatus} ·{' '}
                            {prof?.verifiedBadge ? 'Verified' : 'Unverified'} ·{' '}
                            {prof?.isPrivate ? 'Private' : 'Public'}
                          </p>
                          {prof?.bio && <p className="text-xs text-[#d1d5db] mt-1 line-clamp-2">{prof.bio}</p>}
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-1.5 text-xs">
                        {prof && (
                          <button
                            type="button"
                            onClick={() => openProfileEditorModal(prof)}
                            className="px-2.5 py-1 rounded bg-[#dc2626] hover:bg-[#b91c1c] text-white font-semibold inline-flex items-center gap-1"
                          >
                            <Edit3 className="w-3 h-3" />
                            Edit Bio &amp; Pictures
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            void ownerUpdateUserPermissions(acct.uid, {
                              sellerStatus: acct.sellerStatus === 'approved' ? 'rejected' : 'approved',
                            }).then(loadOwnerData)
                          }
                          className="px-2.5 py-1 rounded bg-emerald-600/20 border border-emerald-500/30 text-emerald-200 hover:bg-emerald-600/30"
                        >
                          {acct.sellerStatus === 'approved' ? 'Revoke Seller' : 'Approve Seller'}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            void ownerSetProfileBadges(acct.uid, {
                              verifiedBadge: !(prof?.verifiedBadge ?? false),
                            }).then(onRefreshAll)
                          }
                          className="px-2.5 py-1 rounded bg-[#3b82f6]/20 border border-[#3b82f6]/30 text-[#93c5fd]"
                        >
                          {prof?.verifiedBadge ? 'Unverify' : 'Verify Badge'}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            void ownerSetProfileBadges(acct.uid, {
                              isFeatured: !(prof?.isFeatured ?? false),
                            }).then(onRefreshAll)
                          }
                          className="px-2.5 py-1 rounded bg-amber-500/20 border border-amber-500/30 text-amber-200"
                        >
                          {prof?.isFeatured ? 'Unfeature' : 'Feature'}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            void ownerUpdateUserPermissions(acct.uid, {
                              accountStatus: acct.accountStatus === 'active' ? 'suspended' : 'active',
                            }).then(loadOwnerData)
                          }
                          className="px-2.5 py-1 rounded bg-rose-500/20 border border-rose-500/30 text-rose-200"
                        >
                          {acct.accountStatus === 'active' ? 'Suspend' : 'Reactivate'}
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
          </div>
        </div>
      )}

      {/* Everyone's Messages Audit */}
      {adminTab === 'messages_audit' && (
        <div className="bg-[#12141a] border border-white/10 rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <MessageSquare className="w-4 h-4 text-[#dc2626]" />
                All User Messages &amp; Conversations ({allChatThreads.length})
              </h3>
              <p className="text-xs text-[#9ca3af] mt-0.5">
                Owner Admin read access across every direct message and group chat on the platform.
              </p>
            </div>
            <div className="relative w-full sm:w-64">
              <Search className="w-3.5 h-3.5 text-[#9ca3af] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={messageSearch}
                onChange={(e) => setMessageSearch(e.target.value)}
                placeholder="Search user, group, or text..."
                className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-[#0a0b0e] border border-white/15 text-xs text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Thread List */}
            <div className="lg:col-span-5 space-y-2 max-h-[540px] overflow-y-auto pr-1">
              {allChatThreads.length === 0 ? (
                <p className="text-xs text-[#6b7280] py-6 text-center">No chat conversations found.</p>
              ) : (
                allChatThreads
                  .filter((t) => {
                    if (!messageSearch.trim()) return true;
                    const q = messageSearch.toLowerCase();
                    const names = Object.values(t.participantNames || {}).join(' ').toLowerCase();
                    return (
                      names.includes(q) ||
                      (t.groupName || '').toLowerCase().includes(q) ||
                      (t.lastMessageText || '').toLowerCase().includes(q)
                    );
                  })
                  .map((thread) => {
                    const participantsLabel = thread.isGroup
                      ? thread.groupName || 'Group Chat'
                      : Object.values(thread.participantNames || {}).join(' ↔ ') || thread.participantIds.join(' ↔ ');
                    const isSelected = selectedAuditThread?.id === thread.id;
                    return (
                      <button
                        key={thread.id}
                        type="button"
                        onClick={() => void handleOpenAuditThread(thread)}
                        className={`w-full text-left p-3 rounded-xl border transition-colors ${
                          isSelected
                            ? 'bg-[#dc2626]/15 border-[#dc2626]/50'
                            : 'bg-[#0a0b0e] border-white/10 hover:border-white/25'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-white truncate">{participantsLabel}</span>
                          <span className="text-[10px] font-mono text-[#9ca3af] shrink-0">
                            {thread.isGroup ? 'GROUP' : 'DM'}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#9ca3af] truncate mt-1">
                          {thread.lastMessageText || 'No messages yet'}
                        </p>
                      </button>
                    );
                  })
              )}
            </div>

            {/* Selected Thread Messages */}
            <div className="lg:col-span-7 bg-[#0a0b0e] border border-white/10 rounded-xl p-4 flex flex-col min-h-[380px] max-h-[540px]">
              {!selectedAuditThread ? (
                <div className="flex-1 flex items-center justify-center text-xs text-[#6b7280] text-center p-6">
                  Select a conversation on the left to inspect all messages, photos/videos, and shared listings.
                </div>
              ) : (
                <>
                  <div className="pb-3 mb-3 border-b border-white/10 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-bold text-white">
                        {selectedAuditThread.isGroup
                          ? selectedAuditThread.groupName
                          : Object.values(selectedAuditThread.participantNames || {}).join(' ↔ ')}
                      </p>
                      <p className="text-[11px] font-mono text-[#9ca3af]">
                        Thread ID: {selectedAuditThread.id} · Participants:{' '}
                        {Object.values(selectedAuditThread.participantNames || {}).join(', ')}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleOpenAuditThread(selectedAuditThread)}
                      className="px-2.5 py-1 rounded bg-[#1a1d24] text-xs text-white inline-flex items-center gap-1"
                    >
                      <RefreshCw className="w-3 h-3" /> Reload
                    </button>
                  </div>

                  <div className="flex-1 overflow-y-auto space-y-2.5 pr-1">
                    {loadingMessages ? (
                      <p className="text-xs text-[#9ca3af] py-6 text-center">Loading messages...</p>
                    ) : auditMessages.length === 0 ? (
                      <p className="text-xs text-[#6b7280] py-6 text-center">No messages in this thread.</p>
                    ) : (
                      auditMessages.map((msg) => {
                        const ts = (msg.createdAt as { seconds?: number } | undefined)?.seconds;
                        return (
                          <div
                            key={msg.id}
                            className="p-3 rounded-lg bg-[#12141a] border border-white/10 space-y-1.5 text-xs"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-bold text-white">{msg.senderName}</span>
                              <span className="text-[10px] font-mono text-[#6b7280]">
                                {ts ? new Date(ts * 1000).toLocaleString() : 'Just now'}
                              </span>
                            </div>
                            {msg.text && <p className="text-[#e5e7eb] whitespace-pre-wrap">{msg.text}</p>}
                            {msg.mediaUrl && isSafeMediaUrl(msg.mediaUrl) && msg.mediaType === 'image' && (
                              <img
                                src={msg.mediaUrl}
                                alt="Message attachment"
                                referrerPolicy="no-referrer"
                                className="max-h-44 rounded-lg object-cover border border-white/10"
                              />
                            )}
                            {msg.mediaUrl && isSafeMediaUrl(msg.mediaUrl) && msg.mediaType === 'video' && (
                              <video
                                src={msg.mediaUrl}
                                controls
                                className="max-h-44 rounded-lg border border-white/10"
                              />
                            )}
                            {msg.sharedListingId && (
                              <div className="p-2 rounded bg-[#0a0b0e] border border-[#d4af37]/30 text-[11px] text-[#f3d478]">
                                Shared Listing: {msg.sharedListingTitle} (${msg.sharedListingPrice.toFixed(2)})
                              </div>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Everyone's Notifications Audit */}
      {adminTab === 'notifications_audit' && (
        <div className="bg-[#12141a] border border-white/10 rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Bell className="w-4 h-4 text-[#d4af37]" />
                All User Notifications ({allNotifications.length})
              </h3>
              <p className="text-xs text-[#9ca3af] mt-0.5">
                Owner Admin read oversight across every notification delivered to any member.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <select
                value={notifTypeFilter}
                onChange={(e) => setNotifTypeFilter(e.target.value)}
                className="px-3 py-1.5 rounded-lg bg-[#0a0b0e] border border-white/15 text-xs text-white"
              >
                <option value="all">All Types</option>
                <option value="message">Message</option>
                <option value="inquiry">Inquiry</option>
                <option value="purchase">Purchase</option>
                <option value="sale">Sale</option>
                <option value="booking">Booking</option>
                <option value="follow">Follow</option>
                <option value="like">Like</option>
                <option value="comment">Comment</option>
                <option value="announcement">Announcement</option>
              </select>
              <div className="relative w-56">
                <Search className="w-3.5 h-3.5 text-[#9ca3af] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={notifSearch}
                  onChange={(e) => setNotifSearch(e.target.value)}
                  placeholder="Search recipient, actor, text..."
                  className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-[#0a0b0e] border border-white/15 text-xs text-white"
                />
              </div>
            </div>
          </div>

          <div className="space-y-2 max-h-[540px] overflow-y-auto pr-1">
            {allNotifications.length === 0 ? (
              <p className="text-xs text-[#6b7280] py-6 text-center">No notifications recorded yet.</p>
            ) : (
              allNotifications
                .filter((n) => (notifTypeFilter === 'all' ? true : n.type === notifTypeFilter))
                .filter((n) => {
                  if (!notifSearch.trim()) return true;
                  const q = notifSearch.toLowerCase();
                  const recProf = profileMap.get(n.recipientId);
                  return (
                    n.title.toLowerCase().includes(q) ||
                    n.body.toLowerCase().includes(q) ||
                    n.actorName.toLowerCase().includes(q) ||
                    (recProf?.displayName || '').toLowerCase().includes(q) ||
                    (recProf?.username || '').toLowerCase().includes(q)
                  );
                })
                .map((n) => {
                  const recipientProf = profileMap.get(n.recipientId);
                  const ts = (n.createdAt as { seconds?: number } | undefined)?.seconds;
                  return (
                    <div
                      key={n.id}
                      className="p-3 rounded-xl bg-[#0a0b0e] border border-white/10 flex flex-wrap items-start justify-between gap-2 text-xs"
                    >
                      <div className="space-y-0.5 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="px-2 py-0.5 rounded bg-[#1a1d24] text-[#f3d478] font-mono uppercase text-[10px]">
                            {n.type}
                          </span>
                          <span className="text-[#9ca3af]">
                            To:{' '}
                            <strong className="text-white">
                              {recipientProf?.displayName || n.recipientId}
                            </strong>
                            {recipientProf?.username ? ` (@${recipientProf.username})` : ''}
                          </span>
                          <span className="text-[#6b7280]">· From: {n.actorName}</span>
                        </div>
                        <p className="font-semibold text-white">{n.title}</p>
                        {n.body && <p className="text-[#9ca3af]">{n.body}</p>}
                      </div>
                      <div className="text-right shrink-0 font-mono text-[10px] text-[#6b7280]">
                        <p className={n.read ? 'text-emerald-400' : 'text-amber-400'}>
                          {n.read ? 'READ' : 'UNREAD'}
                        </p>
                        <p>{ts ? new Date(ts * 1000).toLocaleString() : ''}</p>
                      </div>
                    </div>
                  );
                })
            )}
          </div>
        </div>
      )}

      {/* Commissions, 3 Owner Admins & VIP Monetization Settings */}
      {adminTab === 'commissions' && (
        <div className="space-y-5">
          {isPrimaryOwner && (
            <form
              onSubmit={(e) => void handleSaveOwners(e)}
              className="bg-[#12141a] border border-white/10 rounded-xl p-5 space-y-3"
            >
              <h3 className="text-base font-bold text-white">Assign Owner Admin #2 &amp; Owner Admin #3</h3>
              <p className="text-xs text-[#9ca3af]">
                Primary Owner (<span className="font-mono text-white">{PRIMARY_OWNER_EMAIL}</span>) can designate two
                co-owner admin emails (total 3 owner admin accounts) with full platform access.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="email"
                  value={secondaryEmail}
                  onChange={(e) => setSecondaryEmail(e.target.value)}
                  placeholder="Owner Admin #2 (partner@gmail.com)"
                  className="px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-sm text-white"
                />
                <input
                  type="email"
                  value={tertiaryEmail}
                  onChange={(e) => setTertiaryEmail(e.target.value)}
                  placeholder="Owner Admin #3 (admin3@gmail.com)"
                  className="px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-sm text-white"
                />
              </div>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[#dc2626] text-white text-xs font-semibold"
              >
                Save 3 Owner Admin Accounts
              </button>
            </form>
          )}

          <form
            onSubmit={(e) => void handleSavePlatformSettings(e)}
            className="bg-[#12141a] border border-white/10 rounded-xl p-5 space-y-4"
          >
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <Percent className="w-4 h-4 text-emerald-400" />
              Platform Commissions, VIP Monetization &amp; Storefront Settings
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-[#9ca3af] mb-1">Platform / Shop Name</label>
                <input
                  type="text"
                  value={cfgDraft.platformName}
                  onChange={(e) => setCfgDraft({ ...cfgDraft, platformName: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-[#9ca3af] mb-1">
                  Default Marketplace Fee (%) — Min 10% App Developer Fee
                </label>
                <input
                  type="number"
                  min={10}
                  max={50}
                  step="0.5"
                  value={Math.max(10, cfgDraft.defaultCommissionPct)}
                  onChange={(e) =>
                    setCfgDraft({
                      ...cfgDraft,
                      defaultCommissionPct: Math.max(10, Number(e.target.value) || 10),
                    })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-sm text-white tabular-nums"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs text-[#9ca3af] mb-1">Hero Headline</label>
                <input
                  type="text"
                  value={cfgDraft.heroHeadline}
                  onChange={(e) => setCfgDraft({ ...cfgDraft, heroHeadline: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-sm text-white"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs text-[#9ca3af] mb-1">Announcement Banner (optional)</label>
                <input
                  type="text"
                  value={cfgDraft.announcementBanner}
                  onChange={(e) => setCfgDraft({ ...cfgDraft, announcementBanner: e.target.value })}
                  placeholder="Summer Paint & Body Showcase open for submissions!"
                  className="w-full px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-sm text-white"
                />
              </div>
            </div>

            {/* Car Show & VIP Customs Monetization Rates (Section G) */}
            <div className="pt-3 border-t border-white/10 space-y-2">
              <p className="text-xs font-semibold text-[#f3d478] flex items-center gap-1.5">
                <Crown className="w-3.5 h-3.5" />
                CAR SHOW &amp; VIP CUSTOMS Monetization Pricing
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div>
                  <label className="block text-[11px] text-[#9ca3af] mb-1">
                    VIP Booking Fee (%) — Min 10%
                  </label>
                  <input
                    type="number"
                    min={10}
                    max={50}
                    step="0.5"
                    value={Math.max(10, cfgDraft.vipBookingCommissionPct ?? 10)}
                    onChange={(e) =>
                      setCfgDraft({
                        ...cfgDraft,
                        vipBookingCommissionPct: Math.max(10, Number(e.target.value) || 10),
                      })
                    }
                    className="w-full px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-sm text-white tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[#9ca3af] mb-1">Featured VIP Service Fee ($)</label>
                  <input
                    type="number"
                    min={0}
                    max={5000}
                    value={cfgDraft.featuredServiceFeeUsd ?? 49}
                    onChange={(e) =>
                      setCfgDraft({
                        ...cfgDraft,
                        featuredServiceFeeUsd: Number(e.target.value) || 0,
                      })
                    }
                    className="w-full px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-sm text-white tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[#9ca3af] mb-1">Sponsored Business Fee ($)</label>
                  <input
                    type="number"
                    min={0}
                    max={10000}
                    value={cfgDraft.sponsoredBusinessFeeUsd ?? 99}
                    onChange={(e) =>
                      setCfgDraft({
                        ...cfgDraft,
                        sponsoredBusinessFeeUsd: Number(e.target.value) || 0,
                      })
                    }
                    className="w-full px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-sm text-white tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[#9ca3af] mb-1">Pro VIP Membership ($/mo)</label>
                  <input
                    type="number"
                    min={0}
                    max={5000}
                    value={cfgDraft.premiumMembershipFeeUsd ?? 79}
                    onChange={(e) =>
                      setCfgDraft({
                        ...cfgDraft,
                        premiumMembershipFeeUsd: Number(e.target.value) || 0,
                      })
                    }
                    className="w-full px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-sm text-white tabular-nums"
                  />
                </div>
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs text-white cursor-pointer">
              <input
                type="checkbox"
                checked={cfgDraft.requireSellerApproval}
                onChange={(e) => setCfgDraft({ ...cfgDraft, requireSellerApproval: e.target.checked })}
                className="accent-[#dc2626]"
              />
              Require Owner Approval before new users can publish Marketplace or VIP listings
            </label>

            <div className="pt-2 border-t border-white/10 space-y-1.5">
              <label className="block text-xs font-semibold text-[#f3d478]">
                Admin&apos;s Note — Square Payout Terms &amp; Conditions (Get Paid Panel)
              </label>
              <textarea
                rows={4}
                maxLength={1500}
                value={cfgDraft.payoutTermsNote ?? DEFAULT_PAYOUT_TERMS_NOTE}
                onChange={(e) => setCfgDraft({ ...cfgDraft, payoutTermsNote: e.target.value })}
                placeholder="Enter Square payout terms and conditions shown below the Get Paid connection button..."
                className="w-full px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-xs text-white"
              />
            </div>

            <div className="pt-2 border-t border-white/10 space-y-2">
              <p className="text-xs font-semibold text-white">
                Category-Specific Commission Overrides (%) — Minimum 10% Enforced
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {MARKETPLACE_CATEGORIES.map((cat) => (
                  <div
                    key={cat}
                    className="flex items-center justify-between gap-2 p-2 rounded bg-[#0a0b0e] border border-white/10 text-xs"
                  >
                    <span className="truncate text-[#d1d5db]">{cat}</span>
                    <input
                      type="number"
                      min={10}
                      max={50}
                      step="0.5"
                      placeholder={String(Math.max(10, cfgDraft.defaultCommissionPct))}
                      value={cfgDraft.categoryRates[cat] ?? ''}
                      onChange={(e) => {
                        const raw = e.target.value;
                        const nextRates = { ...cfgDraft.categoryRates };
                        if (raw === '') {
                          delete nextRates[cat];
                        } else {
                          nextRates[cat] = Math.max(10, Math.min(50, Number(raw)));
                        }
                        setCfgDraft({ ...cfgDraft, categoryRates: nextRates });
                      }}
                      className="w-16 px-2 py-1 rounded bg-[#12141a] border border-white/15 text-right text-white tabular-nums"
                    />
                  </div>
                ))}
              </div>
            </div>

            <button
              type="submit"
              className="px-5 py-2.5 rounded-lg bg-[#dc2626] hover:bg-[#b91c1c] text-white text-sm font-semibold"
            >
              Save Commission &amp; VIP Rules
            </button>
          </form>
        </div>
      )}

      {/* VIP, Shop Advertisements & Memberships */}
      {adminTab === 'vip' && (
        <div className="space-y-5">
          {/* Publish Shop Ad */}
          <form
            onSubmit={(e) => void handleCreateShopAd(e)}
            className="bg-[#12141a] border border-white/10 rounded-xl p-5 space-y-3"
          >
            <h3 className="text-base font-bold text-white">
              Publish R&amp;R AUTOBODY Advertisement ({shopAds.length} saved)
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                required
                value={adBusinessName}
                onChange={(e) => setAdBusinessName(e.target.value)}
                placeholder="R&R AUTOBODY"
                className="px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-sm text-white"
              />
              <input
                type="text"
                value={adBadge}
                onChange={(e) => setAdBadge(e.target.value)}
                placeholder="Promo Badge (e.g. Limited Offer)"
                className="px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-sm text-white"
              />
            </div>
            <input
              type="text"
              required
              minLength={2}
              value={adTitle}
              onChange={(e) => setAdTitle(e.target.value)}
              placeholder="Ad Headline..."
              className="w-full px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-sm text-white"
            />
            <textarea
              rows={2}
              required
              minLength={2}
              value={adSubtitle}
              onChange={(e) => setAdSubtitle(e.target.value)}
              placeholder="Offer details..."
              className="w-full px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-sm text-white"
            />
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <select
                value={adTargetTab}
                onChange={(e) => setAdTargetTab(e.target.value as ShopAdvertisement['targetTab'])}
                className="px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-xs text-white"
              >
                <option value="vip_customs">CAR SHOW &amp; VIP CUSTOMS</option>
                <option value="marketplace">Marketplace</option>
                <option value="services">Services Directory</option>
                <option value="clubs">Automotive Clubs</option>
                <option value="events">Events &amp; Shows</option>
                <option value="feed">Social Feed</option>
                <option value="home">R&amp;R Home</option>
              </select>
              <input
                type="text"
                required
                value={adCta}
                onChange={(e) => setAdCta(e.target.value)}
                placeholder="CTA Label"
                className="px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-xs text-white"
              />
              <label className="px-3 py-2 rounded-lg bg-[#1a1d24] border border-white/15 text-xs text-white cursor-pointer inline-flex items-center justify-center gap-1.5">
                <Upload className="w-3.5 h-3.5" />
                Upload Photo
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => void handleUploadAdImage(e.target.files?.[0])}
                />
              </label>
            </div>
            <label className="flex items-center gap-2 text-xs text-[#d1d5db]">
              <input
                type="checkbox"
                checked={adSponsored}
                onChange={(e) => setAdSponsored(e.target.checked)}
                className="accent-[#d4af37]"
              />
              Sponsored Business Placement
            </label>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-[#dc2626] text-white text-xs font-semibold"
            >
              Publish Shop Advertisement
            </button>
          </form>

          {/* Manage Shop Ads */}
          {shopAds.length > 0 && (
            <div className="bg-[#12141a] border border-white/10 rounded-xl p-5 space-y-2.5">
              <h3 className="text-base font-bold text-white">Active &amp; Saved Advertisements</h3>
              {shopAds.map((ad) => (
                <div
                  key={ad.id}
                  className="p-3 rounded-lg bg-[#0a0b0e] border border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs"
                >
                  <div>
                    <p className="font-semibold text-white">
                      {ad.title} ({ad.businessName})
                    </p>
                    <p className="text-[#9ca3af]">
                      {ad.active ? 'Live on Home' : 'Paused'} · {ad.isSponsored ? 'Sponsored' : 'Standard'}
                    </p>
                  </div>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        void saveShopAd({
                          id: ad.id,
                          ownerId: ad.ownerId,
                          businessName: ad.businessName,
                          title: ad.title,
                          subtitle: ad.subtitle,
                          badgeLabel: ad.badgeLabel,
                          imageUrl: ad.imageUrl || DEFAULT_VIP_IMAGES.widebodyShowcar,
                          ctaLabel: ad.ctaLabel,
                          targetTab: ad.targetTab,
                          targetId: ad.targetId,
                          isSponsored: ad.isSponsored,
                          active: !ad.active,
                        }).then(onRefreshAll)
                      }
                      className="px-2.5 py-1 rounded bg-white/10 text-white"
                    >
                      {ad.active ? 'Pause' : 'Activate'}
                    </button>
                    <button
                      type="button"
                      onClick={() => void deleteShopAd(ad.id).then(onRefreshAll)}
                      className="p-1.5 rounded bg-rose-500/20 text-rose-300"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* VIP Memberships & Sponsored Businesses */}
          <div className="bg-[#12141a] border border-white/10 rounded-xl p-5 space-y-2.5">
            <h3 className="text-base font-bold text-white">
              Pro VIP Memberships &amp; Sponsored Businesses ({allVipMemberships.length})
            </h3>
            {allVipMemberships.length === 0 ? (
              <p className="text-xs text-[#6b7280]">No Pro VIP membership applications yet.</p>
            ) : (
              allVipMemberships.map((mem) => (
                <div
                  key={mem.uid}
                  className="p-3 rounded-lg bg-[#0a0b0e] border border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs"
                >
                  <div>
                    <p className="font-semibold text-white">{mem.businessName}</p>
                    <p className="text-[#9ca3af] font-mono">
                      Tier: {mem.membershipTier} · Sponsored: {mem.isSponsoredBusiness ? 'Yes' : 'No'} ·
                      Status: {mem.status} · ${mem.monthlyFeeUsd.toFixed(0)}/mo
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        void ownerUpdateVipMembership({
                          uid: mem.uid,
                          ownerUid: myProfile.uid,
                          membershipTier: 'pro_vip',
                          isSponsoredBusiness: mem.isSponsoredBusiness,
                          monthlyFeeUsd: platformConfig.premiumMembershipFeeUsd ?? 79,
                          status: 'active',
                        }).then(loadOwnerData)
                      }
                      className="px-2.5 py-1 rounded bg-[#d4af37]/20 text-[#f3d478]"
                    >
                      Activate Pro VIP
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void ownerUpdateVipMembership({
                          uid: mem.uid,
                          ownerUid: myProfile.uid,
                          membershipTier: mem.membershipTier,
                          isSponsoredBusiness: !mem.isSponsoredBusiness,
                          monthlyFeeUsd: platformConfig.sponsoredBusinessFeeUsd ?? 99,
                          status: 'active',
                        }).then(loadOwnerData)
                      }
                      className="px-2.5 py-1 rounded bg-emerald-500/20 text-emerald-200"
                    >
                      {mem.isSponsoredBusiness ? 'Remove Sponsored' : 'Grant Sponsored'}
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Moderate & Feature VIP Services & Showcases */}
          <div className="bg-[#12141a] border border-white/10 rounded-xl p-5 space-y-2.5">
            <h3 className="text-base font-bold text-white">
              Feature &amp; Moderate VIP Services ({vipServices.length}) &amp; Showcases ({vipShowcases.length})
            </h3>
            {vipServices.map((svc) => (
              <div
                key={svc.id}
                className="p-2.5 rounded-lg bg-[#0a0b0e] border border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs"
              >
                <span className="text-white truncate">
                  [VIP Service] {svc.title} · {svc.providerName} · From ${svc.startingPrice}
                </span>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      void ownerUpdateVipServiceFlags(svc.id, { isFeatured: !svc.isFeatured }).then(
                        onRefreshAll,
                      )
                    }
                    className="px-2 py-1 rounded bg-amber-500/20 text-amber-200"
                  >
                    {svc.isFeatured ? 'Unfeature' : 'Feature'}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      void ownerUpdateVipServiceFlags(svc.id, { isSponsored: !svc.isSponsored }).then(
                        onRefreshAll,
                      )
                    }
                    className="px-2 py-1 rounded bg-[#d4af37]/20 text-[#f3d478]"
                  >
                    {svc.isSponsored ? 'Unsponsor' : 'Sponsor'}
                  </button>
                  <button
                    type="button"
                    onClick={() => void deleteVipService(svc.id).then(onRefreshAll)}
                    className="p-1 rounded bg-rose-500/20 text-rose-300"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
            {vipShowcases.map((sh) => (
              <div
                key={sh.id}
                className="p-2.5 rounded-lg bg-[#0a0b0e] border border-white/10 flex items-center justify-between gap-2 text-xs"
              >
                <span className="text-[#d1d5db] truncate">
                  [VIP Showcase by {sh.builderName}] {sh.title} — {sh.vehicleModel}
                </span>
                <button
                  type="button"
                  onClick={() => void deleteVipShowcase(sh.id).then(onRefreshAll)}
                  className="p-1 rounded bg-rose-500/20 text-rose-300 shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Admin Copy Ledger: All Services, Square Transactions, Model Bookings & VIP Quotes */}
      {adminTab === 'orders' && (
        <div className="space-y-5">
          <div className="bg-[#12141a] border border-white/10 rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <FileText className="w-4 h-4 text-[#d4af37]" />
                  Admin Copy Ledger · Services, Orders &amp; Square Receipts
                </h3>
                <p className="text-xs text-[#9ca3af] mt-0.5">
                  Every service published and every Square order/booking completed across the platform sends a permanent
                  record here with 10%+ developer fee accounting.
                </p>
              </div>
              <button
                type="button"
                onClick={exportAdminLedgerCsv}
                disabled={adminCopies.length === 0}
                className="px-3.5 py-2 rounded-lg bg-[#1a1d24] hover:bg-[#242834] border border-white/15 text-xs font-semibold text-white inline-flex items-center gap-1.5 disabled:opacity-40"
              >
                <Download className="w-3.5 h-3.5 text-emerald-400" />
                Export CSV ({adminCopies.length})
              </button>
            </div>

            <div className="flex flex-wrap gap-2">
              {(
                [
                  ['all_copies', `All Admin Copies (${adminCopies.length})`],
                  ['marketplace', `Marketplace Orders (${allOrders.length})`],
                  ['directory', `Model / Photo Bookings (${allDirectoryBookings.length})`],
                  ['vip', `VIP Quotes & Bookings (${allVipQuotes.length})`],
                ] as const
              ).map(([k, lbl]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setOrdersLedgerFilter(k)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                    ordersLedgerFilter === k
                      ? 'bg-[#d4af37] text-[#07080b]'
                      : 'bg-[#0a0b0e] border border-white/10 text-[#9ca3af] hover:text-white'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>

            {/* Complete Admin Copy Ledger (Services + Orders) */}
            {ordersLedgerFilter === 'all_copies' && (
              <div className="space-y-2.5 max-h-[520px] overflow-y-auto">
                {adminCopies.length === 0 ? (
                  <p className="text-xs text-[#6b7280] py-6 text-center">
                    No service or order copies recorded yet. Publish a service or complete a Square order to log entries.
                  </p>
                ) : (
                  adminCopies.map((rec) => (
                    <div
                      key={rec.id}
                      className="p-3.5 rounded-xl bg-[#0a0b0e] border border-white/10 flex flex-wrap items-center justify-between gap-3 text-xs"
                    >
                      <div className="space-y-0.5 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`px-2 py-0.5 rounded font-mono uppercase text-[10px] font-bold ${
                              rec.recordType === 'order'
                                ? 'bg-emerald-500/15 text-emerald-300'
                                : 'bg-[#3b82f6]/15 text-[#93c5fd]'
                            }`}
                          >
                            {rec.recordType} · {rec.sourceCollection}
                          </span>
                          {rec.receiptNumber && (
                            <span className="font-mono text-[#d4af37]">{rec.receiptNumber}</span>
                          )}
                        </div>
                        <p className="text-sm font-semibold text-white truncate">{rec.title}</p>
                        <p className="text-[#9ca3af]">
                          Client/Actor: <span className="text-white">{rec.actorName}</span> · Provider:{' '}
                          <span className="text-white">{rec.providerName}</span>
                        </p>
                        {rec.summary && <p className="text-[#9ca3af] truncate">{rec.summary}</p>}
                      </div>

                      <div className="text-right space-y-1 shrink-0">
                        <p className="font-mono font-bold text-white tabular-nums">
                          ${rec.grossAmount.toFixed(2)}
                        </p>
                        {rec.recordType === 'order' && (
                          <p className="text-[11px] font-mono text-[#93c5fd] tabular-nums">
                            {rec.commissionPct}% Fee: ${rec.platformFee.toFixed(2)} · Net: ${rec.netAmount.toFixed(2)}
                          </p>
                        )}
                        {rec.recordType === 'order' && (
                          <button
                            type="button"
                            onClick={() =>
                              setActiveReceipt({
                                receiptNumber: rec.receiptNumber || rec.sourceId.toUpperCase(),
                                squarePaymentId: rec.squarePaymentId,
                                paymentProvider: rec.paymentProvider,
                                paymentStatus: rec.paymentStatus,
                                receiptUrl: rec.receiptUrl || undefined,
                                title: rec.title,
                                category: rec.sourceCollection,
                                buyerName: rec.actorName,
                                providerName: rec.providerName,
                                quantityOrHoursLabel: rec.summary || rec.sourceCollection,
                                grossAmount: rec.grossAmount,
                                commissionPct: rec.commissionPct,
                                platformFee: rec.platformFee,
                                netAmount: rec.netAmount,
                                notes: rec.summary,
                              })
                            }
                            className="px-2.5 py-1 rounded bg-[#1a1d24] hover:bg-[#242834] text-[#f3d478] font-semibold inline-flex items-center gap-1"
                          >
                            <Receipt className="w-3 h-3" /> Receipt
                          </button>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}

            {/* Marketplace Orders View */}
            {ordersLedgerFilter === 'marketplace' && (
              <div className="space-y-2.5">
                {allOrders.length === 0 ? (
                  <p className="text-xs text-[#6b7280]">No marketplace orders recorded yet.</p>
                ) : (
                  allOrders.map((order) => (
                    <div
                      key={order.id}
                      className="p-3.5 rounded-xl bg-[#0a0b0e] border border-white/10 flex flex-wrap items-center justify-between gap-3"
                    >
                      <div>
                        <p className="text-xs font-mono text-[#9ca3af]">
                          {order.receiptNumber || order.orderNumber} · {order.buyerName} → {order.sellerName}
                        </p>
                        <p className="text-sm font-semibold text-white">
                          {order.quantity}× {order.listingTitle}
                        </p>
                        <p className="text-xs text-[#9ca3af] tabular-nums">
                          Gross ${order.grossAmount.toFixed(2)} · Dev Fee ${order.platformFee.toFixed(2)} (
                          {order.commissionPct}%) · Seller Net ${order.sellerEarnings.toFixed(2)}
                        </p>
                        {order.disputeReason && (
                          <p className="text-xs text-amber-300 mt-1">Dispute: {order.disputeReason}</p>
                        )}
                      </div>

                      <div className="flex items-center gap-2 text-xs">
                        <button
                          type="button"
                          onClick={() =>
                            setActiveReceipt({
                              receiptNumber: order.receiptNumber || order.orderNumber,
                              squarePaymentId: order.squarePaymentId,
                              paymentProvider: order.paymentProvider,
                              paymentStatus: order.paymentStatus,
                              receiptUrl: order.receiptUrl || undefined,
                              title: order.listingTitle,
                              category: order.category,
                              buyerName: order.buyerName,
                              providerName: order.sellerName,
                              quantityOrHoursLabel: `${order.quantity} × $${order.unitPrice.toFixed(2)}`,
                              unitRateUsd: order.unitPrice,
                              grossAmount: order.grossAmount,
                              commissionPct: order.commissionPct,
                              platformFee: order.platformFee,
                              netAmount: order.sellerEarnings,
                              notes: order.shippingAddress,
                            })
                          }
                          className="px-2.5 py-1.5 rounded bg-[#1a1d24] text-[#f3d478] font-semibold inline-flex items-center gap-1"
                        >
                          <Receipt className="w-3 h-3" /> Receipt
                        </button>
                        <span className="px-2 py-1 rounded bg-white/5 font-mono text-white">
                          {order.paymentStatus}
                        </span>
                        {order.paymentStatus !== 'refunded' && (
                          <button
                            type="button"
                            onClick={() =>
                              void ownerResolveOrderDispute({
                                orderId: order.id,
                                paymentStatus: 'refunded',
                                fulfillmentStatus: 'refunded',
                                disputeReason: order.disputeReason || 'Refunded by platform owner',
                              }).then(loadOwnerData)
                            }
                            className="px-3 py-1.5 rounded bg-rose-600 hover:bg-rose-500 text-white font-semibold"
                          >
                            Issue Refund
                          </button>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}

            {/* Model / Photographer Hourly Bookings View */}
            {ordersLedgerFilter === 'directory' && (
              <div className="space-y-2.5">
                {allDirectoryBookings.length === 0 ? (
                  <p className="text-xs text-[#6b7280]">No model or photographer bookings recorded yet.</p>
                ) : (
                  allDirectoryBookings.map((b) => (
                    <div
                      key={b.id}
                      className="p-3.5 rounded-xl bg-[#0a0b0e] border border-white/10 flex flex-wrap items-center justify-between gap-3 text-xs"
                    >
                      <div>
                        <p className="font-mono text-[#d4af37]">
                          {b.receiptNumber || b.id.toUpperCase()} · {b.roleType.toUpperCase()} · {b.category}
                        </p>
                        <p className="text-sm font-semibold text-white">
                          {b.clientName} booked {b.providerName} ({b.hours || 1}h @ $
                          {(b.hourlyRateUsd || b.agreedPriceUsd).toFixed(2)}/hr)
                        </p>
                        <p className="text-[#9ca3af] tabular-nums">
                          {b.eventDate} · {b.location} · Gross ${b.agreedPriceUsd.toFixed(2)} · 10% Admin Fee $
                          {(b.platformFee || b.agreedPriceUsd * 0.1).toFixed(2)} · Talent Net $
                          {(b.providerEarnings || b.agreedPriceUsd * 0.9).toFixed(2)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setActiveReceipt({
                            receiptNumber: b.receiptNumber || b.id.toUpperCase(),
                            squarePaymentId: b.squarePaymentId,
                            paymentProvider: b.paymentProvider,
                            paymentStatus: b.paymentStatus,
                            receiptUrl: b.receiptUrl || undefined,
                            title: `${b.roleType === 'model' ? 'Model' : 'Photographer'} Booking — ${b.category}`,
                            category: b.category,
                            buyerName: b.clientName,
                            providerName: b.providerName,
                            quantityOrHoursLabel: `${b.hours || 1} hr(s) @ $${(b.hourlyRateUsd || b.agreedPriceUsd).toFixed(2)}/hr`,
                            unitRateUsd: b.hourlyRateUsd || b.agreedPriceUsd,
                            grossAmount: b.agreedPriceUsd,
                            commissionPct: b.commissionPct || 10,
                            platformFee: b.platformFee || b.agreedPriceUsd * 0.1,
                            netAmount: b.providerEarnings || b.agreedPriceUsd * 0.9,
                            notes: `${b.eventDate} · ${b.location}`,
                          })
                        }
                        className="px-2.5 py-1.5 rounded bg-[#1a1d24] text-[#f3d478] font-semibold inline-flex items-center gap-1"
                      >
                        <Receipt className="w-3 h-3" /> Receipt
                      </button>
                    </div>
                  ))
                )}
              </div>
            )}

            {/* VIP Custom Quotes View */}
            {ordersLedgerFilter === 'vip' && (
              <div className="space-y-2">
                {allVipQuotes.length === 0 ? (
                  <p className="text-xs text-[#6b7280]">No VIP quote requests submitted yet.</p>
                ) : (
                  allVipQuotes.map((q) => (
                    <div
                      key={q.id}
                      className="p-3 rounded-lg bg-[#0a0b0e] border border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs"
                    >
                      <div>
                        <p className="font-semibold text-white">
                          {q.vehicleDetails} · {q.customerName} → {q.providerName}
                        </p>
                        <p className="text-[#9ca3af] tabular-nums">
                          Status: {q.status} · Quoted ${q.quotedPrice.toFixed(2)} · Dev Fee $
                          {q.platformFee.toFixed(2)} ({q.vipCommissionPct}%)
                          {q.receiptNumber ? ` · Receipt ${q.receiptNumber}` : ''}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        {(q.status === 'booked' || q.status === 'completed') && (
                          <button
                            type="button"
                            onClick={() =>
                              setActiveReceipt({
                                receiptNumber: q.receiptNumber || q.id.toUpperCase(),
                                squarePaymentId: q.squarePaymentId,
                                paymentProvider: q.paymentProvider || 'square_ledger',
                                paymentStatus: q.paymentStatus || 'paid',
                                receiptUrl: q.receiptUrl || undefined,
                                title: `${q.serviceTitle} (${q.vehicleDetails})`,
                                category: q.category,
                                buyerName: q.customerName,
                                providerName: q.providerName,
                                quantityOrHoursLabel: `VIP Custom · ${q.appointmentSlot || 'Scheduled'}`,
                                grossAmount: q.quotedPrice,
                                commissionPct: q.vipCommissionPct || 10,
                                platformFee: q.platformFee,
                                netAmount: q.providerEarnings,
                                notes: q.providerNotes,
                              })
                            }
                            className="px-2.5 py-1 rounded bg-[#1a1d24] text-[#f3d478] font-semibold inline-flex items-center gap-1"
                          >
                            <Receipt className="w-3 h-3" /> Receipt
                          </button>
                        )}
                        {q.status === 'booked' && (
                          <button
                            type="button"
                            onClick={() =>
                              void ownerUpdateVipQuoteStatus(q.id, 'completed').then(loadOwnerData)
                            }
                            className="px-2.5 py-1 rounded bg-emerald-600/25 text-emerald-200"
                          >
                            Mark Completed
                          </button>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Moderation, Content Removal, Featured Listings & Announcements */}
      {adminTab === 'moderation' && (
        <div className="space-y-5">
          {/* Publish Announcement */}
          <form
            onSubmit={(e) => void handlePublishAnnouncement(e)}
            className="bg-[#12141a] border border-white/10 rounded-xl p-5 space-y-3"
          >
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <Megaphone className="w-4 h-4 text-amber-400" />
              Publish Platform Announcement ({announcements.length} live)
            </h3>
            <input
              type="text"
              required
              value={annTitle}
              onChange={(e) => setAnnTitle(e.target.value)}
              placeholder="Announcement title..."
              className="w-full px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-sm text-white"
            />
            <textarea
              rows={2}
              required
              value={annMessage}
              onChange={(e) => setAnnMessage(e.target.value)}
              placeholder="Write update for all shops, sellers, and car enthusiasts..."
              className="w-full px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-sm text-white"
            />
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-[#dc2626] text-white text-xs font-semibold"
            >
              Broadcast Announcement
            </button>
          </form>

          {/* Moderation Reports */}
          <div className="bg-[#12141a] border border-white/10 rounded-xl p-5 space-y-3">
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-rose-400" />
              User Moderation Reports ({reports.length})
            </h3>
            {reports.length === 0 ? (
              <p className="text-xs text-[#6b7280]">No reports submitted.</p>
            ) : (
              reports.map((rep) => (
                <div
                  key={rep.id}
                  className="p-3 rounded-lg bg-[#0a0b0e] border border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs"
                >
                  <div>
                    <p className="font-semibold text-white">
                      [{rep.targetType}] {rep.targetId} · Reported by {rep.reporterName}
                    </p>
                    <p className="text-[#9ca3af] mt-0.5">{rep.reason}</p>
                  </div>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        void ownerUpdateReport(rep.id, 'resolved', 'Reviewed by owner').then(loadOwnerData)
                      }
                      className="px-2.5 py-1 rounded bg-emerald-600/20 text-emerald-200"
                    >
                      Mark Resolved ({rep.status})
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Content Moderation: Feature or Remove Listings / Posts / Reels */}
          <div className="bg-[#12141a] border border-white/10 rounded-xl p-5 space-y-3">
            <h3 className="text-base font-bold text-white">Feature &amp; Moderate Listings, Posts &amp; Reels</h3>
            <div className="space-y-2 max-h-72 overflow-y-auto">
              {listings.map((l) => (
                <div
                  key={l.id}
                  className="p-2.5 rounded-lg bg-[#0a0b0e] border border-white/10 flex items-center justify-between gap-2 text-xs"
                >
                  <span className="text-white truncate">
                    [Listing] {l.title} · ${l.price.toFixed(2)}
                  </span>
                  <div className="flex gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        void ownerFeatureListing(l.id, { isFeatured: !l.isFeatured }).then(onRefreshAll)
                      }
                      className="px-2.5 py-1 rounded bg-amber-500/20 text-amber-200 flex items-center gap-1"
                    >
                      <Sparkles className="w-3 h-3" />
                      {l.isFeatured ? 'Unfeature' : 'Feature'}
                    </button>
                    <button
                      type="button"
                      onClick={() => void deleteMarketplaceListing(l.id).then(onRefreshAll)}
                      className="p-1 rounded bg-rose-500/20 text-rose-300"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
              {posts.slice(0, 15).map((p) => (
                <div
                  key={p.id}
                  className="p-2.5 rounded-lg bg-[#0a0b0e] border border-white/10 flex items-center justify-between gap-2 text-xs"
                >
                  <span className="text-[#d1d5db] truncate">
                    [Post by {p.authorName}] {p.caption}
                  </span>
                  <button
                    type="button"
                    onClick={() => void deleteSocialPost(p.id).then(onRefreshAll)}
                    className="p-1 rounded bg-rose-500/20 text-rose-300 shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
              {reels.slice(0, 15).map((r) => (
                <div
                  key={r.id}
                  className="p-2.5 rounded-lg bg-[#0a0b0e] border border-white/10 flex items-center justify-between gap-2 text-xs"
                >
                  <span className="text-[#d1d5db] truncate">
                    [Reel by {r.authorName}] {r.caption}
                  </span>
                  <button
                    type="button"
                    onClick={() => void deleteReel(r.id).then(onRefreshAll)}
                    className="p-1 rounded bg-rose-500/20 text-rose-300 shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
              {allStories.slice(0, 15).map((st) => (
                <div
                  key={st.id}
                  className="p-2.5 rounded-lg bg-[#0a0b0e] border border-white/10 flex items-center justify-between gap-2 text-xs"
                >
                  <span className="text-[#d1d5db] truncate">
                    [Story by {st.authorName}] {st.caption || st.mediaType}
                  </span>
                  <button
                    type="button"
                    onClick={() => void deleteStory(st.id).then(loadOwnerData).then(onRefreshAll)}
                    className="p-1 rounded bg-rose-500/20 text-rose-300 shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Owner-Controlled Models & Photographers Pricing (#23) */}
      {adminTab === 'pricing' && (
        <div className="space-y-5">
          <form
            onSubmit={(e) => void handleSaveCatalogRates(e)}
            className="bg-[#12141a] border border-white/10 rounded-xl p-5 space-y-4"
          >
            <div>
              <h3 className="text-base font-bold text-white">
                Official Models &amp; Photographers Pricing Catalog
              </h3>
              <p className="text-xs text-[#9ca3af] mt-0.5">
                Only Platform Owners can set and edit service rates. Models and Photographers cannot set or modify
                pricing in their profiles.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs text-[#9ca3af] mb-1">Default Model Rate ($)</label>
                <input
                  type="number"
                  min={0}
                  max={500000}
                  value={ratesDraft.defaultModelRateUsd}
                  onChange={(e) =>
                    setRatesDraft({ ...ratesDraft, defaultModelRateUsd: Number(e.target.value) || 0 })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-sm text-white tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs text-[#9ca3af] mb-1">Default Photographer Rate ($)</label>
                <input
                  type="number"
                  min={0}
                  max={500000}
                  value={ratesDraft.defaultPhotographerRateUsd}
                  onChange={(e) =>
                    setRatesDraft({
                      ...ratesDraft,
                      defaultPhotographerRateUsd: Number(e.target.value) || 0,
                    })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-sm text-white tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs text-[#9ca3af] mb-1">Rate Unit Label</label>
                <input
                  type="text"
                  value={ratesDraft.priceUnitLabel}
                  onChange={(e) => setRatesDraft({ ...ratesDraft, priceUnitLabel: e.target.value })}
                  placeholder="per session"
                  className="w-full px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-sm text-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-2 border-t border-white/10">
              <div className="space-y-2">
                <p className="text-xs font-semibold text-white">Model Category Rates ($)</p>
                {SERVICE_MODEL_CATEGORIES.map((cat) => (
                  <div
                    key={cat}
                    className="flex items-center justify-between gap-2 p-2 rounded bg-[#0a0b0e] border border-white/10 text-xs"
                  >
                    <span className="text-[#d1d5db] truncate">{cat}</span>
                    <input
                      type="number"
                      min={0}
                      max={500000}
                      value={ratesDraft.modelRates?.[cat] ?? ratesDraft.defaultModelRateUsd}
                      onChange={(e) =>
                        setRatesDraft({
                          ...ratesDraft,
                          modelRates: {
                            ...ratesDraft.modelRates,
                            [cat]: Math.max(0, Number(e.target.value) || 0),
                          },
                        })
                      }
                      className="w-24 px-2 py-1 rounded bg-[#12141a] border border-white/15 text-right text-white tabular-nums"
                    />
                  </div>
                ))}
              </div>
              <div className="space-y-2">
                <p className="text-xs font-semibold text-white">Photographer Category Rates ($)</p>
                {SERVICE_PHOTOGRAPHER_CATEGORIES.map((cat) => (
                  <div
                    key={cat}
                    className="flex items-center justify-between gap-2 p-2 rounded bg-[#0a0b0e] border border-white/10 text-xs"
                  >
                    <span className="text-[#d1d5db] truncate">{cat}</span>
                    <input
                      type="number"
                      min={0}
                      max={500000}
                      value={ratesDraft.photographerRates?.[cat] ?? ratesDraft.defaultPhotographerRateUsd}
                      onChange={(e) =>
                        setRatesDraft({
                          ...ratesDraft,
                          photographerRates: {
                            ...ratesDraft.photographerRates,
                            [cat]: Math.max(0, Number(e.target.value) || 0),
                          },
                        })
                      }
                      className="w-24 px-2 py-1 rounded bg-[#12141a] border border-white/15 text-right text-white tabular-nums"
                    />
                  </div>
                ))}
              </div>
            </div>

            <button
              type="submit"
              className="px-5 py-2.5 rounded-lg bg-[#dc2626] hover:bg-[#b91c1c] text-white text-xs font-semibold"
            >
              Save Official Rate Card
            </button>
          </form>

          {/* Individual Talent Rate & Approval Control */}
          <div className="bg-[#12141a] border border-white/10 rounded-xl p-5 space-y-3">
            <h3 className="text-base font-bold text-white">
              Registered Models &amp; Photographers ({serviceProfiles.length})
            </h3>
            {serviceProfiles.length === 0 ? (
              <p className="text-xs text-[#6b7280]">No models or photographers have applied yet.</p>
            ) : (
              <div className="space-y-3">
                {serviceProfiles.map((sp) => {
                  const d = providerDrafts[sp.uid] || {
                    approvedPriceUsd: String(sp.approvedPriceUsd || (sp.roleType === 'model' ? 100 : '')),
                    pricingApproved: sp.pricingApproved,
                    priceUnit: sp.priceUnit || 'per hour',
                    ownerPricingNote: sp.ownerPricingNote || '',
                    isFeatured: sp.isFeatured,
                  };
                  return (
                    <div
                      key={sp.uid}
                      className="p-4 rounded-xl bg-[#0a0b0e] border border-white/10 space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="text-sm font-semibold text-white">
                            {sp.displayName}{' '}
                            <span className="text-xs font-mono text-[#9ca3af]">@{sp.username}</span>
                          </p>
                          <p className="text-[11px] text-[#9ca3af] font-mono">
                            {sp.roleType === 'model' ? 'Automotive Model ($100/hr std)' : 'Photographer'} ·{' '}
                            {sp.categories.join(', ')} · {sp.location} · {sp.availability}
                          </p>
                        </div>
                        <span
                          className={`px-2.5 py-1 rounded text-[11px] font-semibold ${
                            sp.pricingApproved
                              ? 'bg-emerald-500/15 text-emerald-300'
                              : 'bg-amber-500/15 text-amber-300'
                          }`}
                        >
                          {sp.pricingApproved
                            ? `Approved: $${sp.approvedPriceUsd.toFixed(0)} ${sp.priceUnit}`
                            : 'Pending Owner Pricing'}
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                        <div>
                          <label className="block text-[11px] text-[#9ca3af] mb-1">
                            Approved Price ($)
                          </label>
                          <input
                            type="number"
                            min={0}
                            max={500000}
                            value={d.approvedPriceUsd}
                            onChange={(e) =>
                              setProviderDrafts((prev) => ({
                                ...prev,
                                [sp.uid]: { ...d, approvedPriceUsd: e.target.value },
                              }))
                            }
                            placeholder={String(
                              sp.roleType === 'model'
                                ? ratesDraft.defaultModelRateUsd
                                : ratesDraft.defaultPhotographerRateUsd,
                            )}
                            className="w-full px-3 py-1.5 rounded-lg bg-[#12141a] border border-white/15 text-white tabular-nums"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] text-[#9ca3af] mb-1">Price Unit</label>
                          <input
                            type="text"
                            value={d.priceUnit}
                            onChange={(e) =>
                              setProviderDrafts((prev) => ({
                                ...prev,
                                [sp.uid]: { ...d, priceUnit: e.target.value },
                              }))
                            }
                            className="w-full px-3 py-1.5 rounded-lg bg-[#12141a] border border-white/15 text-white"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] text-[#9ca3af] mb-1">Owner Pricing Note</label>
                          <input
                            type="text"
                            value={d.ownerPricingNote}
                            onChange={(e) =>
                              setProviderDrafts((prev) => ({
                                ...prev,
                                [sp.uid]: { ...d, ownerPricingNote: e.target.value },
                              }))
                            }
                            placeholder="$100/hr (10% = $10/hr to Admin)"
                            className="w-full px-3 py-1.5 rounded-lg bg-[#12141a] border border-white/15 text-white"
                          />
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div className="flex items-center gap-4">
                          <label className="flex items-center gap-2 text-white cursor-pointer">
                            <input
                              type="checkbox"
                              checked={d.pricingApproved}
                              onChange={(e) =>
                                setProviderDrafts((prev) => ({
                                  ...prev,
                                  [sp.uid]: { ...d, pricingApproved: e.target.checked },
                                }))
                              }
                              className="accent-emerald-500"
                            />
                            Approve Official Price for Booking
                          </label>
                          <label className="flex items-center gap-2 text-[#f3d478] cursor-pointer">
                            <input
                              type="checkbox"
                              checked={d.isFeatured}
                              onChange={(e) =>
                                setProviderDrafts((prev) => ({
                                  ...prev,
                                  [sp.uid]: { ...d, isFeatured: e.target.checked },
                                }))
                              }
                              className="accent-[#d4af37]"
                            />
                            Feature Talent
                          </label>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {sp.roleType === 'model' && (
                            <button
                              type="button"
                              onClick={() =>
                                void ownerSetServiceDirectoryPricing({
                                  providerUid: sp.uid,
                                  approvedPriceUsd: 100,
                                  pricingApproved: true,
                                  ownerPricingNote: 'Official Model Rate: $100/hr (10% to Admin)',
                                  priceUnit: 'per hour',
                                  isFeatured: d.isFeatured,
                                }).then(async () => {
                                  setStatusMessage(`Approved ${sp.displayName} at $100/hr (10% to Admin).`);
                                  await onRefreshAll();
                                })
                              }
                              className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold"
                            >
                              Approve Model @ $100/hr
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => void handleSaveProviderPricing(sp)}
                            className="px-3.5 py-1.5 rounded-lg bg-[#dc2626] hover:bg-[#b91c1c] text-white font-semibold"
                          >
                            Save Official Rate
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Owner Homepage Curation & Featuring (#21) */}
      {adminTab === 'curation' && (
        <div className="space-y-5">
          <div className="bg-[#12141a] border border-white/10 rounded-xl p-5 space-y-4">
            <div>
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#f3d478]" />
                Curate R&amp;R AUTOBODY Official Homepage
              </h3>
              <p className="text-xs text-[#9ca3af] mt-0.5">
                Feature posts, reels, personal storefronts, automotive clubs, events, listings, and VIP services onto
                the main R&amp;R AUTOBODY homepage.
              </p>
            </div>

            {/* Storefronts */}
            <div className="space-y-2">
              <p className="text-xs font-semibold text-white uppercase tracking-wider">
                Personal Storefronts ({storefronts.length})
              </p>
              {storefronts.length === 0 ? (
                <p className="text-xs text-[#6b7280]">No storefronts created yet.</p>
              ) : (
                storefronts.slice(0, 20).map((sf) => (
                  <div
                    key={sf.uid}
                    className="p-2.5 rounded-lg bg-[#0a0b0e] border border-white/10 flex items-center justify-between gap-2 text-xs"
                  >
                    <span className="text-white truncate">
                      {sf.storefrontName} · by {sf.ownerName} ({sf.location || 'Community'})
                    </span>
                    <button
                      type="button"
                      onClick={() => void ownerFeatureStorefront(sf.uid, !sf.isFeatured).then(onRefreshAll)}
                      className={`px-3 py-1 rounded font-semibold shrink-0 ${
                        sf.isFeatured
                          ? 'bg-amber-500/20 text-amber-200 border border-amber-500/30'
                          : 'bg-[#1a1d24] text-[#9ca3af] hover:text-white'
                      }`}
                    >
                      {sf.isFeatured ? 'Featured on Home' : 'Feature'}
                    </button>
                  </div>
                ))
              )}
            </div>

            {/* Clubs */}
            <div className="space-y-2 pt-3 border-t border-white/10">
              <p className="text-xs font-semibold text-white uppercase tracking-wider">
                Automotive Clubs ({clubs.length})
              </p>
              {clubs.length === 0 ? (
                <p className="text-xs text-[#6b7280]">No clubs created yet.</p>
              ) : (
                clubs.slice(0, 20).map((c) => (
                  <div
                    key={c.id}
                    className="p-2.5 rounded-lg bg-[#0a0b0e] border border-white/10 flex items-center justify-between gap-2 text-xs"
                  >
                    <span className="text-white truncate">
                      {c.name} ({c.category}) · {c.membersCount} members
                    </span>
                    <button
                      type="button"
                      onClick={() => void ownerFeatureClub(c.id, !c.isFeatured).then(onRefreshAll)}
                      className={`px-3 py-1 rounded font-semibold shrink-0 ${
                        c.isFeatured
                          ? 'bg-amber-500/20 text-amber-200 border border-amber-500/30'
                          : 'bg-[#1a1d24] text-[#9ca3af] hover:text-white'
                      }`}
                    >
                      {c.isFeatured ? 'Featured on Home' : 'Feature'}
                    </button>
                  </div>
                ))
              )}
            </div>

            {/* Events */}
            <div className="space-y-2 pt-3 border-t border-white/10">
              <p className="text-xs font-semibold text-white uppercase tracking-wider">
                Events &amp; Shows ({events.length})
              </p>
              {events.length === 0 ? (
                <p className="text-xs text-[#6b7280]">No events posted yet.</p>
              ) : (
                events.slice(0, 20).map((ev) => (
                  <div
                    key={ev.id}
                    className="p-2.5 rounded-lg bg-[#0a0b0e] border border-white/10 flex items-center justify-between gap-2 text-xs"
                  >
                    <span className="text-white truncate">
                      {ev.title} ({ev.eventDate}) · {ev.location}
                    </span>
                    <button
                      type="button"
                      onClick={() => void ownerFeatureEvent(ev.id, !ev.isFeatured).then(onRefreshAll)}
                      className={`px-3 py-1 rounded font-semibold shrink-0 ${
                        ev.isFeatured
                          ? 'bg-amber-500/20 text-amber-200 border border-amber-500/30'
                          : 'bg-[#1a1d24] text-[#9ca3af] hover:text-white'
                      }`}
                    >
                      {ev.isFeatured ? 'Featured on Home' : 'Feature'}
                    </button>
                  </div>
                ))
              )}
            </div>

            {/* Posts & Reels */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-3 border-t border-white/10">
              <div className="space-y-2">
                <p className="text-xs font-semibold text-white uppercase tracking-wider">
                  Featured Posts ({posts.length})
                </p>
                {posts.slice(0, 12).map((p) => (
                  <div
                    key={p.id}
                    className="p-2.5 rounded-lg bg-[#0a0b0e] border border-white/10 flex items-center justify-between gap-2 text-xs"
                  >
                    <span className="text-[#d1d5db] truncate">
                      {p.authorName}: {p.caption || 'Photo post'}
                    </span>
                    <button
                      type="button"
                      onClick={() => void ownerFeaturePost(p.id, !p.isFeatured).then(onRefreshAll)}
                      className={`px-2.5 py-1 rounded font-semibold shrink-0 ${
                        p.isFeatured
                          ? 'bg-amber-500/20 text-amber-200'
                          : 'bg-[#1a1d24] text-[#9ca3af] hover:text-white'
                      }`}
                    >
                      {p.isFeatured ? 'Featured' : 'Feature'}
                    </button>
                  </div>
                ))}
              </div>
              <div className="space-y-2">
                <p className="text-xs font-semibold text-white uppercase tracking-wider">
                  Trending Reels ({reels.length})
                </p>
                {reels.slice(0, 12).map((r) => (
                  <div
                    key={r.id}
                    className="p-2.5 rounded-lg bg-[#0a0b0e] border border-white/10 flex items-center justify-between gap-2 text-xs"
                  >
                    <span className="text-[#d1d5db] truncate">
                      {r.authorName}: {r.caption || r.category}
                    </span>
                    <button
                      type="button"
                      onClick={() => void ownerFeatureReel(r.id, !r.isFeatured).then(onRefreshAll)}
                      className={`px-2.5 py-1 rounded font-semibold shrink-0 ${
                        r.isFeatured
                          ? 'bg-amber-500/20 text-amber-200'
                          : 'bg-[#1a1d24] text-[#9ca3af] hover:text-white'
                      }`}
                    >
                      {r.isFeatured ? 'Featured' : 'Feature'}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      <ReceiptModal receipt={activeReceipt} onClose={() => setActiveReceipt(null)} />

      {/* Admin Edit User Bio & Pictures Modal */}
      {editingProfileTarget && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4 overflow-y-auto">
          <form
            onSubmit={(e) => void handleSaveAdminProfileEdit(e)}
            className="w-full max-w-lg bg-[#12141a] border border-white/15 rounded-xl p-5 space-y-4 my-auto"
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div>
                <h4 className="text-base font-bold text-white">
                  Edit User Bio &amp; Pictures
                </h4>
                <p className="text-xs font-mono text-[#9ca3af]">
                  @{editingProfileTarget.username} ({editingProfileTarget.uid})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingProfileTarget(null)}
                className="p-1 text-[#9ca3af] hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block text-[#9ca3af] mb-1">Display Name</label>
                <input
                  type="text"
                  required
                  minLength={2}
                  value={editDisplayName}
                  onChange={(e) => setEditDisplayName(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-white"
                />
              </div>
              <div>
                <label className="block text-[#9ca3af] mb-1">Business Name (Optional)</label>
                <input
                  type="text"
                  value={editBusinessName}
                  onChange={(e) => setEditBusinessName(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-white"
                />
              </div>
            </div>

            <div className="text-xs">
              <label className="block text-[#9ca3af] mb-1">Location</label>
              <input
                type="text"
                value={editLocation}
                onChange={(e) => setEditLocation(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-white"
              />
            </div>

            <div className="text-xs">
              <label className="block text-[#9ca3af] mb-1">User Bio</label>
              <textarea
                rows={3}
                value={editBio}
                onChange={(e) => setEditBio(e.target.value)}
                placeholder="Edit user bio..."
                className="w-full px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-white"
              />
            </div>

            {/* Profile Picture */}
            <div className="p-3 rounded-lg bg-[#0a0b0e] border border-white/10 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-white flex items-center gap-1.5">
                  <Camera className="w-3.5 h-3.5 text-[#dc2626]" />
                  Profile Picture
                </span>
                <label className="px-2.5 py-1 rounded bg-[#1a1d24] hover:bg-[#242834] border border-white/15 text-white cursor-pointer inline-flex items-center gap-1">
                  <Upload className="w-3 h-3" />
                  Upload Photo
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    onChange={(e) => void handleAdminUploadProfilePhoto('avatar', e.target.files?.[0])}
                  />
                </label>
              </div>
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-full bg-[#1a1d24] overflow-hidden shrink-0 flex items-center justify-center font-bold text-white border border-white/10">
                  {editAvatarUrl && isSafeMediaUrl(editAvatarUrl) ? (
                    <img
                      src={editAvatarUrl}
                      alt="Avatar preview"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    editDisplayName.slice(0, 2).toUpperCase()
                  )}
                </div>
                <input
                  type="text"
                  value={editAvatarUrl}
                  onChange={(e) => setEditAvatarUrl(e.target.value)}
                  placeholder="https://... or upload photo"
                  className="flex-1 px-2.5 py-1.5 rounded bg-[#12141a] border border-white/15 text-white"
                />
              </div>
            </div>

            {/* Cover Picture */}
            <div className="p-3 rounded-lg bg-[#0a0b0e] border border-white/10 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-white flex items-center gap-1.5">
                  <ImageIcon className="w-3.5 h-3.5 text-[#3b82f6]" />
                  Cover Photo
                </span>
                <label className="px-2.5 py-1 rounded bg-[#1a1d24] hover:bg-[#242834] border border-white/15 text-white cursor-pointer inline-flex items-center gap-1">
                  <Upload className="w-3 h-3" />
                  Upload Cover
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    onChange={(e) => void handleAdminUploadProfilePhoto('cover', e.target.files?.[0])}
                  />
                </label>
              </div>
              {editCoverUrl && isSafeMediaUrl(editCoverUrl) && (
                <img
                  src={editCoverUrl}
                  alt="Cover preview"
                  referrerPolicy="no-referrer"
                  className="w-full h-24 rounded object-cover border border-white/10"
                />
              )}
              <input
                type="text"
                value={editCoverUrl}
                onChange={(e) => setEditCoverUrl(e.target.value)}
                placeholder="https://... or upload cover photo"
                className="w-full px-2.5 py-1.5 rounded bg-[#12141a] border border-white/15 text-white"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingProfileTarget(null)}
                className="px-4 py-2 rounded-lg bg-[#1a1d24] text-xs font-semibold text-white"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingUserEdit}
                className="px-4 py-2 rounded-lg bg-[#dc2626] hover:bg-[#b91c1c] text-xs font-semibold text-white disabled:opacity-50"
              >
                {savingUserEdit ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
