import { useEffect, useState, type FormEvent } from 'react';
import type { User } from 'firebase/auth';
import {
  Award,
  Bookmark,
  Calendar,
  Check,
  CheckCircle2,
  Crown,
  Edit3,
  Film,
  Flag,
  Heart,
  MessageCircle,
  Paintbrush,
  Plus,
  Receipt,
  Send,
  Share2,
  ShieldCheck,
  Sparkles,
  Star,
  Trash2,
  Upload,
  UserPlus,
  Wrench,
  X,
} from 'lucide-react';
import { ReceiptModal, type ReceiptModalData } from './ReceiptModal';
import {
  addVipShowcaseComment,
  checkVipShowcaseLiked,
  createVipShowcase,
  customerUpdateVipQuoteStatus,
  DEFAULT_VIP_IMAGES,
  deleteVipService,
  deleteVipShowcase,
  deleteVipShowcaseComment,
  fetchMyCustomerVipQuotes,
  fetchMyVipMembership,
  fetchProviderVipQuotes,
  fetchVipServiceReviews,
  fetchVipShowcaseComments,
  incrementVipShowcaseShare,
  isSafeMediaUrl,
  providerCompleteVipQuote,
  providerRespondVipQuote,
  requestVipMembership,
  RNR_SHOWCASE_IMAGES,
  saveVipService,
  submitVipQuoteRequest,
  submitVipServiceReview,
  toggleLikeVipShowcase,
  toggleSaveShowcase,
  uploadMediaFile,
} from '../lib/platformFirebase';
import {
  VIP_CATEGORIES,
  VIP_INTERIOR_SERVICES,
  VIP_PAINT_STYLES,
  VIP_SHOW_BUILD_OPTIONS,
  VIP_SHOWCASE_FILTERS,
  VIP_TRUNK_SERVICES,
  type ListingReview,
  type ModerationReport,
  type PlatformCommerceConfig,
  type PublicProfile,
  type SocialComment,
  type UserPrivateAccount,
  type VipBusinessMembership,
  type VipCategory,
  type VipProjectShowcase,
  type VipQuoteRequest,
  type VipServiceListing,
  type VipShowcaseCategory,
} from '../types/platform';

interface VipCustomsViewProps {
  user: User | null;
  myProfile: PublicProfile | null;
  myPrivateAccount: UserPrivateAccount | null;
  isOwner: boolean;
  platformConfig: PlatformCommerceConfig;
  profiles: PublicProfile[];
  vipServices: VipServiceListing[];
  vipShowcases: VipProjectShowcase[];
  vipMemberships: VipBusinessMembership[];
  followingIds: string[];
  savedShowcaseIds: string[];
  initialCategory?: string;
  onRefreshVipData: () => Promise<void>;
  onOpenProfile: (uid: string) => void;
  onToggleFollow: (profile: PublicProfile) => Promise<void>;
  onStartChat: (uid: string, name: string) => void;
  onOpenReport: (targetType: ModerationReport['targetType'], targetId: string, label: string) => void;
  onRequireAuth: () => void;
}

const ALCOHOL_TRUNK_KEYWORDS = [
  'alcohol',
  'beverage',
  'bottle',
  'bar',
  'dispenser',
];

function stylesRequireAlcoholCompliance(category: string, styles: string[]): boolean {
  if (category !== 'Trunk Customization') return false;
  return styles.some((s) =>
    ALCOHOL_TRUNK_KEYWORDS.some((kw) => s.toLowerCase().includes(kw)),
  );
}

