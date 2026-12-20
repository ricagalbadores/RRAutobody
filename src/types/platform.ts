export type AccountType =
  | 'regular'
  | 'autobody_shop'
  | 'automotive_business'
  | 'mechanic'
  | 'seller'
  | 'enthusiast';

export const ACCOUNT_TYPE_LABELS: Record<AccountType, string> = {
  enthusiast: 'Car Enthusiast',
  autobody_shop: 'Auto Body Shop',
  automotive_business: 'Automotive Business',
  mechanic: 'Mechanic & Technician',
  seller: 'Parts Seller',
  regular: 'Member',
};

export const USER_EXTRA_ROLES = [
  'Model',
  'Photographer',
  'Painter & Artist',
  'VIP Custom Builder',
  'Club President',
  'Event Organizer',
] as const;

export const REEL_CATEGORIES = [
  'Car transformations',
  'Before and after repairs',
  'Paint jobs',
  'Custom builds',
  'Car shows',
  'Detailing',
  'Engine builds',
  'Automotive tutorials',
  'Drift and racing content',
] as const;

export type ReelCategory = (typeof REEL_CATEGORIES)[number];

export const MARKETPLACE_CATEGORIES = [
  'Automotive parts',
  'Body kits',
  'Bumpers',
  'Headlights and taillights',
  'Wheels and tires',
  'Paint and automotive supplies',
  'Tools and equipment',
  'Interior accessories',
  'Performance parts',
  'Car audio',
  'Used vehicles',
  'Detailing products',
  'Auto body services',
  'Mechanical services',
  'Custom fabrication',
] as const;

export type MarketplaceCategory = (typeof MARKETPLACE_CATEGORIES)[number];

export const VIP_CATEGORIES = [
  'Specialty Paint & Custom Artwork',
  'Trunk Customization',
  'VIP Car Interior Modifications',
  'VIP Car Show Builds',
] as const;

export type VipCategory = (typeof VIP_CATEGORIES)[number];

export const VIP_PAINT_STYLES = [
  'Glitter paint jobs',
  'Metallic and pearl paint',
  'Color-shifting paint',
  'Candy paint',
  'Custom patterns and graphics',
  'Airbrushed artwork',
  '3D illusion paint',
  'Three-dimensional artwork and textured paint effects',
  'Custom murals',
  'Chrome and mirror finishes',
  'Custom pinstriping',
  'Custom interior painting',
  'Multi-color paint combinations',
  'Show-quality paint restoration',
] as const;

export const VIP_TRUNK_SERVICES = [
  'Custom trunk installations',
  'Built-in beverage dispensers',
  'Decorative alcohol dispenser installations',
  'Custom bottle display cabinets',
  'LED-lit beverage displays',
  'Custom cabinetry',
  'Luxury trunk upholstery',
  'Custom sound system integration',
  'Hidden storage compartments',
  'Custom lighting',
  'VIP entertainment trunk setups',
] as const;

export const VIP_INTERIOR_SERVICES = [
  'Custom VIP seating',
  'Luxury leather interiors',
  'Suede and Alcantara interiors',
  'Ambient LED lighting',
  'Star ceiling installations',
  'Custom interior tables',
  'Foldable VIP tables',
  'Built-in console tables',
  'Custom cup holders',
  'Luxury wood and carbon-fiber finishes',
  'Rear passenger entertainment systems',
  'Custom interior cabinetry',
  'Executive-style seating',
  'Custom privacy partitions',
  'Premium sound systems',
] as const;

export const VIP_SHOW_BUILD_OPTIONS = [
  'Full VIP conversions',
  'Luxury show cars',
  'Custom widebody builds',
  'Custom wheels and suspension',
  'Air suspension',
  'Custom body kits',
  'Exotic paint finishes',
  'Luxury interiors',
  'Custom trunk displays',
  'Show-quality lighting',
] as const;

export const VIP_SHOWCASE_FILTERS = [
  'Before and after transformations',
  'Most popular builds',
  'Trending paint jobs',
  'VIP interiors',
  'Custom trunks',
  'Award-winning show cars',
  'Recently completed projects',
] as const;

export type VipShowcaseCategory = (typeof VIP_SHOWCASE_FILTERS)[number];

