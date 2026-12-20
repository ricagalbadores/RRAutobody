import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import type { User } from 'firebase/auth';
import {
  CheckCircle2,
  CreditCard,
  DollarSign,
  Edit3,
  ImagePlus,
  Package,
  Plus,
  Receipt,
  Trash2,
  Video,
  X,
} from 'lucide-react';
import { ReceiptModal, type ReceiptModalData } from './ReceiptModal';
import {
  deleteMarketplaceListing,
  fetchSellerOrders,
  isSafeMediaUrl,
  saveMarketplaceListing,
  startStripeConnectOnboarding,
  updateMyProfile,
  updateOrderFulfillment,
  uploadMediaFile,
} from '../lib/platformFirebase';
import {
  MARKETPLACE_CATEGORIES,
  type ListingCondition,
  type ListingStatus,
  type MarketplaceCategory,
  type MarketplaceListing,
  type MarketplaceOrder,
  type PlatformCommerceConfig,
  type PublicProfile,
  type UserPrivateAccount,
} from '../types/platform';

interface SellerDashboardViewProps {
  user: User | null;
  myProfile: PublicProfile | null;
  myPrivateAccount: UserPrivateAccount | null;
  isOwner: boolean;
  platformConfig: PlatformCommerceConfig;
  listings: MarketplaceListing[];
  onRefreshListings: () => Promise<void>;
  onRefreshAccount: () => Promise<void>;
  onRequireAuth: () => void;
}