export function VipCustomsView({
  user,
  myProfile,
  myPrivateAccount: _myPrivateAccount,
  isOwner,
  platformConfig,
  profiles,
  vipServices,
  vipShowcases,
  vipMemberships,
  followingIds,
  savedShowcaseIds,
  initialCategory,
  onRefreshVipData,
  onOpenProfile,
  onToggleFollow,
  onStartChat,
  onOpenReport,
  onRequireAuth,
}: VipCustomsViewProps) {
  const [subTab, setSubTab] = useState<'atelier' | 'showcases' | 'quotes'>('atelier');
  const [activePillar, setActivePillar] = useState<VipCategory>(
    (VIP_CATEGORIES.includes(initialCategory as VipCategory)
      ? (initialCategory as VipCategory)
      : 'Specialty Paint & Custom Artwork'),
  );
  const [selectedServiceCategoryFilter, setSelectedServiceCategoryFilter] = useState<'All' | VipCategory>('All');
  const [showcaseFilter, setShowcaseFilter] = useState<'All' | VipShowcaseCategory>('All');

  const [myCustomerQuotes, setMyCustomerQuotes] = useState<VipQuoteRequest[]>([]);
  const [myProviderQuotes, setMyProviderQuotes] = useState<VipQuoteRequest[]>([]);
  const [myMembership, setMyMembership] = useState<VipBusinessMembership | null>(null);

  // Selected service details + reviews modal
  const [activeServiceModal, setActiveServiceModal] = useState<VipServiceListing | null>(null);
  const [serviceReviews, setServiceReviews] = useState<ListingReview[]>([]);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');

  // Customer quote form state
  const [quoteServiceId, setQuoteServiceId] = useState('');
  const [quoteProviderId, setQuoteProviderId] = useState('');
  const [quoteCategory, setQuoteCategory] = useState<VipCategory>('Specialty Paint & Custom Artwork');
  const [quoteStyles, setQuoteStyles] = useState<string[]>([]);
  const [quoteVehicle, setQuoteVehicle] = useState('');
  const [quoteMods, setQuoteMods] = useState('');
  const [quoteBudget, setQuoteBudget] = useState('4500');
  const [quoteDate, setQuoteDate] = useState('');
  const [quotePhotos, setQuotePhotos] = useState<string[]>([]);
  const [alcoholComplianceAccepted, setAlcoholComplianceAccepted] = useState(false);
  const [uploadingQuotePhoto, setUploadingQuotePhoto] = useState(false);
  const [quoteFeedback, setQuoteFeedback] = useState<string | null>(null);
  const [quoteSubmitting, setQuoteSubmitting] = useState(false);

  // Provider create/edit VIP service modal
  const [serviceFormOpen, setServiceFormOpen] = useState(false);
  const [svcEditingId, setSvcEditingId] = useState<string | undefined>(undefined);
  const [svcCategory, setSvcCategory] = useState<VipCategory>('Specialty Paint & Custom Artwork');
  const [svcSpecialties, setSvcSpecialties] = useState<string[]>([]);
  const [svcTitle, setSvcTitle] = useState('');
  const [svcDescription, setSvcDescription] = useState('');
  const [svcOptions, setSvcOptions] = useState('');
  const [svcPrice, setSvcPrice] = useState('2500');
  const [svcEstTime, setSvcEstTime] = useState('2-3 weeks');
  const [svcLocation, setSvcLocation] = useState('');
  const [svcImages, setSvcImages] = useState<string[]>([]);
  const [svcVideoUrl, setSvcVideoUrl] = useState('');
  const [svcAlcoholCompliance, setSvcAlcoholCompliance] = useState(false);
  const [svcUploading, setSvcUploading] = useState(false);
  const [svcSaving, setSvcSaving] = useState(false);

  // Provider quote response draft
  const [quoteRespTarget, setQuoteRespTarget] = useState<VipQuoteRequest | null>(null);
  const [respPrice, setRespPrice] = useState('');
  const [respSlot, setRespSlot] = useState('');
  const [respNotes, setRespNotes] = useState('');

  // Project Showcase creation & interactive modal
  const [showcaseModalOpen, setShowcaseModalOpen] = useState(false);
  const [shEditingId, setShEditingId] = useState<string | undefined>(undefined);
  const [shTitle, setShTitle] = useState('');
  const [shVehicle, setShVehicle] = useState('');
  const [shCategory, setShCategory] = useState<VipShowcaseCategory>('Before and after transformations');
  const [shPillar, setShPillar] = useState<VipCategory>('Specialty Paint & Custom Artwork');
  const [shBeforeUrl, setShBeforeUrl] = useState('');
  const [shAfterUrl, setShAfterUrl] = useState('');
  const [shVideoUrl, setShVideoUrl] = useState('');
  const [shSpecs, setShSpecs] = useState('');
  const [shAwardTitle, setShAwardTitle] = useState('');
  const [shIsAwardWinner, setShIsAwardWinner] = useState(false);
  const [shUploading, setShUploading] = useState(false);
  const [shSaving, setShSaving] = useState(false);

  const [beforeAfterToggle, setBeforeAfterToggle] = useState<Record<string, 'before' | 'after'>>({});
  const [likedShowcases, setLikedShowcases] = useState<Record<string, boolean>>({});
  const [openCommentsId, setOpenCommentsId] = useState<string | null>(null);
  const [showcaseComments, setShowcaseComments] = useState<Record<string, SocialComment[]>>({});
  const [commentDraft, setCommentDraft] = useState('');
  const [activeReceipt, setActiveReceipt] = useState<ReceiptModalData | null>(null);

  const vipCommissionPct = Math.max(10, platformConfig.vipBookingCommissionPct ?? 10);

  const vipQuoteToReceipt = (
    q: VipQuoteRequest,
    override?: {
      receiptNumber?: string;
      checkoutUrl?: string | null;
      paymentProvider?: 'square' | 'square_ledger';
      squarePaymentId?: string;
    },
  ): ReceiptModalData => ({
    receiptNumber: override?.receiptNumber || q.receiptNumber || q.id.toUpperCase(),
    squarePaymentId: override?.squarePaymentId || q.squarePaymentId,
    paymentProvider: override?.paymentProvider || q.paymentProvider || 'square_ledger',
    paymentStatus: q.paymentStatus || 'paid',
    receiptUrl: override?.checkoutUrl || q.receiptUrl || undefined,
    title: `${q.serviceTitle} (${q.vehicleDetails})`,
    category: q.category,
    buyerName: q.customerName,
    providerName: q.providerName,
    quantityOrHoursLabel: `VIP Custom Project · Slot: ${q.appointmentSlot || 'Scheduled'}`,
    unitRateUsd: q.quotedPrice,
    grossAmount: q.quotedPrice,
    commissionPct: Math.max(10, q.vipCommissionPct || vipCommissionPct),
    platformFee: q.platformFee,
    netAmount: q.providerEarnings,
    notes: q.providerNotes || q.desiredModifications,
  });
  const canCreateVipService = isOwner;

  const businessProviders = profiles.filter(
    (p) =>
      p.accountType === 'autobody_shop' ||
      p.accountType === 'automotive_business' ||
      p.accountType === 'seller' ||
      p.accountType === 'mechanic',
  );

  const sponsoredUids = new Set(
    vipMemberships.filter((m) => m.status === 'active' && m.isSponsoredBusiness).map((m) => m.uid),
  );
  const proVipUids = new Set(
    vipMemberships.filter((m) => m.status === 'active' && m.membershipTier === 'pro_vip').map((m) => m.uid),
  );

  useEffect(() => {
    if (initialCategory && VIP_CATEGORIES.includes(initialCategory as VipCategory)) {
      setActivePillar(initialCategory as VipCategory);
      setQuoteCategory(initialCategory as VipCategory);
    }
  }, [initialCategory]);

  const loadQuotesAndMembership = async () => {
    if (!myProfile) {
      setMyCustomerQuotes([]);
      setMyProviderQuotes([]);
      setMyMembership(null);
      return;
    }
    const [cust, prov, mem] = await Promise.all([
      fetchMyCustomerVipQuotes(myProfile.uid),
      fetchProviderVipQuotes(myProfile.uid),
      fetchMyVipMembership(myProfile.uid),
    ]);
    setMyCustomerQuotes(cust);
    setMyProviderQuotes(prov);
    setMyMembership(mem);
  };

  useEffect(() => {
    void loadQuotesAndMembership();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [myProfile?.uid]);

  useEffect(() => {
    if (!myProfile || vipShowcases.length === 0) return;
    let active = true;
    void Promise.all(
      vipShowcases.slice(0, 20).map(async (s) => [s.id, await checkVipShowcaseLiked(s.id, myProfile.uid)] as const),
    ).then((pairs) => {
      if (!active) return;
      setLikedShowcases(Object.fromEntries(pairs));
    });
    return () => {
      active = false;
    };
  }, [myProfile, vipShowcases]);

  const activePillarOptions: readonly string[] =
    activePillar === 'Specialty Paint & Custom Artwork'
      ? VIP_PAINT_STYLES
      : activePillar === 'Trunk Customization'
        ? VIP_TRUNK_SERVICES
        : activePillar === 'VIP Car Interior Modifications'
          ? VIP_INTERIOR_SERVICES
          : VIP_SHOW_BUILD_OPTIONS;

  const quoteCategoryOptions: readonly string[] =
    quoteCategory === 'Specialty Paint & Custom Artwork'
      ? VIP_PAINT_STYLES
      : quoteCategory === 'Trunk Customization'
        ? VIP_TRUNK_SERVICES
        : quoteCategory === 'VIP Car Interior Modifications'
          ? VIP_INTERIOR_SERVICES
          : VIP_SHOW_BUILD_OPTIONS;

  const svcFormOptions: readonly string[] =
    svcCategory === 'Specialty Paint & Custom Artwork'
      ? VIP_PAINT_STYLES
      : svcCategory === 'Trunk Customization'
        ? VIP_TRUNK_SERVICES
        : svcCategory === 'VIP Car Interior Modifications'
          ? VIP_INTERIOR_SERVICES
          : VIP_SHOW_BUILD_OPTIONS;

  const pillarVisual =
    activePillar === 'Specialty Paint & Custom Artwork'
      ? DEFAULT_VIP_IMAGES.specialtyPaint
      : activePillar === 'Trunk Customization'
        ? DEFAULT_VIP_IMAGES.trunkCustom
        : activePillar === 'VIP Car Interior Modifications'
          ? DEFAULT_VIP_IMAGES.vipInterior
          : DEFAULT_VIP_IMAGES.widebodyShowcar;

  const handleSelectStyleForQuote = (category: VipCategory, styleName?: string) => {
    setQuoteCategory(category);
    if (styleName) {
      setQuoteStyles((prev) => (prev.includes(styleName) ? prev : [...prev, styleName]));
    }
    setSubTab('quotes');
  };

  const handleOpenServiceReviews = async (svc: VipServiceListing) => {
    setActiveServiceModal(svc);
    const revs = await fetchVipServiceReviews(svc.id);
    setServiceReviews(revs);
  };

  const handleSubmitServiceReview = async (e: FormEvent) => {
    e.preventDefault();
    if (!myProfile || !activeServiceModal || !reviewComment.trim()) {
      onRequireAuth();
      return;
    }
    await submitVipServiceReview({
      service: activeServiceModal,
      reviewer: myProfile,
      rating: reviewRating,
      comment: reviewComment,
    });
    setReviewComment('');
    const revs = await fetchVipServiceReviews(activeServiceModal.id);
    setServiceReviews(revs);
    await onRefreshVipData();
  };

  const handleUploadQuoteVehiclePhoto = async (file: File | undefined) => {
    if (!file || !user) return;
    if (quotePhotos.length >= 4) return;
    setUploadingQuotePhoto(true);
    try {
      const res = await uploadMediaFile(file, user);
      if (res.mediaType === 'image') {
        setQuotePhotos((prev) => [...prev, res.url].slice(0, 4));
      }
    } finally {
      setUploadingQuotePhoto(false);
    }
  };

  const handleSubmitCustomQuote = async (e: FormEvent) => {
    e.preventDefault();
    if (!myProfile || !user) {
      onRequireAuth();
      return;
    }
    const needsAlcoholCompliance =
      stylesRequireAlcoholCompliance(quoteCategory, quoteStyles) ||
      quoteCategory === 'Trunk Customization';

    if (needsAlcoholCompliance && !alcoholComplianceAccepted) {
      setQuoteFeedback('Please review and accept the Trunk Legal & Safety Compliance attestation.');
      return;
    }

    const chosenService = vipServices.find((s) => s.id === quoteServiceId);
    const chosenProvider =
      profiles.find((p) => p.uid === (chosenService?.providerId || quoteProviderId)) ||
      businessProviders[0] ||
      myProfile;

    setQuoteSubmitting(true);
    setQuoteFeedback(null);
    try {
      await submitVipQuoteRequest({
        customer: myProfile,
        providerId: chosenService?.providerId || chosenProvider.uid,
        providerName:
          chosenService?.providerName ||
          chosenProvider.businessName ||
          chosenProvider.displayName ||
          'R&R AUTOBODY',
        serviceId: chosenService?.id || '',
        serviceTitle: chosenService?.title || `${quoteCategory} Custom Quote`,
        category: quoteCategory,
        selectedStyles: quoteStyles,
        vehicleDetails: quoteVehicle,
        desiredModifications: quoteMods,
        customerPhotoUrls: quotePhotos,
        estimatedBudget: Number(quoteBudget) || 2500,
        preferredDate: quoteDate,
        alcoholComplianceAccepted,
        vipCommissionPct,
      });
      setQuoteVehicle('');
      setQuoteMods('');
      setQuotePhotos([]);
      setQuoteStyles([]);
      setQuoteServiceId('');
      setAlcoholComplianceAccepted(false);
      setQuoteFeedback('Custom quote request submitted! Track provider pricing and appointment slots below.');
      await loadQuotesAndMembership();
    } catch (err) {
      setQuoteFeedback(err instanceof Error ? err.message : 'Unable to submit quote request.');
    } finally {
      setQuoteSubmitting(false);
    }
  };

  const handleProviderQuoteSubmit = async (e: FormEvent, action: 'quoted' | 'declined') => {
    e.preventDefault();
    if (!myProfile || !quoteRespTarget) return;
    await providerRespondVipQuote({
      quote: quoteRespTarget,
      provider: myProfile,
      action,
      quotedPrice: Number(respPrice) || 500,
      vipCommissionPct,
      providerNotes: respNotes,
      appointmentSlot: respSlot,
    });
    setQuoteRespTarget(null);
    setRespPrice('');
    setRespSlot('');
    setRespNotes('');
    await loadQuotesAndMembership();
  };

  const handleUploadServiceMedia = async (file: File | undefined, kind: 'image' | 'video') => {
    if (!file || !user) return;
    setSvcUploading(true);
    try {
      const res = await uploadMediaFile(file, user);
      if (kind === 'image' && res.mediaType === 'image') {
        setSvcImages((prev) => [...prev, res.url].slice(0, 6));
      } else if (kind === 'video' && res.mediaType === 'video') {
        setSvcVideoUrl(res.url);
      }
    } finally {
      setSvcUploading(false);
    }
  };

  const openEditVipService = (svc: VipServiceListing) => {
    setSvcEditingId(svc.id);
    setSvcCategory(svc.category);
    setSvcSpecialties(svc.specialties || []);
    setSvcTitle(svc.title);
    setSvcDescription(svc.description);
    setSvcOptions(svc.customizationOptions || '');
    setSvcPrice(String(svc.startingPrice));
    setSvcEstTime(svc.estimatedTime || '2-3 weeks');
    setSvcLocation(svc.location || '');
    setSvcImages(svc.imageUrls || []);
    setSvcVideoUrl(svc.videoUrl || '');
    setSvcAlcoholCompliance(Boolean(svc.alcoholComplianceRequired));
    setServiceFormOpen(true);
  };

  const openEditVipShowcase = (sh: VipProjectShowcase) => {
    setShEditingId(sh.id);
    setShTitle(sh.title);
    setShVehicle(sh.vehicleModel);
    setShCategory(sh.showcaseCategory);
    setShPillar((VIP_CATEGORIES.includes(sh.servicePillar as VipCategory)
      ? (sh.servicePillar as VipCategory)
      : 'VIP Car Show Builds'));
    setShBeforeUrl(sh.beforeImageUrl || '');
    setShAfterUrl(sh.afterImageUrl || '');
    setShVideoUrl(sh.videoUrl || '');
    setShSpecs(sh.buildSpecs || '');
    setShAwardTitle(sh.awardTitle || '');
    setShIsAwardWinner(Boolean(sh.isAwardWinner));
    setShowcaseModalOpen(true);
  };

  const handleSaveVipService = async (e: FormEvent) => {
    e.preventDefault();
    if (!myProfile || !isOwner) return;
    setSvcSaving(true);
    try {
      await saveVipService({
        id: svcEditingId,
        provider: myProfile,
        category: svcCategory,
        specialties: svcSpecialties,
        title: svcTitle,
        description: svcDescription,
        customizationOptions: svcOptions,
        startingPrice: Number(svcPrice) || 1500,
        estimatedTime: svcEstTime,
        imageUrls: svcImages.length > 0 ? svcImages : [DEFAULT_VIP_IMAGES.widebodyShowcar],
        videoUrl: svcVideoUrl,
        location: svcLocation || myProfile.businessLocation || 'United States',
        alcoholComplianceRequired: svcAlcoholCompliance || svcCategory === 'Trunk Customization',
        status: 'active',
      });
      setServiceFormOpen(false);
      setSvcEditingId(undefined);
      setSvcTitle('');
      setSvcDescription('');
      setSvcOptions('');
      setSvcImages([]);
      setSvcVideoUrl('');
      setSvcSpecialties([]);
      await onRefreshVipData();
    } finally {
      setSvcSaving(false);
    }
  };

  const handleUploadShowcaseMedia = async (
    file: File | undefined,
    target: 'before' | 'after' | 'video',
  ) => {
    if (!file || !user) return;
    setShUploading(true);
    try {
      const res = await uploadMediaFile(file, user);
      if (target === 'before' && res.mediaType === 'image') setShBeforeUrl(res.url);
      if (target === 'after' && res.mediaType === 'image') setShAfterUrl(res.url);
      if (target === 'video' && res.mediaType === 'video') setShVideoUrl(res.url);
    } finally {
      setShUploading(false);
    }
  };

  const handleCreateShowcase = async (e: FormEvent) => {
    e.preventDefault();
    if (!myProfile) {
      onRequireAuth();
      return;
    }
    if (!isOwner) return;
    setShSaving(true);
    try {
      await createVipShowcase({
        id: shEditingId,
        builder: myProfile,
        title: shTitle,
        vehicleModel: shVehicle,
        showcaseCategory: shCategory,
        servicePillar: shPillar,
        beforeImageUrl: shBeforeUrl,
        afterImageUrl: shAfterUrl || DEFAULT_VIP_IMAGES.widebodyShowcar,
        galleryUrls: [shBeforeUrl, shAfterUrl].filter(Boolean),
        videoUrl: shVideoUrl,
        buildSpecs: shSpecs,
        awardTitle: shAwardTitle,
        isAwardWinner: shIsAwardWinner,
      });
      setShowcaseModalOpen(false);
      setShEditingId(undefined);
      setShTitle('');
      setShVehicle('');
      setShBeforeUrl('');
      setShAfterUrl('');
      setShVideoUrl('');
      setShSpecs('');
      setShAwardTitle('');
      setShIsAwardWinner(false);
      await onRefreshVipData();
    } finally {
      setShSaving(false);
    }
  };

  const handleToggleComments = async (showcaseId: string) => {
    if (openCommentsId === showcaseId) {
      setOpenCommentsId(null);
      return;
    }
    setOpenCommentsId(showcaseId);
    const list = await fetchVipShowcaseComments(showcaseId);
    setShowcaseComments((prev) => ({ ...prev, [showcaseId]: list }));
  };

  const handleAddShowcaseComment = async (showcase: VipProjectShowcase) => {
    if (!myProfile || !commentDraft.trim()) {
      if (!myProfile) onRequireAuth();
      return;
    }
    const text = commentDraft;
    setCommentDraft('');
    await addVipShowcaseComment({ showcase, text, actor: myProfile });
    const list = await fetchVipShowcaseComments(showcase.id);
    setShowcaseComments((prev) => ({ ...prev, [showcase.id]: list }));
    await onRefreshVipData();
  };

  const filteredServices = vipServices.filter((svc) => {
    if (svc.status !== 'active') return false;
    if (selectedServiceCategoryFilter === 'All') return true;
    return svc.category === selectedServiceCategoryFilter;
  });

  const sortedServices = [...filteredServices].sort((a, b) => {
    const aRank = (a.isSponsored ? 4 : 0) + (a.isFeatured ? 2 : 0) + (sponsoredUids.has(a.providerId) ? 1 : 0);
    const bRank = (b.isSponsored ? 4 : 0) + (b.isFeatured ? 2 : 0) + (sponsoredUids.has(b.providerId) ? 1 : 0);
    return bRank - aRank;
  });

  const filteredShowcases =
    showcaseFilter === 'All'
      ? vipShowcases
      : vipFilterMatches(vipShowcases, showcaseFilter);

  const trunkGalleryProjects = vipShowcases.filter(
    (s) => s.showcaseCategory === 'Custom trunks' || s.servicePillar === 'Trunk Customization',
  );

  return (
    <div className="space-y-6">
      {/* Luxury Car Show & VIP Customs Atelier Header */}
      <section className="rounded-2xl bg-[#07080b] border border-[#d4af37]/35 overflow-hidden">
        <div className="p-6 sm:p-8 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-2 max-w-2xl">
              <p className="text-[11px] font-mono uppercase tracking-[0.25em] text-[#d4af37] flex items-center gap-1.5">
                <Crown className="w-3.5 h-3.5" />
                Bespoke Show Atelier &amp; Modification Studio
              </p>
              <h1 className="text-3xl sm:text-4xl font-luxury font-semibold text-white tracking-wide">
                CAR SHOW &amp; VIP CUSTOMS
              </h1>
              <p className="text-xs sm:text-sm text-[#cbd5e1] leading-relaxed">
                Exotic chameleon &amp; candy paint artistry, luxury entertainment trunks, executive starlight interiors,
                and full widebody show builds. Select any craft below to upload your vehicle photos and request a
                custom quote.
              </p>
            </div>

            {isOwner && (
              <div className="flex flex-wrap gap-2">
                {canCreateVipService && (
                  <button
                    type="button"
                    onClick={() => {
                      if (!myProfile) {
                        onRequireAuth();
                        return;
                      }
                      setSvcEditingId(undefined);
                      setSvcTitle('');
                      setSvcDescription('');
                      setSvcOptions('');
                      setSvcImages([]);
                      setSvcVideoUrl('');
                      setSvcSpecialties([]);
                      setServiceFormOpen(true);
                    }}
                    className="px-3.5 py-2 rounded-lg bg-[#d4af37] hover:bg-[#e5c158] text-[#090a0f] text-xs font-bold inline-flex items-center gap-1.5"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Create VIP Service
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    if (!myProfile) {
                      onRequireAuth();
                      return;
                    }
                    setShEditingId(undefined);
                    setShTitle('');
                    setShVehicle('');
                    setShBeforeUrl('');
                    setShAfterUrl('');
                    setShVideoUrl('');
                    setShSpecs('');
                    setShAwardTitle('');
                    setShIsAwardWinner(false);
                    setShowcaseModalOpen(true);
                  }}
                  className="px-3.5 py-2 rounded-lg bg-white/10 hover:bg-white/15 border border-white/15 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#d4af37]" />
                  Post Show Project
                </button>
              </div>
            )}
          </div>

          {/* Main Sub-Navigation Tabs */}
          <div className="flex flex-wrap gap-2 pt-2 border-t border-white/10">
            {(
              [
                ['atelier', 'Explore VIP Styles & Services'],
                ['showcases', `Project Showcase Gallery (${vipShowcases.length})`],
                ['quotes', `Custom Quotes & Bookings (${myCustomerQuotes.length + myProviderQuotes.length})`],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setSubTab(key)}
                className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                  subTab === key
                    ? 'bg-[#d4af37] text-[#07080b]'
                    : 'bg-[#12151e] text-[#cbd5e1] hover:text-white border border-white/10'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* SECTION 1: EXPLORE VIP STYLES & SERVICES (Pillars A-D + Service Listings E) */}
      {subTab === 'atelier' && (
        <div className="space-y-6">
          {/* 4 Signature Craft Pillars */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {VIP_CATEGORIES.map((pillar) => (
              <button
                key={pillar}
                type="button"
                onClick={() => setActivePillar(pillar)}
                className={`p-3 rounded-xl text-left transition-colors border ${
                  activePillar === pillar
                    ? 'bg-[#141720] border-[#d4af37] text-white'
                    : 'bg-[#0e1016] border-white/10 text-[#9ca3af] hover:text-white'
                }`}
              >
                <p className="text-[10px] font-mono uppercase tracking-wider text-[#d4af37]">VIP Pillar</p>
                <p className="text-xs font-bold mt-0.5 leading-snug">{pillar}</p>
              </button>
            ))}
          </div>

          {/* Active Pillar Showcase Panel */}
          <div className="rounded-2xl bg-[#0e1016] border border-[#d4af37]/25 overflow-hidden">
            <div className="grid grid-cols-1 lg:grid-cols-12">
              <div className="lg:col-span-5 bg-[#07080b] relative min-h-[220px]">
                <img
                  src={pillarVisual}
                  alt={activePillar}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="lg:col-span-7 p-5 sm:p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-[11px] font-mono uppercase tracking-widest text-[#d4af37]">
                      Select any style to request a custom quote
                    </p>
                    <h2 className="text-2xl font-luxury font-semibold text-white mt-0.5">
                      {activePillar}
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleSelectStyleForQuote(activePillar)}
                    className="px-3.5 py-2 rounded-lg bg-[#d4af37] hover:bg-[#e5c158] text-[#07080b] text-xs font-bold"
                  >
                    Request Custom Quote
                  </button>
                </div>

                {activePillar === 'Trunk Customization' && (
                  <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-400/30 text-xs text-amber-100 flex items-start gap-2.5">
                    <ShieldCheck className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
                    <p>
                      <strong className="font-semibold text-white">Safety &amp; Legal Compliance:</strong>{' '}
                      Decorative alcohol displays, custom bottle cabinets, and built-in beverage dispensers
                      are strictly engineered for stationary car-show display and locked/isolated storage in
                      accordance with applicable open-container laws. They never facilitate drinking while
                      driving.
                    </p>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {activePillarOptions.map((styleName) => {
                    const selected = quoteStyles.includes(styleName);
                    return (
                      <button
                        key={styleName}
                        type="button"
                        onClick={() => handleSelectStyleForQuote(activePillar, styleName)}
                        className={`px-3 py-2 rounded-lg text-left text-xs flex items-center justify-between gap-2 border transition-colors ${
                          selected
                            ? 'bg-[#d4af37]/15 border-[#d4af37] text-[#f3d478]'
                            : 'bg-[#13161f] border-white/10 text-[#e2e8f0] hover:border-[#d4af37]/50'
                        }`}
                      >
                        <span className="truncate">{styleName}</span>
                        <span className="text-[10px] font-mono text-[#d4af37] shrink-0">Quote →</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* Dedicated Finished Trunk Projects Strip when Trunk Customization active */}
          {activePillar === 'Trunk Customization' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-white">Finished Custom Trunk Gallery</h3>
                <button
                  type="button"
                  onClick={() => {
                    setShowcaseFilter('Custom trunks');
                    setSubTab('showcases');
                  }}
                  className="text-xs font-semibold text-[#d4af37] hover:underline"
                >
                  Open Full Trunk Showcase →
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {(trunkGalleryProjects.length > 0
                  ? trunkGalleryProjects.slice(0, 2)
                  : [
                      {
                        id: 'preview_trunk',
                        title: 'Illuminated Walnut & Diamond Quilted Trunk Bar',
                        vehicleModel: 'Executive VIP Sedan',
                        afterImageUrl: DEFAULT_VIP_IMAGES.trunkCustom,
                        buildSpecs:
                          'Locked crystal display cabinet, ambient bronze LED lighting, and integrated dual subwoofer enclosure.',
                        builderName: 'R&R AUTOBODY Studio',
                      },
                    ]
                ).map((item) => (
                  <div
                    key={item.id}
                    className="rounded-xl bg-[#0e1016] border border-white/10 overflow-hidden"
                  >
                    <div className="aspect-[4/3] bg-[#07080b]">
                      <img
                        src={
                          isSafeMediaUrl(item.afterImageUrl)
                            ? item.afterImageUrl
                            : DEFAULT_VIP_IMAGES.trunkCustom
                        }
                        alt={item.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="p-4 space-y-1">
                      <p className="text-xs font-mono text-[#d4af37]">
                        {item.builderName} · {item.vehicleModel}
                      </p>
                      <h4 className="text-sm font-bold text-white">{item.title}</h4>
                      <p className="text-xs text-[#9ca3af]">{item.buildSpecs}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* VIP Custom Service Listings Catalog */}
          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-lg font-bold text-white flex items-center gap-2">
                  <Paintbrush className="w-4 h-4 text-[#d4af37]" />
                  Certified VIP Custom Service Providers
                </h3>
                <p className="text-xs text-[#9ca3af]">
                  Browse custom shops, review starting prices and build timelines, or request a quote.
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(['All', ...VIP_CATEGORIES] as const).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedServiceCategoryFilter(cat)}
                    className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold ${
                      selectedServiceCategoryFilter === cat
                        ? 'bg-[#d4af37] text-[#07080b]'
                        : 'bg-[#12141a] text-[#9ca3af] hover:text-white'
                    }`}
                  >
                    {cat === 'All' ? 'All Categories' : cat}
                  </button>
                ))}
              </div>
            </div>

            {sortedServices.length === 0 ? (
              <div className="rounded-xl bg-[#0e1016] border border-white/10 p-6 text-center space-y-3">
                <Wrench className="w-6 h-6 text-[#d4af37] mx-auto" />
                <p className="text-sm text-[#d1d5db]">
                  No custom VIP service packages published in this category yet. Submit a direct custom quote
                  request to R&amp;R AUTOBODY below.
                </p>
                <div className="flex flex-wrap justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleSelectStyleForQuote(activePillar)}
                    className="px-4 py-2 rounded-lg bg-[#d4af37] text-[#07080b] text-xs font-bold"
                  >
                    Request Direct Custom Quote
                  </button>
                  {canCreateVipService && (
                    <button
                      type="button"
                      onClick={() => {
                        if (!myProfile) {
                          onRequireAuth();
                          return;
                        }
                        setServiceFormOpen(true);
                      }}
                      className="px-4 py-2 rounded-lg bg-white/10 text-white text-xs font-semibold"
                    >
                      Publish VIP Service Package
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {sortedServices.map((svc) => {
                  const isSponsoredOrPro =
                    svc.isSponsored || sponsoredUids.has(svc.providerId) || proVipUids.has(svc.providerId);
                  return (
                    <div
                      key={svc.id}
                      className={`rounded-xl bg-[#0e1016] border overflow-hidden flex flex-col justify-between ${
                        svc.isFeatured || isSponsoredOrPro
                          ? 'border-[#d4af37]/50'
                          : 'border-white/10'
                      }`}
                    >
                      <div>
                        <div className="aspect-[16/10] bg-[#07080b] relative overflow-hidden">
                          <img
                            src={
                              svc.imageUrls[0] && isSafeMediaUrl(svc.imageUrls[0])
                                ? svc.imageUrls[0]
                                : RNR_SHOWCASE_IMAGES.carshowPaint
                            }
                            alt={svc.title}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="p-4 space-y-2">
                          <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
                            <span className="text-[#d4af37] truncate">
                              {svc.isSponsored || sponsoredUids.has(svc.providerId)
                                ? 'Sponsored · '
                                : svc.isFeatured
                                  ? 'Featured · '
                                  : ''}
                              {svc.category}
                            </span>
                            <span className="text-amber-300 inline-flex items-center gap-1 shrink-0 tabular-nums">
                              <Star className="w-3 h-3 fill-amber-300" />
                              {svc.ratingCount > 0 ? `${svc.ratingAvg.toFixed(1)} (${svc.ratingCount})` : 'New'}
                            </span>
                          </div>

                          <div className="flex items-baseline justify-between gap-2">
                            <h4 className="text-base font-bold text-white">{svc.title}</h4>
                            <span className="text-sm font-bold text-[#f3d478] tabular-nums shrink-0">
                              From ${svc.startingPrice.toFixed(0)}
                            </span>
                          </div>

                          <p className="text-xs text-[#9ca3af] line-clamp-2">{svc.description}</p>

                          <div className="text-[11px] text-[#cbd5e1] flex flex-wrap gap-x-2 gap-y-1">
                            <button
                              type="button"
                              onClick={() => onOpenProfile(svc.providerId)}
                              className="font-semibold text-white hover:underline"
                            >
                              {svc.providerName}
                            </button>
                            <span>· Est. {svc.estimatedTime}</span>
                            <span>· {svc.location}</span>
                          </div>

                          {svc.specialties.length > 0 && (
                            <p className="text-[11px] text-[#9ca3af] truncate">
                              Includes: {svc.specialties.slice(0, 3).join(' · ')}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="px-4 pb-4 pt-1 flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setQuoteServiceId(svc.id);
                            setQuoteProviderId(svc.providerId);
                            setQuoteCategory(svc.category);
                            setQuoteStyles(svc.specialties.slice(0, 4));
                            setSubTab('quotes');
                          }}
                          className="flex-1 py-2 px-3 rounded-lg bg-[#d4af37] hover:bg-[#e5c158] text-[#07080b] text-xs font-bold"
                        >
                          Request Custom Quote
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleOpenServiceReviews(svc)}
                          className="py-2 px-3 rounded-lg bg-[#161922] border border-white/10 text-xs text-white"
                        >
                          Details &amp; Reviews
                        </button>
                        <button
                          type="button"
                          onClick={() => onStartChat(svc.providerId, svc.providerName)}
                          className="p-2 rounded-lg bg-[#161922] border border-white/10 text-[#cbd5e1] hover:text-white"
                        >
                          <span title="Message Builder">
                            <MessageCircle className="w-3.5 h-3.5" />
                          </span>
                        </button>
                        {isOwner && (
                          <>
                            <button
                              type="button"
                              onClick={() => openEditVipService(svc)}
                              className="p-2 rounded-lg bg-[#d4af37]/15 text-[#f3d478]"
                              title="Edit VIP service"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => void deleteVipService(svc.id).then(onRefreshVipData)}
                              className="p-2 rounded-lg bg-rose-500/15 text-rose-300"
                              title="Delete service"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}

      {/* SECTION 2: CUSTOM PROJECT SHOWCASE GALLERY (Section F) */}
      {subTab === 'showcases' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {(['All', ...VIP_SHOWCASE_FILTERS] as const).map((filter) => (
                <button
                  key={filter}
                  type="button"
                  onClick={() => setShowcaseFilter(filter)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                    showcaseFilter === filter
                      ? 'bg-[#d4af37] text-[#07080b]'
                      : 'bg-[#12141a] text-[#9ca3af] hover:text-white'
                  }`}
                >
                  {filter}
                </button>
              ))}
            </div>
            {isOwner && (
              <button
                type="button"
                onClick={() => {
                  if (!myProfile) {
                    onRequireAuth();
                    return;
                  }
                  setShEditingId(undefined);
                  setShowcaseModalOpen(true);
                }}
                className="px-3.5 py-2 rounded-lg bg-[#d4af37] text-[#07080b] text-xs font-bold inline-flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                Share Project Transformation
              </button>
            )}
          </div>

          {filteredShowcases.length === 0 ? (
            <div className="rounded-xl bg-[#0e1016] border border-white/10 p-8 text-center space-y-3">
              <Award className="w-7 h-7 text-[#d4af37] mx-auto" />
              <p className="text-sm text-[#d1d5db]">
                No custom builds posted under “{showcaseFilter}” yet. Share a before-and-after paint job,
                custom trunk, VIP interior, or award-winning show car!
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {filteredShowcases.map((sh) => {
                const mode = beforeAfterToggle[sh.id] || 'after';
                const hasBefore = Boolean(sh.beforeImageUrl && isSafeMediaUrl(sh.beforeImageUrl));
                const activePhoto =
                  mode === 'before' && hasBefore
                    ? sh.beforeImageUrl
                    : isSafeMediaUrl(sh.afterImageUrl)
                      ? sh.afterImageUrl
                      : DEFAULT_VIP_IMAGES.widebodyShowcar;
                const liked = Boolean(likedShowcases[sh.id]);
                const saved = savedShowcaseIds.includes(sh.id);
                const isFollowing = followingIds.includes(sh.builderId);
                const builderProf = profiles.find((p) => p.uid === sh.builderId);

                return (
                  <article
                    key={sh.id}
                    className="rounded-2xl bg-[#0e1016] border border-white/10 overflow-hidden"
                  >
                    <div className="p-4 flex flex-wrap items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => onOpenProfile(sh.builderId)}
                        className="flex items-center gap-2.5 text-left"
                      >
                        <div className="w-9 h-9 rounded-full bg-[#1a1d24] flex items-center justify-center text-xs font-bold text-[#d4af37]">
                          {sh.builderName.slice(0, 2).toUpperCase()}
                        </div>
                        <div>
                          <p className="text-sm font-bold text-white">{sh.builderName}</p>
                          <p className="text-[11px] font-mono text-[#9ca3af]">
                            {sh.showcaseCategory} · {sh.vehicleModel}
                          </p>
                        </div>
                      </button>

                      <div className="flex items-center gap-2">
                        {sh.isAwardWinner && sh.awardTitle && (
                          <span className="text-[11px] font-mono text-[#f3d478] inline-flex items-center gap-1">
                            <Award className="w-3.5 h-3.5" />
                            {sh.awardTitle}
                          </span>
                        )}
                        {builderProf && myProfile?.uid !== sh.builderId && (
                          <button
                            type="button"
                            onClick={() => void onToggleFollow(builderProf)}
                            className={`px-2.5 py-1 rounded-lg text-xs font-semibold inline-flex items-center gap-1 ${
                              isFollowing
                                ? 'bg-white/10 text-white'
                                : 'bg-[#d4af37] text-[#07080b]'
                            }`}
                          >
                            <UserPlus className="w-3 h-3" />
                            {isFollowing ? 'Following' : 'Follow'}
                          </button>
                        )}
                        {isOwner && (
                          <>
                            <button
                              type="button"
                              onClick={() => openEditVipShowcase(sh)}
                              className="p-1.5 rounded-lg bg-[#d4af37]/15 text-[#f3d478]"
                              title="Edit showcase"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => void deleteVipShowcase(sh.id).then(onRefreshVipData)}
                              className="p-1.5 rounded-lg bg-rose-500/15 text-rose-300"
                              title="Delete showcase"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>

                    {/* Interactive Before/After Showcase Image */}
                    <div className="relative bg-[#07080b] aspect-[16/10] overflow-hidden">
                      <img
                        src={activePhoto}
                        alt={sh.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                      {hasBefore && (
                        <div className="absolute bottom-3 left-3 flex gap-1.5 bg-black/75 backdrop-blur rounded-lg p-1 border border-white/15">
                          <button
                            type="button"
                            onClick={() =>
                              setBeforeAfterToggle((prev) => ({ ...prev, [sh.id]: 'before' }))
                            }
                            className={`px-2.5 py-1 rounded text-[11px] font-semibold ${
                              mode === 'before' ? 'bg-white text-black' : 'text-white/80'
                            }`}
                          >
                            Before
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setBeforeAfterToggle((prev) => ({ ...prev, [sh.id]: 'after' }))
                            }
                            className={`px-2.5 py-1 rounded text-[11px] font-semibold ${
                              mode === 'after' ? 'bg-[#d4af37] text-black' : 'text-white/80'
                            }`}
                          >
                            After Build
                          </button>
                        </div>
                      )}
                    </div>

                    {sh.videoUrl && isSafeMediaUrl(sh.videoUrl) && (
                      <div className="px-4 pt-3">
                        <video
                          src={sh.videoUrl}
                          controls
                          className="w-full max-h-64 rounded-xl bg-black"
                        />
                      </div>
                    )}

                    <div className="p-4 space-y-3">
                      <div>
                        <h3 className="text-base font-bold text-white">{sh.title}</h3>
                        <p className="text-xs text-[#cbd5e1] mt-1 leading-relaxed">{sh.buildSpecs}</p>
                      </div>

                      {/* Social Actions Bar */}
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10 text-xs">
                        <div className="flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() => {
                              if (!myProfile) {
                                onRequireAuth();
                                return;
                              }
                              void toggleLikeVipShowcase({
                                showcase: sh,
                                actor: myProfile,
                                currentlyLiked: liked,
                              }).then(onRefreshVipData);
                            }}
                            className={`inline-flex items-center gap-1.5 font-semibold tabular-nums ${
                              liked ? 'text-rose-400' : 'text-[#cbd5e1] hover:text-white'
                            }`}
                          >
                            <Heart className={`w-4 h-4 ${liked ? 'fill-rose-400' : ''}`} />
                            {sh.likesCount}
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleToggleComments(sh.id)}
                            className="inline-flex items-center gap-1.5 text-[#cbd5e1] hover:text-white tabular-nums"
                          >
                            <MessageCircle className="w-4 h-4" />
                            {sh.commentsCount}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              void incrementVipShowcaseShare(sh.id).then(onRefreshVipData)
                            }
                            className="inline-flex items-center gap-1.5 text-[#cbd5e1] hover:text-white tabular-nums"
                          >
                            <Share2 className="w-4 h-4" />
                            {sh.sharesCount}
                          </button>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              if (!myProfile) {
                                onRequireAuth();
                                return;
                              }
                              void toggleSaveShowcase(myProfile.uid, sh.id, saved).then(onRefreshVipData);
                            }}
                            className={`p-1.5 rounded-lg ${
                              saved ? 'text-[#d4af37]' : 'text-[#9ca3af] hover:text-white'
                            }`}
                          >
                            <Bookmark className={`w-4 h-4 ${saved ? 'fill-[#d4af37]' : ''}`} />
                          </button>
                          <button
                            type="button"
                            onClick={() => onOpenReport('vip_showcase', sh.id, sh.title)}
                            className="p-1.5 rounded-lg text-[#9ca3af] hover:text-white"
                          >
                            <Flag className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {/* Comments Drawer */}
                      {openCommentsId === sh.id && (
                        <div className="pt-3 border-t border-white/10 space-y-2.5">
                          {(showcaseComments[sh.id] || []).map((c) => (
                            <div
                              key={c.id}
                              className="p-2.5 rounded-lg bg-[#07080b] border border-white/5 flex items-start justify-between gap-2 text-xs"
                            >
                              <div>
                                <span className="font-semibold text-white">{c.authorName}</span>{' '}
                                <span className="text-[#cbd5e1]">{c.text}</span>
                              </div>
                              {(isOwner || myProfile?.uid === c.authorId) && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    void deleteVipShowcaseComment(sh.id, c.id).then(() =>
                                      handleToggleComments(sh.id),
                                    )
                                  }
                                  className="text-rose-400"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              )}
                            </div>
                          ))}
                          <div className="flex gap-2">
                            <input
                              type="text"
                              value={commentDraft}
                              onChange={(e) => setCommentDraft(e.target.value)}
                              placeholder="Ask about paint codes, suspension setup, or trunk specs..."
                              className="flex-1 px-3 py-1.5 rounded-lg bg-[#07080b] border border-white/15 text-xs text-white"
                            />
                            <button
                              type="button"
                              onClick={() => void handleAddShowcaseComment(sh)}
                              className="px-3 py-1.5 rounded-lg bg-[#d4af37] text-[#07080b] text-xs font-bold inline-flex items-center gap-1"
                            >
                              <Send className="w-3 h-3" />
                              Post
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* SECTION 3: CUSTOM QUOTES, APPOINTMENTS & PROVIDER STUDIO (Sections E & G) */}
      {subTab === 'quotes' && (
        <div className="space-y-6">
          {/* Customer Custom Quote Request Form */}
          <form
            onSubmit={(e) => void handleSubmitCustomQuote(e)}
            className="rounded-2xl bg-[#0e1016] border border-[#d4af37]/30 p-5 sm:p-6 space-y-4"
          >
            <div>
              <p className="text-[11px] font-mono uppercase tracking-widest text-[#d4af37]">
                Bespoke Project Estimator
              </p>
              <h2 className="text-xl font-bold text-white mt-0.5">
                Upload Vehicle Photos &amp; Request a Custom VIP Quote
              </h2>
            </div>

            {quoteFeedback && (
              <div className="p-3 rounded-lg bg-[#d4af37]/15 border border-[#d4af37]/40 text-xs text-[#f3d478]">
                {quoteFeedback}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-[#9ca3af] mb-1">Modification Category</label>
                <select
                  value={quoteCategory}
                  onChange={(e) => {
                    setQuoteCategory(e.target.value as VipCategory);
                    setQuoteStyles([]);
                  }}
                  className="w-full px-3 py-2 rounded-lg bg-[#07080b] border border-white/15 text-sm text-white"
                >
                  {VIP_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-[#9ca3af] mb-1">Target Service / Shop Provider</label>
                <select
                  value={quoteServiceId || quoteProviderId}
                  onChange={(e) => {
                    const val = e.target.value;
                    const svc = vipServices.find((s) => s.id === val);
                    if (svc) {
                      setQuoteServiceId(svc.id);
                      setQuoteProviderId(svc.providerId);
                    } else {
                      setQuoteServiceId('');
                      setQuoteProviderId(val);
                    }
                  }}
                  className="w-full px-3 py-2 rounded-lg bg-[#07080b] border border-white/15 text-sm text-white"
                >
                  <option value="">R&amp;R AUTOBODY / First Available VIP Studio</option>
                  {vipServices
                    .filter((s) => s.status === 'active')
                    .map((s) => (
                      <option key={s.id} value={s.id}>
                        [Service] {s.title} — {s.providerName} (From ${s.startingPrice})
                      </option>
                    ))}
                  {businessProviders.map((bp) => (
                    <option key={bp.uid} value={bp.uid}>
                      [Shop] {bp.businessName || bp.displayName}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Specialty Style Multi-Select */}
            <div className="space-y-1.5">
              <label className="block text-xs text-[#9ca3af]">
                Select Specific Styles &amp; Options ({quoteStyles.length} selected)
              </label>
              <div className="flex flex-wrap gap-1.5">
                {quoteCategoryOptions.map((opt) => {
                  const active = quoteStyles.includes(opt);
                  return (
                    <button
                      key={opt}
                      type="button"
                      onClick={() =>
                        setQuoteStyles((prev) =>
                          active ? prev.filter((x) => x !== opt) : [...prev, opt].slice(0, 10),
                        )
                      }
                      className={`px-2.5 py-1 rounded-lg text-[11px] border ${
                        active
                          ? 'bg-[#d4af37] text-[#07080b] border-[#d4af37] font-semibold'
                          : 'bg-[#07080b] text-[#cbd5e1] border-white/10'
                      }`}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-1">
                <label className="block text-xs text-[#9ca3af] mb-1">Vehicle Year / Make / Model</label>
                <input
                  type="text"
                  required
                  minLength={2}
                  value={quoteVehicle}
                  onChange={(e) => setQuoteVehicle(e.target.value)}
                  placeholder="2023 Lexus LS500 / BMW M4"
                  className="w-full px-3 py-2 rounded-lg bg-[#07080b] border border-white/15 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-[#9ca3af] mb-1">Estimated Budget (USD)</label>
                <input
                  type="number"
                  min={50}
                  max={2000000}
                  required
                  value={quoteBudget}
                  onChange={(e) => setQuoteBudget(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#07080b] border border-white/15 text-sm text-white tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs text-[#9ca3af] mb-1">Preferred Appointment Date</label>
                <input
                  type="date"
                  value={quoteDate}
                  onChange={(e) => setQuoteDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#07080b] border border-white/15 text-sm text-white"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs text-[#9ca3af] mb-1">
                Describe Desired Paint Finishes, Trunk Cabinetry, Lighting or VIP Modifications
              </label>
              <textarea
                rows={3}
                required
                minLength={4}
                value={quoteMods}
                onChange={(e) => setQuoteMods(e.target.value)}
                placeholder="Describe color codes, widebody fitment, air suspension management, interior stitching, or custom trunk display layout..."
                className="w-full px-3 py-2 rounded-lg bg-[#07080b] border border-white/15 text-sm text-white"
              />
            </div>

            {/* Customer Vehicle Photos Upload (Up to 4) */}
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs text-[#9ca3af]">
                  Upload Pictures of Your Vehicle ({quotePhotos.length}/4)
                </label>
                <label className="px-3 py-1.5 rounded-lg bg-[#161922] border border-white/15 text-xs text-white cursor-pointer inline-flex items-center gap-1.5">
                  <Upload className="w-3.5 h-3.5" />
                  {uploadingQuotePhoto ? 'Uploading...' : 'Add Vehicle Photo'}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    disabled={!user || uploadingQuotePhoto || quotePhotos.length >= 4}
                    onChange={(e) => void handleUploadQuoteVehiclePhoto(e.target.files?.[0])}
                  />
                </label>
              </div>
              {quotePhotos.length > 0 && (
                <div className="grid grid-cols-4 gap-2">
                  {quotePhotos.map((url, idx) => (
                    <div key={url} className="relative aspect-[4/3] rounded-lg overflow-hidden bg-[#07080b]">
                      <img src={url} alt={`Vehicle ${idx + 1}`} className="w-full h-full object-cover" />
                      <button
                        type="button"
                        onClick={() => setQuotePhotos((prev) => prev.filter((u) => u !== url))}
                        className="absolute top-1 right-1 p-1 rounded-full bg-black/75 text-white"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Legal & Safety Compliance Attestation for Trunk Installations */}
            {(quoteCategory === 'Trunk Customization' ||
              stylesRequireAlcoholCompliance(quoteCategory, quoteStyles)) && (
              <label className="flex items-start gap-2.5 p-3 rounded-xl bg-amber-500/10 border border-amber-400/30 text-xs text-amber-100 cursor-pointer">
                <input
                  type="checkbox"
                  checked={alcoholComplianceAccepted}
                  onChange={(e) => setAlcoholComplianceAccepted(e.target.checked)}
                  className="mt-0.5 accent-[#d4af37]"
                />
                <span>
                  I confirm that any beverage or decorative alcohol cabinet/dispenser installation will be
                  securely mounted, locked/isolated from the cabin, used exclusively for stationary car-show
                  or parked display in compliance with applicable state and local open-container laws, and will
                  never facilitate drinking while driving.
                </span>
              </label>
            )}

            <button
              type="submit"
              disabled={quoteSubmitting || uploadingQuotePhoto}
              className="w-full py-2.5 rounded-lg bg-[#d4af37] hover:bg-[#e5c158] disabled:opacity-50 text-[#07080b] text-sm font-bold"
            >
              {quoteSubmitting ? 'Submitting Request...' : 'Submit Custom Quote Request'}
            </button>
          </form>

          {/* Customer Quotes & Booked Appointments */}
          <div className="rounded-2xl bg-[#0e1016] border border-white/10 p-5 space-y-3">
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <Calendar className="w-4 h-4 text-[#d4af37]" />
              My Custom Quote Requests &amp; Appointments ({myCustomerQuotes.length})
            </h3>
            {myCustomerQuotes.length === 0 ? (
              <p className="text-xs text-[#9ca3af]">No custom VIP quotes submitted yet.</p>
            ) : (
              <div className="space-y-2.5">
                {myCustomerQuotes.map((q) => (
                  <div
                    key={q.id}
                    className="p-4 rounded-xl bg-[#07080b] border border-white/10 space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-xs font-mono text-[#d4af37]">
                          {q.category} · {q.providerName}
                        </p>
                        <p className="text-sm font-bold text-white">
                          {q.vehicleDetails} — {q.serviceTitle}
                        </p>
                      </div>
                      <span className="px-2.5 py-1 rounded bg-white/5 text-[11px] font-mono uppercase text-white">
                        {q.status}
                      </span>
                    </div>

                    <p className="text-xs text-[#9ca3af]">{q.desiredModifications}</p>

                    {q.status === 'quoted' && (
                      <div className="p-3 rounded-lg bg-[#d4af37]/10 border border-[#d4af37]/30 flex flex-wrap items-center justify-between gap-3">
                        <div className="text-xs space-y-0.5">
                          <p className="font-bold text-[#f3d478] tabular-nums">
                            Provider Quote: ${q.quotedPrice.toFixed(2)} (includes{' '}
                            {Math.max(10, q.vipCommissionPct || vipCommissionPct)}% App Developer Fee)
                          </p>
                          <p className="text-[#cbd5e1]">Appointment Slot: {q.appointmentSlot}</p>
                          {q.providerNotes && <p className="text-[#9ca3af]">Notes: {q.providerNotes}</p>}
                        </div>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              if (!user || !myProfile) {
                                onRequireAuth();
                                return;
                              }
                              void customerUpdateVipQuoteStatus({
                                quote: q,
                                customer: myProfile,
                                customerUser: user,
                                status: 'booked',
                              }).then(async (receipt) => {
                                await loadQuotesAndMembership();
                                if (receipt) {
                                  setActiveReceipt(vipQuoteToReceipt(q, receipt));
                                }
                              });
                            }}
                            className="px-3.5 py-2 rounded-lg bg-[#d4af37] text-[#07080b] text-xs font-bold"
                          >
                            Confirm &amp; Pay via Square
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (!user || !myProfile) {
                                onRequireAuth();
                                return;
                              }
                              void customerUpdateVipQuoteStatus({
                                quote: q,
                                customer: myProfile,
                                customerUser: user,
                                status: 'cancelled',
                              }).then(loadQuotesAndMembership);
                            }}
                            className="px-3 py-2 rounded-lg bg-white/10 text-xs text-white"
                          >
                            Decline
                          </button>
                        </div>
                      </div>
                    )}

                    {(q.status === 'booked' || q.status === 'completed') && (
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-xs text-emerald-400 font-semibold flex items-center gap-1.5 tabular-nums">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Booked for {q.appointmentSlot} · Agreed Price ${q.quotedPrice.toFixed(2)}
                          {q.receiptNumber ? ` · Receipt ${q.receiptNumber}` : ''}
                        </p>
                        <button
                          type="button"
                          onClick={() => setActiveReceipt(vipQuoteToReceipt(q))}
                          className="px-2.5 py-1 rounded bg-[#161922] border border-white/10 text-[11px] font-semibold text-[#f3d478] inline-flex items-center gap-1"
                        >
                          <Receipt className="w-3 h-3" /> View Square Receipt
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Service Provider Studio (Admins & Assigned Providers Only) */}
          {myProfile && (isOwner || myProviderQuotes.length > 0) && (
            <div className="rounded-2xl bg-[#0e1016] border border-white/10 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-base font-bold text-white">
                    Builder &amp; Shop Quote Inbox ({myProviderQuotes.length})
                  </h3>
                  <p className="text-xs text-[#9ca3af]">
                    Review incoming customer vehicle builds, send pricing ({vipCommissionPct}% VIP booking
                    commission), or mark completed.
                  </p>
                </div>

                {/* Pro VIP Business Membership Status (Admins Only) */}
                {isOwner && (
                  <div className="flex items-center gap-2">
                    {myMembership?.status === 'active' ? (
                      <span className="px-3 py-1.5 rounded-lg bg-[#d4af37]/15 border border-[#d4af37]/40 text-xs font-mono text-[#f3d478]">
                        {myMembership.membershipTier === 'pro_vip' ? 'Pro VIP Member' : 'Active Partner'}
                        {myMembership.isSponsoredBusiness ? ' · Sponsored' : ''}
                      </span>
                    ) : myMembership?.status === 'pending' ? (
                      <span className="px-3 py-1.5 rounded-lg bg-amber-500/15 text-xs font-mono text-amber-200">
                        VIP Membership Pending Owner Review
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          void requestVipMembership({
                            profile: myProfile,
                            monthlyFeeUsd: platformConfig.premiumMembershipFeeUsd ?? 79,
                          }).then(loadQuotesAndMembership)
                        }
                        className="px-3 py-1.5 rounded-lg bg-[#161922] border border-[#d4af37]/40 text-xs text-[#f3d478] font-semibold"
                      >
                        Activate Pro VIP Badge (${platformConfig.premiumMembershipFeeUsd ?? 79}/mo)
                      </button>
                    )}
                  </div>
                )}
              </div>

              {myProviderQuotes.length === 0 ? (
                <p className="text-xs text-[#9ca3af]">No incoming custom quote requests yet.</p>
              ) : (
                <div className="space-y-3">
                  {myProviderQuotes.map((q) => (
                    <div
                      key={q.id}
                      className="p-4 rounded-xl bg-[#07080b] border border-white/10 space-y-2.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="text-xs font-mono text-[#d4af37]">
                            Customer: {q.customerName} · Budget Est. ${q.estimatedBudget.toFixed(0)}
                          </p>
                          <p className="text-sm font-bold text-white">
                            {q.vehicleDetails} ({q.category})
                          </p>
                        </div>
                        <span className="px-2.5 py-1 rounded bg-white/5 text-[11px] font-mono uppercase text-white">
                          {q.status}
                        </span>
                      </div>

                      <p className="text-xs text-[#cbd5e1]">{q.desiredModifications}</p>

                      {q.selectedStyles.length > 0 && (
                        <p className="text-[11px] text-[#9ca3af]">
                          Styles: {q.selectedStyles.join(' · ')}
                        </p>
                      )}

                      {q.customerPhotoUrls.length > 0 && (
                        <div className="grid grid-cols-4 gap-2">
                          {q.customerPhotoUrls.map((url) => (
                            <img
                              key={url}
                              src={url}
                              alt="Customer vehicle"
                              referrerPolicy="no-referrer"
                              className="aspect-[4/3] rounded-lg object-cover bg-[#12141a]"
                            />
                          ))}
                        </div>
                      )}

                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        {q.status === 'requested' && (
                          <button
                            type="button"
                            onClick={() => {
                              setQuoteRespTarget(q);
                              setRespPrice(String(q.estimatedBudget));
                              setRespSlot(q.preferredDate || 'Next Available Paint/Custom Bay');
                              setRespNotes('');
                            }}
                            className="px-3.5 py-1.5 rounded-lg bg-[#d4af37] text-[#07080b] text-xs font-bold"
                          >
                            Review &amp; Send Quote
                          </button>
                        )}
                        {q.status === 'booked' && (
                          <button
                            type="button"
                            onClick={() =>
                              void providerCompleteVipQuote(q.id).then(loadQuotesAndMembership)
                            }
                            className="px-3.5 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold inline-flex items-center gap-1"
                          >
                            <Check className="w-3.5 h-3.5" />
                            Mark Project Completed
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onStartChat(q.customerId, q.customerName)}
                          className="px-3 py-1.5 rounded-lg bg-white/10 text-xs text-white inline-flex items-center gap-1"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          Chat Customer
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Provider Quote Response Modal */}
      {quoteRespTarget && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <form
            onSubmit={(e) => void handleProviderQuoteSubmit(e, 'quoted')}
            className="w-full max-w-md bg-[#12141a] border border-[#d4af37]/40 rounded-2xl p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-white">Send Custom VIP Quote</h3>
              <button
                type="button"
                onClick={() => setQuoteRespTarget(null)}
                className="p-1 text-[#9ca3af] hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-[#cbd5e1]">
              Vehicle: {quoteRespTarget.vehicleDetails} · Customer: {quoteRespTarget.customerName}
            </p>
            <div>
              <label className="block text-xs text-[#9ca3af] mb-1">Quoted Project Total (USD)</label>
              <input
                type="number"
                min={50}
                max={2000000}
                required
                value={respPrice}
                onChange={(e) => setRespPrice(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#07080b] border border-white/15 text-sm text-white tabular-nums"
              />
              {Number(respPrice) >= 50 && (
                <p className="text-[11px] text-[#d4af37] mt-1 tabular-nums">
                  Platform Fee ({vipCommissionPct}%): $
                  {((Number(respPrice) * vipCommissionPct) / 100).toFixed(2)} · Your Net: $
                  {(Number(respPrice) - (Number(respPrice) * vipCommissionPct) / 100).toFixed(2)}
                </p>
              )}
            </div>
            <div>
              <label className="block text-xs text-[#9ca3af] mb-1">Shop Appointment Slot</label>
              <input
                type="text"
                required
                value={respSlot}
                onChange={(e) => setRespSlot(e.target.value)}
                placeholder="May 14, 10:00 AM — Bay 2"
                className="w-full px-3 py-2 rounded-lg bg-[#07080b] border border-white/15 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-[#9ca3af] mb-1">Scope &amp; Warranty Notes</label>
              <textarea
                rows={3}
                value={respNotes}
                onChange={(e) => setRespNotes(e.target.value)}
                placeholder="Includes 3-stage color match, wet sand & mirror buff..."
                className="w-full px-3 py-2 rounded-lg bg-[#07080b] border border-white/15 text-sm text-white"
              />
            </div>
            <div className="flex gap-2">
              <button
                type="submit"
                className="flex-1 py-2.5 rounded-lg bg-[#d4af37] text-[#07080b] text-xs font-bold"
              >
                Send Official Quote
              </button>
              <button
                type="button"
                onClick={(e) => void handleProviderQuoteSubmit(e, 'declined')}
                className="px-4 py-2.5 rounded-lg bg-rose-500/20 text-rose-300 text-xs font-semibold"
              >
                Decline
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Service Details & Customer Reviews Modal */}
      {activeServiceModal && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-[#12141a] border border-[#d4af37]/40 rounded-2xl p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[11px] font-mono text-[#d4af37]">{activeServiceModal.category}</p>
                <h3 className="text-lg font-bold text-white">{activeServiceModal.title}</h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveServiceModal(null)}
                className="p-1 text-[#9ca3af] hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {activeServiceModal.videoUrl && isSafeMediaUrl(activeServiceModal.videoUrl) && (
              <video
                src={activeServiceModal.videoUrl}
                controls
                className="w-full max-h-56 rounded-xl bg-black"
              />
            )}

            <p className="text-xs text-[#cbd5e1] leading-relaxed">{activeServiceModal.description}</p>
            {activeServiceModal.customizationOptions && (
              <p className="text-xs text-[#9ca3af]">
                <strong className="text-white">Customization Options:</strong>{' '}
                {activeServiceModal.customizationOptions}
              </p>
            )}

            <div className="border-t border-white/10 pt-3 space-y-3">
              <h4 className="text-xs font-mono uppercase text-[#d4af37]">
                Verified Customer Reviews ({serviceReviews.length})
              </h4>
              {serviceReviews.map((rev) => (
                <div key={rev.id} className="p-2.5 rounded-lg bg-[#07080b] border border-white/10 text-xs">
                  <div className="flex justify-between font-semibold text-white">
                    <span>{rev.reviewerName}</span>
                    <span className="text-amber-300 tabular-nums">{rev.rating} / 5</span>
                  </div>
                  <p className="text-[#9ca3af] mt-1">{rev.comment}</p>
                </div>
              ))}

              <form onSubmit={(e) => void handleSubmitServiceReview(e)} className="space-y-2 pt-2">
                <div className="flex items-center gap-2 text-xs">
                  <label className="text-[#9ca3af]">Rating:</label>
                  <select
                    value={reviewRating}
                    onChange={(e) => setReviewRating(Number(e.target.value))}
                    className="px-2 py-1 rounded bg-[#07080b] border border-white/15 text-white"
                  >
                    {[5, 4, 3, 2, 1].map((r) => (
                      <option key={r} value={r}>
                        {r} Stars
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    required
                    minLength={2}
                    value={reviewComment}
                    onChange={(e) => setReviewComment(e.target.value)}
                    placeholder="Share your experience with this custom builder..."
                    className="flex-1 px-3 py-1.5 rounded-lg bg-[#07080b] border border-white/15 text-xs text-white"
                  />
                  <button
                    type="submit"
                    className="px-3.5 py-1.5 rounded-lg bg-[#d4af37] text-[#07080b] text-xs font-bold"
                  >
                    Post Review
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Create / Edit VIP Service Listing Modal (Admins Only) */}
      {isOwner && serviceFormOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <form
            onSubmit={(e) => void handleSaveVipService(e)}
            className="w-full max-w-lg bg-[#12141a] border border-[#d4af37]/40 rounded-2xl p-6 space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-white">
                {svcEditingId ? 'Edit VIP Custom Service' : 'Create Car Show / VIP Custom Service'}
              </h3>
              <button
                type="button"
                onClick={() => setServiceFormOpen(false)}
                className="p-1 text-[#9ca3af] hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-[#9ca3af] mb-1">VIP Category</label>
                <select
                  value={svcCategory}
                  onChange={(e) => {
                    setSvcCategory(e.target.value as VipCategory);
                    setSvcSpecialties([]);
                  }}
                  className="w-full px-3 py-2 rounded-lg bg-[#07080b] border border-white/15 text-sm text-white"
                >
                  {VIP_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-[#9ca3af] mb-1">Starting Price (USD)</label>
                <input
                  type="number"
                  min={50}
                  max={2000000}
                  required
                  value={svcPrice}
                  onChange={(e) => setSvcPrice(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#07080b] border border-white/15 text-sm text-white tabular-nums"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs text-[#9ca3af] mb-1">Service Title</label>
              <input
                type="text"
                required
                minLength={2}
                value={svcTitle}
                onChange={(e) => setSvcTitle(e.target.value)}
                placeholder="Show-Grade Candy Tri-Stage & Glitter Finish"
                className="w-full px-3 py-2 rounded-lg bg-[#07080b] border border-white/15 text-sm text-white"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs text-[#9ca3af]">Included Specialties</label>
              <div className="flex flex-wrap gap-1.5">
                {svcFormOptions.map((opt) => {
                  const active = svcSpecialties.includes(opt);
                  return (
                    <button
                      key={opt}
                      type="button"
                      onClick={() =>
                        setSvcSpecialties((prev) =>
                          active ? prev.filter((x) => x !== opt) : [...prev, opt].slice(0, 16),
                        )
                      }
                      className={`px-2 py-1 rounded text-[11px] border ${
                        active
                          ? 'bg-[#d4af37] text-[#07080b] border-[#d4af37] font-semibold'
                          : 'bg-[#07080b] text-[#cbd5e1] border-white/10'
                      }`}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block text-xs text-[#9ca3af] mb-1">Service Description</label>
              <textarea
                rows={3}
                required
                minLength={4}
                value={svcDescription}
                onChange={(e) => setSvcDescription(e.target.value)}
                placeholder="Explain prep work, materials, show finish warranties, and bespoke installation details..."
                className="w-full px-3 py-2 rounded-lg bg-[#07080b] border border-white/15 text-sm text-white"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-[#9ca3af] mb-1">Estimated Completion Time</label>
                <input
                  type="text"
                  required
                  value={svcEstTime}
                  onChange={(e) => setSvcEstTime(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#07080b] border border-white/15 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-[#9ca3af] mb-1">Shop Location</label>
                <input
                  type="text"
                  required
                  value={svcLocation}
                  onChange={(e) => setSvcLocation(e.target.value)}
                  placeholder="Los Angeles, CA"
                  className="w-full px-3 py-2 rounded-lg bg-[#07080b] border border-white/15 text-sm text-white"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs text-[#9ca3af] mb-1">Customization Options Summary</label>
              <input
                type="text"
                value={svcOptions}
                onChange={(e) => setSvcOptions(e.target.value)}
                placeholder="Pearl flakes, satin clearcoat, LED trunk wiring, custom wood trim..."
                className="w-full px-3 py-2 rounded-lg bg-[#07080b] border border-white/15 text-sm text-white"
              />
            </div>

            <div className="flex flex-wrap gap-2">
              <label className="px-3 py-2 rounded-lg bg-[#161922] border border-white/15 text-xs text-white cursor-pointer inline-flex items-center gap-1.5">
                <Upload className="w-3.5 h-3.5" />
                {svcUploading ? 'Uploading...' : `Upload Photos (${svcImages.length}/6)`}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => void handleUploadServiceMedia(e.target.files?.[0], 'image')}
                />
              </label>
              <label className="px-3 py-2 rounded-lg bg-[#161922] border border-white/15 text-xs text-white cursor-pointer inline-flex items-center gap-1.5">
                <Film className="w-3.5 h-3.5" />
                {svcVideoUrl ? 'Video Attached' : 'Upload Build Video'}
                <input
                  type="file"
                  accept="video/mp4,video/webm,video/quicktime"
                  className="hidden"
                  onChange={(e) => void handleUploadServiceMedia(e.target.files?.[0], 'video')}
                />
              </label>
            </div>

            {svcCategory === 'Trunk Customization' && (
              <label className="flex items-center gap-2 text-xs text-amber-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={svcAlcoholCompliance}
                  onChange={(e) => setSvcAlcoholCompliance(e.target.checked)}
                  className="accent-[#d4af37]"
                />
                Require stationary/show-only legal compliance notice on quote requests
              </label>
            )}

            <button
              type="submit"
              disabled={svcSaving || svcUploading}
              className="w-full py-2.5 rounded-lg bg-[#d4af37] text-[#07080b] text-sm font-bold"
            >
              {svcSaving
                ? 'Saving VIP Service...'
                : svcEditingId
                  ? 'Save VIP Service Changes'
                  : 'Publish VIP Service Listing'}
            </button>
          </form>
        </div>
      )}

      {/* Create / Edit Project Showcase Modal (Admins Only) */}
      {isOwner && showcaseModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <form
            onSubmit={(e) => void handleCreateShowcase(e)}
            className="w-full max-w-lg bg-[#12141a] border border-[#d4af37]/40 rounded-2xl p-6 space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-white">
                {shEditingId ? 'Edit VIP Build Showcase' : 'Post Custom Build Showcase'}
              </h3>
              <button
                type="button"
                onClick={() => setShowcaseModalOpen(false)}
                className="p-1 text-[#9ca3af] hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-[#9ca3af] mb-1">Project Title</label>
                <input
                  type="text"
                  required
                  minLength={2}
                  value={shTitle}
                  onChange={(e) => setShTitle(e.target.value)}
                  placeholder="Emerald Chameleon VIP Build"
                  className="w-full px-3 py-2 rounded-lg bg-[#07080b] border border-white/15 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-[#9ca3af] mb-1">Vehicle Model</label>
                <input
                  type="text"
                  required
                  minLength={2}
                  value={shVehicle}
                  onChange={(e) => setShVehicle(e.target.value)}
                  placeholder="2022 Infiniti Q50 Red Sport"
                  className="w-full px-3 py-2 rounded-lg bg-[#07080b] border border-white/15 text-sm text-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-[#9ca3af] mb-1">Showcase Category</label>
                <select
                  value={shCategory}
                  onChange={(e) => setShCategory(e.target.value as VipShowcaseCategory)}
                  className="w-full px-3 py-2 rounded-lg bg-[#07080b] border border-white/15 text-sm text-white"
                >
                  {VIP_SHOWCASE_FILTERS.map((f) => (
                    <option key={f} value={f}>
                      {f}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-[#9ca3af] mb-1">VIP Service Pillar</label>
                <select
                  value={shPillar}
                  onChange={(e) => setShPillar(e.target.value as VipCategory)}
                  className="w-full px-3 py-2 rounded-lg bg-[#07080b] border border-white/15 text-sm text-white"
                >
                  {VIP_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs text-[#9ca3af] mb-1">Build Specifications &amp; Story</label>
              <textarea
                rows={3}
                required
                minLength={4}
                value={shSpecs}
                onChange={(e) => setShSpecs(e.target.value)}
                placeholder="Describe paint formula, air ride setup, custom trunk cabinetry, or starlight upholstery..."
                className="w-full px-3 py-2 rounded-lg bg-[#07080b] border border-white/15 text-sm text-white"
              />
            </div>

            <div className="flex flex-wrap gap-2">
              <label className="px-3 py-2 rounded-lg bg-[#161922] border border-white/15 text-xs text-white cursor-pointer inline-flex items-center gap-1.5">
                <Upload className="w-3.5 h-3.5" />
                {shBeforeUrl ? 'Before Photo Ready' : 'Upload Before Photo (optional)'}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => void handleUploadShowcaseMedia(e.target.files?.[0], 'before')}
                />
              </label>
              <label className="px-3 py-2 rounded-lg bg-[#161922] border border-[#d4af37]/40 text-xs text-[#f3d478] cursor-pointer inline-flex items-center gap-1.5">
                <Upload className="w-3.5 h-3.5" />
                {shAfterUrl ? 'After Photo Ready' : 'Upload Finished Photo *'}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => void handleUploadShowcaseMedia(e.target.files?.[0], 'after')}
                />
              </label>
              <label className="px-3 py-2 rounded-lg bg-[#161922] border border-white/15 text-xs text-white cursor-pointer inline-flex items-center gap-1.5">
                <Film className="w-3.5 h-3.5" />
                {shVideoUrl ? 'Video Ready' : 'Upload Video'}
                <input
                  type="file"
                  accept="video/mp4,video/webm,video/quicktime"
                  className="hidden"
                  onChange={(e) => void handleUploadShowcaseMedia(e.target.files?.[0], 'video')}
                />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
              <label className="flex items-center gap-2 text-xs text-white cursor-pointer">
                <input
                  type="checkbox"
                  checked={shIsAwardWinner}
                  onChange={(e) => setShIsAwardWinner(e.target.checked)}
                  className="accent-[#d4af37]"
                />
                Award-Winning Show Car
              </label>
              {shIsAwardWinner && (
                <input
                  type="text"
                  value={shAwardTitle}
                  onChange={(e) => setShAwardTitle(e.target.value)}
                  placeholder="Best Paint — SEMA / Showoff"
                  className="px-3 py-1.5 rounded-lg bg-[#07080b] border border-white/15 text-xs text-white"
                />
              )}
            </div>

            <button
              type="submit"
              disabled={shSaving || shUploading}
              className="w-full py-2.5 rounded-lg bg-[#d4af37] text-[#07080b] text-sm font-bold"
            >
              {shSaving
                ? 'Saving Build...'
                : shEditingId
                  ? 'Save Showcase Changes'
                  : 'Publish to VIP Showcase'}
            </button>
          </form>
        </div>
      )}

      <ReceiptModal receipt={activeReceipt} onClose={() => setActiveReceipt(null)} />
    </div>
  );
}

function vipFilterMatches(
  showcases: VipProjectShowcase[],
  filter: VipShowcaseCategory,
): VipProjectShowcase[] {
  if (filter === 'Most popular builds') {
    return [...showcases].sort((a, b) => b.likesCount - a.likesCount);
  }
  if (filter === 'Award-winning show cars') {
    return showcases.filter(
      (s) => s.isAwardWinner || s.showcaseCategory === 'Award-winning show cars',
    );
  }
  return showcases.filter((s) => s.showcaseCategory === filter);
}