export const SERVICE_MODEL_CATEGORIES = [
  'Automotive models',
  'Promotional models',
  'Car show models',
  'Commercial models',
  'Fashion models',
  'Brand ambassadors',
  'Event models',
] as const;

export const SERVICE_PHOTOGRAPHER_CATEGORIES = [
  'Automotive photography',
  'Event photography',
  'Portrait photography',
  'Product photography',
] as const;

export const CLUB_CATEGORIES = [
  'Automotive Clubs',
  'Car Show Clubs',
  'VIP Car Clubs',
  'Photography Clubs',
  'Modeling Clubs',
  'Exotic Car Clubs',
  'Custom Build Clubs',
  'Regional Automotive Clubs',
] as const;

export const CLUB_TITLES = [
  'President',
  'Vice President',
  'Treasurer',
  'Secretary',
  'Event Coordinator',
  'Official Photographer',
  'Club Member',
] as const;

export const EVENT_CATEGORIES = [
  'Car shows',
  'Automotive meets',
  'Modeling events',
  'Photography events',
  'Club gatherings',
  'VIP events',
  'Automotive exhibitions',
  'Product launches',
  'Custom car competitions',
] as const;

export type ListingCondition = 'New' | 'Used' | 'Refurbished' | 'Service';
export type ListingStatus = 'active' | 'sold' | 'paused';
export type AccountStatus = 'active' | 'suspended' | 'banned';
export type SellerStatus = 'none' | 'pending' | 'approved' | 'rejected';

export type NotificationType =
  | 'follow'
  | 'like'
  | 'comment'
  | 'share'
  | 'message'
  | 'story_reaction'
  | 'purchase'
  | 'inquiry'
  | 'sale'
  | 'review'
  | 'announcement'
  | 'club'
  | 'event'
  | 'booking';

export type NavTab =
  | 'home'
  | 'search'
  | 'feed'
  | 'stories'
  | 'reels'
  | 'marketplace'
  | 'vip_customs'
  | 'services'
  | 'clubs'
  | 'events'
  | 'messages'
  | 'notifications'
  | 'storefront'
  | 'profile'
  | 'seller'
  | 'admin';

export const PLATFORM_LIMITS = {
  usernameMin: 3,
  usernameMax: 24,
  displayNameMin: 2,
  displayNameMax: 60,
  bioMax: 320,
  postCaptionMax: 1200,
  commentMax: 400,
  storyCaptionMax: 180,
  reelCaptionMax: 280,
  listingTitleMax: 120,
  listingDescMax: 1200,
  shippingMax: 240,
  chatTextMax: 1000,
  reportReasonMax: 400,
  businessNameMax: 80,
  locationMax: 120,
  vipDescMax: 1400,
  vipOptionsMax: 600,
} as const;

export interface SiteOwnersConfig {
  primaryEmail: string;
  secondaryEmail: string;
  tertiaryEmail?: string;
  updatedBy?: string;
  updatedAt?: unknown;
}

export interface PlatformCommerceConfig {
  platformName: string;
  heroHeadline: string;
  heroSubheadline: string;
  announcementBanner: string;
  defaultCommissionPct: number;
  categoryRates: Record<string, number>;
  requireSellerApproval: boolean;
  featuredCategories: string[];
  vipBookingCommissionPct?: number;
  featuredServiceFeeUsd?: number;
  sponsoredBusinessFeeUsd?: number;
  premiumMembershipFeeUsd?: number;
  payoutTermsNote?: string;
  updatedBy?: string;
  updatedAt?: unknown;
}

export interface ServiceCatalogRates {
  modelRates: Record<string, number>;
  photographerRates: Record<string, number>;
  defaultModelRateUsd: number;
  defaultPhotographerRateUsd: number;
  priceUnitLabel: string;
  updatedBy?: string;
  updatedAt?: unknown;
}