export function SellerDashboardView({
  user,
  myProfile,
  myPrivateAccount,
  isOwner,
  platformConfig,
  listings,
  onRefreshListings,
  onRefreshAccount,
  onRequireAuth,
}: SellerDashboardViewProps) {
  const [sellerOrders, setSellerOrders] = useState<MarketplaceOrder[]>([]);
  const [activeReceipt, setActiveReceipt] = useState<ReceiptModalData | null>(null);
  const [stripeStatusMsg, setStripeStatusMsg] = useState<string | null>(null);
  const [connectingStripe, setConnectingStripe] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<MarketplaceCategory>(MARKETPLACE_CATEGORIES[0]);
  const [condition, setCondition] = useState<ListingCondition>('New');
  const [price, setPrice] = useState('149');
  const [stockQty, setStockQty] = useState('1');
  const [location, setLocation] = useState('');
  const [status, setStatus] = useState<ListingStatus>('active');
  const [imageUrls, setImageUrls] = useState<string[]>([]);
  const [videoUrl, setVideoUrl] = useState('');
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);

  const myListings = myProfile ? listings.filter((l) => l.sellerId === myProfile.uid) : [];

  const loadOrders = async () => {
    if (!user) return;
    setSellerOrders(await fetchSellerOrders(user.uid));
  };

  useEffect(() => {
    if (user && user.emailVerified) {
      void loadOrders();
    }
  }, [user]);

  if (!user || !myProfile) {
    return (
      <div className="bg-[#12141a] border border-white/10 rounded-xl p-10 text-center space-y-3">
        <Package className="w-8 h-8 mx-auto text-emerald-400" />
        <h3 className="text-lg font-bold text-white">Seller Hub &amp; Payouts</h3>
        <p className="text-xs text-[#9ca3af] max-w-md mx-auto">
          Sign in to list automotive parts, custom fabrication, or auto body services, manage inventory, and track payouts.
        </p>
        <button
          type="button"
          onClick={onRequireAuth}
          className="px-5 py-2.5 rounded-lg bg-[#dc2626] text-white text-sm font-semibold"
        >
          Sign In to Access Seller Hub
        </button>
      </div>
    );
  }

  const isSellerAllowed =
    isOwner ||
    !platformConfig.requireSellerApproval ||
    myPrivateAccount?.sellerStatus === 'approved';

  const grossSales = sellerOrders
    .filter((o) => o.paymentStatus !== 'refunded')
    .reduce((sum, o) => sum + o.grossAmount, 0);
  const platformFees = sellerOrders
    .filter((o) => o.paymentStatus !== 'refunded')
    .reduce((sum, o) => sum + o.platformFee, 0);
  const netEarnings = sellerOrders
    .filter((o) => o.paymentStatus !== 'refunded')
    .reduce((sum, o) => sum + o.sellerEarnings, 0);

  const handleRequestApproval = async () => {
    await updateMyProfile(user, {}, { sellerStatus: 'pending' });
    await onRefreshAccount();
  };

  const handleStripeOnboarding = async () => {
    setConnectingStripe(true);
    setStripeStatusMsg(null);
    try {
      const res = await startStripeConnectOnboarding(user);
      if (res.configured && res.onboardingUrl) {
        setStripeStatusMsg(
          `Stripe Connect Express account ${res.stripeAccountId} created. Complete verification at: ${res.onboardingUrl}`,
        );
        await onRefreshAccount();
      } else {
        setStripeStatusMsg(res.message || 'Stripe Connect onboarding checked.');
      }
    } catch (err) {
      setStripeStatusMsg(err instanceof Error ? err.message : 'Unable to start Stripe Connect.');
    } finally {
      setConnectingStripe(false);
    }
  };

  const handleUploadPhotos = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    setUploading(true);
    setFormError(null);
    try {
      const next = [...imageUrls];
      for (const file of files.slice(0, 6 - next.length)) {
        const res = await uploadMediaFile(file, user);
        if (res.mediaType === 'image') next.push(res.url);
      }
      setImageUrls(next);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Photo upload failed.');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleUploadVideo = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setFormError(null);
    try {
      const res = await uploadMediaFile(file, user);
      if (res.mediaType !== 'video') throw new Error('Select a video file (MP4, WebM, MOV).');
      setVideoUrl(res.url);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Video upload failed.');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    setDescription('');
    setCategory(MARKETPLACE_CATEGORIES[0]);
    setCondition('New');
    setPrice('149');
    setStockQty('1');
    setLocation(myProfile.businessLocation || '');
    setStatus('active');
    setImageUrls([]);
    setVideoUrl('');
  };

  const handleSaveListing = async (e: FormEvent) => {
    e.preventDefault();
    if (!isSellerAllowed) return;
    setSaving(true);
    setFormError(null);
    setFormSuccess(null);
    try {
      await saveMarketplaceListing({
        id: editingId || undefined,
        seller: myProfile,
        title,
        description,
        category,
        condition,
        price: Number(price),
        stockQty: Number(stockQty),
        imageUrls,
        videoUrl,
        location: location || myProfile.businessLocation || 'United States',
        status,
      });
      setFormSuccess(editingId ? 'Listing updated.' : 'Marketplace listing published.');
      resetForm();
      await onRefreshListings();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to save listing.');
    } finally {
      setSaving(false);
    }
  };

  const startEdit = (item: MarketplaceListing) => {
    setEditingId(item.id);
    setTitle(item.title);
    setDescription(item.description);
    setCategory(item.category);
    setCondition(item.condition);
    setPrice(String(item.price));
    setStockQty(String(item.stockQty));
    setLocation(item.location);
    setStatus(item.status);
    setImageUrls(item.imageUrls);
    setVideoUrl(item.videoUrl);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="space-y-5">
      {/* KPI Earnings Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
        <div className="bg-[#12141a] border border-white/10 rounded-xl p-4">
          <p className="text-[11px] font-mono uppercase text-[#9ca3af]">Gross Sales</p>
          <p className="text-xl font-bold text-white tabular-nums mt-1">${grossSales.toFixed(2)}</p>
        </div>
        <div className="bg-[#12141a] border border-white/10 rounded-xl p-4">
          <p className="text-[11px] font-mono uppercase text-[#9ca3af]">Platform Commissions</p>
          <p className="text-xl font-bold text-amber-400 tabular-nums mt-1">${platformFees.toFixed(2)}</p>
        </div>
        <div className="bg-[#12141a] border border-white/10 rounded-xl p-4">
          <p className="text-[11px] font-mono uppercase text-[#9ca3af]">Seller Net Earnings</p>
          <p className="text-xl font-bold text-emerald-400 tabular-nums mt-1">
            ${netEarnings.toFixed(2)}
          </p>
        </div>
        <div className="bg-[#12141a] border border-white/10 rounded-xl p-4">
          <p className="text-[11px] font-mono uppercase text-[#9ca3af]">Active Listings</p>
          <p className="text-xl font-bold text-white tabular-nums mt-1">{myListings.length}</p>
        </div>
      </div>

      {/* Square Payments & Automated 10%+ Developer Fee Bar */}
      <div className="bg-[#12141a] border border-white/10 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <p className="text-sm font-bold text-white flex items-center gap-2">
            <CreditCard className="w-4 h-4 text-[#d4af37]" />
            Square Payments &amp; Automated 10%+ App Developer Fee Splits
          </p>
          <p className="text-xs text-[#9ca3af]">
            All buyer orders settle through R&amp;R AUTOBODY&apos;s Square merchant account with an automatic{' '}
            {Math.max(10, platformConfig.defaultCommissionPct)}%+ app developer / admin fee and itemized Square
            receipts.
          </p>
          {stripeStatusMsg && <p className="text-xs text-amber-300 mt-1">{stripeStatusMsg}</p>}
        </div>
        <button
          type="button"
          disabled={connectingStripe}
          onClick={() => void handleStripeOnboarding()}
          className="px-4 py-2 rounded-lg bg-[#1a1d24] hover:bg-[#252a36] border border-white/15 text-xs font-semibold text-white flex items-center gap-1.5"
        >
          <DollarSign className="w-4 h-4 text-emerald-400" />
          {connectingStripe ? 'Checking...' : 'Check Payout Status'}
        </button>
      </div>

      {/* Seller Approval Gate (if Owners enable requireSellerApproval) */}
      {!isSellerAllowed ? (
        <div className="bg-[#12141a] border border-amber-500/30 rounded-xl p-6 space-y-3">
          <h3 className="text-base font-bold text-white">Seller Approval Required</h3>
          <p className="text-xs text-[#d1d5db]">
            Platform owners currently require seller verification before publishing new listings. Current status:{' '}
            <strong className="font-mono text-amber-300">{myPrivateAccount?.sellerStatus || 'none'}</strong>.
          </p>
          {myPrivateAccount?.sellerStatus !== 'pending' && (
            <button
              type="button"
              onClick={() => void handleRequestApproval()}
              className="px-4 py-2 rounded-lg bg-[#dc2626] text-white text-xs font-semibold"
            >
              Apply for Seller Approval
            </button>
          )}
        </div>
      ) : (
        <form
          onSubmit={(e) => void handleSaveListing(e)}
          className="bg-[#12141a] border border-white/10 rounded-xl p-5 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <Plus className="w-4 h-4 text-[#dc2626]" />
              {editingId ? 'Edit Marketplace Listing' : 'Create Product or Service Listing'}
            </h3>
            {editingId && (
              <button type="button" onClick={resetForm} className="text-xs text-[#9ca3af] hover:text-white">
                Cancel Edit
              </button>
            )}
          </div>

          {formSuccess && (
            <div className="p-2.5 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-xs text-emerald-200 flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4" /> {formSuccess}
            </div>
          )}
          {formError && (
            <div className="p-2.5 rounded-lg bg-rose-500/15 border border-rose-500/30 text-xs text-rose-200">
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs text-[#9ca3af] mb-1">Product or Service Title</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Carbon Fiber Front Lip — 2022 GR86 / Full Pearl Metallic Respray"
                className="w-full px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-sm text-white"
              />
            </div>

            <div>
              <label className="block text-xs text-[#9ca3af] mb-1">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as MarketplaceCategory)}
                className="w-full px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-sm text-white"
              >
                {MARKETPLACE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs text-[#9ca3af] mb-1">Condition / Type</label>
              <select
                value={condition}
                onChange={(e) => setCondition(e.target.value as ListingCondition)}
                className="w-full px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-sm text-white"
              >
                <option value="New">New</option>
                <option value="Used">Used</option>
                <option value="Refurbished">Refurbished</option>
                <option value="Service">Service</option>
              </select>
            </div>

            <div>
              <label className="block text-xs text-[#9ca3af] mb-1">Price (USD)</label>
              <input
                type="number"
                min={1}
                step="0.01"
                required
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-sm text-white tabular-nums"
              />
            </div>

            <div>
              <label className="block text-xs text-[#9ca3af] mb-1">Inventory Stock Qty</label>
              <input
                type="number"
                min={0}
                required
                value={stockQty}
                onChange={(e) => setStockQty(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-sm text-white tabular-nums"
              />
            </div>

            <div>
              <label className="block text-xs text-[#9ca3af] mb-1">City / Shop Location</label>
              <input
                type="text"
                required
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Houston, TX"
                className="w-full px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-sm text-white"
              />
            </div>

            <div>
              <label className="block text-xs text-[#9ca3af] mb-1">Listing Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as ListingStatus)}
                className="w-full px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-sm text-white"
              >
                <option value="active">Active</option>
                <option value="sold">Sold</option>
                <option value="paused">Paused</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs text-[#9ca3af] mb-1">Description &amp; Fitment</label>
            <textarea
              rows={3}
              required
              minLength={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Include vehicle fitment, material specs, paint booth process, or shipping terms..."
              className="w-full px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-sm text-white"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            <label className="px-3.5 py-2 rounded-lg bg-[#1a1d24] hover:bg-[#252a36] border border-white/15 text-xs font-medium text-white cursor-pointer flex items-center gap-1.5">
              <ImagePlus className="w-4 h-4 text-[#3b82f6]" />
              {uploading ? 'Uploading...' : `Upload Product Photos (${imageUrls.length}/6)`}
              <input
                type="file"
                multiple
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => void handleUploadPhotos(e)}
                disabled={uploading}
                className="hidden"
              />
            </label>
            <label className="px-3.5 py-2 rounded-lg bg-[#1a1d24] hover:bg-[#252a36] border border-white/15 text-xs font-medium text-white cursor-pointer flex items-center gap-1.5">
              <Video className="w-4 h-4 text-[#f87171]" />
              Upload Product Video (optional)
              <input
                type="file"
                accept="video/mp4,video/webm,video/quicktime"
                onChange={(e) => void handleUploadVideo(e)}
                disabled={uploading}
                className="hidden"
              />
            </label>
          </div>

          {imageUrls.length > 0 && (
            <div className="flex gap-2 flex-wrap">
              {imageUrls.map((url) => (
                <div key={url} className="relative w-20 h-20 rounded-lg overflow-hidden border border-white/10">
                  <img src={url} alt="" className="w-full h-full object-cover" />
                  <button
                    type="button"
                    onClick={() => setImageUrls((prev) => prev.filter((u) => u !== url))}
                    className="absolute top-1 right-1 p-0.5 rounded-full bg-black/75 text-white"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {videoUrl && isSafeMediaUrl(videoUrl) && (
            <video src={videoUrl} controls className="w-full max-h-48 rounded-lg bg-black" />
          )}

          <button
            type="submit"
            disabled={saving || uploading}
            className="px-5 py-2.5 rounded-lg bg-[#dc2626] hover:bg-[#b91c1c] text-white text-sm font-semibold disabled:opacity-50"
          >
            {saving ? 'Saving...' : editingId ? 'Update Listing' : 'Publish Listing'}
          </button>
        </form>
      )}

      {/* Inventory Management */}
      <div className="bg-[#12141a] border border-white/10 rounded-xl p-5 space-y-3">
        <h3 className="text-base font-bold text-white">Your Listings &amp; Inventory ({myListings.length})</h3>
        {myListings.length === 0 ? (
          <p className="text-xs text-[#6b7280]">No listings created yet.</p>
        ) : (
          <div className="space-y-2.5">
            {myListings.map((item) => (
              <div
                key={item.id}
                className="p-3 rounded-xl bg-[#0a0b0e] border border-white/10 flex flex-wrap items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-14 h-14 rounded-lg bg-black overflow-hidden shrink-0">
                    {item.imageUrls[0] && isSafeMediaUrl(item.imageUrls[0]) && (
                      <img src={item.imageUrls[0]} alt={item.title} className="w-full h-full object-cover" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-white truncate">{item.title}</p>
                    <p className="text-xs text-[#9ca3af] font-mono tabular-nums">
                      ${item.price.toFixed(2)} · Stock: {item.stockQty} · Status: {item.status}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      void saveMarketplaceListing({
                        id: item.id,
                        seller: myProfile,
                        title: item.title,
                        description: item.description,
                        category: item.category,
                        condition: item.condition,
                        price: item.price,
                        stockQty: item.status === 'sold' ? Math.max(1, item.stockQty) : 0,
                        imageUrls: item.imageUrls,
                        videoUrl: item.videoUrl,
                        location: item.location,
                        status: item.status === 'sold' ? 'active' : 'sold',
                      }).then(onRefreshListings)
                    }
                    className="px-2.5 py-1.5 rounded bg-[#1a1d24] hover:bg-[#252a36] text-xs text-white"
                  >
                    {item.status === 'sold' ? 'Relist' : 'Mark Sold'}
                  </button>
                  <button
                    type="button"
                    onClick={() => startEdit(item)}
                    className="p-1.5 rounded bg-[#1a1d24] text-[#93c5fd] hover:bg-[#252a36]"
                    title="Edit listing"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void deleteMarketplaceListing(item.id).then(onRefreshListings)}
                    className="p-1.5 rounded bg-rose-500/15 text-rose-400 hover:bg-rose-500/25"
                    title="Delete listing"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Seller Sales History & Fulfillment */}
      <div className="bg-[#12141a] border border-white/10 rounded-xl p-5 space-y-3">
        <h3 className="text-base font-bold text-white">Sales History &amp; Order Fulfillment</h3>
        {sellerOrders.length === 0 ? (
          <p className="text-xs text-[#6b7280]">No customer orders received yet.</p>
        ) : (
          <div className="space-y-2.5">
            {sellerOrders.map((order) => (
              <div
                key={order.id}
                className="p-3.5 rounded-xl bg-[#0a0b0e] border border-white/10 flex flex-wrap items-center justify-between gap-3"
              >
                <div>
                  <p className="text-xs font-mono text-[#9ca3af]">
                    {order.orderNumber} · Buyer: {order.buyerName} · {order.shippingAddress}
                  </p>
                  <p className="text-sm font-semibold text-white">
                    {order.quantity}× {order.listingTitle}
                  </p>
                  <p className="text-xs text-[#9ca3af] tabular-nums mt-0.5">
                    Gross ${order.grossAmount.toFixed(2)} − {order.commissionPct}% fee ($
                    {order.platformFee.toFixed(2)}) ={' '}
                    <span className="text-emerald-400 font-semibold">
                      ${order.sellerEarnings.toFixed(2)} Net
                    </span>
                  </p>
                </div>

                <div className="flex items-center gap-2">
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
                        notes: `Ship/Location: ${order.shippingAddress}${order.notes ? ` · ${order.notes}` : ''}`,
                      })
                    }
                    className="px-2.5 py-1.5 rounded-lg bg-[#1a1d24] hover:bg-[#252a36] text-xs font-semibold text-[#f3d478] inline-flex items-center gap-1"
                  >
                    <Receipt className="w-3.5 h-3.5" /> Receipt
                  </button>
                  <select
                    value={order.fulfillmentStatus}
                    disabled={order.fulfillmentStatus === 'completed' || order.fulfillmentStatus === 'refunded'}
                    onChange={(e) =>
                      void updateOrderFulfillment(
                        order.id,
                        e.target.value as MarketplaceOrder['fulfillmentStatus'],
                      ).then(loadOrders)
                    }
                    className="px-3 py-1.5 rounded-lg bg-[#12141a] border border-white/15 text-xs text-white"
                  >
                    <option value="pending">Pending</option>
                    <option value="processing">Processing</option>
                    <option value="shipped">Shipped</option>
                    <option value="completed">Completed</option>
                  </select>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <ReceiptModal receipt={activeReceipt} onClose={() => setActiveReceipt(null)} />
    </div>
  );
}
