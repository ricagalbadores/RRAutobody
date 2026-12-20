import { useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import type { User } from 'firebase/auth';
import {
  Calendar,
  Camera,
  CheckCircle2,
  Lock,
  MapPin,
  MessageSquare,
  Receipt,
  ShieldCheck,
  Sparkles,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { ReceiptModal, type ReceiptModalData } from './ReceiptModal';
import {
  createDirectoryBooking,
  DIRECTORY_IMAGE_ASSETS,
  isSafeMediaUrl,
  saveMyServiceDirectoryProfile,
  updateDirectoryBookingStatus,
  uploadMediaFile,
} from '../lib/platformFirebase';
import {
  SERVICE_MODEL_CATEGORIES,
  SERVICE_PHOTOGRAPHER_CATEGORIES,
  type DirectoryBookingRequest,
  type PublicProfile,
  type ServiceCatalogRates,
  type ServiceDirectoryProfile,
} from '../types/platform';

interface ServicesDirectoryViewProps {
  user: User | null;
  myProfile: PublicProfile | null;
  profiles: PublicProfile[];
  serviceProfiles: ServiceDirectoryProfile[];
  serviceRates: ServiceCatalogRates;
  clientBookings: DirectoryBookingRequest[];
  providerBookings: DirectoryBookingRequest[];
  onRefreshDirectory: () => Promise<void>;
  onOpenProfile: (uid: string) => void;
  onStartChat: (uid: string, name: string) => void;
  onOpenReport: (targetType: 'service_profile', targetId: string, label: string) => void;
  onRequireAuth: () => void;
}

export function ServicesDirectoryView({
  user,
  myProfile,
  profiles,
  serviceProfiles,
  serviceRates,
  clientBookings,
  providerBookings,
  onRefreshDirectory,
  onOpenProfile,
  onStartChat,
  onOpenReport,
  onRequireAuth,
}: ServicesDirectoryViewProps) {
  const [roleFilter, setRoleFilter] = useState<'all' | 'model' | 'photographer'>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [locationQuery, setLocationQuery] = useState('');

  const [selectedTalent, setSelectedTalent] = useState<ServiceDirectoryProfile | null>(null);
  const [bookingTarget, setBookingTarget] = useState<ServiceDirectoryProfile | null>(null);
  const [showProfileEditor, setShowProfileEditor] = useState(false);
  const [showBookingsDrawer, setShowBookingsDrawer] = useState(false);

  // Talent Profile Editor (STRICTLY NO PRICE INPUT — Owner controlled only)
  const myDirProfile = serviceProfiles.find((s) => s.uid === myProfile?.uid) || null;
  const [roleType, setRoleType] = useState<'model' | 'photographer'>(myDirProfile?.roleType || 'model');
  const [selectedCategories, setSelectedCategories] = useState<string[]>(
    myDirProfile?.categories || [SERVICE_MODEL_CATEGORIES[0]],
  );
  const [bio, setBio] = useState(myDirProfile?.bio || myProfile?.bio || '');
  const [experience, setExperience] = useState(myDirProfile?.experience || '');
  const [location, setLocation] = useState(
    myDirProfile?.location || myProfile?.location || myProfile?.businessLocation || '',
  );
  const [availability, setAvailability] = useState<'available' | 'limited' | 'booked'>(
    myDirProfile?.availability || 'available',
  );
  const [portfolioUrls, setPortfolioUrls] = useState<string[]>(myDirProfile?.portfolioUrls || []);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);

  // Booking Request state (price read directly from owner-approved profile)
  const [bookingCategory, setBookingCategory] = useState('');
  const [bookingHours, setBookingHours] = useState(1);
  const [bookingDate, setBookingDate] = useState('');
  const [bookingLocation, setBookingLocation] = useState('');
  const [bookingNotes, setBookingNotes] = useState('');
  const [submittingBooking, setSubmittingBooking] = useState(false);
  const [activeReceipt, setActiveReceipt] = useState<ReceiptModalData | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const publicProfileMap = useMemo(() => new Map(profiles.map((p) => [p.uid, p])), [profiles]);

  const categoryOptions =
    roleFilter === 'model'
      ? SERVICE_MODEL_CATEGORIES
      : roleFilter === 'photographer'
        ? SERVICE_PHOTOGRAPHER_CATEGORIES
        : [...SERVICE_MODEL_CATEGORIES, ...SERVICE_PHOTOGRAPHER_CATEGORIES];

  const filteredProfiles = serviceProfiles.filter((sp) => {
    if (roleFilter !== 'all' && sp.roleType !== roleFilter) return false;
    if (categoryFilter !== 'All' && !sp.categories.includes(categoryFilter)) return false;
    if (
      locationQuery.trim() &&
      !sp.location.toLowerCase().includes(locationQuery.trim().toLowerCase()) &&
      !sp.displayName.toLowerCase().includes(locationQuery.trim().toLowerCase())
    ) {
      return false;
    }
    return true;
  });

  const openMyTalentEditor = () => {
    if (!myProfile) {
      onRequireAuth();
      return;
    }
    setRoleType(myDirProfile?.roleType || 'model');
    setSelectedCategories(myDirProfile?.categories || [SERVICE_MODEL_CATEGORIES[0]]);
    setBio(myDirProfile?.bio || myProfile.bio || '');
    setExperience(myDirProfile?.experience || '');
    setLocation(myDirProfile?.location || myProfile.location || myProfile.businessLocation || '');
    setAvailability(myDirProfile?.availability || 'available');
    setPortfolioUrls(myDirProfile?.portfolioUrls || []);
    setShowProfileEditor(true);
  };

  const handleUploadPortfolioPhotos = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (!files.length || !user) return;
    setUploadingPhoto(true);
    try {
      const next = [...portfolioUrls];
      for (const file of files.slice(0, 10 - next.length)) {
        const up = await uploadMediaFile(file, user);
        if (up.mediaType === 'image') next.push(up.url);
      }
      setPortfolioUrls(next);
    } catch (err) {
      setToastMsg(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploadingPhoto(false);
      e.target.value = '';
    }
  };

  const handleSaveTalentProfile = async (e: FormEvent) => {
    e.preventDefault();
    if (!myProfile) {
      onRequireAuth();
      return;
    }
    setSavingProfile(true);
    try {
      await saveMyServiceDirectoryProfile({
        profile: myProfile,
        existing: myDirProfile,
        roleType,
        categories: selectedCategories,
        bio,
        experience,
        location,
        portfolioUrls,
        availability,
      });
      setShowProfileEditor(false);
      setToastMsg(
        myDirProfile?.pricingApproved
          ? 'Your profile & portfolio updated. Official rate stays managed by platform owners.'
          : 'Profile published! Platform Owners will review and assign your official booking rate.',
      );
      await onRefreshDirectory();
    } catch (err) {
      setToastMsg(err instanceof Error ? err.message : 'Unable to save directory profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  const bookingToReceipt = (b: DirectoryBookingRequest): ReceiptModalData => ({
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
    platformFee: b.platformFee || Number(((b.agreedPriceUsd * 10) / 100).toFixed(2)),
    netAmount: b.providerEarnings || Number((b.agreedPriceUsd * 0.9).toFixed(2)),
    notes: `${b.eventDate} · ${b.location}${b.notes ? ` · ${b.notes}` : ''}`,
  });

  const handleSubmitBooking = async (e: FormEvent) => {
    e.preventDefault();
    if (!user || !myProfile || !bookingTarget) {
      onRequireAuth();
      return;
    }
    setSubmittingBooking(true);
    try {
      const result = await createDirectoryBooking({
        provider: bookingTarget,
        client: myProfile,
        clientUser: user,
        category: bookingCategory || bookingTarget.categories[0] || bookingTarget.roleType,
        eventDate: bookingDate,
        location: bookingLocation,
        notes: bookingNotes,
        hours: bookingHours,
      });
      setBookingTarget(null);
      setBookingHours(1);
      setBookingDate('');
      setBookingLocation('');
      setBookingNotes('');
      setActiveReceipt(bookingToReceipt(result.booking));
      setToastMsg(
        `Square booking confirmed for ${result.booking.providerName} · Receipt ${result.booking.receiptNumber}.`,
      );
      await onRefreshDirectory();
    } catch (err) {
      setToastMsg(err instanceof Error ? err.message : 'Unable to submit booking.');
    } finally {
      setSubmittingBooking(false);
    }
  };

  return (
    <div className="space-y-5">
      {toastMsg && (
        <div className="p-3 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-xs text-emerald-200 flex items-center justify-between">
          <span>{toastMsg}</span>
          <button type="button" onClick={() => setToastMsg(null)}>
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Hero Header */}
      <div className="relative rounded-2xl overflow-hidden border border-white/10 bg-[#12141a]">
        <img
          src={DIRECTORY_IMAGE_ASSETS.photoStudio}
          alt="Automotive Models and Photography Directory"
          referrerPolicy="no-referrer"
          className="w-full h-44 sm:h-52 object-cover opacity-50"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#0a0b0e] via-[#0a0b0e]/85 to-transparent p-5 sm:p-6 flex flex-col justify-between">
          <div className="space-y-1.5 max-w-2xl">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider text-[#d4af37]">
              <ShieldCheck className="w-3.5 h-3.5" /> Official Owner-Priced Talent Directory
            </span>
            <h2 className="text-xl sm:text-2xl font-bold text-white">
              Models &amp; Automotive Photographers
            </h2>
            <p className="text-xs sm:text-sm text-[#d1d5db]">
              Book verified car show models, brand ambassadors, and commercial automotive photographers. All official booking rates are strictly verified and centrally controlled by platform ownership.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 pt-2">
            <button
              type="button"
              onClick={openMyTalentEditor}
              className="px-4 py-2 rounded-lg bg-[#dc2626] hover:bg-[#b91c1c] text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
            >
              <UserPlus className="w-4 h-4" />
              {myDirProfile ? 'Edit My Talent Profile' : 'Join as Model / Photographer'}
            </button>
            {myProfile && (
              <button
                type="button"
                onClick={() => setShowBookingsDrawer(true)}
                className="px-4 py-2 rounded-lg bg-[#1a1d24] hover:bg-[#242834] border border-white/15 text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
              >
                <Calendar className="w-4 h-4 text-[#d4af37]" />
                My Bookings ({clientBookings.length + providerBookings.length})
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Official Category Rate Card (Read-Only from Owners) */}
      <div className="bg-[#12141a] border border-white/10 rounded-xl p-4 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-bold text-white flex items-center gap-1.5">
            <Lock className="w-3.5 h-3.5 text-[#d4af37]" />
            Official Platform Service Rates ({serviceRates.priceUnitLabel}) · Square Checkout &amp; 10% Admin Fee
          </p>
          <span className="text-[11px] font-mono text-[#9ca3af]">
            Models: ${serviceRates.defaultModelRateUsd}/hr (10% = ${(serviceRates.defaultModelRateUsd * 0.1).toFixed(0)}/hr Admin) · Photographers ${serviceRates.defaultPhotographerRateUsd}
          </span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
          {Object.entries({
            ...serviceRates.modelRates,
            ...serviceRates.photographerRates,
          })
            .slice(0, 8)
            .map(([cat, price]) => (
              <div
                key={cat}
                className="p-2 rounded-lg bg-[#0a0b0e] border border-white/10 flex items-center justify-between gap-2"
              >
                <span className="text-[#d1d5db] truncate">{cat}</span>
                <span className="font-mono font-bold text-[#d4af37] tabular-nums shrink-0">${price}</span>
              </div>
            ))}
        </div>
      </div>

      {/* Role & Category Filters */}
      <div className="bg-[#12141a] border border-white/10 rounded-xl p-3 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            {(
              [
                ['all', 'All Talent'],
                ['model', 'Models'],
                ['photographer', 'Photographers'],
              ] as const
            ).map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                onClick={() => {
                  setRoleFilter(k);
                  setCategoryFilter('All');
                }}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap ${
                  roleFilter === k ? 'bg-[#dc2626] text-white' : 'bg-[#1a1d24] text-[#9ca3af] hover:text-white'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>

          <input
            type="text"
            value={locationQuery}
            onChange={(e) => setLocationQuery(e.target.value)}
            placeholder="Filter by city or name..."
            className="px-3 py-1.5 rounded-lg bg-[#0a0b0e] border border-white/15 text-xs text-white focus:outline-none focus:border-[#dc2626]"
          />
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {['All', ...categoryOptions].map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCategoryFilter(c)}
              className={`shrink-0 px-2.5 py-1 rounded text-[11px] font-medium ${
                categoryFilter === c
                  ? 'bg-[#d4af37] text-black font-bold'
                  : 'bg-[#0a0b0e] border border-white/10 text-[#9ca3af] hover:text-white'
              }`}
            >
              {c}
            </button>
          ))}
        </div>
      </div>

      {/* Talent Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filteredProfiles.map((sp) => {
          const pubProf = publicProfileMap.get(sp.uid);
          const coverPhoto = sp.portfolioUrls[0] || DIRECTORY_IMAGE_ASSETS.photoStudio;
          return (
            <div
              key={sp.uid}
              className="bg-[#12141a] border border-white/10 rounded-xl overflow-hidden flex flex-col justify-between"
            >
              <div>
                <button
                  type="button"
                  onClick={() => setSelectedTalent(sp)}
                  className="w-full h-44 bg-black relative block text-left"
                >
                  <img
                    src={coverPhoto}
                    alt={sp.displayName}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover hover:opacity-90 transition-opacity"
                  />
                  <span className="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded bg-black/80 border border-white/15 text-[11px] font-mono text-white uppercase">
                    {sp.roleType}
                  </span>
                  {sp.isFeatured && (
                    <span className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded bg-[#d4af37] text-black text-[11px] font-bold flex items-center gap-1">
                      <Sparkles className="w-3 h-3" /> Featured
                    </span>
                  )}
                </button>

                <div className="p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-11 h-11 rounded-full bg-[#1a1d24] overflow-hidden shrink-0 flex items-center justify-center text-xs font-bold text-white">
                        {sp.avatarUrl && isSafeMediaUrl(sp.avatarUrl) ? (
                          <img
                            src={sp.avatarUrl}
                            alt={sp.displayName}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          sp.displayName.slice(0, 2).toUpperCase()
                        )}
                      </div>
                      <div className="min-w-0">
                        <button
                          type="button"
                          onClick={() => setSelectedTalent(sp)}
                          className="text-sm font-bold text-white hover:underline flex items-center gap-1 truncate"
                        >
                          {sp.displayName}
                          {pubProf?.verifiedBadge && <CheckCircle2 className="w-3.5 h-3.5 text-[#3b82f6] shrink-0" />}
                        </button>
                        <p className="text-xs font-mono text-[#9ca3af] truncate">
                          @{sp.username} · {pubProf?.followersCount ?? 0} followers
                        </p>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      {sp.pricingApproved && sp.approvedPriceUsd > 0 ? (
                        <>
                          <p className="text-base font-bold text-[#d4af37] tabular-nums">
                            ${sp.approvedPriceUsd.toFixed(0)}
                          </p>
                          <p className="text-[10px] font-mono text-[#9ca3af]">{sp.priceUnit}</p>
                        </>
                      ) : (
                        <span className="text-[11px] font-mono text-amber-300">Rate Pending Owner Review</span>
                      )}
                    </div>
                  </div>

                  {sp.bio && <p className="text-xs text-[#d1d5db] line-clamp-2">{sp.bio}</p>}

                  <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#9ca3af]">
                    {sp.location && (
                      <span className="flex items-center gap-1">
                        <MapPin className="w-3 h-3 text-[#dc2626]" />
                        {sp.location}
                      </span>
                    )}
                    <span className="capitalize font-mono">
                      Status: <strong className="text-white">{sp.availability}</strong>
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {sp.categories.slice(0, 3).map((cat) => (
                      <span
                        key={cat}
                        className="px-2 py-0.5 rounded bg-[#0a0b0e] border border-white/10 text-[11px] text-[#d1d5db]"
                      >
                        {cat}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              <div className="px-4 py-3 border-t border-white/10 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedTalent(sp)}
                  className="px-3 py-2 rounded-lg bg-[#1a1d24] hover:bg-[#242834] text-xs font-medium text-white whitespace-nowrap"
                >
                  Portfolio
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!myProfile) {
                      onRequireAuth();
                      return;
                    }
                    onStartChat(sp.uid, sp.displayName);
                  }}
                  className="px-3 py-2 rounded-lg bg-[#1a1d24] hover:bg-[#242834] text-xs font-medium text-white flex items-center gap-1 whitespace-nowrap"
                >
                  <MessageSquare className="w-3.5 h-3.5" /> Message
                </button>
                {sp.pricingApproved && sp.approvedPriceUsd > 0 && sp.uid !== myProfile?.uid && (
                  <button
                    type="button"
                    onClick={() => {
                      if (!myProfile) {
                        onRequireAuth();
                        return;
                      }
                      setBookingTarget(sp);
                      setBookingCategory(sp.categories[0] || '');
                    }}
                    className="flex-1 py-2 rounded-lg bg-[#dc2626] hover:bg-[#b91c1c] text-white text-xs font-semibold whitespace-nowrap"
                  >
                    Request Booking (${sp.approvedPriceUsd.toFixed(0)})
                  </button>
                )}
              </div>
            </div>
          );
        })}

        {filteredProfiles.length === 0 && (
          <div className="col-span-full bg-[#12141a] border border-white/10 rounded-xl p-10 text-center space-y-2">
            <Users className="w-8 h-8 mx-auto text-[#6b7280]" />
            <p className="text-sm font-semibold text-white">No Models or Photographers match your filters</p>
            <p className="text-xs text-[#9ca3af]">
              Automotive models, promotional talent, and photographers can register their portfolio using the button above.
            </p>
          </div>
        )}
      </div>

      {/* Full Talent Portfolio Detail Modal */}
      {selectedTalent && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4 overflow-y-auto">
          <div className="w-full max-w-2xl bg-[#12141a] border border-white/15 rounded-xl p-6 space-y-4 my-8">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-lg font-bold text-white">{selectedTalent.displayName}</h3>
                <p className="text-xs font-mono text-[#9ca3af]">
                  @{selectedTalent.username} · {selectedTalent.roleType.toUpperCase()} · {selectedTalent.location || 'Worldwide'}
                </p>
              </div>
              <button type="button" onClick={() => setSelectedTalent(null)} className="text-[#9ca3af] hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-3 rounded-lg bg-[#0a0b0e] border border-white/10 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs text-[#9ca3af]">Owner-Verified Booking Rate</p>
                <p className="text-lg font-bold text-[#d4af37] tabular-nums">
                  {selectedTalent.pricingApproved && selectedTalent.approvedPriceUsd > 0
                    ? `$${selectedTalent.approvedPriceUsd.toFixed(2)} ${selectedTalent.priceUnit}`
                    : 'Pending Official Owner Rate Assignment'}
                </p>
                {selectedTalent.ownerPricingNote && (
                  <p className="text-[11px] text-[#9ca3af]">{selectedTalent.ownerPricingNote}</p>
                )}
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const uid = selectedTalent.uid;
                    setSelectedTalent(null);
                    onOpenProfile(uid);
                  }}
                  className="px-3 py-2 rounded-lg bg-[#1a1d24] text-xs font-semibold text-white"
                >
                  Open Social Profile
                </button>
                <button
                  type="button"
                  onClick={() => onOpenReport('service_profile', selectedTalent.uid, selectedTalent.displayName)}
                  className="px-3 py-2 rounded-lg bg-[#1a1d24] text-xs text-[#9ca3af] hover:text-amber-300"
                >
                  Report
                </button>
              </div>
            </div>

            {selectedTalent.bio && <p className="text-sm text-[#e5e7eb]">{selectedTalent.bio}</p>}
            {selectedTalent.experience && (
              <div className="text-xs text-[#d1d5db]">
                <strong className="text-white block mb-0.5">Experience &amp; Credits:</strong>
                {selectedTalent.experience}
              </div>
            )}

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {selectedTalent.portfolioUrls.map((url, idx) =>
                isSafeMediaUrl(url) ? (
                  <img
                    key={`${url}-${idx}`}
                    src={url}
                    alt={`${selectedTalent.displayName} portfolio ${idx + 1}`}
                    referrerPolicy="no-referrer"
                    className="w-full h-36 object-cover rounded-lg bg-black"
                  />
                ) : null,
              )}
            </div>

            {selectedTalent.pricingApproved &&
              selectedTalent.approvedPriceUsd > 0 &&
              selectedTalent.uid !== myProfile?.uid && (
                <button
                  type="button"
                  onClick={() => {
                    if (!myProfile) {
                      onRequireAuth();
                      return;
                    }
                    const target = selectedTalent;
                    setSelectedTalent(null);
                    setBookingTarget(target);
                    setBookingCategory(target.categories[0] || '');
                  }}
                  className="w-full py-2.5 rounded-lg bg-[#dc2626] hover:bg-[#b91c1c] text-white text-sm font-semibold"
                >
                  Book at Official Rate (${selectedTalent.approvedPriceUsd.toFixed(0)})
                </button>
              )}
          </div>
        </div>
      )}

      {/* Talent Profile Editor (ZERO PRICE EDITING CONTROLS) */}
      {showProfileEditor && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4 overflow-y-auto">
          <form
            onSubmit={(e) => void handleSaveTalentProfile(e)}
            className="w-full max-w-lg bg-[#12141a] border border-white/15 rounded-xl p-6 space-y-4 my-8"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-white">Model &amp; Photographer Profile</h3>
              <button type="button" onClick={() => setShowProfileEditor(false)} className="text-[#9ca3af] hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200 flex items-start gap-2">
              <Lock className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                Pricing Notice: Models and Photographers do not set custom pricing. Official booking rates are assigned strictly by Platform Owners after review.
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  ['model', 'Model'],
                  ['photographer', 'Photographer'],
                ] as const
              ).map(([r, lbl]) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => {
                    setRoleType(r);
                    setSelectedCategories(
                      r === 'model' ? [SERVICE_MODEL_CATEGORIES[0]] : [SERVICE_PHOTOGRAPHER_CATEGORIES[0]],
                    );
                  }}
                  className={`py-2 rounded-lg text-xs font-semibold border ${
                    roleType === r
                      ? 'bg-[#dc2626] border-[#dc2626] text-white'
                      : 'bg-[#0a0b0e] border-white/10 text-[#9ca3af]'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>

            <div>
              <label className="block text-xs text-[#9ca3af] mb-1.5">Select Specialties</label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-40 overflow-y-auto p-2 rounded-lg bg-[#0a0b0e] border border-white/10">
                {(roleType === 'model' ? SERVICE_MODEL_CATEGORIES : SERVICE_PHOTOGRAPHER_CATEGORIES).map((cat) => {
                  const active = selectedCategories.includes(cat);
                  return (
                    <label key={cat} className="flex items-center gap-2 text-xs text-white cursor-pointer">
                      <input
                        type="checkbox"
                        checked={active}
                        onChange={() =>
                          setSelectedCategories((prev) =>
                            active ? prev.filter((x) => x !== cat) : [...prev, cat],
                          )
                        }
                        className="accent-[#dc2626]"
                      />
                      {cat}
                    </label>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-[#9ca3af] mb-1">City / Region</label>
                <input
                  type="text"
                  required
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-[#9ca3af] mb-1">Availability</label>
                <select
                  value={availability}
                  onChange={(e) => setAvailability(e.target.value as 'available' | 'limited' | 'booked')}
                  className="w-full px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-sm text-white"
                >
                  <option value="available">Available</option>
                  <option value="limited">Limited Dates</option>
                  <option value="booked">Fully Booked</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs text-[#9ca3af] mb-1">Bio</label>
              <textarea
                rows={2}
                required
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-sm text-white"
              />
            </div>

            <div>
              <label className="block text-xs text-[#9ca3af] mb-1">Experience, Shows &amp; Credits</label>
              <textarea
                rows={2}
                value={experience}
                onChange={(e) => setExperience(e.target.value)}
                placeholder="SEMA 2025 booth model, Super Street feature shoots..."
                className="w-full px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-sm text-white"
              />
            </div>

            <div>
              <label className="p-3 rounded-lg bg-[#0a0b0e] border border-dashed border-white/20 text-xs text-white cursor-pointer flex items-center justify-center gap-2 hover:border-[#dc2626]">
                <Camera className="w-4 h-4 text-[#dc2626]" />
                {uploadingPhoto ? 'Uploading...' : `Upload Portfolio Photos (${portfolioUrls.length}/10)`}
                <input
                  type="file"
                  multiple
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => void handleUploadPortfolioPhotos(e)}
                  className="hidden"
                />
              </label>
            </div>

            <button
              type="submit"
              disabled={savingProfile || uploadingPhoto}
              className="w-full py-2.5 rounded-lg bg-[#dc2626] hover:bg-[#b91c1c] text-white text-sm font-semibold disabled:opacity-50"
            >
              {savingProfile ? 'Saving...' : 'Save Talent Profile'}
            </button>
          </form>
        </div>
      )}

      {/* Owner-Locked Rate Booking Request Modal */}
      {bookingTarget && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <form
            onSubmit={(e) => void handleSubmitBooking(e)}
            className="w-full max-w-md bg-[#12141a] border border-white/15 rounded-xl p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-white">Request Booking · {bookingTarget.displayName}</h3>
              <button type="button" onClick={() => setBookingTarget(null)} className="text-[#9ca3af] hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-3 rounded-lg bg-[#0a0b0e] border border-white/10 space-y-1.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-[#9ca3af]">Official Rate ({bookingTarget.priceUnit || 'per hour'})</span>
                <span className="text-base font-bold text-[#d4af37] tabular-nums">
                  ${bookingTarget.approvedPriceUsd.toFixed(2)}/hr
                </span>
              </div>
              {(() => {
                const gross = Number((bookingTarget.approvedPriceUsd * bookingHours).toFixed(2));
                const fee = Number((gross * 0.1).toFixed(2));
                const net = Number((gross - fee).toFixed(2));
                return (
                  <>
                    <div className="flex items-center justify-between text-[#d1d5db] tabular-nums">
                      <span>Subtotal ({bookingHours} hr{bookingHours > 1 ? 's' : ''})</span>
                      <span>${gross.toFixed(2)}</span>
                    </div>
                    <div className="flex items-center justify-between text-[#93c5fd] tabular-nums">
                      <span>App Developer / Admin Fee (10%)</span>
                      <span>${fee.toFixed(2)}</span>
                    </div>
                    <div className="flex items-center justify-between text-emerald-300 font-semibold border-t border-white/10 pt-1 tabular-nums">
                      <span>Provider Net Payout (90%)</span>
                      <span>${net.toFixed(2)}</span>
                    </div>
                  </>
                );
              })()}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-[#9ca3af] mb-1">Service Category</label>
                <select
                  value={bookingCategory}
                  onChange={(e) => setBookingCategory(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-sm text-white"
                >
                  {bookingTarget.categories.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-[#9ca3af] mb-1">Hours (1–24)</label>
                <input
                  type="number"
                  min={1}
                  max={24}
                  required
                  value={bookingHours}
                  onChange={(e) => setBookingHours(Math.max(1, Math.min(24, Number(e.target.value) || 1)))}
                  className="w-full px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-sm text-white tabular-nums"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-[#9ca3af] mb-1">Event / Shoot Date</label>
                <input
                  type="date"
                  required
                  value={bookingDate}
                  onChange={(e) => setBookingDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-[#9ca3af] mb-1">Location</label>
                <input
                  type="text"
                  required
                  value={bookingLocation}
                  onChange={(e) => setBookingLocation(e.target.value)}
                  placeholder="Venue or City"
                  className="w-full px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-sm text-white"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs text-[#9ca3af] mb-1">Shoot / Event Details</label>
              <textarea
                rows={3}
                value={bookingNotes}
                onChange={(e) => setBookingNotes(e.target.value)}
                placeholder="Describe vehicle, call time, attire/brand requirements..."
                className="w-full px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-sm text-white"
              />
            </div>

            <button
              type="submit"
              disabled={submittingBooking}
              className="w-full py-2.5 rounded-lg bg-[#dc2626] hover:bg-[#b91c1c] text-white text-sm font-semibold disabled:opacity-50"
            >
              {submittingBooking
                ? 'Processing Square Checkout...'
                : `Pay $${(bookingTarget.approvedPriceUsd * bookingHours).toFixed(2)} via Square & Book`}
            </button>
          </form>
        </div>
      )}

      {/* Client & Provider Bookings Drawer */}
      {showBookingsDrawer && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4 overflow-y-auto">
          <div className="w-full max-w-xl bg-[#12141a] border border-white/15 rounded-xl p-6 space-y-4 my-8">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h3 className="text-base font-bold text-white">Service Bookings</h3>
              <button type="button" onClick={() => setShowBookingsDrawer(false)} className="text-[#9ca3af] hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 max-h-96 overflow-y-auto">
              {providerBookings.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs font-bold text-[#d4af37] uppercase">Requests For You</p>
                  {providerBookings.map((b) => (
                    <div key={b.id} className="p-3 rounded-lg bg-[#0a0b0e] border border-white/10 text-xs space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-white">
                          {b.clientName} · {b.category} ({b.hours || 1}h)
                        </span>
                        <span className="font-mono text-[#d4af37] font-bold">
                          ${b.agreedPriceUsd.toFixed(2)}
                        </span>
                      </div>
                      <p className="text-[#9ca3af]">
                        {b.eventDate} · {b.location} · Status: <strong className="text-white">{b.status}</strong> ·{' '}
                        Net: <strong className="text-emerald-400">${(b.providerEarnings || b.agreedPriceUsd * 0.9).toFixed(2)}</strong>
                      </p>
                      {b.notes && <p className="text-[#d1d5db]">{b.notes}</p>}
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setActiveReceipt(bookingToReceipt(b))}
                          className="px-2.5 py-1 rounded bg-[#1a1d24] hover:bg-[#242834] text-[#f3d478] font-semibold inline-flex items-center gap-1"
                        >
                          <Receipt className="w-3 h-3" /> View Receipt
                        </button>
                        {b.status === 'requested' && (
                          <>
                            <button
                              type="button"
                              onClick={() => void updateDirectoryBookingStatus(b.id, 'accepted').then(onRefreshDirectory)}
                              className="px-3 py-1 rounded bg-emerald-600 text-white font-semibold"
                            >
                              Accept
                            </button>
                            <button
                              type="button"
                              onClick={() => void updateDirectoryBookingStatus(b.id, 'declined').then(onRefreshDirectory)}
                              className="px-3 py-1 rounded bg-rose-600 text-white font-semibold"
                            >
                              Decline
                            </button>
                          </>
                        )}
                        {b.status === 'accepted' && (
                          <button
                            type="button"
                            onClick={() => void updateDirectoryBookingStatus(b.id, 'completed').then(onRefreshDirectory)}
                            className="px-3 py-1 rounded bg-[#3b82f6] text-white font-semibold"
                          >
                            Mark Completed
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="space-y-2">
                <p className="text-xs font-bold text-[#93c5fd] uppercase">Bookings You Requested</p>
                {clientBookings.length === 0 ? (
                  <p className="text-xs text-[#6b7280]">No outgoing booking requests yet.</p>
                ) : (
                  clientBookings.map((b) => (
                    <div key={b.id} className="p-3 rounded-lg bg-[#0a0b0e] border border-white/10 text-xs space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-white">
                          {b.providerName} · {b.category} ({b.hours || 1}h)
                        </span>
                        <span className="font-mono text-[#d4af37] font-bold">
                          ${b.agreedPriceUsd.toFixed(2)}
                        </span>
                      </div>
                      <p className="text-[#9ca3af]">
                        {b.eventDate} · {b.location} · Status: <strong className="text-white">{b.status}</strong> ·{' '}
                        Receipt: <span className="font-mono text-white">{b.receiptNumber || 'Ledger'}</span>
                      </p>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setActiveReceipt(bookingToReceipt(b))}
                          className="px-2.5 py-1 rounded bg-[#1a1d24] hover:bg-[#242834] text-[#f3d478] font-semibold inline-flex items-center gap-1"
                        >
                          <Receipt className="w-3 h-3" /> View Receipt
                        </button>
                        {b.status === 'requested' && (
                          <button
                            type="button"
                            onClick={() => void updateDirectoryBookingStatus(b.id, 'cancelled').then(onRefreshDirectory)}
                            className="px-2.5 py-1 rounded bg-[#1a1d24] text-rose-300"
                          >
                            Cancel Request
                          </button>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      <ReceiptModal receipt={activeReceipt} onClose={() => setActiveReceipt(null)} />
    </div>
  );
}