export interface UserPrivateAccount {
  uid: string;
  email: string;
  phone: string;
  location: string;
  accountStatus: AccountStatus;
  sellerStatus: SellerStatus;
  stripeConnected: boolean;
  stripeAccountId: string;
  squareConnected?: boolean;
  squareAccountId?: string;
  squareEmail?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PublicProfile {
  uid: string;
  username: string;
  displayName: string;
  accountType: AccountType;
  roles?: string[];
  location?: string;
  storefrontEnabled?: boolean;
  avatarUrl: string;
  coverUrl: string;
  bio: string;
  interests: string[];
  isPrivate: boolean;
  isFeatured: boolean;
  verifiedBadge: boolean;
  followersCount: number;
  followingCount: number;
  businessName: string;
  businessLocation: string;
  businessPhone: string;
  businessHours: string;
  servicesOffered: string[];
  visibility: 'public';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface FollowEdge {
  uid: string;
  displayName: string;
  username: string;
  avatarUrl: string;
  createdAt?: unknown;
}

export interface SocialPost {
  id: string;
  authorId: string;
  authorName: string;
  authorUsername: string;
  authorAvatar: string;
  authorAccountType: string;
  caption: string;
  mediaUrls: string[];
  mediaType: 'text' | 'image' | 'video';
  vehicleTag: string;
  location?: string;
  isFeatured?: boolean;
  taggedUsers: string[];
  taggedBrands: string[];
  hashtags: string[];
  likesCount: number;
  commentsCount: number;
  sharesCount: number;
  visibility: 'public';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SocialComment {
  id: string;
  targetId: string;
  parentCommentId: string;
  authorId: string;
  authorName: string;
  authorUsername: string;
  text: string;
  visibility: 'public';
  createdAt?: unknown;
}

export interface StoryItem {
  id: string;
  authorId: string;
  authorName: string;
  authorUsername: string;
  authorAvatar: string;
  mediaUrl: string;
  mediaType: 'image' | 'video';
  caption: string;
  viewsCount: number;
  visibility: 'public';
  createdAt?: unknown;
  expiresAt?: unknown;
}

export interface StoryView {
  uid: string;
  displayName: string;
  username: string;
  viewedAt?: unknown;
}

export interface StoryReaction {
  uid: string;
  displayName: string;
  reaction: string;
  createdAt?: unknown;
}

export type ReelAttachedType =
  | 'none'
  | 'marketplace'
  | 'vip_service'
  | 'storefront_item'
  | 'directory_service';

export interface ReelItem {
  id: string;
  authorId: string;
  authorName: string;
  authorUsername: string;
  authorAvatar: string;
  videoUrl: string;
  caption: string;
  category: string;
  hashtags: string[];
  attachedType?: ReelAttachedType;
  attachedItemId?: string;
  attachedTitle?: string;
  attachedPrice?: number;
  attachedProviderId?: string;
  attachedCategory?: string;
  isFeatured?: boolean;
  likesCount: number;
  commentsCount: number;
  sharesCount: number;
  visibility: 'public';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface UserStorefront {
  uid: string;
  ownerName: string;
  ownerUsername: string;
  storefrontName: string;
  logoUrl: string;
  bannerUrl: string;
  description: string;
  contactEmail: string;
  contactPhone: string;
  location: string;
  portfolioCategories: string[];
  isFeatured: boolean;
  visibility: 'public';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface StorefrontItem {
  id: string;
  ownerId: string;
  ownerName: string;
  itemType: 'product' | 'service' | 'project';
  title: string;
  description: string;
  category: string;
  price: number;
  imageUrls: string[];
  beforeImageUrl: string;
  afterImageUrl: string;
  status: 'active' | 'paused';
  visibility: 'public';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ServiceDirectoryProfile {
  uid: string;
  username: string;
  displayName: string;
  avatarUrl: string;
  roleType: 'model' | 'photographer';
  categories: string[];
  bio: string;
  experience: string;
  location: string;
  portfolioUrls: string[];
  availability: 'available' | 'limited' | 'booked';
  approvedPriceUsd: number;
  pricingApproved: boolean;
  ownerPricingNote: string;
  priceUnit: string;
  isFeatured: boolean;
  visibility: 'public';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface DirectoryBookingRequest {
  id: string;
  providerUid: string;
  providerName: string;
  clientUid: string;
  clientName: string;
  roleType: 'model' | 'photographer';
  category: string;
  eventDate: string;
  location: string;
  notes: string;
  hours: number;
  hourlyRateUsd: number;
  agreedPriceUsd: number;
  commissionPct: number;
  platformFee: number;
  providerEarnings: number;
  paymentProvider: 'square' | 'square_ledger';
  paymentStatus: 'paid' | 'refunded';
  receiptNumber: string;
  receiptUrl: string;
  squarePaymentId: string;
  status: 'requested' | 'accepted' | 'completed' | 'declined' | 'cancelled';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AutomotiveClub {
  id: string;
  name: string;
  logoUrl: string;
  coverUrl: string;
  description: string;
  category: string;
  location: string;
  isPrivate: boolean;
  presidentId: string;
  presidentName: string;
  membersCount: number;
  isFeatured: boolean;
  visibility: 'public';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ClubMember {
  uid: string;
  displayName: string;
  username: string;
  avatarUrl: string;
  role: 'president' | 'vice_president' | 'member';
  title: string;
  vpCanApproveMembers: boolean;
  vpCanManageContent: boolean;
  vpCanCreateEvents: boolean;
  joinedAt?: unknown;
  updatedAt?: unknown;
}

export interface ClubJoinRequest {
  uid: string;
  displayName: string;
  username: string;
  avatarUrl: string;
  message: string;
  status: 'pending' | 'approved' | 'rejected';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ClubPostItem {
  id: string;
  clubId: string;
  authorId: string;
  authorName: string;
  authorTitle: string;
  postType: 'post' | 'announcement' | 'gallery';
  title: string;
  body: string;
  imageUrls: string[];
  visibility: 'public';
  createdAt?: unknown;
}

export interface EventListing {
  id: string;
  creatorId: string;
  creatorName: string;
  clubId: string;
  organizerName: string;
  title: string;
  description: string;
  category: string;
  eventDate: string;
  startTime: string;
  endTime: string;
  location: string;
  contactInfo: string;
  admissionPrice: number;
  registrationUrl: string;
  flyerUrl: string;
  mediaUrls: string[];
  videoUrl: string;
  likesCount: number;
  commentsCount: number;
  sharesCount: number;
  rsvpCount: number;
  isFeatured: boolean;
  visibility: 'public';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface EventRsvp {
  uid: string;
  displayName: string;
  status: 'interested' | 'going';
  createdAt?: unknown;
}

export interface MarketplaceListing {
  id: string;
  sellerId: string;
  sellerName: string;
  sellerUsername: string;
  sellerAvatar: string;
  title: string;
  description: string;
  category: MarketplaceCategory;
  condition: ListingCondition;
  price: number;
  stockQty: number;
  imageUrls: string[];
  videoUrl: string;
  location: string;
  status: ListingStatus;
  isFeatured: boolean;
  ratingAvg: number;
  ratingCount: number;
  visibility: 'public';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ListingReview {
  id: string;
  listingId: string;
  reviewerId: string;
  reviewerName: string;
  rating: number;
  comment: string;
  visibility: 'public';
  createdAt?: unknown;
}

export interface MarketplaceOrder {
  id: string;
  orderNumber: string;
  listingId: string;
  listingTitle: string;
  listingImage: string;
  category: MarketplaceCategory;
  buyerId: string;
  buyerName: string;
  sellerId: string;
  sellerName: string;
  quantity: number;
  unitPrice: number;
  grossAmount: number;
  commissionPct: number;
  platformFee: number;
  sellerEarnings: number;
  paymentProvider: 'square' | 'square_ledger' | 'stripe_connect' | 'platform_escrow';
  paymentStatus: 'paid' | 'refunded' | 'disputed';
  fulfillmentStatus: 'pending' | 'processing' | 'shipped' | 'completed' | 'cancelled' | 'refunded';
  receiptNumber?: string;
  receiptUrl?: string;
  squarePaymentId?: string;
  shippingAddress: string;
  notes: string;
  disputeReason: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ChatThread {
  id: string;
  isGroup: boolean;
  groupName: string;
  participantIds: string[];
  participantNames: Record<string, string>;
  readBy: Record<string, string>;
  lastMessageText: string;
  lastSenderId: string;
  lastMessageAt?: unknown;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ChatMessage {
  id: string;
  threadId: string;
  senderId: string;
  senderName: string;
  text: string;
  mediaUrl: string;
  mediaType: 'none' | 'image' | 'video';
  sharedListingId: string;
  sharedListingTitle: string;
  sharedListingPrice: number;
  sharedListingImage: string;
  createdAt?: unknown;
}

export interface NotificationItem {
  id: string;
  recipientId: string;
  actorId: string;
  actorName: string;
  type: NotificationType;
  title: string;
  body: string;
  targetPath: string;
  read: boolean;
  createdAt?: unknown;
}

export interface ModerationReport {
  id: string;
  reporterId: string;
  reporterName: string;
  targetType:
    | 'user'
    | 'post'
    | 'reel'
    | 'listing'
    | 'comment'
    | 'vip_service'
    | 'vip_showcase'
    | 'club'
    | 'event'
    | 'storefront'
    | 'service_profile';
  targetId: string;
  reason: string;
  status: 'open' | 'resolved' | 'dismissed';
  resolutionNotes: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AnnouncementItem {
  id: string;
  authorId: string;
  authorName: string;
  title: string;
  message: string;
  visibility: 'public';
  createdAt?: unknown;
}

export interface ShopAdvertisement {
  id: string;
  ownerId: string;
  businessName: string;
  title: string;
  subtitle: string;
  badgeLabel: string;
  imageUrl: string;
  ctaLabel: string;
  targetTab: 'home' | 'marketplace' | 'vip_customs' | 'feed' | 'profile' | 'services' | 'clubs' | 'events';
  targetId: string;
  isSponsored: boolean;
  active: boolean;
  visibility: 'public';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface VipServiceListing {
  id: string;
  providerId: string;
  providerName: string;
  providerUsername: string;
  providerAvatar: string;
  category: VipCategory;
  specialties: string[];
  title: string;
  description: string;
  customizationOptions: string;
  startingPrice: number;
  estimatedTime: string;
  imageUrls: string[];
  videoUrl: string;
  location: string;
  alcoholComplianceRequired: boolean;
  isFeatured: boolean;
  isSponsored: boolean;
  ratingAvg: number;
  ratingCount: number;
  status: 'active' | 'paused';
  visibility: 'public';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface VipQuoteRequest {
  id: string;
  serviceId: string;
  serviceTitle: string;
  providerId: string;
  providerName: string;
  customerId: string;
  customerName: string;
  category: string;
  selectedStyles: string[];
  vehicleDetails: string;
  desiredModifications: string;
  customerPhotoUrls: string[];
  estimatedBudget: number;
  preferredDate: string;
  alcoholComplianceAccepted: boolean;
  quotedPrice: number;
  vipCommissionPct: number;
  platformFee: number;
  providerEarnings: number;
  providerNotes: string;
  appointmentSlot: string;
  paymentProvider?: 'square' | 'square_ledger';
  paymentStatus?: 'unpaid' | 'paid' | 'refunded';
  receiptNumber?: string;
  receiptUrl?: string;
  squarePaymentId?: string;
  status: 'requested' | 'quoted' | 'booked' | 'completed' | 'declined' | 'cancelled';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface VipProjectShowcase {
  id: string;
  builderId: string;
  builderName: string;
  builderUsername: string;
  builderAvatar: string;
  title: string;
  vehicleModel: string;
  showcaseCategory: VipShowcaseCategory;
  servicePillar: string;
  beforeImageUrl: string;
  afterImageUrl: string;
  galleryUrls: string[];
  videoUrl: string;
  buildSpecs: string;
  awardTitle: string;
  isAwardWinner: boolean;
  likesCount: number;
  commentsCount: number;
  sharesCount: number;
  visibility: 'public';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface VipBusinessMembership {
  uid: string;
  businessName: string;
  membershipTier: 'standard' | 'pro_vip';
  isSponsoredBusiness: boolean;
  monthlyFeeUsd: number;
  status: 'pending' | 'active' | 'cancelled';
  updatedBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AdminCopyRecord {
  id: string;
  recordType: 'service' | 'order';
  sourceCollection:
    | 'marketplaceListings'
    | 'vipServices'
    | 'storefrontItems'
    | 'serviceDirectoryProfiles'
    | 'marketplaceOrders'
    | 'directoryBookings'
    | 'vipQuotes';
  sourceId: string;
  title: string;
  actorUid: string;
  actorName: string;
  providerUid: string;
  providerName: string;
  grossAmount: number;
  commissionPct: number;
  platformFee: number;
  netAmount: number;
  paymentProvider: string;
  paymentStatus: string;
  receiptNumber: string;
  receiptUrl: string;
  squarePaymentId: string;
  summary: string;
  createdAt?: unknown;
}

