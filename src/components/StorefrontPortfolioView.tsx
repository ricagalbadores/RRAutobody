import { useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import type { User } from 'firebase/auth';
import {
  Camera,
  ChevronDown,
  Edit3,
  FolderPlus,
  ImagePlus,
  Lock,
  Mail,
  MapPin,
  MessageSquare,
  Phone,
  Plus,
  ShieldCheck,
  Sparkles,
  Store,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import {
  DEFAULT_COVER_BANNER,
  deleteStorefrontItem,
  isSafeMediaUrl,
  saveMyStorefront,
  saveStorefrontItem,
  uploadMediaFile,
} from '../lib/platformFirebase';
import type {
  PublicProfile,
  StorefrontItem,
  UserStorefront,
} from '../types/platform';

interface StorefrontPortfolioViewProps {
  user: User | null;
  myProfile: PublicProfile | null;
  targetProfile: PublicProfile | null;
  isOwner: boolean;
  profiles?: PublicProfile[];
  storefronts: UserStorefront[];
  storefrontItems: StorefrontItem[];
  onRefreshStorefronts: () => Promise<void>;
  onStartChat: (uid: string, name: string) => void;
  onOpenProfile: (uid: string) => void;
  onOpenReport: (targetType: 'storefront', targetId: string, label: string) => void;
  onRequireAuth: () => void;
}

export function StorefrontPortfolioView({
  user,
  myProfile,
  targetProfile,
  isOwner,
  profiles = [],
  storefronts,
  storefrontItems,
  onRefreshStorefronts,
  onStartChat,
  onOpenProfile,
  onOpenReport,
  onRequireAuth,
}: StorefrontPortfolioViewProps) {
  const [adminSelectedUid, setAdminSelectedUid] = useState<string>('');
  const viewedUid =
    (isOwner && adminSelectedUid) ||
    targetProfile?.uid ||
    storefronts[0]?.uid ||
    myProfile?.uid ||
    '';
  const resolvedProfile =
    profiles.find((p) => p.uid === viewedUid) ||
    (targetProfile?.uid === viewedUid ? targetProfile : null) ||
    (myProfile?.uid === viewedUid ? myProfile : null);
  const activeStorefront = storefronts.find((s) => s.uid === viewedUid) || null;
  const canEditStorefront = Boolean(isOwner);

  const [showSetup, setShowSetup] = useState(false);
  const [showItemForm, setShowItemForm] = useState(false);
  const [editingItem, setEditingItem] = useState<StorefrontItem | null>(null);
  const [typeFilter, setTypeFilter] = useState<'all' | 'product' | 'service' | 'project'>('all');
  const [catFilter, setCatFilter] = useState<string>('All');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  // Storefront form state
  const [storefrontName, setStorefrontName] = useState(
    activeStorefront?.storefrontName || myProfile?.businessName || myProfile?.displayName || '',
  );
  const [logoUrl, setLogoUrl] = useState(activeStorefront?.logoUrl || myProfile?.avatarUrl || '');
  const [bannerUrl, setBannerUrl] = useState(
    activeStorefront?.bannerUrl || myProfile?.coverUrl || DEFAULT_COVER_BANNER,
  );
  const [description, setDescription] = useState(activeStorefront?.description || myProfile?.bio || '');
  const [contactEmail, setContactEmail] = useState(activeStorefront?.contactEmail || user?.email || '');
  const [contactPhone, setContactPhone] = useState(
    activeStorefront?.contactPhone || myProfile?.businessPhone || '',
  );
  const [location, setLocation] = useState(
    activeStorefront?.location || myProfile?.location || myProfile?.businessLocation || '',
  );
  const [categoriesRaw, setCategoriesRaw] = useState(
    (activeStorefront?.portfolioCategories || ['Builds', 'Photography', 'Custom Paint']).join(', '),
  );
  const [savingStorefront, setSavingStorefront] = useState(false);

  // Item / Project form state
  const [itemType, setItemType] = useState<StorefrontItem['itemType']>('project');
  const [itemTitle, setItemTitle] = useState('');
  const [itemDesc, setItemDesc] = useState('');
  const [itemCategory, setItemCategory] = useState('Portfolio Showcase');
  const [itemPrice, setItemPrice] = useState('0');
  const [itemImages, setItemImages] = useState<string[]>([]);
  const [beforeImg, setBeforeImg] = useState('');
  const [afterImg, setAfterImg] = useState('');
  const [uploadingMedia, setUploadingMedia] = useState(false);
  const [savingItem, setSavingItem] = useState(false);

  const itemsForStore = useMemo(
    () => storefrontItems.filter((item) => item.ownerId === viewedUid),
    [storefrontItems, viewedUid],
  );

  const distinctCategories = useMemo(() => {
    const cats = new Set<string>(['All']);
    activeStorefront?.portfolioCategories.forEach((c) => cats.add(c));
    itemsForStore.forEach((i) => {
      if (i.category) cats.add(i.category);
    });
    return Array.from(cats);
  }, [activeStorefront, itemsForStore]);

  const filteredItems = itemsForStore.filter((item) => {
    if (typeFilter !== 'all' && item.itemType !== typeFilter) return false;
    if (catFilter !== 'All' && item.category !== catFilter) return false;
    return true;
  });

  const openSetupDrawer = () => {
    if (!canEditStorefront) return;
    setStorefrontName(
      activeStorefront?.storefrontName ||
        resolvedProfile?.businessName ||
        `${resolvedProfile?.displayName || 'R&R AUTOBODY'} Storefront`,
    );
    setLogoUrl(activeStorefront?.logoUrl || resolvedProfile?.avatarUrl || '');
    setBannerUrl(activeStorefront?.bannerUrl || resolvedProfile?.coverUrl || DEFAULT_COVER_BANNER);
    setDescription(activeStorefront?.description || resolvedProfile?.bio || '');
    setContactEmail(activeStorefront?.contactEmail || user?.email || '');
    setContactPhone(activeStorefront?.contactPhone || resolvedProfile?.businessPhone || '');
    setLocation(
      activeStorefront?.location || resolvedProfile?.location || resolvedProfile?.businessLocation || '',
    );
    setCategoriesRaw(
      (activeStorefront?.portfolioCategories || ['Builds', 'Detailing', 'Photography']).join(', '),
    );
    setShowSetup(true);
  };

  const openAddOrEditItem = (item?: StorefrontItem) => {
    if (!canEditStorefront) return;
    if (item) {
      setEditingItem(item);
      setItemType(item.itemType);
      setItemTitle(item.title);
      setItemDesc(item.description);
      setItemCategory(item.category);
      setItemPrice(String(item.price));
      setItemImages(item.imageUrls);
      setBeforeImg(item.beforeImageUrl);
      setAfterImg(item.afterImageUrl);
    } else {
      setEditingItem(null);
      setItemType('project');
      setItemTitle('');
      setItemDesc('');
      setItemCategory(activeStorefront?.portfolioCategories[0] || 'Automotive Portfolio');
      setItemPrice('0');
      setItemImages([]);
      setBeforeImg('');
      setAfterImg('');
    }
    setShowItemForm(true);
  };

  const handleUploadStoreAsset = async (
    field: 'logo' | 'banner' | 'before' | 'after' | 'gallery',
    e: ChangeEvent<HTMLInputElement>,
  ) => {
    const files = Array.from(e.target.files || []);
    if (!files.length || !user) return;
    setUploadingMedia(true);
    try {
      if (field === 'gallery') {
        const next = [...itemImages];
        for (const file of files.slice(0, 10 - next.length)) {
          const uploaded = await uploadMediaFile(file, user);
          if (uploaded.mediaType === 'image') next.push(uploaded.url);
        }
        setItemImages(next);
      } else {
        const uploaded = await uploadMediaFile(files[0], user);
        if (field === 'logo') setLogoUrl(uploaded.url);
        if (field === 'banner') setBannerUrl(uploaded.url);
        if (field === 'before') setBeforeImg(uploaded.url);
        if (field === 'after') setAfterImg(uploaded.url);
      }
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploadingMedia(false);
      e.target.value = '';
    }
  };

  const handleSaveStorefront = async (e: FormEvent) => {
    e.preventDefault();
    if (!myProfile) {
      onRequireAuth();
      return;
    }
    if (!canEditStorefront) {
      setStatusMsg('Only Web Developer & Platform Admins can create or edit storefronts.');
      return;
    }
    const targetOwnerProfile = resolvedProfile || myProfile;
    setSavingStorefront(true);
    setStatusMsg(null);
    try {
      await saveMyStorefront({
        profile: targetOwnerProfile,
        existing: activeStorefront,
        storefrontName,
        logoUrl,
        bannerUrl,
        description,
        contactEmail,
        contactPhone,
        location,
        portfolioCategories: categoriesRaw
          .split(',')
          .map((c) => c.trim())
          .filter(Boolean),
      });
      setShowSetup(false);
      setStatusMsg('Storefront & portfolio saved and synced to Admin Records.');
      await onRefreshStorefronts();
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Unable to save storefront.');
    } finally {
      setSavingStorefront(false);
    }
  };

  const handleSaveItem = async (e: FormEvent) => {
    e.preventDefault();
    if (!myProfile) {
      onRequireAuth();
      return;
    }
    if (!canEditStorefront) {
      setStatusMsg('Only Web Developer & Platform Admins can edit storefront items.');
      return;
    }
    if (!activeStorefront) {
      setStatusMsg('Create the storefront profile first before adding items.');
      return;
    }
    const targetOwnerProfile = resolvedProfile || myProfile;
    setSavingItem(true);
    setStatusMsg(null);
    try {
      await saveStorefrontItem({
        id: editingItem?.id,
        owner: targetOwnerProfile,
        itemType,
        title: itemTitle,
        description: itemDesc,
        category: itemCategory,
        price: Number(itemPrice) || 0,
        imageUrls: itemImages,
        beforeImageUrl: beforeImg,
        afterImageUrl: afterImg,
        status: 'active',
      });
      setShowItemForm(false);
      setEditingItem(null);
      setStatusMsg(editingItem ? 'Listing updated.' : 'Added to storefront & copied to Admin Records.');
      await onRefreshStorefronts();
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Unable to save item.');
    } finally {
      setSavingItem(false);
    }
  };

  if (!viewedUid) {
    return (
      <div className="bg-[#12141a] border border-white/10 rounded-xl p-10 text-center space-y-4">
        <Store className="w-8 h-8 mx-auto text-[#dc2626]" />
        <h2 className="text-lg font-bold text-white">Personal Storefronts &amp; Creator Portfolios</h2>
        <p className="text-xs text-[#9ca3af] max-w-md mx-auto">
          Sign in to launch your own automotive storefront, service showcase, or photography/modeling portfolio.
        </p>
        <button
          type="button"
          onClick={onRequireAuth}
          className="px-5 py-2.5 rounded-lg bg-[#dc2626] text-white text-sm font-semibold"
        >
          Sign In to Launch Storefront
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {statusMsg && (
        <div className="p-3 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-xs text-emerald-200 flex items-center justify-between">
          <span>{statusMsg}</span>
          <button type="button" onClick={() => setStatusMsg(null)} className="text-emerald-200 hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Storefront Governance Notice / Admin Storefront Switcher */}
      <div className="p-3.5 rounded-xl bg-[#12141a] border border-white/10 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs">
          {canEditStorefront ? (
            <ShieldCheck className="w-4 h-4 text-[#d4af37] shrink-0" />
          ) : (
            <Lock className="w-4 h-4 text-amber-300 shrink-0" />
          )}
          <span className="text-[#d1d5db]">
            {canEditStorefront
              ? 'Web Developer & Admin Mode: You have exclusive rights to create, edit, and manage official storefronts.'
              : 'Official Storefronts are managed exclusively by Web Developer & Platform Admins. Browse portfolios or send an inquiry below.'}
          </span>
        </div>

        {(canEditStorefront && (profiles.length > 0 || storefronts.length > 0)) ? (
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-mono text-[#9ca3af]">Manage Storefront:</span>
            <div className="relative">
              <select
                value={viewedUid}
                onChange={(e) => setAdminSelectedUid(e.target.value)}
                className="appearance-none pl-3 pr-7 py-1.5 rounded-lg bg-[#0a0b0e] border border-white/15 text-xs text-white"
              >
                {profiles.map((p) => (
                  <option key={p.uid} value={p.uid}>
                    {p.displayName} (@{p.username})
                  </option>
                ))}
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-[#9ca3af] absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>
        ) : storefronts.length > 1 ? (
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-mono text-[#9ca3af]">View Storefront:</span>
            <select
              value={viewedUid}
              onChange={(e) => onOpenProfile(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg bg-[#0a0b0e] border border-white/15 text-xs text-white"
            >
              {storefronts.map((s) => (
                <option key={s.uid} value={s.uid}>
                  {s.storefrontName}
                </option>
              ))}
            </select>
          </div>
        ) : null}
      </div>

      {/* Storefront Hero Banner & Info */}
      {activeStorefront ? (
        <div className="bg-[#12141a] border border-white/10 rounded-xl overflow-hidden">
          <div className="relative h-44 sm:h-52 bg-[#0a0b0e]">
            {isSafeMediaUrl(activeStorefront.bannerUrl || DEFAULT_COVER_BANNER) && (
              <img
                src={activeStorefront.bannerUrl || DEFAULT_COVER_BANNER}
                alt={activeStorefront.storefrontName}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover opacity-85"
              />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-[#12141a] via-black/35 to-transparent" />
            {activeStorefront.isFeatured && (
              <span className="absolute top-3 left-3 px-2.5 py-1 rounded bg-[#d4af37] text-black text-[11px] font-bold flex items-center gap-1">
                <Sparkles className="w-3 h-3" /> Owner Featured Business
              </span>
            )}
          </div>

          <div className="p-5 -mt-10 relative z-10 space-y-4">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="flex items-end gap-4">
                <div className="w-20 h-20 rounded-xl border-4 border-[#12141a] bg-[#1a1d24] overflow-hidden flex items-center justify-center text-xl font-bold text-white shrink-0">
                  {activeStorefront.logoUrl && isSafeMediaUrl(activeStorefront.logoUrl) ? (
                    <img
                      src={activeStorefront.logoUrl}
                      alt={activeStorefront.storefrontName}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    activeStorefront.storefrontName.slice(0, 2).toUpperCase()
                  )}
                </div>
                <div>
                  <h2 className="text-xl font-bold text-white">{activeStorefront.storefrontName}</h2>
                  <button
                    type="button"
                    onClick={() => onOpenProfile(activeStorefront.uid)}
                    className="text-xs font-mono text-[#9ca3af] hover:text-white hover:underline"
                  >
                    @{activeStorefront.ownerUsername} · Personal Storefront &amp; Portfolio
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {canEditStorefront && (
                  <>
                    <button
                      type="button"
                      onClick={openSetupDrawer}
                      className="px-3.5 py-2 rounded-lg bg-[#1a1d24] hover:bg-[#242834] border border-white/15 text-xs font-semibold text-white flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <Edit3 className="w-3.5 h-3.5" /> Edit Storefront
                    </button>
                    <button
                      type="button"
                      onClick={() => openAddOrEditItem()}
                      className="px-4 py-2 rounded-lg bg-[#dc2626] hover:bg-[#b91c1c] text-xs font-semibold text-white flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <Plus className="w-4 h-4" /> Add Product / Project
                    </button>
                  </>
                )}
                {(!myProfile || activeStorefront.uid !== myProfile.uid) && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        if (!myProfile) {
                          onRequireAuth();
                          return;
                        }
                        onStartChat(activeStorefront.uid, activeStorefront.storefrontName);
                      }}
                      className="px-4 py-2 rounded-lg bg-[#1a1d24] hover:bg-[#dc2626] border border-white/15 text-xs font-semibold text-white flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <MessageSquare className="w-3.5 h-3.5" /> Send Customer Inquiry
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onOpenReport('storefront', activeStorefront.uid, activeStorefront.storefrontName)
                      }
                      className="px-3 py-2 rounded-lg bg-[#1a1d24] border border-white/10 text-xs text-[#9ca3af] hover:text-amber-300"
                    >
                      Report
                    </button>
                  </>
                )}
              </div>
            </div>

            {activeStorefront.description && (
              <p className="text-sm text-[#d1d5db] leading-relaxed">{activeStorefront.description}</p>
            )}

            <div className="flex flex-wrap gap-4 text-xs text-[#9ca3af]">
              {activeStorefront.location && (
                <span className="flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-[#dc2626]" />
                  {activeStorefront.location}
                </span>
              )}
              {activeStorefront.contactEmail && (
                <span className="flex items-center gap-1.5 font-mono">
                  <Mail className="w-3.5 h-3.5 text-[#3b82f6]" />
                  {activeStorefront.contactEmail}
                </span>
              )}
              {activeStorefront.contactPhone && (
                <span className="flex items-center gap-1.5 font-mono">
                  <Phone className="w-3.5 h-3.5 text-emerald-400" />
                  {activeStorefront.contactPhone}
                </span>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="bg-[#12141a] border border-white/10 rounded-xl p-8 text-center space-y-3">
          <Store className="w-8 h-8 mx-auto text-[#dc2626]" />
          <h3 className="text-lg font-bold text-white">
            {canEditStorefront
              ? `Launch Storefront for ${resolvedProfile?.displayName || 'Selected Account'}`
              : `${resolvedProfile?.displayName || 'This shop'} does not have an active storefront yet`}
          </h3>
          <p className="text-xs text-[#9ca3af] max-w-lg mx-auto">
            {canEditStorefront
              ? 'As Web Developer / Platform Admin, you can configure storefronts, products, services, and before-and-after showcases.'
              : 'Storefront creation and editing are restricted exclusively to Web Developer & Platform Admins.'}
          </p>
          {canEditStorefront && (
            <button
              type="button"
              onClick={openSetupDrawer}
              className="px-5 py-2.5 rounded-lg bg-[#dc2626] hover:bg-[#b91c1c] text-white text-sm font-semibold inline-flex items-center gap-2"
            >
              <FolderPlus className="w-4 h-4" /> Create Storefront
            </button>
          )}
        </div>
      )}

      {/* Portfolio & Listings Filter Controls */}
      {activeStorefront && (
        <div className="bg-[#12141a] border border-white/10 rounded-xl p-3 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                ['all', `All (${itemsForStore.length})`],
                ['product', 'Products for Sale'],
                ['service', 'Services Offered'],
                ['project', 'Completed Projects & Portfolio'],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setTypeFilter(k)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap ${
                  typeFilter === k ? 'bg-[#dc2626] text-white' : 'bg-[#1a1d24] text-[#9ca3af] hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {distinctCategories.length > 1 && (
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {distinctCategories.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCatFilter(c)}
                  className={`shrink-0 px-2.5 py-1 rounded text-[11px] font-medium ${
                    catFilter === c
                      ? 'bg-[#d4af37] text-black font-bold'
                      : 'bg-[#0a0b0e] border border-white/10 text-[#9ca3af] hover:text-white'
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Storefront Items & Portfolio Projects Grid */}
      {activeStorefront && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {filteredItems.map((item) => {
            const hasBeforeAfter =
              isSafeMediaUrl(item.beforeImageUrl) && isSafeMediaUrl(item.afterImageUrl);
            const cover = item.imageUrls[0] || item.afterImageUrl || item.beforeImageUrl;
            return (
              <div
                key={item.id}
                className="bg-[#12141a] border border-white/10 rounded-xl overflow-hidden flex flex-col justify-between"
              >
                <div>
                  {hasBeforeAfter ? (
                    <div className="grid grid-cols-2 gap-0.5 bg-black h-48">
                      <div className="relative">
                        <img
                          src={item.beforeImageUrl}
                          alt="Before"
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                        <span className="absolute bottom-1.5 left-1.5 px-1.5 py-0.5 rounded bg-black/75 text-[10px] font-mono text-[#d1d5db]">
                          BEFORE
                        </span>
                      </div>
                      <div className="relative">
                        <img
                          src={item.afterImageUrl}
                          alt="After"
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                        <span className="absolute bottom-1.5 left-1.5 px-1.5 py-0.5 rounded bg-[#dc2626] text-[10px] font-mono text-white">
                          AFTER
                        </span>
                      </div>
                    </div>
                  ) : cover && isSafeMediaUrl(cover) ? (
                    <div className="h-48 bg-black relative">
                      <img
                        src={cover}
                        alt={item.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                      {item.imageUrls.length > 1 && (
                        <span className="absolute bottom-2 right-2 px-2 py-0.5 rounded bg-black/75 text-[11px] font-mono text-white">
                          +{item.imageUrls.length - 1} photos
                        </span>
                      )}
                    </div>
                  ) : null}

                  <div className="p-4 space-y-2">
                    <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
                      <span className="text-[#93c5fd] uppercase">{item.itemType} · {item.category}</span>
                      {item.price > 0 ? (
                        <span className="text-sm font-bold text-emerald-400 tabular-nums">
                          ${item.price.toFixed(2)}
                        </span>
                      ) : (
                        <span className="text-[#9ca3af]">Portfolio Showcase</span>
                      )}
                    </div>
                    <h4 className="text-base font-bold text-white">{item.title}</h4>
                    <p className="text-xs text-[#9ca3af] line-clamp-3">{item.description}</p>
                  </div>
                </div>

                <div className="px-4 py-3 border-t border-white/10 flex items-center justify-between gap-2">
                  {canEditStorefront ? (
                    <>
                      <button
                        type="button"
                        onClick={() => openAddOrEditItem(item)}
                        className="px-3 py-1.5 rounded-lg bg-[#1a1d24] hover:bg-[#242834] text-xs font-medium text-white flex items-center gap-1"
                      >
                        <Edit3 className="w-3.5 h-3.5" /> Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => void deleteStorefrontItem(item.id).then(onRefreshStorefronts)}
                        className="px-3 py-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-xs text-rose-300 flex items-center gap-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> Remove
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        if (!myProfile) {
                          onRequireAuth();
                          return;
                        }
                        onStartChat(activeStorefront.uid, activeStorefront.storefrontName);
                      }}
                      className="w-full py-2 rounded-lg bg-[#1a1d24] hover:bg-[#dc2626] text-xs font-semibold text-white flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <MessageSquare className="w-3.5 h-3.5" /> Inquire About This {item.itemType === 'product' ? 'Product' : 'Work'}
                    </button>
                  )}
                </div>
              </div>
            );
          })}

          {filteredItems.length === 0 && (
            <div className="col-span-full bg-[#12141a] border border-white/10 rounded-xl p-8 text-center text-xs text-[#9ca3af]">
              No items in this category yet. {canEditStorefront ? 'Click "Add Product / Project" above to add catalog items.' : ''}
            </div>
          )}
        </div>
      )}

      {/* Storefront Setup Modal */}
      {showSetup && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4 overflow-y-auto">
          <form
            onSubmit={(e) => void handleSaveStorefront(e)}
            className="w-full max-w-lg bg-[#12141a] border border-white/15 rounded-xl p-6 space-y-4 my-8"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-white">Storefront &amp; Portfolio Settings</h3>
              <button type="button" onClick={() => setShowSetup(false)} className="text-[#9ca3af] hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="p-3 rounded-lg bg-[#0a0b0e] border border-white/15 text-xs text-white cursor-pointer flex items-center gap-2 hover:border-[#dc2626]">
                <Camera className="w-4 h-4 text-[#dc2626]" />
                {uploadingMedia ? 'Uploading...' : 'Upload Store Logo'}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => void handleUploadStoreAsset('logo', e)}
                  className="hidden"
                />
              </label>
              <label className="p-3 rounded-lg bg-[#0a0b0e] border border-white/15 text-xs text-white cursor-pointer flex items-center gap-2 hover:border-[#dc2626]">
                <ImagePlus className="w-4 h-4 text-[#3b82f6]" />
                {uploadingMedia ? 'Uploading...' : 'Upload Cover Banner'}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => void handleUploadStoreAsset('banner', e)}
                  className="hidden"
                />
              </label>
            </div>

            <div>
              <label className="block text-xs text-[#9ca3af] mb-1">Storefront / Portfolio Name</label>
              <input
                type="text"
                required
                value={storefrontName}
                onChange={(e) => setStorefrontName(e.target.value)}
                placeholder="e.g. Apex Carbon Studio or Maya Automotive Media"
                className="w-full px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-sm text-white"
              />
            </div>

            <div>
              <label className="block text-xs text-[#9ca3af] mb-1">Business or Portfolio Description</label>
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe your products, repair specialty, photography packages, or creative focus..."
                className="w-full px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-sm text-white"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-[#9ca3af] mb-1">Contact Email</label>
                <input
                  type="email"
                  value={contactEmail}
                  onChange={(e) => setContactEmail(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-[#9ca3af] mb-1">Contact Phone</label>
                <input
                  type="text"
                  value={contactPhone}
                  onChange={(e) => setContactPhone(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-sm text-white"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs text-[#9ca3af] mb-1">Location</label>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Los Angeles, CA"
                className="w-full px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-sm text-white"
              />
            </div>

            <div>
              <label className="block text-xs text-[#9ca3af] mb-1">
                Portfolio &amp; Catalog Categories (comma separated)
              </label>
              <input
                type="text"
                value={categoriesRaw}
                onChange={(e) => setCategoriesRaw(e.target.value)}
                placeholder="Custom Paint, Rolling Shots, Car Show Modeling, Aero Parts"
                className="w-full px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-sm text-white"
              />
            </div>

            <button
              type="submit"
              disabled={savingStorefront || uploadingMedia}
              className="w-full py-2.5 rounded-lg bg-[#dc2626] hover:bg-[#b91c1c] text-white text-sm font-semibold disabled:opacity-50 flex items-center justify-center gap-2"
            >
              <UserCheck className="w-4 h-4" />
              {savingStorefront ? 'Saving Storefront...' : 'Save Personal Storefront'}
            </button>
          </form>
        </div>
      )}

      {/* Add / Edit Item Modal */}
      {showItemForm && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4 overflow-y-auto">
          <form
            onSubmit={(e) => void handleSaveItem(e)}
            className="w-full max-w-lg bg-[#12141a] border border-white/15 rounded-xl p-6 space-y-4 my-8"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-white">
                {editingItem ? 'Edit Listing / Project' : 'Add Product, Service, or Portfolio Project'}
              </h3>
              <button type="button" onClick={() => setShowItemForm(false)} className="text-[#9ca3af] hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  ['project', 'Portfolio / Project'],
                  ['product', 'Product For Sale'],
                  ['service', 'Service Listing'],
                ] as const
              ).map(([t, lbl]) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setItemType(t)}
                  className={`py-2 px-2 rounded-lg text-xs font-semibold border ${
                    itemType === t
                      ? 'bg-[#dc2626] border-[#dc2626] text-white'
                      : 'bg-[#0a0b0e] border-white/10 text-[#9ca3af]'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-[#9ca3af] mb-1">Title</label>
                <input
                  type="text"
                  required
                  value={itemTitle}
                  onChange={(e) => setItemTitle(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-[#9ca3af] mb-1">Portfolio Category</label>
                <input
                  type="text"
                  required
                  value={itemCategory}
                  onChange={(e) => setItemCategory(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-sm text-white"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs text-[#9ca3af] mb-1">
                Price (USD — enter 0 for portfolio showcase only)
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={itemPrice}
                onChange={(e) => setItemPrice(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-sm text-white tabular-nums"
              />
            </div>

            <div>
              <label className="block text-xs text-[#9ca3af] mb-1">Description</label>
              <textarea
                rows={3}
                required
                value={itemDesc}
                onChange={(e) => setItemDesc(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-sm text-white"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <label className="p-2.5 rounded-lg bg-[#0a0b0e] border border-white/15 text-xs text-white cursor-pointer flex items-center justify-center gap-1.5 hover:border-[#dc2626]">
                <ImagePlus className="w-4 h-4 text-[#dc2626]" />
                {itemImages.length > 0 ? `${itemImages.length} Photos` : 'Photos (up to 10)'}
                <input
                  type="file"
                  multiple
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => void handleUploadStoreAsset('gallery', e)}
                  className="hidden"
                />
              </label>
              <label className="p-2.5 rounded-lg bg-[#0a0b0e] border border-white/15 text-xs text-white cursor-pointer flex items-center justify-center gap-1.5 hover:border-[#dc2626]">
                <Camera className="w-4 h-4 text-[#9ca3af]" />
                {beforeImg ? 'Before ✓' : 'Before Photo'}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => void handleUploadStoreAsset('before', e)}
                  className="hidden"
                />
              </label>
              <label className="p-2.5 rounded-lg bg-[#0a0b0e] border border-white/15 text-xs text-white cursor-pointer flex items-center justify-center gap-1.5 hover:border-[#dc2626]">
                <Camera className="w-4 h-4 text-emerald-400" />
                {afterImg ? 'After ✓' : 'After Photo'}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => void handleUploadStoreAsset('after', e)}
                  className="hidden"
                />
              </label>
            </div>

            <button
              type="submit"
              disabled={savingItem || uploadingMedia}
              className="w-full py-2.5 rounded-lg bg-[#dc2626] hover:bg-[#b91c1c] text-white text-sm font-semibold disabled:opacity-50"
            >
              {savingItem ? 'Saving...' : editingItem ? 'Update Item' : 'Publish to Storefront'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
