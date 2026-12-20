import { useEffect, useState, type FormEvent } from 'react';
import type { User } from 'firebase/auth';
import {
  AlertTriangle,
  CheckCircle2,
  Flag,
  MapPin,
  MessageSquare,
  Package,
  Receipt,
  Search,
  ShoppingBag,
  Sparkles,
  Star,
  X,
} from 'lucide-react';
import { ReceiptModal, type ReceiptModalData } from './ReceiptModal';
import {
  fetchBuyerOrders,
  fetchListingReviews,
  getCommissionRateForCategory,
  isSafeMediaUrl,
  openOrderDispute,
  purchaseMarketplaceListing,
  submitListingReview,
} from '../lib/platformFirebase';
import {
  MARKETPLACE_CATEGORIES,
  type ListingCondition,
  type ListingReview,
  type MarketplaceListing,
  type MarketplaceOrder,
  type PlatformCommerceConfig,
  type PublicProfile,
} from '../types/platform';

interface MarketplaceViewProps {
  user: User | null;
  myProfile: PublicProfile | null;
  platformConfig: PlatformCommerceConfig;
  listings: MarketplaceListing[];
  selectedListingExternal: MarketplaceListing | null;
  onClearExternalListing: () => void;
  onRefreshListings: () => Promise<void>;
  onOpenProfile: (uid: string) => void;
  onInquireSeller: (sellerId: string, sellerName: string, listing: MarketplaceListing) => void;
  onOpenReport: (targetType: 'listing', targetId: string, label: string) => void;
  onOpenSellerHub: () => void;
  onRequireAuth: () => void;
}

export function MarketplaceView({
  user,
  myProfile,
  platformConfig,
  listings,
  selectedListingExternal,
  onClearExternalListing,
  onRefreshListings,
  onOpenProfile,
  onInquireSeller,
  onOpenReport,
  onOpenSellerHub,
  onRequireAuth,
}: MarketplaceViewProps) {
  const [subView, setSubView] = useState<'browse' | 'orders'>('browse');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [conditionFilter, setConditionFilter] = useState<'All' | ListingCondition>('All');
  const [activeListing, setActiveListing] = useState<MarketplaceListing | null>(null);
  const [activePhotoIndex, setActivePhotoIndex] = useState(0);

  const [reviews, setReviews] = useState<ListingReview[]>([]);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');

  const [quantity, setQuantity] = useState(1);
  const [shippingAddress, setShippingAddress] = useState('');
  const [orderNotes, setOrderNotes] = useState('');
  const [buying, setBuying] = useState(false);
  const [checkoutFeedback, setCheckoutFeedback] = useState<string | null>(null);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);

  const [buyerOrders, setBuyerOrders] = useState<MarketplaceOrder[]>([]);
  const [activeReceipt, setActiveReceipt] = useState<ReceiptModalData | null>(null);
  const [disputeOrderId, setDisputeOrderId] = useState<string | null>(null);
  const [disputeReason, setDisputeReason] = useState('');

  const orderToReceipt = (order: MarketplaceOrder): ReceiptModalData => ({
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
  });

  useEffect(() => {
    if (selectedListingExternal) {
      setActiveListing(selectedListingExternal);
      setActivePhotoIndex(0);
      onClearExternalListing();
    }
  }, [selectedListingExternal, onClearExternalListing]);

  useEffect(() => {
    if (!activeListing) return;
    setCheckoutFeedback(null);
    setCheckoutError(null);
    setQuantity(1);
    let cancelled = false;
    void fetchListingReviews(activeListing.id).then((list) => {
      if (!cancelled) setReviews(list);
    });
    return () => {
      cancelled = true;
    };
  }, [activeListing]);

  const loadBuyerOrders = async () => {
    if (!user) return;
    setBuyerOrders(await fetchBuyerOrders(user.uid));
  };

  useEffect(() => {
    if (subView === 'orders' && user) {
      void loadBuyerOrders();
    }
  }, [subView, user]);

  const filtered = listings.filter((item) => {
    if (selectedCategory !== 'All' && item.category !== selectedCategory) return false;
    if (conditionFilter !== 'All' && item.condition !== conditionFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return (
        item.title.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.sellerName.toLowerCase().includes(q) ||
        item.location.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const handleCheckout = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeListing) return;
    if (!user || !myProfile) {
      onRequireAuth();
      return;
    }
    if (activeListing.sellerId === myProfile.uid) {
      setCheckoutError('Sellers cannot purchase their own listing.');
      return;
    }
    setBuying(true);
    setCheckoutError(null);
    setCheckoutFeedback(null);
    try {
      const commissionPct = getCommissionRateForCategory(platformConfig, activeListing.category);
      const result = await purchaseMarketplaceListing({
        listing: activeListing,
        buyer: myProfile,
        buyerUser: user,
        commissionPct,
        quantity,
        shippingAddress,
        notes: orderNotes,
      });
      setCheckoutFeedback(
        `Square Receipt ${result.order.receiptNumber || result.order.orderNumber} confirmed ($${result.order.grossAmount.toFixed(2)} total · $${result.order.platformFee.toFixed(2)} developer/admin fee · $${result.order.sellerEarnings.toFixed(2)} to seller).${
          result.checkoutUrl ? ' Live Square Checkout link ready.' : ''
        }`,
      );
      setActiveReceipt(orderToReceipt(result.order));
      setShippingAddress('');
      setOrderNotes('');
      await loadBuyerOrders();
    } catch (err) {
      setCheckoutError(err instanceof Error ? err.message : 'Checkout failed.');
    } finally {
      setBuying(false);
    }
  };

  const handleSubmitReview = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeListing) return;
    if (!myProfile) {
      onRequireAuth();
      return;
    }
    if (!reviewComment.trim()) return;
    await submitListingReview({
      listing: activeListing,
      reviewer: myProfile,
      rating: reviewRating,
      comment: reviewComment,
    });
    setReviewComment('');
    setReviews(await fetchListingReviews(activeListing.id));
    await onRefreshListings();
  };

  const handleOpenDispute = async (orderId: string) => {
    if (!disputeReason.trim()) return;
    await openOrderDispute(orderId, disputeReason);
    setDisputeOrderId(null);
    setDisputeReason('');
    await loadBuyerOrders();
  };

  return (
    <div className="space-y-5">
      {/* Header & Tabs */}
      <div className="bg-[#12141a] border border-white/10 rounded-xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <ShoppingBag className="w-5 h-5 text-emerald-400" />
              Automotive Marketplace
            </h2>
            <p className="text-xs text-[#9ca3af]">
              Square Payments &amp; Receipts · App Developer / Admin Fee{' '}
              <span className="font-mono text-white">
                {Math.max(10, platformConfig.defaultCommissionPct)}%
              </span>{' '}
              on all transactions
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSubView('browse')}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold ${
                subView === 'browse' ? 'bg-[#dc2626] text-white' : 'bg-[#1a1d24] text-[#9ca3af]'
              }`}
            >
              Browse Listings
            </button>
            <button
              type="button"
              onClick={() => {
                if (!user) {
                  onRequireAuth();
                  return;
                }
                setSubView('orders');
              }}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold ${
                subView === 'orders' ? 'bg-[#dc2626] text-white' : 'bg-[#1a1d24] text-[#9ca3af]'
              }`}
            >
              My Purchases
            </button>
            <button
              type="button"
              onClick={onOpenSellerHub}
              className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold"
            >
              Sell Item / Service
            </button>
          </div>
        </div>

        {subView === 'browse' && (
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
            <div className="sm:col-span-6 relative">
              <Search className="w-4 h-4 text-[#9ca3af] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search bumpers, headlights, coilovers, paint jobs..."
                className="w-full pl-9 pr-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-xs sm:text-sm text-white focus:outline-none focus:border-[#dc2626]"
              />
            </div>
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="sm:col-span-4 px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-xs sm:text-sm text-white"
            >
              <option value="All">All 15 Categories</option>
              {MARKETPLACE_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <select
              value={conditionFilter}
              onChange={(e) => setConditionFilter(e.target.value as 'All' | ListingCondition)}
              className="sm:col-span-2 px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-xs sm:text-sm text-white"
            >
              <option value="All">Any Condition</option>
              <option value="New">New</option>
              <option value="Used">Used</option>
              <option value="Refurbished">Refurbished</option>
              <option value="Service">Service</option>
            </select>
          </div>
        )}
      </div>

      {/* Browse Grid */}
      {subView === 'browse' && (
        <>
          {filtered.length === 0 ? (
            <div className="bg-[#12141a] border border-white/10 rounded-xl p-10 text-center space-y-2">
              <Package className="w-8 h-8 mx-auto text-[#6b7280]" />
              <p className="text-base font-semibold text-white">No marketplace listings found</p>
              <p className="text-xs text-[#9ca3af]">
                List your parts, body kits, wheels, paint supplies, or shop services in Seller Hub.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {filtered.map((item) => (
                <div
                  key={item.id}
                  className="bg-[#12141a] border border-white/10 rounded-xl overflow-hidden flex flex-col hover:border-white/25 transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => {
                      setActiveListing(item);
                      setActivePhotoIndex(0);
                    }}
                    className="relative h-48 bg-black text-left"
                  >
                    {item.imageUrls[0] && isSafeMediaUrl(item.imageUrls[0]) ? (
                      <img src={item.imageUrls[0]} alt={item.title} className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-xs text-[#6b7280]">
                        No preview image
                      </div>
                    )}
                    <div className="absolute top-2.5 left-2.5 flex gap-1.5">
                      {item.isFeatured && (
                        <span className="px-2 py-0.5 rounded bg-amber-500 text-black text-[11px] font-bold flex items-center gap-1">
                          <Sparkles className="w-3 h-3" /> Featured
                        </span>
                      )}
                      {item.status === 'sold' && (
                        <span className="px-2 py-0.5 rounded bg-rose-600 text-white text-[11px] font-bold">
                          SOLD
                        </span>
                      )}
                    </div>
                  </button>

                  <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                    <div>
                      <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-[#9ca3af]">
                        <span className="truncate">{item.category}</span>
                        <span>{item.condition}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setActiveListing(item);
                          setActivePhotoIndex(0);
                        }}
                        className="text-left text-sm font-bold text-white hover:underline mt-1 line-clamp-2"
                      >
                        {item.title}
                      </button>
                      <p className="text-xs text-[#9ca3af] mt-1 flex items-center gap-1">
                        <MapPin className="w-3 h-3" />
                        {item.location}
                      </p>
                    </div>

                    <div className="pt-2 border-t border-white/10 flex items-center justify-between">
                      <div>
                        <p className="text-base font-bold text-emerald-400 tabular-nums">
                          ${item.price.toFixed(2)}
                        </p>
                        <p className="text-[11px] text-[#9ca3af]">
                          by{' '}
                          <button
                            type="button"
                            onClick={() => onOpenProfile(item.sellerId)}
                            className="text-white hover:underline"
                          >
                            {item.sellerName}
                          </button>
                        </p>
                      </div>
                      <div className="text-right">
                        <div className="flex items-center gap-1 text-xs text-amber-400 justify-end tabular-nums">
                          <Star className="w-3.5 h-3.5 fill-current" />
                          {item.ratingCount > 0 ? item.ratingAvg.toFixed(1) : 'New'}
                        </div>
                        <p className="text-[11px] text-[#6b7280] tabular-nums">
                          {item.stockQty > 0 ? `${item.stockQty} in stock` : 'Out of stock'}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {/* Buyer Orders & Disputes */}
      {subView === 'orders' && (
        <div className="space-y-3">
          {buyerOrders.length === 0 ? (
            <div className="bg-[#12141a] border border-white/10 rounded-xl p-10 text-center text-xs text-[#9ca3af]">
              You have not placed any marketplace orders yet.
            </div>
          ) : (
            buyerOrders.map((order) => (
              <div
                key={order.id}
                className="bg-[#12141a] border border-white/10 rounded-xl p-4 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-mono text-[#9ca3af]">
                      {order.orderNumber} · Seller: {order.sellerName}
                    </p>
                    <h4 className="text-sm font-bold text-white">
                      {order.quantity}× {order.listingTitle}
                    </h4>
                  </div>
                  <div className="text-right space-y-1">
                    <p className="text-sm font-bold text-white tabular-nums">
                      ${order.grossAmount.toFixed(2)}
                    </p>
                    <p className="text-[11px] font-mono text-[#9ca3af]">
                      Square Receipt: {order.receiptNumber || order.orderNumber} · {order.paymentStatus} ·{' '}
                      {order.fulfillmentStatus}
                    </p>
                    <button
                      type="button"
                      onClick={() => setActiveReceipt(orderToReceipt(order))}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#1a1d24] hover:bg-[#242834] text-[11px] font-semibold text-[#f3d478]"
                    >
                      <Receipt className="w-3 h-3" /> View Square Receipt
                    </button>
                  </div>
                </div>

                {order.disputeReason && (
                  <p className="text-xs text-amber-300 bg-amber-500/10 border border-amber-500/20 rounded p-2">
                    Dispute note: {order.disputeReason}
                  </p>
                )}

                {order.paymentStatus === 'paid' && (
                  <div>
                    {disputeOrderId === order.id ? (
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={disputeReason}
                          onChange={(e) => setDisputeReason(e.target.value)}
                          placeholder="Describe issue for platform owner review..."
                          className="flex-1 px-3 py-1.5 rounded bg-[#0a0b0e] border border-white/15 text-xs text-white"
                        />
                        <button
                          type="button"
                          onClick={() => void handleOpenDispute(order.id)}
                          className="px-3 py-1.5 rounded bg-amber-600 text-white text-xs font-semibold"
                        >
                          Submit Dispute
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setDisputeOrderId(order.id)}
                        className="text-xs text-amber-300 hover:underline flex items-center gap-1"
                      >
                        <AlertTriangle className="w-3.5 h-3.5" />
                        Open Buyer Dispute / Request Refund
                      </button>
                    )}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* Listing Detail, Transparent Commission Checkout & Reviews Modal */}
      {activeListing && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4 overflow-y-auto">
          <div className="w-full max-w-4xl bg-[#12141a] border border-white/15 rounded-2xl overflow-hidden my-6">
            <div className="p-4 border-b border-white/10 flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-mono text-[#9ca3af]">
                <span>{activeListing.category}</span>
                <span>·</span>
                <span>{activeListing.condition}</span>
              </div>
              <div className="flex items-center gap-2">
                {myProfile && myProfile.uid !== activeListing.sellerId && (
                  <button
                    type="button"
                    onClick={() => {
                      onOpenReport('listing', activeListing.id, activeListing.title);
                      setActiveListing(null);
                    }}
                    className="p-1.5 rounded-lg text-[#9ca3af] hover:text-amber-300"
                    title="Report listing"
                  >
                    <Flag className="w-4 h-4" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setActiveListing(null)}
                  className="p-1.5 rounded-lg text-[#9ca3af] hover:text-white"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12">
              {/* Left Gallery & Reviews */}
              <div className="lg:col-span-7 p-5 space-y-4 border-b lg:border-b-0 lg:border-r border-white/10">
                <div className="rounded-xl overflow-hidden bg-black h-72 flex items-center justify-center">
                  {activeListing.imageUrls[activePhotoIndex] &&
                  isSafeMediaUrl(activeListing.imageUrls[activePhotoIndex]) ? (
                    <img
                      src={activeListing.imageUrls[activePhotoIndex]}
                      alt={activeListing.title}
                      className="w-full h-full object-contain"
                    />
                  ) : activeListing.videoUrl && isSafeMediaUrl(activeListing.videoUrl) ? (
                    <video src={activeListing.videoUrl} controls className="w-full h-full object-contain" />
                  ) : (
                    <span className="text-xs text-[#6b7280]">No media uploaded</span>
                  )}
                </div>

                {activeListing.imageUrls.length > 1 && (
                  <div className="flex gap-2 overflow-x-auto">
                    {activeListing.imageUrls.map((url, idx) =>
                      isSafeMediaUrl(url) ? (
                        <button
                          key={url}
                          type="button"
                          onClick={() => setActivePhotoIndex(idx)}
                          className={`w-16 h-16 rounded-lg overflow-hidden border-2 shrink-0 ${
                            idx === activePhotoIndex ? 'border-[#dc2626]' : 'border-white/10'
                          }`}
                        >
                          <img src={url} alt="" className="w-full h-full object-cover" />
                        </button>
                      ) : null,
                    )}
                  </div>
                )}

                {activeListing.videoUrl && isSafeMediaUrl(activeListing.videoUrl) && (
                  <div className="space-y-1">
                    <p className="text-xs font-mono text-[#9ca3af]">Product / Service Video</p>
                    <video src={activeListing.videoUrl} controls className="w-full max-h-52 rounded-lg bg-black" />
                  </div>
                )}

                <div>
                  <h3 className="text-xl font-bold text-white">{activeListing.title}</h3>
                  <p className="text-sm text-[#d1d5db] mt-2 whitespace-pre-wrap leading-relaxed">
                    {activeListing.description}
                  </p>
                </div>

                {/* Reviews Section */}
                <div className="pt-4 border-t border-white/10 space-y-3">
                  <h4 className="text-sm font-bold text-white">
                    Buyer Ratings &amp; Reviews ({reviews.length})
                  </h4>
                  <form onSubmit={(e) => void handleSubmitReview(e)} className="flex flex-wrap gap-2">
                    <select
                      value={reviewRating}
                      onChange={(e) => setReviewRating(Number(e.target.value))}
                      className="px-2.5 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-xs text-white"
                    >
                      {[5, 4, 3, 2, 1].map((n) => (
                        <option key={n} value={n}>
                          {n} ★
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      value={reviewComment}
                      onChange={(e) => setReviewComment(e.target.value)}
                      placeholder="Write a review on fitment, shipping, or workmanship..."
                      className="flex-1 min-w-[180px] px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-xs text-white"
                    />
                    <button
                      type="submit"
                      className="px-3.5 py-2 rounded-lg bg-[#1a1d24] hover:bg-[#252a36] border border-white/15 text-xs font-semibold text-white"
                    >
                      Post Review
                    </button>
                  </form>

                  <div className="space-y-2 max-h-48 overflow-y-auto">
                    {reviews.map((rev) => (
                      <div key={rev.id} className="p-2.5 rounded-lg bg-[#0a0b0e] border border-white/10 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-white">{rev.reviewerName}</span>
                          <span className="text-amber-400 tabular-nums">{rev.rating} ★</span>
                        </div>
                        <p className="text-[#d1d5db] mt-1">{rev.comment}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Right Checkout & Commission Breakdown */}
              <div className="lg:col-span-5 p-5 space-y-4">
                <div className="p-4 rounded-xl bg-[#0a0b0e] border border-white/10 space-y-2">
                  <div className="flex items-baseline justify-between">
                    <span className="text-2xl font-bold text-emerald-400 tabular-nums">
                      ${activeListing.price.toFixed(2)}
                    </span>
                    <span className="text-xs text-[#9ca3af] tabular-nums">
                      {activeListing.stockQty} available
                    </span>
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t border-white/10 text-xs">
                    <button
                      type="button"
                      onClick={() => {
                        const sid = activeListing.sellerId;
                        setActiveListing(null);
                        onOpenProfile(sid);
                      }}
                      className="font-semibold text-white hover:underline"
                    >
                      Seller: {activeListing.sellerName}
                    </button>
                    {myProfile?.uid !== activeListing.sellerId && (
                      <button
                        type="button"
                        onClick={() => {
                          if (!myProfile) {
                            onRequireAuth();
                            return;
                          }
                          const l = activeListing;
                          setActiveListing(null);
                          onInquireSeller(l.sellerId, l.sellerName, l);
                        }}
                        className="px-2.5 py-1 rounded bg-[#1a1d24] hover:bg-[#252a36] text-[#93c5fd] flex items-center gap-1"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        Inquire in Chat
                      </button>
                    )}
                  </div>
                </div>

                {/* Transparent Square Split Display */}
                {(() => {
                  const pct = Math.max(10, getCommissionRateForCategory(platformConfig, activeListing.category));
                  const gross = Number((activeListing.price * quantity).toFixed(2));
                  const fee = Number(((gross * pct) / 100).toFixed(2));
                  const net = Number((gross - fee).toFixed(2));
                  return (
                    <div className="p-3.5 rounded-xl bg-[#0d0f14] border border-white/10 space-y-1.5 text-xs">
                      <p className="font-mono uppercase text-[11px] text-[#9ca3af]">
                        Transparent Square Split
                      </p>
                      <div className="flex justify-between text-[#d1d5db] tabular-nums">
                        <span>Gross Order Total ({quantity}×)</span>
                        <span>${gross.toFixed(2)}</span>
                      </div>
                      <div className="flex justify-between text-[#93c5fd] tabular-nums">
                        <span>App Developer / Admin Fee ({pct}%)</span>
                        <span>${fee.toFixed(2)}</span>
                      </div>
                      <div className="flex justify-between text-emerald-300 font-semibold pt-1 border-t border-white/10 tabular-nums">
                        <span>Seller Net Payout</span>
                        <span>${net.toFixed(2)}</span>
                      </div>
                    </div>
                  );
                })()}

                {checkoutFeedback && (
                  <div className="p-3 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-xs text-emerald-200 flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{checkoutFeedback}</span>
                  </div>
                )}

                {checkoutError && (
                  <div className="p-3 rounded-lg bg-rose-500/15 border border-rose-500/30 text-xs text-rose-200">
                    {checkoutError}
                  </div>
                )}

                <form onSubmit={(e) => void handleCheckout(e)} className="space-y-3">
                  <div>
                    <label className="block text-xs text-[#9ca3af] mb-1">Quantity</label>
                    <input
                      type="number"
                      min={1}
                      max={Math.max(1, Math.min(50, activeListing.stockQty || 10))}
                      value={quantity}
                      onChange={(e) => setQuantity(Math.max(1, Number(e.target.value) || 1))}
                      className="w-full px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-sm text-white tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[#9ca3af] mb-1">
                      Shipping Address or Shop Appointment Location
                    </label>
                    <input
                      type="text"
                      required
                      minLength={3}
                      value={shippingAddress}
                      onChange={(e) => setShippingAddress(e.target.value)}
                      placeholder="1420 Harbor Blvd, Costa Mesa, CA 92627"
                      className="w-full px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-sm text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[#9ca3af] mb-1">Vehicle / Fitment Notes</label>
                    <textarea
                      rows={2}
                      value={orderNotes}
                      onChange={(e) => setOrderNotes(e.target.value)}
                      placeholder="Paint code, year/make/model, or delivery note..."
                      className="w-full px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-sm text-white"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={buying || activeListing.status !== 'active'}
                    className="w-full py-2.5 px-4 rounded-lg bg-[#dc2626] hover:bg-[#b91c1c] text-white text-sm font-semibold disabled:opacity-50"
                  >
                    {activeListing.status !== 'active'
                      ? 'Listing Unavailable'
                      : buying
                        ? 'Processing Square Checkout...'
                        : 'Place Order & Pay via Square'}
                  </button>
                </form>
              </div>
            </div>
          </div>
        </div>
      )}

      <ReceiptModal receipt={activeReceipt} onClose={() => setActiveReceipt(null)} />
    </div>
  );
}
