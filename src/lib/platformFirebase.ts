import { initializeApp } from 'firebase/app';
import {
  createUserWithEmailAndPassword,
  getAuth,
  GoogleAuthProvider,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import {
  PLATFORM_LIMITS,
  type AccountStatus,
  type AccountType,
  type AdminCopyRecord,
  type AnnouncementItem,
  type AutomotiveClub,
  type ChatMessage,
  type ChatThread,
  type ClubJoinRequest,
  type ClubMember,
  type ClubPostItem,
  type DirectoryBookingRequest,
  type EventListing,
  type EventRsvp,
  type FollowEdge,
  type ListingCondition,
  type ListingReview,
  type ListingStatus,
  type MarketplaceCategory,
  type MarketplaceListing,
  type MarketplaceOrder,
  type ModerationReport,
  type NotificationItem,
  type NotificationType,
  type PlatformCommerceConfig,
  type PublicProfile,
  type ReelAttachedType,
  type ReelItem,
  type SellerStatus,
  type ServiceCatalogRates,
  type ServiceDirectoryProfile,
  type ShopAdvertisement,
  type SiteOwnersConfig,
  type SocialComment,
  type SocialPost,
  type StorefrontItem,
  type StoryItem,
  type StoryReaction,
  type StoryView,
  type UserPrivateAccount,
  type UserStorefront,
  type VipBusinessMembership,
  type VipCategory,
  type VipProjectShowcase,
  type VipQuoteRequest,
  type VipServiceListing,
  type VipShowcaseCategory,
} from '../types/platform';

export const PRIMARY_OWNER_EMAIL = 'rica020300@gmail.com';
export const DEFAULT_HERO_BANNER = '/src/assets/images/hero_automotive_social_1797751354928.jpg';
export const DEFAULT_COVER_BANNER = '/src/assets/images/cover_carbon_atelier_1797751356278.jpg';

export const RNR_SHOWCASE_IMAGES = {
  heroBay: '/src/assets/images/hero_autobody_bay_1797585693865.jpg',
  carshowPaint: '/src/assets/images/service_carshow_paintjob_1797749123005.jpg',
  paintBooth: '/src/assets/images/service_paint_booth_1797585696217.jpg',
  ceramicDetail: '/src/assets/images/service_ceramic_detail_1797585696640.jpg',
  carbonSplitter: '/src/assets/images/part_carbon_splitter_1797585693706.jpg',
  forgedBumper: '/src/assets/images/part_forged_bumper_1797585695799.jpg',
  ledHeadlight: '/src/assets/images/part_led_headlight_1797585694094.jpg',
} as const;

export const DEFAULT_VIP_IMAGES = {
  specialtyPaint: '/src/assets/images/vip_custom_chameleon_paint_1797752216649.jpg',
  trunkCustom: '/src/assets/images/vip_trunk_showcase_1797752215826.jpg',
  vipInterior: '/src/assets/images/vip_interior_starlight_1797752217168.jpg',
  widebodyShowcar: '/src/assets/images/vip_widebody_showcar_1797752219143.jpg',
} as const;

export const DIRECTORY_IMAGE_ASSETS = {
  clubRally: '/src/assets/images/automotive_club_rally_1797753672032.jpg',
  carShowEvent: '/src/assets/images/carshow_event_arena_1797753665261.jpg',
  photoStudio: '/src/assets/images/auto_photography_studio_1797753665209.jpg',
} as const;

export const DEFAULT_SERVICE_CATALOG_RATES: ServiceCatalogRates = {
  modelRates: {
    'Automotive models': 100,
    'Promotional models': 100,
    'Car show models': 100,
    'Commercial models': 100,
    'Fashion models': 100,
    'Brand ambassadors': 100,
    'Event models': 100,
  },
  photographerRates: {
    'Automotive photography': 320,
    'Event photography': 280,
    'Portrait photography': 240,
    'Product photography': 260,
  },
  defaultModelRateUsd: 100,
  defaultPhotographerRateUsd: 280,
  priceUnitLabel: 'per hour',
};

export const DEFAULT_PAYOUT_TERMS_NOTE =
  "All marketplace sales, shop bookings, model/photographer services, and VIP custom orders settle through Square with itemized receipts. A minimum 10% platform & app developer fee applies automatically to every transaction (sellers and service providers keep up to 90% net). You must connect an active Square account and verify your email before receiving payouts. Payouts are released after fulfillment or completion under R&R AUTOBODY buyer-protection and dispute guidelines.";

export const DEFAULT_PLATFORM_CONFIG: PlatformCommerceConfig = {
  platformName: 'R&R AUTOBODY',
  heroHeadline: 'Precision collision repair, show-quality paint booths, VIP builds & automotive community.',
  heroSubheadline:
    'R&R AUTOBODY storefront, certified parts & services marketplace, 24-hour garage stories, vertical build reels, and bespoke Car Show & VIP Customs.',
  announcementBanner: '',
  defaultCommissionPct: 10,
  categoryRates: {},
  requireSellerApproval: false,
  featuredCategories: [
    'Body kits',
    'Paint and automotive supplies',
    'Performance parts',
    'Auto body services',
  ],
  vipBookingCommissionPct: 10,
  featuredServiceFeeUsd: 49,
  sponsoredBusinessFeeUsd: 99,
  premiumMembershipFeeUsd: 79,
  payoutTermsNote: DEFAULT_PAYOUT_TERMS_NOTE,
};

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();

export function isSafeMediaUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  return (
    trimmed.startsWith('/uploads/') ||
    trimmed.startsWith('/src/assets/') ||
    trimmed.startsWith('https://')
  );
}

function sanitizeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
  return cleaned.length > 0 ? cleaned : `id_${Date.now()}`;
}

function clampString(val: string, maxLen: number): string {
  return val.trim().slice(0, maxLen);
}

function safeAuthorName(raw: string): string {
  const cleaned = clampString(raw, PLATFORM_LIMITS.displayNameMax);
  return cleaned.length >= 2 ? cleaned : 'Driver';
}

function safeUsername(raw: string, uid: string): string {
  const cleaned = raw
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, '')
    .slice(0, PLATFORM_LIMITS.usernameMax);
  return cleaned.length >= 3 ? cleaned : `driver_${uid.slice(0, 6).toLowerCase()}`;
}

function sortByCreatedDesc<T extends { createdAt?: unknown }>(list: T[]): T[] {
  return [...list].sort((a, b) => {
    const aSec = (a.createdAt as { seconds?: number } | undefined)?.seconds ?? 0;
    const bSec = (b.createdAt as { seconds?: number } | undefined)?.seconds ?? 0;
    return bSec - aSec;
  });
}

// ---------- Authentication ----------

export async function signInWithGoogle(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function registerWithPassword(params: {
  email: string;
  password: string;
  displayName: string;
  username: string;
  accountType: AccountType;
  businessName?: string;
}): Promise<User> {
  const cred = await createUserWithEmailAndPassword(auth, params.email.trim(), params.password);
  const name = safeAuthorName(params.displayName);
  await updateProfile(cred.user, { displayName: name });
  await sendEmailVerification(cred.user);
  // Provision profile immediately if verified, otherwise UI prompts user to click verification link
  if (cred.user.emailVerified) {
    await ensureUserAccountDocs(cred.user, {
      displayName: name,
      username: params.username,
      accountType: params.accountType,
      businessName: params.businessName || '',
    });
  }
  return cred.user;
}

export async function signInWithPassword(email: string, password: string): Promise<User> {
  const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
  return cred.user;
}

export async function resendVerificationEmail(user: User): Promise<void> {
  await sendEmailVerification(user);
}

export async function signOutAccount(): Promise<void> {
  await signOut(auth);
}

// ---------- Media Upload (Server Verified) ----------

async function optimizeImageBlob(file: File): Promise<Blob> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Unable to read the selected image file.'));
      el.src = objectUrl;
    });

    const maxWidth = 1400;
    const maxHeight = 1400;
    const scale = Math.min(1, maxWidth / img.width, maxHeight / img.height);
    const width = Math.max(1, Math.round(img.width * scale));
    const height = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Browser canvas unavailable.');
    ctx.drawImage(img, 0, 0, width, height);

    const webpBlob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((res) => resolve(res), 'image/webp', 0.86),
    );
    if (webpBlob && webpBlob.type === 'image/webp') return webpBlob;

    const jpgBlob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((res) => resolve(res), 'image/jpeg', 0.86),
    );
    if (!jpgBlob) throw new Error('Unable to optimize image.');
    return jpgBlob;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export async function uploadMediaFile(
  file: File,
  user: User,
): Promise<{ url: string; mediaType: 'image' | 'video' }> {
  const isImage = ['image/jpeg', 'image/png', 'image/webp'].includes(file.type);
  const isVideo = ['video/mp4', 'video/webm', 'video/quicktime'].includes(file.type);

  if (!isImage && !isVideo) {
    throw new Error('Supported formats: JPG, PNG, WebP, MP4, WebM, MOV.');
  }

  let bodyBlob: Blob = file;
  let contentType = file.type;

  if (isImage) {
    if (file.size > 15 * 1024 * 1024) throw new Error('Images must be under 15 MB.');
    bodyBlob = await optimizeImageBlob(file);
    contentType = bodyBlob.type;
  } else if (file.size > 25 * 1024 * 1024) {
    throw new Error('Videos must be under 25 MB.');
  }

  const idToken = await user.getIdToken();
  const response = await fetch('/api/upload-media', {
    method: 'POST',
    headers: {
      'Content-Type': contentType,
      Authorization: `Bearer ${idToken}`,
    },
    body: bodyBlob,
  });

  const payload = (await response.json()) as {
    url?: string;
    mediaType?: 'image' | 'video';
    error?: string;
  };
  if (!response.ok || !payload.url || !payload.mediaType) {
    throw new Error(payload.error || 'Upload failed.');
  }
  return { url: payload.url, mediaType: payload.mediaType };
}

// ---------- Three-Owner Super Admin & Platform Config ----------

export async function resolveOwnerStatus(user: User | null): Promise<{
  isOwner: boolean;
  isPrimary: boolean;
  ownersConfig: SiteOwnersConfig | null;
}> {
  if (!user || !user.emailVerified || !user.email) {
    return { isOwner: false, isPrimary: false, ownersConfig: null };
  }
  const normalizedUserEmail = user.email.trim().toLowerCase();
  const primary = normalizedUserEmail === PRIMARY_OWNER_EMAIL.toLowerCase();
  try {
    const snap = await getDoc(doc(db, 'siteConfig', 'owners'));
    if (snap.exists()) {
      const cfg = snap.data() as SiteOwnersConfig;
      const sec = (cfg.secondaryEmail || '').trim().toLowerCase();
      const tert = (cfg.tertiaryEmail || '').trim().toLowerCase();
      const isSecond = Boolean(sec && normalizedUserEmail === sec);
      const isThird = Boolean(tert && normalizedUserEmail === tert);
      return {
        isOwner: primary || isSecond || isThird,
        isPrimary: primary,
        ownersConfig: {
          ...cfg,
          secondaryEmail: cfg.secondaryEmail || '',
          tertiaryEmail: cfg.tertiaryEmail || '',
        },
      };
    }
    return {
      isOwner: primary,
      isPrimary: primary,
      ownersConfig: primary
        ? { primaryEmail: PRIMARY_OWNER_EMAIL, secondaryEmail: '', tertiaryEmail: '' }
        : null,
    };
  } catch {
    return { isOwner: primary, isPrimary: primary, ownersConfig: null };
  }
}

export async function saveOwnerAdminEmails(params: {
  secondaryEmailRaw: string;
  tertiaryEmailRaw: string;
  user: User;
}): Promise<SiteOwnersConfig> {
  const path = 'siteConfig/owners';
  const secondaryEmail = clampString(params.secondaryEmailRaw.trim().toLowerCase(), 120);
  const tertiaryEmail = clampString(params.tertiaryEmailRaw.trim().toLowerCase(), 120);
  try {
    await setDoc(doc(db, 'siteConfig', 'owners'), {
      primaryEmail: PRIMARY_OWNER_EMAIL,
      secondaryEmail,
      tertiaryEmail,
      updatedBy: params.user.uid,
      updatedAt: serverTimestamp(),
    });
    return { primaryEmail: PRIMARY_OWNER_EMAIL, secondaryEmail, tertiaryEmail };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveSecondaryOwnerEmail(
  secondaryEmailRaw: string,
  user: User,
  tertiaryEmailRaw = '',
): Promise<SiteOwnersConfig> {
  return saveOwnerAdminEmails({
    secondaryEmailRaw,
    tertiaryEmailRaw,
    user,
  });
}

export async function fetchPlatformConfig(): Promise<PlatformCommerceConfig> {
  try {
    const snap = await getDoc(doc(db, 'platformConfig', 'commerce'));
    if (!snap.exists()) return DEFAULT_PLATFORM_CONFIG;
    const raw = snap.data() as Partial<PlatformCommerceConfig>;
    return {
      ...DEFAULT_PLATFORM_CONFIG,
      ...raw,
      defaultCommissionPct: Math.max(10, Number(raw.defaultCommissionPct ?? 10)),
      vipBookingCommissionPct: Math.max(10, Number(raw.vipBookingCommissionPct ?? 10)),
      payoutTermsNote:
        typeof raw.payoutTermsNote === 'string' && raw.payoutTermsNote.trim().length > 0
          ? raw.payoutTermsNote
          : DEFAULT_PAYOUT_TERMS_NOTE,
    };
  } catch {
    return DEFAULT_PLATFORM_CONFIG;
  }
}

export async function savePlatformConfig(
  cfg: PlatformCommerceConfig,
  user: User,
): Promise<PlatformCommerceConfig> {
  const path = 'platformConfig/commerce';
  const cleanCategoryRates: Record<string, number> = {};
  for (const [k, v] of Object.entries(cfg.categoryRates || {})) {
    const num = Number(v);
    if (Number.isFinite(num) && num >= 0 && num <= 50) {
      cleanCategoryRates[k] = Math.max(10, Number(num.toFixed(2)));
    }
  }
  const payload = {
    platformName: clampString(cfg.platformName || 'R&R AUTOBODY', 60),
    heroHeadline: clampString(cfg.heroHeadline, 160),
    heroSubheadline: clampString(cfg.heroSubheadline, 360),
    announcementBanner: clampString(cfg.announcementBanner, 200),
    defaultCommissionPct: Math.max(10, Math.min(50, Number(cfg.defaultCommissionPct.toFixed(2)))),
    categoryRates: cleanCategoryRates,
    requireSellerApproval: Boolean(cfg.requireSellerApproval),
    featuredCategories: cfg.featuredCategories.slice(0, 20).map((c) => clampString(c, 64)),
    vipBookingCommissionPct: Math.max(
      10,
      Math.min(50, Number((cfg.vipBookingCommissionPct ?? 10).toFixed(2))),
    ),
    featuredServiceFeeUsd: Math.max(
      0,
      Math.min(5000, Number((cfg.featuredServiceFeeUsd ?? 49).toFixed(2))),
    ),
    sponsoredBusinessFeeUsd: Math.max(
      0,
      Math.min(10000, Number((cfg.sponsoredBusinessFeeUsd ?? 99).toFixed(2))),
    ),
    premiumMembershipFeeUsd: Math.max(
      0,
      Math.min(5000, Number((cfg.premiumMembershipFeeUsd ?? 79).toFixed(2))),
    ),
    payoutTermsNote: clampString(cfg.payoutTermsNote ?? DEFAULT_PAYOUT_TERMS_NOTE, 1500),
    updatedBy: user.uid,
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'platformConfig', 'commerce'), payload);
    return { ...cfg, ...payload };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function getCommissionRateForCategory(
  config: PlatformCommerceConfig,
  category: MarketplaceCategory,
): number {
  const catRate = config.categoryRates[category];
  if (typeof catRate === 'number' && Number.isFinite(catRate) && catRate >= 0 && catRate <= 50) {
    return Math.max(10, catRate);
  }
  return Math.max(10, config.defaultCommissionPct || 10);
}

// ---------- Square Payments, Receipts & Admin Copy Ledger ----------

export async function squareCheckoutRequest(params: {
  user: User;
  title: string;
  unitPrice: number;
  quantity: number;
  commissionPct?: number;
  transactionType: 'marketplace' | 'vip_custom' | 'directory_booking';
}): Promise<{
  grossAmount: number;
  commissionPct: number;
  platformFee: number;
  netEarnings: number;
  paymentProvider: 'square' | 'square_ledger';
  paymentStatus: 'paid';
  receiptNumber: string;
  checkoutUrl: string | null;
  squarePaymentId: string;
}> {
  const idToken = await params.user.getIdToken();
  const res = await fetch('/api/payments/square-checkout', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify({
      title: params.title,
      unitPrice: params.unitPrice,
      quantity: params.quantity,
      commissionPct: Math.max(10, params.commissionPct ?? 10),
      transactionType: params.transactionType,
    }),
  });
  const payload = (await res.json()) as {
    grossAmount: number;
    commissionPct: number;
    platformFee: number;
    netEarnings: number;
    paymentProvider: 'square' | 'square_ledger';
    paymentStatus: 'paid';
    receiptNumber: string;
    checkoutUrl: string | null;
    squarePaymentId: string;
    error?: string;
  };
  if (!res.ok) {
    throw new Error(payload.error || 'Square checkout failed.');
  }
  return payload;
}

export async function connectSquarePayoutAccount(params: {
  user: User;
  squareEmail: string;
  squareAccountId?: string;
}): Promise<{
  squareConnected: boolean;
  squareAccountId: string;
  squareEmail: string;
  squareConfigured: boolean;
  squareEnvironment: string;
  dashboardUrl: string;
}> {
  const idToken = await params.user.getIdToken();
  const res = await fetch('/api/payments/square-connect', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify({
      squareEmail: params.squareEmail,
      squareAccountId: params.squareAccountId || '',
    }),
  });
  const payload = (await res.json()) as {
    connected?: boolean;
    squareAccountId?: string;
    squareEmail?: string;
    squareConfigured?: boolean;
    squareEnvironment?: string;
    dashboardUrl?: string;
    error?: string;
  };
  if (!res.ok || !payload.connected || !payload.squareAccountId || !payload.squareEmail) {
    throw new Error(payload.error || 'Unable to connect Square account.');
  }

  const uid = sanitizeId(params.user.uid);
  try {
    await updateDoc(doc(db, 'users', uid), {
      squareConnected: true,
      squareAccountId: clampString(payload.squareAccountId, 128),
      squareEmail: clampString(payload.squareEmail, 120),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }

  return {
    squareConnected: true,
    squareAccountId: payload.squareAccountId,
    squareEmail: payload.squareEmail,
    squareConfigured: Boolean(payload.squareConfigured),
    squareEnvironment: payload.squareEnvironment || 'sandbox',
    dashboardUrl: payload.dashboardUrl || 'https://squareup.com/dashboard',
  };
}

export async function disconnectSquarePayoutAccount(user: User): Promise<void> {
  const uid = sanitizeId(user.uid);
  try {
    await updateDoc(doc(db, 'users', uid), {
      squareConnected: false,
      squareAccountId: '',
      squareEmail: '',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function recordAdminCopy(params: {
  recordType: 'service' | 'order';
  sourceCollection: AdminCopyRecord['sourceCollection'];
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
  paymentProvider: 'square' | 'square_ledger' | 'none';
  paymentStatus: 'paid' | 'refunded' | 'n_a';
  receiptNumber?: string;
  receiptUrl?: string;
  squarePaymentId?: string;
  summary: string;
}): Promise<void> {
  const id = sanitizeId(`acp_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`);
  try {
    await setDoc(doc(db, 'adminCopies', id), {
      id,
      recordType: params.recordType,
      sourceCollection: params.sourceCollection,
      sourceId: sanitizeId(params.sourceId),
      title: clampString(params.title || 'Service Record', 140),
      actorUid: params.actorUid,
      actorName: safeAuthorName(params.actorName),
      providerUid: params.providerUid,
      providerName: safeAuthorName(params.providerName || params.actorName),
      grossAmount: Math.max(0, Number(params.grossAmount.toFixed(2))),
      commissionPct: Math.max(0, Math.min(50, Number(params.commissionPct.toFixed(2)))),
      platformFee: Math.max(0, Number(params.platformFee.toFixed(2))),
      netAmount: Math.max(0, Number(params.netAmount.toFixed(2))),
      paymentProvider: params.paymentProvider,
      paymentStatus: params.paymentStatus,
      receiptNumber: clampString(params.receiptNumber || '', 40),
      receiptUrl: clampString(params.receiptUrl || '', 400),
      squarePaymentId: clampString(params.squarePaymentId || '', 128),
      summary: clampString(params.summary || '', 400),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    console.warn('Admin copy write skipped:', err);
  }
}

export async function ownerFetchAdminCopies(): Promise<AdminCopyRecord[]> {
  try {
    const snap = await getDocs(query(collection(db, 'adminCopies'), limit(200)));
    return sortByCreatedDesc(snap.docs.map((d) => d.data() as AdminCopyRecord));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'adminCopies');
  }
}

export async function ownerFetchAllDirectoryBookings(): Promise<DirectoryBookingRequest[]> {
  try {
    const snap = await getDocs(query(collection(db, 'directoryBookings'), limit(120)));
    return sortByCreatedDesc(snap.docs.map((d) => d.data() as DirectoryBookingRequest));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'directoryBookings');
  }
}

// ---------- User Accounts, Profiles, Follows, Blocks & Saved ----------

export async function ensureUserAccountDocs(
  user: User,
  overrides?: {
    displayName?: string;
    username?: string;
    accountType?: AccountType;
    businessName?: string;
  },
): Promise<{ privateAccount: UserPrivateAccount; profile: PublicProfile }> {
  const uid = sanitizeId(user.uid);
  const privRef = doc(db, 'users', uid);
  const pubRef = doc(db, 'publicProfiles', uid);

  const [privSnap, pubSnap] = await Promise.all([getDoc(privRef), getDoc(pubRef)]);

  let privateAccount: UserPrivateAccount;
  if (privSnap.exists()) {
    privateAccount = privSnap.data() as UserPrivateAccount;
  } else {
    const initPriv: UserPrivateAccount = {
      uid,
      email: clampString(user.email || 'member@apexline.auto', 120),
      phone: '',
      location: '',
      accountStatus: 'active',
      sellerStatus: 'none',
      stripeConnected: false,
      stripeAccountId: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    try {
      await setDoc(privRef, initPriv);
      privateAccount = initPriv;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `users/${uid}`);
    }
  }

  let profile: PublicProfile;
  if (pubSnap.exists()) {
    profile = pubSnap.data() as PublicProfile;
  } else {
    const displayName = safeAuthorName(overrides?.displayName || user.displayName || 'Driver');
    const username = safeUsername(overrides?.username || displayName, uid);
    const initPub: PublicProfile = {
      uid,
      username,
      displayName,
      accountType: overrides?.accountType || 'enthusiast',
      roles: [],
      location: '',
      storefrontEnabled: false,
      avatarUrl: '',
      coverUrl: DEFAULT_COVER_BANNER,
      bio: '',
      interests: [],
      isPrivate: false,
      isFeatured: false,
      verifiedBadge: false,
      followersCount: 0,
      followingCount: 0,
      businessName: clampString(overrides?.businessName || '', PLATFORM_LIMITS.businessNameMax),
      businessLocation: '',
      businessPhone: '',
      businessHours: '',
      servicesOffered: [],
      visibility: 'public',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    try {
      await setDoc(pubRef, initPub);
      profile = initPub;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `publicProfiles/${uid}`);
    }
  }

  return { privateAccount, profile };
}

export async function fetchAllPublicProfiles(): Promise<PublicProfile[]> {
  const path = 'publicProfiles';
  try {
    const q = query(collection(db, path), where('visibility', '==', 'public'), limit(80));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as PublicProfile);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchMyPrivateAccount(uid: string): Promise<UserPrivateAccount | null> {
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    return snap.exists() ? (snap.data() as UserPrivateAccount) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `users/${uid}`);
  }
}

export async function updateMyProfile(
  user: User,
  updates: Partial<{
    username: string;
    displayName: string;
    accountType: AccountType;
    roles: string[];
    location: string;
    storefrontEnabled: boolean;
    avatarUrl: string;
    coverUrl: string;
    bio: string;
    interests: string[];
    isPrivate: boolean;
    businessName: string;
    businessLocation: string;
    businessPhone: string;
    businessHours: string;
    servicesOffered: string[];
  }>,
  privateUpdates?: Partial<{ phone: string; location: string; sellerStatus: SellerStatus }>,
): Promise<void> {
  const uid = sanitizeId(user.uid);
  const batch = writeBatch(db);

  const pubFields: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (updates.username !== undefined) pubFields.username = safeUsername(updates.username, uid);
  if (updates.displayName !== undefined) pubFields.displayName = safeAuthorName(updates.displayName);
  if (updates.accountType !== undefined) pubFields.accountType = updates.accountType;
  if (updates.roles !== undefined) {
    pubFields.roles = updates.roles.slice(0, 10).map((r) => clampString(r, 32)).filter(Boolean);
  }
  if (updates.location !== undefined) {
    pubFields.location = clampString(updates.location, PLATFORM_LIMITS.locationMax);
  }
  if (updates.storefrontEnabled !== undefined) {
    pubFields.storefrontEnabled = Boolean(updates.storefrontEnabled);
  }
  if (updates.avatarUrl !== undefined) pubFields.avatarUrl = clampString(updates.avatarUrl, 240);
  if (updates.coverUrl !== undefined) pubFields.coverUrl = clampString(updates.coverUrl, 240);
  if (updates.bio !== undefined) pubFields.bio = clampString(updates.bio, PLATFORM_LIMITS.bioMax);
  if (updates.interests !== undefined) {
    pubFields.interests = updates.interests.slice(0, 12).map((i) => clampString(i, 40)).filter(Boolean);
  }
  if (updates.isPrivate !== undefined) pubFields.isPrivate = Boolean(updates.isPrivate);
  if (updates.businessName !== undefined) {
    pubFields.businessName = clampString(updates.businessName, PLATFORM_LIMITS.businessNameMax);
  }
  if (updates.businessLocation !== undefined) {
    pubFields.businessLocation = clampString(updates.businessLocation, PLATFORM_LIMITS.locationMax);
  }
  if (updates.businessPhone !== undefined) pubFields.businessPhone = clampString(updates.businessPhone, 32);
  if (updates.businessHours !== undefined) pubFields.businessHours = clampString(updates.businessHours, 100);
  if (updates.servicesOffered !== undefined) {
    pubFields.servicesOffered = updates.servicesOffered
      .slice(0, 12)
      .map((s) => clampString(s, 60))
      .filter(Boolean);
  }

  batch.update(doc(db, 'publicProfiles', uid), pubFields);

  if (privateUpdates) {
    const privFields: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (privateUpdates.phone !== undefined) privFields.phone = clampString(privateUpdates.phone, 32);
    if (privateUpdates.location !== undefined) {
      privFields.location = clampString(privateUpdates.location, PLATFORM_LIMITS.locationMax);
    }
    if (privateUpdates.sellerStatus !== undefined && privateUpdates.sellerStatus !== 'approved') {
      privFields.sellerStatus = privateUpdates.sellerStatus;
    }
    batch.update(doc(db, 'users', uid), privFields);
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `publicProfiles/${uid}`);
  }
}

export async function fetchFollowingIds(uid: string): Promise<string[]> {
  try {
    const snap = await getDocs(query(collection(db, 'users', uid, 'following'), limit(100)));
    return snap.docs.map((d) => d.id);
  } catch {
    return [];
  }
}

export async function fetchProfileFollowers(uid: string): Promise<FollowEdge[]> {
  try {
    const snap = await getDocs(query(collection(db, 'publicProfiles', uid, 'followers'), limit(50)));
    return snap.docs.map((d) => d.data() as FollowEdge);
  } catch {
    return [];
  }
}

export async function toggleFollowUser(params: {
  myProfile: PublicProfile;
  targetProfile: PublicProfile;
  currentlyFollowing: boolean;
}): Promise<void> {
  const { myProfile, targetProfile, currentlyFollowing } = params;
  if (myProfile.uid === targetProfile.uid) return;

  const batch = writeBatch(db);
  const myFollowingRef = doc(db, 'users', myProfile.uid, 'following', targetProfile.uid);
  const targetFollowerRef = doc(db, 'publicProfiles', targetProfile.uid, 'followers', myProfile.uid);
  const myPubRef = doc(db, 'publicProfiles', myProfile.uid);
  const targetPubRef = doc(db, 'publicProfiles', targetProfile.uid);

  if (currentlyFollowing) {
    batch.delete(myFollowingRef);
    batch.delete(targetFollowerRef);
    batch.update(targetPubRef, { followersCount: increment(-1), updatedAt: serverTimestamp() });
    batch.update(myPubRef, { followingCount: increment(-1), updatedAt: serverTimestamp() });
  } else {
    batch.set(myFollowingRef, {
      uid: targetProfile.uid,
      displayName: safeAuthorName(targetProfile.displayName),
      username: targetProfile.username,
      avatarUrl: clampString(targetProfile.avatarUrl, 240),
      createdAt: serverTimestamp(),
    });
    batch.set(targetFollowerRef, {
      uid: myProfile.uid,
      displayName: safeAuthorName(myProfile.displayName),
      username: myProfile.username,
      avatarUrl: clampString(myProfile.avatarUrl, 240),
      createdAt: serverTimestamp(),
    });
    batch.update(targetPubRef, { followersCount: increment(1), updatedAt: serverTimestamp() });
    batch.update(myPubRef, { followingCount: increment(1), updatedAt: serverTimestamp() });
  }

  try {
    await batch.commit();
    if (!currentlyFollowing) {
      await sendNotification({
        recipientId: targetProfile.uid,
        actorId: myProfile.uid,
        actorName: myProfile.displayName,
        type: 'follow',
        title: `${myProfile.displayName} started following you`,
        body: `@${myProfile.username} followed your automotive profile.`,
        targetPath: `profile:${myProfile.uid}`,
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${myProfile.uid}/following/${targetProfile.uid}`);
  }
}

export async function fetchBlockedUids(uid: string): Promise<string[]> {
  try {
    const snap = await getDocs(query(collection(db, 'users', uid, 'blocked'), limit(100)));
    return snap.docs.map((d) => d.id);
  } catch {
    return [];
  }
}

export async function blockUser(myUid: string, targetUid: string): Promise<void> {
  if (myUid === targetUid) return;
  try {
    await setDoc(doc(db, 'users', myUid, 'blocked', targetUid), {
      blockedUid: targetUid,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `users/${myUid}/blocked/${targetUid}`);
  }
}

export async function unblockUser(myUid: string, targetUid: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'users', myUid, 'blocked', targetUid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `users/${myUid}/blocked/${targetUid}`);
  }
}

export async function fetchSavedPostIds(uid: string): Promise<string[]> {
  try {
    const snap = await getDocs(query(collection(db, 'users', uid, 'savedPosts'), limit(100)));
    return snap.docs.map((d) => d.id);
  } catch {
    return [];
  }
}

export async function toggleSavePost(uid: string, postId: string, currentlySaved: boolean): Promise<void> {
  const ref = doc(db, 'users', uid, 'savedPosts', postId);
  try {
    if (currentlySaved) {
      await deleteDoc(ref);
    } else {
      await setDoc(ref, { postId, createdAt: serverTimestamp() });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}/savedPosts/${postId}`);
  }
}

// ---------- Social Feed Posts, Likes & Threaded Comments ----------

export async function fetchFeedPosts(): Promise<SocialPost[]> {
  const path = 'posts';
  try {
    const snap = await getDocs(
      query(collection(db, path), where('visibility', '==', 'public'), limit(60)),
    );
    return sortByCreatedDesc(snap.docs.map((d) => d.data() as SocialPost));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createSocialPost(params: {
  author: PublicProfile;
  caption: string;
  mediaUrls: string[];
  mediaType: 'text' | 'image' | 'video';
  vehicleTag: string;
  location?: string;
  taggedUsers: string[];
  taggedBrands: string[];
  hashtags: string[];
}): Promise<SocialPost> {
  const id = sanitizeId(`pst_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`);
  const post: SocialPost = {
    id,
    authorId: params.author.uid,
    authorName: safeAuthorName(params.author.displayName),
    authorUsername: params.author.username,
    authorAvatar: clampString(params.author.avatarUrl, 240),
    authorAccountType: params.author.accountType,
    caption: clampString(params.caption, PLATFORM_LIMITS.postCaptionMax),
    mediaUrls: params.mediaUrls.slice(0, 10).map((u) => clampString(u, 240)).filter(Boolean),
    mediaType: params.mediaType,
    vehicleTag: clampString(params.vehicleTag, 100),
    location: clampString(params.location || '', 100),
    isFeatured: false,
    taggedUsers: params.taggedUsers.slice(0, 10).map((u) => clampString(u, 40)).filter(Boolean),
    taggedBrands: params.taggedBrands.slice(0, 10).map((b) => clampString(b, 40)).filter(Boolean),
    hashtags: params.hashtags.slice(0, 12).map((h) => clampString(h.replace(/^#/, ''), 40)).filter(Boolean),
    likesCount: 0,
    commentsCount: 0,
    sharesCount: 0,
    visibility: 'public',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'posts', id), post);
    return post;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `posts/${id}`);
  }
}

export async function ownerFeaturePost(postId: string, isFeatured: boolean): Promise<void> {
  try {
    await updateDoc(doc(db, 'posts', postId), {
      isFeatured,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `posts/${postId}`);
  }
}

export async function deleteSocialPost(postId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'posts', postId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `posts/${postId}`);
  }
}

export async function checkLikedDoc(
  collectionName: 'posts' | 'reels',
  targetId: string,
  uid: string,
): Promise<boolean> {
  try {
    const snap = await getDoc(doc(db, collectionName, targetId, 'likes', uid));
    return snap.exists();
  } catch {
    return false;
  }
}

export async function toggleLikeTarget(params: {
  collectionName: 'posts' | 'reels';
  targetId: string;
  targetAuthorId: string;
  actor: PublicProfile;
  currentlyLiked: boolean;
}): Promise<void> {
  const { collectionName, targetId, targetAuthorId, actor, currentlyLiked } = params;
  const batch = writeBatch(db);
  const parentRef = doc(db, collectionName, targetId);
  const likeRef = doc(db, collectionName, targetId, 'likes', actor.uid);

  if (currentlyLiked) {
    batch.delete(likeRef);
    batch.update(parentRef, { likesCount: increment(-1), updatedAt: serverTimestamp() });
  } else {
    batch.set(likeRef, { userId: actor.uid, createdAt: serverTimestamp() });
    batch.update(parentRef, { likesCount: increment(1), updatedAt: serverTimestamp() });
  }

  try {
    await batch.commit();
    if (!currentlyLiked && targetAuthorId !== actor.uid) {
      await sendNotification({
        recipientId: targetAuthorId,
        actorId: actor.uid,
        actorName: actor.displayName,
        type: 'like',
        title: `${actor.displayName} liked your ${collectionName === 'posts' ? 'post' : 'reel'}`,
        body: `@${actor.username} liked your automotive build.`,
        targetPath: `${collectionName}:${targetId}`,
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${collectionName}/${targetId}/likes/${actor.uid}`);
  }
}

export async function incrementShareCount(
  collectionName: 'posts' | 'reels',
  targetId: string,
  targetAuthorId: string,
  actor?: PublicProfile | null,
): Promise<void> {
  try {
    await updateDoc(doc(db, collectionName, targetId), {
      sharesCount: increment(1),
      updatedAt: serverTimestamp(),
    });
    if (actor && targetAuthorId !== actor.uid) {
      await sendNotification({
        recipientId: targetAuthorId,
        actorId: actor.uid,
        actorName: actor.displayName,
        type: 'share',
        title: `${actor.displayName} shared your ${collectionName === 'posts' ? 'post' : 'reel'}`,
        body: 'Your automotive content was shared.',
        targetPath: `${collectionName}:${targetId}`,
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${collectionName}/${targetId}`);
  }
}

export async function fetchComments(
  collectionName: 'posts' | 'reels',
  targetId: string,
): Promise<SocialComment[]> {
  try {
    const snap = await getDocs(
      query(
        collection(db, collectionName, targetId, 'comments'),
        where('visibility', '==', 'public'),
        limit(50),
      ),
    );
    return snap.docs
      .map((d) => d.data() as SocialComment)
      .sort((a, b) => {
        const aSec = (a.createdAt as { seconds?: number } | undefined)?.seconds ?? 0;
        const bSec = (b.createdAt as { seconds?: number } | undefined)?.seconds ?? 0;
        return aSec - bSec;
      });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `${collectionName}/${targetId}/comments`);
  }
}

export async function addComment(params: {
  collectionName: 'posts' | 'reels';
  targetId: string;
  targetAuthorId: string;
  parentCommentId?: string;
  text: string;
  actor: PublicProfile;
}): Promise<void> {
  const id = sanitizeId(`cmt_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`);
  const batch = writeBatch(db);
  batch.set(doc(db, params.collectionName, params.targetId, 'comments', id), {
    id,
    targetId: params.targetId,
    parentCommentId: params.parentCommentId || '',
    authorId: params.actor.uid,
    authorName: safeAuthorName(params.actor.displayName),
    authorUsername: params.actor.username,
    text: clampString(params.text, PLATFORM_LIMITS.commentMax),
    visibility: 'public',
    createdAt: serverTimestamp(),
  });
  batch.update(doc(db, params.collectionName, params.targetId), {
    commentsCount: increment(1),
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    if (params.targetAuthorId !== params.actor.uid) {
      await sendNotification({
        recipientId: params.targetAuthorId,
        actorId: params.actor.uid,
        actorName: params.actor.displayName,
        type: 'comment',
        title: `${params.actor.displayName} commented on your build`,
        body: clampString(params.text, 120),
        targetPath: `${params.collectionName}:${params.targetId}`,
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `${params.collectionName}/${params.targetId}/comments/${id}`);
  }
}

export async function deleteComment(
  collectionName: 'posts' | 'reels',
  targetId: string,
  commentId: string,
): Promise<void> {
  try {
    await deleteDoc(doc(db, collectionName, targetId, 'comments', commentId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `${collectionName}/${targetId}/comments/${commentId}`);
  }
}

// ---------- 24-Hour Stories, Views & Reactions ----------

export async function fetchActiveStories(): Promise<StoryItem[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'stories'), where('visibility', '==', 'public'), limit(50)),
    );
    const nowSec = Math.floor(Date.now() / 1000);
    return sortByCreatedDesc(
      snap.docs
        .map((d) => d.data() as StoryItem)
        .filter((s) => ((s.expiresAt as { seconds?: number } | undefined)?.seconds ?? 0) > nowSec),
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'stories');
  }
}

export async function createStory(params: {
  author: PublicProfile;
  mediaUrl: string;
  mediaType: 'image' | 'video';
  caption: string;
}): Promise<void> {
  const id = sanitizeId(`st_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`);
  const expiresAt = Timestamp.fromMillis(Date.now() + 24 * 60 * 60 * 1000);
  try {
    await setDoc(doc(db, 'stories', id), {
      id,
      authorId: params.author.uid,
      authorName: safeAuthorName(params.author.displayName),
      authorUsername: params.author.username,
      authorAvatar: clampString(params.author.avatarUrl, 240),
      mediaUrl: clampString(params.mediaUrl, 240),
      mediaType: params.mediaType,
      caption: clampString(params.caption, PLATFORM_LIMITS.storyCaptionMax),
      viewsCount: 0,
      visibility: 'public',
      createdAt: serverTimestamp(),
      expiresAt,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `stories/${id}`);
  }
}

export async function deleteStory(storyId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'stories', storyId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `stories/${storyId}`);
  }
}

export async function recordStoryView(storyId: string, viewer: PublicProfile): Promise<void> {
  const viewRef = doc(db, 'stories', storyId, 'views', viewer.uid);
  try {
    const existing = await getDoc(viewRef);
    if (existing.exists()) return;
    const batch = writeBatch(db);
    batch.set(viewRef, {
      uid: viewer.uid,
      displayName: safeAuthorName(viewer.displayName),
      username: viewer.username,
      viewedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'stories', storyId), { viewsCount: increment(1) });
    await batch.commit();
  } catch {
    // Ignore duplicate view races safely
  }
}

export async function fetchStoryViews(storyId: string): Promise<StoryView[]> {
  try {
    const snap = await getDocs(query(collection(db, 'stories', storyId, 'views'), limit(50)));
    return snap.docs.map((d) => d.data() as StoryView);
  } catch {
    return [];
  }
}

export async function fetchStoryReactions(storyId: string): Promise<StoryReaction[]> {
  try {
    const snap = await getDocs(query(collection(db, 'stories', storyId, 'reactions'), limit(50)));
    return snap.docs.map((d) => d.data() as StoryReaction);
  } catch {
    return [];
  }
}

export async function reactToStory(params: {
  story: StoryItem;
  actor: PublicProfile;
  reaction: string;
}): Promise<void> {
  const { story, actor, reaction } = params;
  try {
    await setDoc(doc(db, 'stories', story.id, 'reactions', actor.uid), {
      uid: actor.uid,
      displayName: safeAuthorName(actor.displayName),
      reaction: clampString(reaction, 16),
      createdAt: serverTimestamp(),
    });
    if (story.authorId !== actor.uid) {
      await sendNotification({
        recipientId: story.authorId,
        actorId: actor.uid,
        actorName: actor.displayName,
        type: 'story_reaction',
        title: `${actor.displayName} reacted ${reaction} to your story`,
        body: story.caption || '24h Story reaction',
        targetPath: `stories:${story.id}`,
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `stories/${story.id}/reactions/${actor.uid}`);
  }
}

// ---------- Vertical Reels ----------

export async function fetchReels(): Promise<ReelItem[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'reels'), where('visibility', '==', 'public'), limit(50)),
    );
    return sortByCreatedDesc(snap.docs.map((d) => d.data() as ReelItem));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'reels');
  }
}

export async function createReel(params: {
  author: PublicProfile;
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
}): Promise<void> {
  const id = sanitizeId(`rl_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`);
  const attachedPrice = Number(params.attachedPrice ?? 0);
  try {
    await setDoc(doc(db, 'reels', id), {
      id,
      authorId: params.author.uid,
      authorName: safeAuthorName(params.author.displayName),
      authorUsername: params.author.username,
      authorAvatar: clampString(params.author.avatarUrl, 240),
      videoUrl: clampString(params.videoUrl, 240),
      caption: clampString(params.caption, PLATFORM_LIMITS.reelCaptionMax),
      category: clampString(params.category, 60),
      hashtags: params.hashtags.slice(0, 12).map((h) => clampString(h.replace(/^#/, ''), 40)).filter(Boolean),
      attachedType: params.attachedType || 'none',
      attachedItemId: clampString(params.attachedItemId || '', 128),
      attachedTitle: clampString(params.attachedTitle || '', 120),
      attachedPrice: Number.isFinite(attachedPrice) ? Math.max(0, Math.min(2000000, Number(attachedPrice.toFixed(2)))) : 0,
      attachedProviderId: clampString(params.attachedProviderId || '', 128),
      attachedCategory: clampString(params.attachedCategory || '', 80),
      isFeatured: false,
      likesCount: 0,
      commentsCount: 0,
      sharesCount: 0,
      visibility: 'public',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `reels/${id}`);
  }
}

export async function ownerFeatureReel(reelId: string, isFeatured: boolean): Promise<void> {
  try {
    await updateDoc(doc(db, 'reels', reelId), {
      isFeatured,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `reels/${reelId}`);
  }
}

export async function deleteReel(reelId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'reels', reelId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `reels/${reelId}`);
  }
}

// ---------- Marketplace Listings, Reviews, Orders & Commissions ----------

export async function fetchMarketplaceListings(): Promise<MarketplaceListing[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'marketplaceListings'), where('visibility', '==', 'public'), limit(80)),
    );
    return sortByCreatedDesc(snap.docs.map((d) => d.data() as MarketplaceListing));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'marketplaceListings');
  }
}

export async function saveMarketplaceListing(params: {
  id?: string;
  seller: PublicProfile;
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
}): Promise<void> {
  const isEdit = Boolean(params.id);
  const id = sanitizeId(
    params.id || `lst_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
  );

  const fields = {
    title: clampString(params.title, PLATFORM_LIMITS.listingTitleMax),
    description: clampString(params.description, PLATFORM_LIMITS.listingDescMax),
    category: params.category,
    condition: params.condition,
    price: Math.max(1, Math.min(2000000, Number(params.price.toFixed(2)))),
    stockQty: Math.max(0, Math.min(10000, Math.round(params.stockQty))),
    imageUrls: params.imageUrls.slice(0, 6).map((u) => clampString(u, 240)).filter(Boolean),
    videoUrl: clampString(params.videoUrl, 240),
    location: clampString(params.location || params.seller.businessLocation || 'United States', 100),
    status: params.status,
    updatedAt: serverTimestamp(),
  };

  try {
    if (isEdit) {
      await updateDoc(doc(db, 'marketplaceListings', id), fields);
    } else {
      await setDoc(doc(db, 'marketplaceListings', id), {
        id,
        sellerId: params.seller.uid,
        sellerName: safeAuthorName(params.seller.businessName || params.seller.displayName),
        sellerUsername: params.seller.username,
        sellerAvatar: clampString(params.seller.avatarUrl, 240),
        ...fields,
        isFeatured: false,
        ratingAvg: 0,
        ratingCount: 0,
        visibility: 'public',
        createdAt: serverTimestamp(),
      });
    }
    const devFee = Number((fields.price * 0.1).toFixed(2));
    await recordAdminCopy({
      recordType: 'service',
      sourceCollection: 'marketplaceListings',
      sourceId: id,
      title: fields.title,
      actorUid: params.seller.uid,
      actorName: params.seller.businessName || params.seller.displayName,
      providerUid: params.seller.uid,
      providerName: params.seller.businessName || params.seller.displayName,
      grossAmount: fields.price,
      commissionPct: 10,
      platformFee: devFee,
      netAmount: Number((fields.price - devFee).toFixed(2)),
      paymentProvider: 'none',
      paymentStatus: 'n_a',
      summary: `${isEdit ? 'Updated' : 'Created'} ${fields.category} listing (${fields.condition}) • Stock ${fields.stockQty}`,
    });
  } catch (error) {
    handleFirestoreError(error, isEdit ? OperationType.UPDATE : OperationType.CREATE, `marketplaceListings/${id}`);
  }
}

export async function deleteMarketplaceListing(listingId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'marketplaceListings', listingId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `marketplaceListings/${listingId}`);
  }
}

export async function fetchListingReviews(listingId: string): Promise<ListingReview[]> {
  try {
    const snap = await getDocs(
      query(
        collection(db, 'marketplaceListings', listingId, 'reviews'),
        where('visibility', '==', 'public'),
        limit(40),
      ),
    );
    return sortByCreatedDesc(snap.docs.map((d) => d.data() as ListingReview));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `marketplaceListings/${listingId}/reviews`);
  }
}

export async function submitListingReview(params: {
  listing: MarketplaceListing;
  reviewer: PublicProfile;
  rating: number;
  comment: string;
}): Promise<void> {
  const reviewId = sanitizeId(params.reviewer.uid);
  const cleanRating = Math.max(1, Math.min(5, Math.round(params.rating)));
  const newCount = params.listing.ratingCount + 1;
  const newAvg = Number(
    (((params.listing.ratingAvg * params.listing.ratingCount) + cleanRating) / newCount).toFixed(2),
  );

  const batch = writeBatch(db);
  batch.set(doc(db, 'marketplaceListings', params.listing.id, 'reviews', reviewId), {
    id: reviewId,
    listingId: params.listing.id,
    reviewerId: params.reviewer.uid,
    reviewerName: safeAuthorName(params.reviewer.displayName),
    rating: cleanRating,
    comment: clampString(params.comment, 400),
    visibility: 'public',
    createdAt: serverTimestamp(),
  });
  batch.update(doc(db, 'marketplaceListings', params.listing.id), {
    ratingAvg: newAvg,
    ratingCount: newCount,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    if (params.listing.sellerId !== params.reviewer.uid) {
      await sendNotification({
        recipientId: params.listing.sellerId,
        actorId: params.reviewer.uid,
        actorName: params.reviewer.displayName,
        type: 'review',
        title: `New ${cleanRating}-star review on ${params.listing.title}`,
        body: clampString(params.comment, 120),
        targetPath: `listing:${params.listing.id}`,
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `marketplaceListings/${params.listing.id}/reviews/${reviewId}`);
  }
}

export async function purchaseMarketplaceListing(params: {
  listing: MarketplaceListing;
  buyer: PublicProfile;
  buyerUser: User;
  commissionPct: number;
  quantity: number;
  shippingAddress: string;
  notes: string;
}): Promise<{ order: MarketplaceOrder; checkoutUrl: string | null }> {
  const safeCommission = Math.max(10, params.commissionPct);
  const checkout = await squareCheckoutRequest({
    user: params.buyerUser,
    title: params.listing.title,
    unitPrice: params.listing.price,
    quantity: params.quantity,
    commissionPct: safeCommission,
    transactionType: 'marketplace',
  });

  const id = sanitizeId(`ord_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`);
  const orderNumber = checkout.receiptNumber;

  const order: MarketplaceOrder = {
    id,
    orderNumber,
    listingId: params.listing.id,
    listingTitle: clampString(params.listing.title, 120),
    listingImage: clampString(params.listing.imageUrls[0] || '', 240),
    category: params.listing.category,
    buyerId: params.buyer.uid,
    buyerName: safeAuthorName(params.buyer.displayName),
    sellerId: params.listing.sellerId,
    sellerName: safeAuthorName(params.listing.sellerName),
    quantity: params.quantity,
    unitPrice: params.listing.price,
    grossAmount: checkout.grossAmount,
    commissionPct: checkout.commissionPct,
    platformFee: checkout.platformFee,
    sellerEarnings: checkout.netEarnings,
    paymentProvider: checkout.paymentProvider,
    paymentStatus: 'paid',
    fulfillmentStatus: 'pending',
    shippingAddress: clampString(params.shippingAddress, PLATFORM_LIMITS.shippingMax),
    notes: clampString(params.notes, 400),
    disputeReason: '',
    receiptNumber: checkout.receiptNumber,
    receiptUrl: clampString(checkout.checkoutUrl || '', 400),
    squarePaymentId: checkout.squarePaymentId,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'marketplaceOrders', id), order);
    await Promise.all([
      recordAdminCopy({
        recordType: 'order',
        sourceCollection: 'marketplaceOrders',
        sourceId: id,
        title: `${params.quantity}x ${params.listing.title}`,
        actorUid: params.buyer.uid,
        actorName: params.buyer.displayName,
        providerUid: params.listing.sellerId,
        providerName: params.listing.sellerName,
        grossAmount: checkout.grossAmount,
        commissionPct: checkout.commissionPct,
        platformFee: checkout.platformFee,
        netAmount: checkout.netEarnings,
        paymentProvider: checkout.paymentProvider,
        paymentStatus: 'paid',
        receiptNumber: checkout.receiptNumber,
        receiptUrl: checkout.checkoutUrl || '',
        squarePaymentId: checkout.squarePaymentId,
        summary: `Marketplace ${params.listing.category} • Ship: ${clampString(params.shippingAddress, 80)}`,
      }),
      sendNotification({
        recipientId: params.listing.sellerId,
        actorId: params.buyer.uid,
        actorName: params.buyer.displayName,
        type: 'sale',
        title: `New Sale ${orderNumber} · $${checkout.netEarnings.toFixed(2)} net`,
        body: `${params.buyer.displayName} ordered ${params.quantity}x ${params.listing.title} (${checkout.commissionPct}% developer fee applied).`,
        targetPath: `seller`,
      }),
      sendNotification({
        recipientId: params.buyer.uid,
        actorId: params.buyer.uid,
        actorName: params.buyer.displayName,
        type: 'purchase',
        title: `Receipt ${orderNumber} Confirmed`,
        body: `Your order for ${params.listing.title} ($${checkout.grossAmount.toFixed(2)}) via Square is confirmed.`,
        targetPath: `marketplace`,
      }),
    ]);
    return { order, checkoutUrl: checkout.checkoutUrl };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `marketplaceOrders/${id}`);
  }
}

export async function fetchBuyerOrders(uid: string): Promise<MarketplaceOrder[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'marketplaceOrders'), where('buyerId', '==', uid), limit(60)),
    );
    return sortByCreatedDesc(snap.docs.map((d) => d.data() as MarketplaceOrder));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'marketplaceOrders');
  }
}

export async function fetchSellerOrders(uid: string): Promise<MarketplaceOrder[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'marketplaceOrders'), where('sellerId', '==', uid), limit(60)),
    );
    return sortByCreatedDesc(snap.docs.map((d) => d.data() as MarketplaceOrder));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'marketplaceOrders');
  }
}

export async function updateOrderFulfillment(
  orderId: string,
  fulfillmentStatus: MarketplaceOrder['fulfillmentStatus'],
): Promise<void> {
  try {
    await updateDoc(doc(db, 'marketplaceOrders', orderId), {
      fulfillmentStatus,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `marketplaceOrders/${orderId}`);
  }
}

export async function openOrderDispute(orderId: string, reason: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'marketplaceOrders', orderId), {
      paymentStatus: 'disputed',
      disputeReason: clampString(reason, 400),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `marketplaceOrders/${orderId}`);
  }
}

// ---------- Stripe Connect Seller Payout Onboarding ----------

export async function startStripeConnectOnboarding(user: User): Promise<{
  configured: boolean;
  onboardingUrl?: string;
  stripeAccountId?: string;
  message?: string;
}> {
  const idToken = await user.getIdToken();
  const res = await fetch('/api/stripe/connect-onboarding', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify({}),
  });
  const data = (await res.json()) as {
    configured?: boolean;
    onboardingUrl?: string;
    stripeAccountId?: string;
    message?: string;
    error?: string;
  };
  if (!res.ok) {
    throw new Error(data.error || 'Unable to start Stripe Connect onboarding.');
  }
  if (data.configured && data.stripeAccountId) {
    await updateDoc(doc(db, 'users', user.uid), {
      stripeConnected: true,
      stripeAccountId: clampString(data.stripeAccountId, 128),
      updatedAt: serverTimestamp(),
    });
  }
  return {
    configured: Boolean(data.configured),
    onboardingUrl: data.onboardingUrl,
    stripeAccountId: data.stripeAccountId,
    message: data.message,
  };
}

// ---------- Real-Time Private & Group Messaging ----------

export function getDirectThreadId(uidA: string, uidB: string): string {
  const sorted = [sanitizeId(uidA), sanitizeId(uidB)].sort();
  return `${sorted[0]}__${sorted[1]}`.slice(0, 128);
}

export function subscribeToThreads(
  uid: string,
  onThreads: (threads: ChatThread[]) => void,
): Unsubscribe {
  const q = query(
    collection(db, 'chatThreads'),
    where('participantIds', 'array-contains', uid),
    limit(50),
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const threads = snapshot.docs
        .map((d) => d.data() as ChatThread)
        .sort((a, b) => {
          const aSec = (a.lastMessageAt as { seconds?: number } | undefined)?.seconds ?? 0;
          const bSec = (b.lastMessageAt as { seconds?: number } | undefined)?.seconds ?? 0;
          return bSec - aSec;
        });
      onThreads(threads);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, 'chatThreads'),
  );
}

export function subscribeToMessages(
  threadId: string,
  onMessages: (messages: ChatMessage[]) => void,
): Unsubscribe {
  const q = query(
    collection(db, 'chatThreads', threadId, 'messages'),
    orderBy('createdAt', 'asc'),
    limit(80),
  );
  return onSnapshot(
    q,
    (snapshot) => onMessages(snapshot.docs.map((d) => d.data() as ChatMessage)),
    (error) => handleFirestoreError(error, OperationType.LIST, `chatThreads/${threadId}/messages`),
  );
}

export async function createOrGetGroupThread(params: {
  creator: PublicProfile;
  members: PublicProfile[];
  groupName: string;
}): Promise<ChatThread> {
  const allMembers = [params.creator, ...params.members.filter((m) => m.uid !== params.creator.uid)].slice(0, 12);
  const participantIds = allMembers.map((m) => m.uid);
  const participantNames: Record<string, string> = {};
  for (const m of allMembers) {
    participantNames[m.uid] = safeAuthorName(m.displayName);
  }
  const threadId = sanitizeId(`grp_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`);
  const thread: ChatThread = {
    id: threadId,
    isGroup: true,
    groupName: clampString(params.groupName || 'Garage Group Chat', 80),
    participantIds,
    participantNames,
    readBy: { [params.creator.uid]: new Date().toISOString() },
    lastMessageText: 'Group conversation created',
    lastSenderId: params.creator.uid,
    lastMessageAt: serverTimestamp(),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'chatThreads', threadId), thread);
    return thread;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `chatThreads/${threadId}`);
  }
}

export async function markThreadRead(threadId: string, existingReadBy: Record<string, string>, uid: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'chatThreads', threadId), {
      readBy: { ...existingReadBy, [uid]: new Date().toISOString() },
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Non-blocking read receipt
  }
}

export async function sendThreadMessage(params: {
  sender: PublicProfile;
  threadId: string;
  participantIds: string[];
  participantNames: Record<string, string>;
  isGroup: boolean;
  groupName: string;
  existingReadBy: Record<string, string>;
  threadExists: boolean;
  text: string;
  mediaUrl?: string;
  mediaType?: 'none' | 'image' | 'video';
  sharedListing?: MarketplaceListing | null;
}): Promise<void> {
  const msgId = sanitizeId(`msg_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`);
  const preview = clampString(
    params.text.trim() ||
      (params.sharedListing ? `Shared listing: ${params.sharedListing.title}` : 'Sent media'),
    240,
  );
  const nextReadBy = { ...params.existingReadBy, [params.sender.uid]: new Date().toISOString() };
  const threadRef = doc(db, 'chatThreads', params.threadId);
  const batch = writeBatch(db);

  if (!params.threadExists) {
    batch.set(threadRef, {
      id: params.threadId,
      isGroup: params.isGroup,
      groupName: clampString(params.groupName, 80),
      participantIds: params.participantIds,
      participantNames: params.participantNames,
      readBy: nextReadBy,
      lastMessageText: preview,
      lastSenderId: params.sender.uid,
      lastMessageAt: serverTimestamp(),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } else {
    batch.update(threadRef, {
      readBy: nextReadBy,
      lastMessageText: preview,
      lastSenderId: params.sender.uid,
      lastMessageAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  batch.set(doc(db, 'chatThreads', params.threadId, 'messages', msgId), {
    id: msgId,
    threadId: params.threadId,
    senderId: params.sender.uid,
    senderName: safeAuthorName(params.sender.displayName),
    text: clampString(params.text, PLATFORM_LIMITS.chatTextMax),
    mediaUrl: clampString(params.mediaUrl || '', 240),
    mediaType: params.mediaType || 'none',
    sharedListingId: params.sharedListing?.id || '',
    sharedListingTitle: clampString(params.sharedListing?.title || '', 120),
    sharedListingPrice: params.sharedListing?.price || 0,
    sharedListingImage: clampString(params.sharedListing?.imageUrls[0] || '', 240),
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    const others = params.participantIds.filter((id) => id !== params.sender.uid);
    await Promise.all(
      others.map((recipientId) =>
        sendNotification({
          recipientId,
          actorId: params.sender.uid,
          actorName: params.sender.displayName,
          type: params.sharedListing ? 'inquiry' : 'message',
          title: params.sharedListing
            ? `${params.sender.displayName} messaged about ${params.sharedListing.title}`
            : `New message from ${params.sender.displayName}`,
          body: preview,
          targetPath: `messages:${params.threadId}`,
        }),
      ),
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `chatThreads/${params.threadId}/messages/${msgId}`);
  }
}

// ---------- Notifications, Reports & Two-Owner Moderation ----------

export async function sendNotification(params: {
  recipientId: string;
  actorId: string;
  actorName: string;
  type: NotificationType;
  title: string;
  body: string;
  targetPath: string;
}): Promise<void> {
  const id = sanitizeId(`ntf_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`);
  try {
    await setDoc(doc(db, 'notifications', id), {
      id,
      recipientId: params.recipientId,
      actorId: params.actorId,
      actorName: safeAuthorName(params.actorName),
      type: params.type,
      title: clampString(params.title, 120),
      body: clampString(params.body, 240),
      targetPath: clampString(params.targetPath, 120),
      read: false,
      createdAt: serverTimestamp(),
    });
  } catch {
    // Notification delivery shouldn't crash primary user action
  }
}

export function subscribeToNotifications(
  uid: string,
  onItems: (items: NotificationItem[]) => void,
): Unsubscribe {
  const q = query(collection(db, 'notifications'), where('recipientId', '==', uid), limit(50));
  return onSnapshot(
    q,
    (snap) => onItems(sortByCreatedDesc(snap.docs.map((d) => d.data() as NotificationItem))),
    (error) => handleFirestoreError(error, OperationType.LIST, 'notifications'),
  );
}

export async function markNotificationRead(notifId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'notifications', notifId), { read: true });
  } catch {
    // Ignore minor errors
  }
}

export async function submitModerationReport(params: {
  reporter: PublicProfile;
  targetType: ModerationReport['targetType'];
  targetId: string;
  reason: string;
}): Promise<void> {
  const id = sanitizeId(`rpt_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`);
  try {
    await setDoc(doc(db, 'reports', id), {
      id,
      reporterId: params.reporter.uid,
      reporterName: safeAuthorName(params.reporter.displayName),
      targetType: params.targetType,
      targetId: sanitizeId(params.targetId),
      reason: clampString(params.reason, PLATFORM_LIMITS.reportReasonMax),
      status: 'open',
      resolutionNotes: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `reports/${id}`);
  }
}

// ---------- Owner Admin Operations (Three Authorized Owner Admins Only) ----------

export async function ownerFetchAllUsers(): Promise<UserPrivateAccount[]> {
  try {
    const snap = await getDocs(query(collection(db, 'users'), limit(150)));
    return sortByCreatedDesc(snap.docs.map((d) => d.data() as UserPrivateAccount));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'users');
  }
}

export async function ownerUpdateUserPermissions(
  uid: string,
  updates: { accountStatus?: AccountStatus; sellerStatus?: SellerStatus },
): Promise<void> {
  try {
    await updateDoc(doc(db, 'users', uid), {
      ...updates,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function ownerSetProfileBadges(
  uid: string,
  updates: { isFeatured?: boolean; verifiedBadge?: boolean },
): Promise<void> {
  try {
    await updateDoc(doc(db, 'publicProfiles', uid), {
      ...updates,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `publicProfiles/${uid}`);
  }
}

export async function ownerUpdateAnyUserProfile(
  targetUid: string,
  updates: Partial<{
    displayName: string;
    accountType: AccountType;
    roles: string[];
    location: string;
    storefrontEnabled: boolean;
    avatarUrl: string;
    coverUrl: string;
    bio: string;
    interests: string[];
    isPrivate: boolean;
    isFeatured: boolean;
    verifiedBadge: boolean;
    businessName: string;
    businessLocation: string;
    businessPhone: string;
    businessHours: string;
    servicesOffered: string[];
  }>,
): Promise<void> {
  const uid = sanitizeId(targetUid);
  const pubFields: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (updates.displayName !== undefined) pubFields.displayName = safeAuthorName(updates.displayName);
  if (updates.accountType !== undefined) pubFields.accountType = updates.accountType;
  if (updates.roles !== undefined) {
    pubFields.roles = updates.roles.slice(0, 10).map((r) => clampString(r, 32)).filter(Boolean);
  }
  if (updates.location !== undefined) {
    pubFields.location = clampString(updates.location, PLATFORM_LIMITS.locationMax);
  }
  if (updates.storefrontEnabled !== undefined) {
    pubFields.storefrontEnabled = Boolean(updates.storefrontEnabled);
  }
  if (updates.avatarUrl !== undefined) pubFields.avatarUrl = clampString(updates.avatarUrl, 240);
  if (updates.coverUrl !== undefined) pubFields.coverUrl = clampString(updates.coverUrl, 240);
  if (updates.bio !== undefined) pubFields.bio = clampString(updates.bio, PLATFORM_LIMITS.bioMax);
  if (updates.interests !== undefined) {
    pubFields.interests = updates.interests.slice(0, 12).map((i) => clampString(i, 40)).filter(Boolean);
  }
  if (updates.isPrivate !== undefined) pubFields.isPrivate = Boolean(updates.isPrivate);
  if (updates.isFeatured !== undefined) pubFields.isFeatured = Boolean(updates.isFeatured);
  if (updates.verifiedBadge !== undefined) pubFields.verifiedBadge = Boolean(updates.verifiedBadge);
  if (updates.businessName !== undefined) {
    pubFields.businessName = clampString(updates.businessName, PLATFORM_LIMITS.businessNameMax);
  }
  if (updates.businessLocation !== undefined) {
    pubFields.businessLocation = clampString(updates.businessLocation, PLATFORM_LIMITS.locationMax);
  }
  if (updates.businessPhone !== undefined) pubFields.businessPhone = clampString(updates.businessPhone, 32);
  if (updates.businessHours !== undefined) pubFields.businessHours = clampString(updates.businessHours, 100);
  if (updates.servicesOffered !== undefined) {
    pubFields.servicesOffered = updates.servicesOffered
      .slice(0, 12)
      .map((s) => clampString(s, 60))
      .filter(Boolean);
  }
  try {
    await updateDoc(doc(db, 'publicProfiles', uid), pubFields);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `publicProfiles/${uid}`);
  }
}

export async function ownerFetchAllChatThreads(): Promise<ChatThread[]> {
  try {
    const snap = await getDocs(query(collection(db, 'chatThreads'), limit(120)));
    return snap.docs
      .map((d) => d.data() as ChatThread)
      .sort((a, b) => {
        const aSec = (a.lastMessageAt as { seconds?: number } | undefined)?.seconds ?? 0;
        const bSec = (b.lastMessageAt as { seconds?: number } | undefined)?.seconds ?? 0;
        return bSec - aSec;
      });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'chatThreads');
  }
}

export async function ownerFetchThreadMessages(threadId: string): Promise<ChatMessage[]> {
  const cleanId = sanitizeId(threadId);
  try {
    const snap = await getDocs(
      query(
        collection(db, 'chatThreads', cleanId, 'messages'),
        orderBy('createdAt', 'asc'),
        limit(150),
      ),
    );
    return snap.docs.map((d) => d.data() as ChatMessage);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `chatThreads/${cleanId}/messages`);
  }
}

export async function ownerFetchAllNotifications(): Promise<NotificationItem[]> {
  try {
    const snap = await getDocs(query(collection(db, 'notifications'), limit(200)));
    return sortByCreatedDesc(snap.docs.map((d) => d.data() as NotificationItem));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'notifications');
  }
}

export async function ownerFetchAllStories(): Promise<StoryItem[]> {
  try {
    const snap = await getDocs(query(collection(db, 'stories'), limit(100)));
    return sortByCreatedDesc(snap.docs.map((d) => d.data() as StoryItem));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'stories');
  }
}

export async function ownerFeatureListing(
  listingId: string,
  updates: { isFeatured?: boolean; status?: ListingStatus },
): Promise<void> {
  try {
    await updateDoc(doc(db, 'marketplaceListings', listingId), {
      ...updates,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `marketplaceListings/${listingId}`);
  }
}

export async function ownerFetchAllOrders(): Promise<MarketplaceOrder[]> {
  try {
    const snap = await getDocs(query(collection(db, 'marketplaceOrders'), limit(100)));
    return sortByCreatedDesc(snap.docs.map((d) => d.data() as MarketplaceOrder));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'marketplaceOrders');
  }
}

export async function ownerResolveOrderDispute(params: {
  orderId: string;
  paymentStatus: MarketplaceOrder['paymentStatus'];
  fulfillmentStatus: MarketplaceOrder['fulfillmentStatus'];
  disputeReason: string;
}): Promise<void> {
  try {
    await updateDoc(doc(db, 'marketplaceOrders', params.orderId), {
      paymentStatus: params.paymentStatus,
      fulfillmentStatus: params.fulfillmentStatus,
      disputeReason: clampString(params.disputeReason, 400),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `marketplaceOrders/${params.orderId}`);
  }
}

export async function ownerFetchReports(): Promise<ModerationReport[]> {
  try {
    const snap = await getDocs(query(collection(db, 'reports'), limit(60)));
    return sortByCreatedDesc(snap.docs.map((d) => d.data() as ModerationReport));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'reports');
  }
}

export async function ownerUpdateReport(
  reportId: string,
  status: ModerationReport['status'],
  resolutionNotes: string,
): Promise<void> {
  try {
    await updateDoc(doc(db, 'reports', reportId), {
      status,
      resolutionNotes: clampString(resolutionNotes, 300),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `reports/${reportId}`);
  }
}

export async function fetchAnnouncements(): Promise<AnnouncementItem[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'announcements'), where('visibility', '==', 'public'), limit(20)),
    );
    return sortByCreatedDesc(snap.docs.map((d) => d.data() as AnnouncementItem));
  } catch {
    return [];
  }
}

export async function ownerPublishAnnouncement(params: {
  author: PublicProfile;
  title: string;
  message: string;
}): Promise<void> {
  const id = sanitizeId(`ann_${Date.now().toString(36)}`);
  try {
    await setDoc(doc(db, 'announcements', id), {
      id,
      authorId: params.author.uid,
      authorName: safeAuthorName(params.author.displayName),
      title: clampString(params.title, 120),
      message: clampString(params.message, 500),
      visibility: 'public',
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `announcements/${id}`);
  }
}

// ---------- R&R AUTOBODY Advertisements ----------

export async function fetchShopAds(): Promise<ShopAdvertisement[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'shopAds'), where('visibility', '==', 'public'), limit(30)),
    );
    return sortByCreatedDesc(snap.docs.map((d) => d.data() as ShopAdvertisement));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'shopAds');
  }
}

export async function saveShopAd(params: {
  id?: string;
  ownerId: string;
  businessName: string;
  title: string;
  subtitle: string;
  badgeLabel: string;
  imageUrl: string;
  ctaLabel: string;
  targetTab: ShopAdvertisement['targetTab'];
  targetId: string;
  isSponsored: boolean;
  active: boolean;
}): Promise<void> {
  const isEdit = Boolean(params.id);
  const id = sanitizeId(
    params.id || `ad_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
  );
  const editableFields = {
    businessName: clampString(params.businessName || 'R&R AUTOBODY', 80),
    title: clampString(params.title, 120),
    subtitle: clampString(params.subtitle, 280),
    badgeLabel: clampString(params.badgeLabel, 40),
    imageUrl: clampString(params.imageUrl, 240),
    ctaLabel: clampString(params.ctaLabel || 'Explore Offer', 40),
    targetTab: params.targetTab,
    targetId: clampString(params.targetId || '', 128),
    isSponsored: Boolean(params.isSponsored),
    active: Boolean(params.active),
    updatedAt: serverTimestamp(),
  };

  try {
    if (isEdit) {
      await updateDoc(doc(db, 'shopAds', id), editableFields);
    } else {
      await setDoc(doc(db, 'shopAds', id), {
        id,
        ownerId: params.ownerId,
        ...editableFields,
        visibility: 'public',
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, isEdit ? OperationType.UPDATE : OperationType.CREATE, `shopAds/${id}`);
  }
}

export async function deleteShopAd(adId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'shopAds', adId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `shopAds/${adId}`);
  }
}

// ---------- Car Show & VIP Customs Service Listings, Reviews & Quotes ----------

export async function fetchVipServices(): Promise<VipServiceListing[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'vipServices'), where('visibility', '==', 'public'), limit(60)),
    );
    return sortByCreatedDesc(snap.docs.map((d) => d.data() as VipServiceListing));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'vipServices');
  }
}

export async function saveVipService(params: {
  id?: string;
  provider: PublicProfile;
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
  status: 'active' | 'paused';
}): Promise<void> {
  const isEdit = Boolean(params.id);
  const id = sanitizeId(
    params.id || `vip_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
  );
  const editableFields = {
    category: params.category,
    specialties: params.specialties.slice(0, 16).map((s) => clampString(s, 80)).filter(Boolean),
    title: clampString(params.title, 120),
    description: clampString(params.description, PLATFORM_LIMITS.vipDescMax),
    customizationOptions: clampString(params.customizationOptions, PLATFORM_LIMITS.vipOptionsMax),
    startingPrice: Math.max(50, Math.min(2000000, Number(params.startingPrice.toFixed(2)))),
    estimatedTime: clampString(params.estimatedTime || '2-4 weeks', 80),
    imageUrls: params.imageUrls.slice(0, 6).map((u) => clampString(u, 240)).filter(Boolean),
    videoUrl: clampString(params.videoUrl || '', 240),
    location: clampString(params.location || params.provider.businessLocation || 'United States', 100),
    alcoholComplianceRequired: Boolean(params.alcoholComplianceRequired),
    status: params.status,
    updatedAt: serverTimestamp(),
  };

  try {
    if (isEdit) {
      await updateDoc(doc(db, 'vipServices', id), editableFields);
    } else {
      await setDoc(doc(db, 'vipServices', id), {
        id,
        providerId: params.provider.uid,
        providerName: safeAuthorName(params.provider.businessName || params.provider.displayName),
        providerUsername: params.provider.username,
        providerAvatar: clampString(params.provider.avatarUrl, 240),
        ...editableFields,
        isFeatured: false,
        isSponsored: false,
        ratingAvg: 0,
        ratingCount: 0,
        visibility: 'public',
        createdAt: serverTimestamp(),
      });
    }
    const devFee = Number((editableFields.startingPrice * 0.1).toFixed(2));
    await recordAdminCopy({
      recordType: 'service',
      sourceCollection: 'vipServices',
      sourceId: id,
      title: editableFields.title,
      actorUid: params.provider.uid,
      actorName: params.provider.businessName || params.provider.displayName,
      providerUid: params.provider.uid,
      providerName: params.provider.businessName || params.provider.displayName,
      grossAmount: editableFields.startingPrice,
      commissionPct: 10,
      platformFee: devFee,
      netAmount: Number((editableFields.startingPrice - devFee).toFixed(2)),
      paymentProvider: 'none',
      paymentStatus: 'n_a',
      summary: `${editableFields.category} • Est: ${editableFields.estimatedTime} • ${editableFields.location}`,
    });
  } catch (error) {
    handleFirestoreError(error, isEdit ? OperationType.UPDATE : OperationType.CREATE, `vipServices/${id}`);
  }
}

export async function deleteVipService(serviceId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'vipServices', serviceId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `vipServices/${serviceId}`);
  }
}

export async function ownerUpdateVipServiceFlags(
  serviceId: string,
  updates: { isFeatured?: boolean; isSponsored?: boolean; status?: 'active' | 'paused' },
): Promise<void> {
  try {
    await updateDoc(doc(db, 'vipServices', serviceId), {
      ...updates,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `vipServices/${serviceId}`);
  }
}

export async function fetchVipServiceReviews(serviceId: string): Promise<ListingReview[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'vipServices', serviceId, 'reviews'), where('visibility', '==', 'public'), limit(40)),
    );
    return sortByCreatedDesc(snap.docs.map((d) => d.data() as ListingReview));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `vipServices/${serviceId}/reviews`);
  }
}

export async function submitVipServiceReview(params: {
  service: VipServiceListing;
  reviewer: PublicProfile;
  rating: number;
  comment: string;
}): Promise<void> {
  const reviewId = sanitizeId(params.reviewer.uid);
  const cleanRating = Math.max(1, Math.min(5, Math.round(params.rating)));
  const newCount = params.service.ratingCount + 1;
  const newAvg = Number(
    (((params.service.ratingAvg * params.service.ratingCount) + cleanRating) / newCount).toFixed(2),
  );

  const batch = writeBatch(db);
  batch.set(doc(db, 'vipServices', params.service.id, 'reviews', reviewId), {
    id: reviewId,
    listingId: params.service.id,
    reviewerId: params.reviewer.uid,
    reviewerName: safeAuthorName(params.reviewer.displayName),
    rating: cleanRating,
    comment: clampString(params.comment, 400),
    visibility: 'public',
    createdAt: serverTimestamp(),
  });
  batch.update(doc(db, 'vipServices', params.service.id), {
    ratingAvg: newAvg,
    ratingCount: newCount,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    if (params.service.providerId !== params.reviewer.uid) {
      await sendNotification({
        recipientId: params.service.providerId,
        actorId: params.reviewer.uid,
        actorName: params.reviewer.displayName,
        type: 'review',
        title: `New ${cleanRating}-star VIP service review`,
        body: clampString(params.comment, 120),
        targetPath: `vip_customs`,
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `vipServices/${params.service.id}/reviews/${reviewId}`);
  }
}

export async function fetchMyCustomerVipQuotes(uid: string): Promise<VipQuoteRequest[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'vipQuotes'), where('customerId', '==', uid), limit(50)),
    );
    return sortByCreatedDesc(snap.docs.map((d) => d.data() as VipQuoteRequest));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'vipQuotes');
  }
}

export async function fetchProviderVipQuotes(uid: string): Promise<VipQuoteRequest[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'vipQuotes'), where('providerId', '==', uid), limit(50)),
    );
    return sortByCreatedDesc(snap.docs.map((d) => d.data() as VipQuoteRequest));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'vipQuotes');
  }
}

export async function ownerFetchAllVipQuotes(): Promise<VipQuoteRequest[]> {
  try {
    const snap = await getDocs(query(collection(db, 'vipQuotes'), limit(80)));
    return sortByCreatedDesc(snap.docs.map((d) => d.data() as VipQuoteRequest));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'vipQuotes');
  }
}

export async function submitVipQuoteRequest(params: {
  customer: PublicProfile;
  providerId: string;
  providerName: string;
  serviceId: string;
  serviceTitle: string;
  category: string;
  selectedStyles: string[];
  vehicleDetails: string;
  desiredModifications: string;
  customerPhotoUrls: string[];
  estimatedBudget: number;
  preferredDate: string;
  alcoholComplianceAccepted: boolean;
  vipCommissionPct: number;
}): Promise<void> {
  const id = sanitizeId(`vqt_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`);
  const budget = Math.max(50, Math.min(2000000, Number(params.estimatedBudget.toFixed(2))));

  try {
    await setDoc(doc(db, 'vipQuotes', id), {
      id,
      serviceId: clampString(params.serviceId || '', 128),
      serviceTitle: clampString(params.serviceTitle || params.category, 120),
      providerId: params.providerId,
      providerName: safeAuthorName(params.providerName),
      customerId: params.customer.uid,
      customerName: safeAuthorName(params.customer.displayName),
      category: clampString(params.category, 80),
      selectedStyles: params.selectedStyles.slice(0, 10).map((s) => clampString(s, 80)).filter(Boolean),
      vehicleDetails: clampString(params.vehicleDetails, 160),
      desiredModifications: clampString(params.desiredModifications, 1200),
      customerPhotoUrls: params.customerPhotoUrls.slice(0, 4).map((u) => clampString(u, 240)).filter(Boolean),
      estimatedBudget: budget,
      preferredDate: clampString(params.preferredDate || '', 40),
      alcoholComplianceAccepted: Boolean(params.alcoholComplianceAccepted),
      quotedPrice: 0,
      vipCommissionPct: Math.max(0, Math.min(50, Number(params.vipCommissionPct.toFixed(2)))),
      platformFee: 0,
      providerEarnings: 0,
      providerNotes: '',
      appointmentSlot: '',
      status: 'requested',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    if (params.providerId !== params.customer.uid) {
      await sendNotification({
        recipientId: params.providerId,
        actorId: params.customer.uid,
        actorName: params.customer.displayName,
        type: 'inquiry',
        title: `New VIP Custom Quote Request`,
        body: `${params.customer.displayName} requested ${params.category} for ${params.vehicleDetails}`,
        targetPath: 'vip_customs',
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `vipQuotes/${id}`);
  }
}

export async function providerRespondVipQuote(params: {
  quote: VipQuoteRequest;
  provider: PublicProfile;
  action: 'quoted' | 'declined';
  quotedPrice: number;
  vipCommissionPct: number;
  providerNotes: string;
  appointmentSlot: string;
}): Promise<void> {
  try {
    if (params.action === 'declined') {
      await updateDoc(doc(db, 'vipQuotes', params.quote.id), {
        providerNotes: clampString(params.providerNotes, 600),
        status: 'declined',
        updatedAt: serverTimestamp(),
      });
      await sendNotification({
        recipientId: params.quote.customerId,
        actorId: params.provider.uid,
        actorName: params.provider.displayName,
        type: 'inquiry',
        title: `Update on your VIP Quote`,
        body: `${params.provider.displayName} declined the quote request.`,
        targetPath: 'vip_customs',
      });
      return;
    }

    const cleanPrice = Math.max(50, Math.min(2000000, Number(params.quotedPrice.toFixed(2))));
    const pct = Math.max(0, Math.min(50, Number(params.vipCommissionPct.toFixed(2))));
    const platformFee = Number(((cleanPrice * pct) / 100).toFixed(2));
    const providerEarnings = Number((cleanPrice - platformFee).toFixed(2));

    await updateDoc(doc(db, 'vipQuotes', params.quote.id), {
      quotedPrice: cleanPrice,
      vipCommissionPct: pct,
      platformFee,
      providerEarnings,
      providerNotes: clampString(params.providerNotes, 600),
      appointmentSlot: clampString(params.appointmentSlot || params.quote.preferredDate || 'Shop Bay Appointment', 80),
      status: 'quoted',
      updatedAt: serverTimestamp(),
    });

    await sendNotification({
      recipientId: params.quote.customerId,
      actorId: params.provider.uid,
      actorName: params.provider.displayName,
      type: 'inquiry',
      title: `VIP Custom Quote Ready: $${cleanPrice.toFixed(2)}`,
      body: `${params.provider.displayName} sent a custom quote for ${params.quote.vehicleDetails}.`,
      targetPath: 'vip_customs',
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `vipQuotes/${params.quote.id}`);
  }
}

export async function customerUpdateVipQuoteStatus(params: {
  quote: VipQuoteRequest;
  customer: PublicProfile;
  customerUser: User;
  status: 'booked' | 'cancelled';
}): Promise<{
  checkoutUrl: string | null;
  receiptNumber: string;
  paymentProvider: 'square' | 'square_ledger';
  squarePaymentId: string;
} | null> {
  try {
    if (params.status === 'booked') {
      const pct = Math.max(10, params.quote.vipCommissionPct || 10);
      const checkout = await squareCheckoutRequest({
        user: params.customerUser,
        title: `${params.quote.serviceTitle} (${params.quote.vehicleDetails})`,
        unitPrice: params.quote.quotedPrice,
        quantity: 1,
        commissionPct: pct,
        transactionType: 'vip_custom',
      });
      await updateDoc(doc(db, 'vipQuotes', params.quote.id), {
        status: 'booked',
        paymentProvider: checkout.paymentProvider,
        paymentStatus: 'paid',
        receiptNumber: checkout.receiptNumber,
        receiptUrl: clampString(checkout.checkoutUrl || '', 400),
        squarePaymentId: checkout.squarePaymentId,
        updatedAt: serverTimestamp(),
      });
      await Promise.all([
        recordAdminCopy({
          recordType: 'order',
          sourceCollection: 'vipQuotes',
          sourceId: params.quote.id,
          title: `${params.quote.serviceTitle} — ${params.quote.vehicleDetails}`,
          actorUid: params.customer.uid,
          actorName: params.customer.displayName,
          providerUid: params.quote.providerId,
          providerName: params.quote.providerName,
          grossAmount: checkout.grossAmount,
          commissionPct: checkout.commissionPct,
          platformFee: checkout.platformFee,
          netAmount: checkout.netEarnings,
          paymentProvider: checkout.paymentProvider,
          paymentStatus: 'paid',
          receiptNumber: checkout.receiptNumber,
          receiptUrl: checkout.checkoutUrl || '',
          squarePaymentId: checkout.squarePaymentId,
          summary: `VIP Custom Booking • ${params.quote.category} • Slot: ${params.quote.appointmentSlot}`,
        }),
        params.quote.providerId !== params.customer.uid
          ? sendNotification({
              recipientId: params.quote.providerId,
              actorId: params.customer.uid,
              actorName: params.customer.displayName,
              type: 'sale',
              title: `VIP Build Booked · Receipt ${checkout.receiptNumber}`,
              body: `${params.customer.displayName} paid $${checkout.grossAmount.toFixed(2)} via Square (${checkout.commissionPct}% dev fee).`,
              targetPath: 'vip_customs',
            })
          : Promise.resolve(),
      ]);
      return {
        checkoutUrl: checkout.checkoutUrl,
        receiptNumber: checkout.receiptNumber,
        paymentProvider: checkout.paymentProvider,
        squarePaymentId: checkout.squarePaymentId,
      };
    }

    await updateDoc(doc(db, 'vipQuotes', params.quote.id), {
      status: 'cancelled',
      updatedAt: serverTimestamp(),
    });
    return null;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `vipQuotes/${params.quote.id}`);
  }
}

export async function providerCompleteVipQuote(quoteId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'vipQuotes', quoteId), {
      status: 'completed',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `vipQuotes/${quoteId}`);
  }
}

export async function ownerUpdateVipQuoteStatus(
  quoteId: string,
  status: VipQuoteRequest['status'],
): Promise<void> {
  try {
    await updateDoc(doc(db, 'vipQuotes', quoteId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `vipQuotes/${quoteId}`);
  }
}

// ---------- Car Show & VIP Customs Project Showcases ----------

export async function fetchVipShowcases(): Promise<VipProjectShowcase[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'vipShowcases'), where('visibility', '==', 'public'), limit(60)),
    );
    return sortByCreatedDesc(snap.docs.map((d) => d.data() as VipProjectShowcase));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'vipShowcases');
  }
}

export async function createVipShowcase(params: {
  id?: string;
  builder: PublicProfile;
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
}): Promise<void> {
  const isEdit = Boolean(params.id);
  const id = sanitizeId(
    params.id || `vsh_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
  );
  const editableFields = {
    title: clampString(params.title, 120),
    vehicleModel: clampString(params.vehicleModel, 120),
    showcaseCategory: params.showcaseCategory,
    servicePillar: clampString(params.servicePillar || 'VIP Car Show Builds', 80),
    beforeImageUrl: clampString(params.beforeImageUrl || '', 240),
    afterImageUrl: clampString(params.afterImageUrl, 240),
    galleryUrls: params.galleryUrls.slice(0, 6).map((u) => clampString(u, 240)).filter(Boolean),
    videoUrl: clampString(params.videoUrl || '', 240),
    buildSpecs: clampString(params.buildSpecs, 1200),
    awardTitle: clampString(params.awardTitle || '', 120),
    isAwardWinner: Boolean(params.isAwardWinner),
    updatedAt: serverTimestamp(),
  };
  try {
    if (isEdit) {
      await updateDoc(doc(db, 'vipShowcases', id), editableFields);
    } else {
      await setDoc(doc(db, 'vipShowcases', id), {
        id,
        builderId: params.builder.uid,
        builderName: safeAuthorName(params.builder.businessName || params.builder.displayName),
        builderUsername: params.builder.username,
        builderAvatar: clampString(params.builder.avatarUrl, 240),
        ...editableFields,
        likesCount: 0,
        commentsCount: 0,
        sharesCount: 0,
        visibility: 'public',
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, isEdit ? OperationType.UPDATE : OperationType.CREATE, `vipShowcases/${id}`);
  }
}

export async function deleteVipShowcase(showcaseId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'vipShowcases', showcaseId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `vipShowcases/${showcaseId}`);
  }
}

export async function checkVipShowcaseLiked(showcaseId: string, uid: string): Promise<boolean> {
  try {
    const snap = await getDoc(doc(db, 'vipShowcases', showcaseId, 'likes', uid));
    return snap.exists();
  } catch {
    return false;
  }
}

export async function toggleLikeVipShowcase(params: {
  showcase: VipProjectShowcase;
  actor: PublicProfile;
  currentlyLiked: boolean;
}): Promise<void> {
  const { showcase, actor, currentlyLiked } = params;
  const batch = writeBatch(db);
  const parentRef = doc(db, 'vipShowcases', showcase.id);
  const likeRef = doc(db, 'vipShowcases', showcase.id, 'likes', actor.uid);

  if (currentlyLiked) {
    batch.delete(likeRef);
    batch.update(parentRef, { likesCount: increment(-1), updatedAt: serverTimestamp() });
  } else {
    batch.set(likeRef, { userId: actor.uid, createdAt: serverTimestamp() });
    batch.update(parentRef, { likesCount: increment(1), updatedAt: serverTimestamp() });
  }

  try {
    await batch.commit();
    if (!currentlyLiked && showcase.builderId !== actor.uid) {
      await sendNotification({
        recipientId: showcase.builderId,
        actorId: actor.uid,
        actorName: actor.displayName,
        type: 'like',
        title: `${actor.displayName} liked your VIP showcase`,
        body: showcase.title,
        targetPath: 'vip_customs',
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `vipShowcases/${showcase.id}/likes/${actor.uid}`);
  }
}

export async function incrementVipShowcaseShare(showcaseId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'vipShowcases', showcaseId), {
      sharesCount: increment(1),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `vipShowcases/${showcaseId}`);
  }
}

export async function fetchVipShowcaseComments(showcaseId: string): Promise<SocialComment[]> {
  try {
    const snap = await getDocs(
      query(
        collection(db, 'vipShowcases', showcaseId, 'comments'),
        where('visibility', '==', 'public'),
        limit(50),
      ),
    );
    return snap.docs
      .map((d) => d.data() as SocialComment)
      .sort((a, b) => {
        const aSec = (a.createdAt as { seconds?: number } | undefined)?.seconds ?? 0;
        const bSec = (b.createdAt as { seconds?: number } | undefined)?.seconds ?? 0;
        return aSec - bSec;
      });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `vipShowcases/${showcaseId}/comments`);
  }
}

export async function addVipShowcaseComment(params: {
  showcase: VipProjectShowcase;
  text: string;
  actor: PublicProfile;
}): Promise<void> {
  const id = sanitizeId(`vcm_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`);
  const batch = writeBatch(db);
  batch.set(doc(db, 'vipShowcases', params.showcase.id, 'comments', id), {
    id,
    targetId: params.showcase.id,
    parentCommentId: '',
    authorId: params.actor.uid,
    authorName: safeAuthorName(params.actor.displayName),
    authorUsername: params.actor.username,
    text: clampString(params.text, PLATFORM_LIMITS.commentMax),
    visibility: 'public',
    createdAt: serverTimestamp(),
  });
  batch.update(doc(db, 'vipShowcases', params.showcase.id), {
    commentsCount: increment(1),
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    if (params.showcase.builderId !== params.actor.uid) {
      await sendNotification({
        recipientId: params.showcase.builderId,
        actorId: params.actor.uid,
        actorName: params.actor.displayName,
        type: 'comment',
        title: `${params.actor.displayName} commented on ${params.showcase.title}`,
        body: clampString(params.text, 120),
        targetPath: 'vip_customs',
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `vipShowcases/${params.showcase.id}/comments/${id}`);
  }
}

export async function deleteVipShowcaseComment(showcaseId: string, commentId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'vipShowcases', showcaseId, 'comments', commentId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `vipShowcases/${showcaseId}/comments/${commentId}`);
  }
}

export async function fetchSavedShowcaseIds(uid: string): Promise<string[]> {
  try {
    const snap = await getDocs(query(collection(db, 'users', uid, 'savedShowcases'), limit(100)));
    return snap.docs.map((d) => d.id);
  } catch {
    return [];
  }
}

export async function toggleSaveShowcase(
  uid: string,
  showcaseId: string,
  currentlySaved: boolean,
): Promise<void> {
  const ref = doc(db, 'users', uid, 'savedShowcases', showcaseId);
  try {
    if (currentlySaved) {
      await deleteDoc(ref);
    } else {
      await setDoc(ref, { showcaseId, createdAt: serverTimestamp() });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}/savedShowcases/${showcaseId}`);
  }
}

// ---------- VIP Business Memberships & Sponsored Businesses ----------

export async function fetchVipMemberships(): Promise<VipBusinessMembership[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'vipMemberships'), where('status', '==', 'active'), limit(50)),
    );
    return snap.docs.map((d) => d.data() as VipBusinessMembership);
  } catch {
    return [];
  }
}

export async function fetchMyVipMembership(uid: string): Promise<VipBusinessMembership | null> {
  try {
    const snap = await getDoc(doc(db, 'vipMemberships', uid));
    return snap.exists() ? (snap.data() as VipBusinessMembership) : null;
  } catch {
    return null;
  }
}

export async function ownerFetchAllVipMemberships(): Promise<VipBusinessMembership[]> {
  try {
    const snap = await getDocs(query(collection(db, 'vipMemberships'), limit(80)));
    return sortByCreatedDesc(snap.docs.map((d) => d.data() as VipBusinessMembership));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'vipMemberships');
  }
}

export async function requestVipMembership(params: {
  profile: PublicProfile;
  monthlyFeeUsd: number;
}): Promise<void> {
  try {
    await setDoc(doc(db, 'vipMemberships', params.profile.uid), {
      uid: params.profile.uid,
      businessName: clampString(params.profile.businessName || params.profile.displayName, 80),
      membershipTier: 'standard',
      isSponsoredBusiness: false,
      monthlyFeeUsd: Math.max(0, Math.min(10000, Number(params.monthlyFeeUsd.toFixed(2)))),
      status: 'pending',
      updatedBy: params.profile.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `vipMemberships/${params.profile.uid}`);
  }
}

export async function ownerUpdateVipMembership(params: {
  uid: string;
  ownerUid: string;
  membershipTier: 'standard' | 'pro_vip';
  isSponsoredBusiness: boolean;
  monthlyFeeUsd: number;
  status: 'pending' | 'active' | 'cancelled';
}): Promise<void> {
  try {
    await updateDoc(doc(db, 'vipMemberships', params.uid), {
      membershipTier: params.membershipTier,
      isSponsoredBusiness: Boolean(params.isSponsoredBusiness),
      monthlyFeeUsd: Math.max(0, Math.min(10000, Number(params.monthlyFeeUsd.toFixed(2)))),
      status: params.status,
      updatedBy: params.ownerUid,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `vipMemberships/${params.uid}`);
  }
}

// ---------- Personal Storefronts & Creative Portfolios ----------

export async function fetchUserStorefronts(): Promise<UserStorefront[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'userStorefronts'), where('visibility', '==', 'public'), limit(60)),
    );
    return sortByCreatedDesc(snap.docs.map((d) => d.data() as UserStorefront));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'userStorefronts');
  }
}

export async function fetchStorefrontByUid(uid: string): Promise<UserStorefront | null> {
  try {
    const snap = await getDoc(doc(db, 'userStorefronts', uid));
    return snap.exists() ? (snap.data() as UserStorefront) : null;
  } catch {
    return null;
  }
}

export async function saveMyStorefront(params: {
  profile: PublicProfile;
  existing?: UserStorefront | null;
  storefrontName: string;
  logoUrl: string;
  bannerUrl: string;
  description: string;
  contactEmail: string;
  contactPhone: string;
  location: string;
  portfolioCategories: string[];
}): Promise<void> {
  const uid = sanitizeId(params.profile.uid);
  const editable = {
    ownerName: safeAuthorName(params.profile.displayName),
    ownerUsername: params.profile.username,
    storefrontName: clampString(params.storefrontName, 80),
    logoUrl: clampString(params.logoUrl, 240),
    bannerUrl: clampString(params.bannerUrl || DEFAULT_COVER_BANNER, 240),
    description: clampString(params.description, 600),
    contactEmail: clampString(params.contactEmail, 120),
    contactPhone: clampString(params.contactPhone, 32),
    location: clampString(params.location, 120),
    portfolioCategories: params.portfolioCategories.slice(0, 12).map((c) => clampString(c, 48)).filter(Boolean),
    updatedAt: serverTimestamp(),
  };

  try {
    if (params.existing) {
      await updateDoc(doc(db, 'userStorefronts', uid), editable);
    } else {
      await setDoc(doc(db, 'userStorefronts', uid), {
        uid,
        ...editable,
        isFeatured: false,
        visibility: 'public',
        createdAt: serverTimestamp(),
      });
    }
    if (auth.currentUser?.uid === uid) {
      await updateDoc(doc(db, 'publicProfiles', uid), {
        storefrontEnabled: true,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, params.existing ? OperationType.UPDATE : OperationType.CREATE, `userStorefronts/${uid}`);
  }
}

export async function ownerFeatureStorefront(uid: string, isFeatured: boolean): Promise<void> {
  try {
    await updateDoc(doc(db, 'userStorefronts', uid), {
      isFeatured,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `userStorefronts/${uid}`);
  }
}

export async function fetchStorefrontItems(ownerId?: string): Promise<StorefrontItem[]> {
  try {
    const q = ownerId
      ? query(collection(db, 'storefrontItems'), where('ownerId', '==', ownerId), limit(80))
      : query(collection(db, 'storefrontItems'), where('visibility', '==', 'public'), limit(80));
    const snap = await getDocs(q);
    return sortByCreatedDesc(snap.docs.map((d) => d.data() as StorefrontItem));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'storefrontItems');
  }
}

export async function saveStorefrontItem(params: {
  id?: string;
  owner: PublicProfile;
  itemType: StorefrontItem['itemType'];
  title: string;
  description: string;
  category: string;
  price: number;
  imageUrls: string[];
  beforeImageUrl: string;
  afterImageUrl: string;
  status: 'active' | 'paused';
}): Promise<void> {
  const isEdit = Boolean(params.id);
  const id = sanitizeId(
    params.id || `sfi_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
  );
  const editable = {
    itemType: params.itemType,
    title: clampString(params.title, 120),
    description: clampString(params.description, 1000),
    category: clampString(params.category || 'Automotive Portfolio', 64),
    price: Math.max(0, Math.min(2000000, Number(params.price.toFixed(2)))),
    imageUrls: params.imageUrls.slice(0, 10).map((u) => clampString(u, 240)).filter(Boolean),
    beforeImageUrl: clampString(params.beforeImageUrl || '', 240),
    afterImageUrl: clampString(params.afterImageUrl || '', 240),
    status: params.status,
    updatedAt: serverTimestamp(),
  };

  try {
    if (isEdit) {
      await updateDoc(doc(db, 'storefrontItems', id), editable);
    } else {
      await setDoc(doc(db, 'storefrontItems', id), {
        id,
        ownerId: params.owner.uid,
        ownerName: safeAuthorName(params.owner.displayName),
        ...editable,
        visibility: 'public',
        createdAt: serverTimestamp(),
      });
    }
    const devFee = Number((editable.price * 0.1).toFixed(2));
    await recordAdminCopy({
      recordType: 'service',
      sourceCollection: 'storefrontItems',
      sourceId: id,
      title: editable.title,
      actorUid: auth.currentUser?.uid || params.owner.uid,
      actorName: safeAuthorName(auth.currentUser?.displayName || params.owner.displayName),
      providerUid: params.owner.uid,
      providerName: params.owner.displayName,
      grossAmount: editable.price,
      commissionPct: 10,
      platformFee: devFee,
      netAmount: Number((editable.price - devFee).toFixed(2)),
      paymentProvider: 'none',
      paymentStatus: 'n_a',
      summary: `Storefront ${editable.itemType} (${editable.category}) • Status: ${editable.status}`,
    });
  } catch (error) {
    handleFirestoreError(error, isEdit ? OperationType.UPDATE : OperationType.CREATE, `storefrontItems/${id}`);
  }
}

export async function deleteStorefrontItem(itemId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'storefrontItems', itemId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `storefrontItems/${itemId}`);
  }
}

// ---------- Services Directory (Models & Photographers) + Owner-Controlled Pricing ----------

export async function fetchServiceCatalogRates(): Promise<ServiceCatalogRates> {
  try {
    const snap = await getDoc(doc(db, 'serviceCatalogRates', 'official'));
    if (!snap.exists()) return DEFAULT_SERVICE_CATALOG_RATES;
    return {
      ...DEFAULT_SERVICE_CATALOG_RATES,
      ...(snap.data() as Partial<ServiceCatalogRates>),
    };
  } catch {
    return DEFAULT_SERVICE_CATALOG_RATES;
  }
}

export async function ownerSaveServiceCatalogRates(
  rates: ServiceCatalogRates,
  ownerUser: User,
): Promise<ServiceCatalogRates> {
  const cleanMap = (src: Record<string, number>) => {
    const out: Record<string, number> = {};
    for (const [k, v] of Object.entries(src || {})) {
      const n = Number(v);
      if (Number.isFinite(n) && n >= 0 && n <= 500000) {
        out[clampString(k, 64)] = Number(n.toFixed(2));
      }
    }
    return out;
  };
  const payload = {
    modelRates: cleanMap(rates.modelRates),
    photographerRates: cleanMap(rates.photographerRates),
    defaultModelRateUsd: Math.max(0, Math.min(500000, Number(rates.defaultModelRateUsd.toFixed(2)))),
    defaultPhotographerRateUsd: Math.max(0, Math.min(500000, Number(rates.defaultPhotographerRateUsd.toFixed(2)))),
    priceUnitLabel: clampString(rates.priceUnitLabel || 'per session', 32),
    updatedBy: ownerUser.uid,
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'serviceCatalogRates', 'official'), payload);
    return { ...rates, ...payload };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'serviceCatalogRates/official');
  }
}

export async function fetchServiceDirectoryProfiles(): Promise<ServiceDirectoryProfile[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'serviceDirectoryProfiles'), where('visibility', '==', 'public'), limit(80)),
    );
    return sortByCreatedDesc(snap.docs.map((d) => d.data() as ServiceDirectoryProfile));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'serviceDirectoryProfiles');
  }
}

export async function saveMyServiceDirectoryProfile(params: {
  profile: PublicProfile;
  existing?: ServiceDirectoryProfile | null;
  roleType: 'model' | 'photographer';
  categories: string[];
  bio: string;
  experience: string;
  location: string;
  portfolioUrls: string[];
  availability: 'available' | 'limited' | 'booked';
}): Promise<void> {
  const uid = sanitizeId(params.profile.uid);
  // Strictly omit pricing fields on update so creator/model/photographer NEVER touches official pricing
  const nonPricingFields = {
    username: params.profile.username,
    displayName: safeAuthorName(params.profile.displayName),
    avatarUrl: clampString(params.profile.avatarUrl, 240),
    roleType: params.roleType,
    categories: params.categories.slice(0, 10).map((c) => clampString(c, 64)).filter(Boolean),
    bio: clampString(params.bio, 400),
    experience: clampString(params.experience, 400),
    location: clampString(params.location, 120),
    portfolioUrls: params.portfolioUrls.slice(0, 10).map((u) => clampString(u, 240)).filter(Boolean),
    availability: params.availability,
    updatedAt: serverTimestamp(),
  };

  try {
    if (params.existing) {
      await updateDoc(doc(db, 'serviceDirectoryProfiles', uid), nonPricingFields);
    } else {
      await setDoc(doc(db, 'serviceDirectoryProfiles', uid), {
        uid,
        ...nonPricingFields,
        approvedPriceUsd: 0,
        pricingApproved: false,
        ownerPricingNote: '',
        priceUnit: 'per hour',
        isFeatured: false,
        visibility: 'public',
        createdAt: serverTimestamp(),
      });
    }
    const estimatedHourly =
      params.existing?.pricingApproved
        ? params.existing.approvedPriceUsd
        : params.roleType === 'model'
          ? 100
          : 280;
    const devFee = Number((estimatedHourly * 0.1).toFixed(2));
    await recordAdminCopy({
      recordType: 'service',
      sourceCollection: 'serviceDirectoryProfiles',
      sourceId: uid,
      title: `${params.profile.displayName} (${params.roleType})`,
      actorUid: params.profile.uid,
      actorName: params.profile.displayName,
      providerUid: params.profile.uid,
      providerName: params.profile.displayName,
      grossAmount: estimatedHourly,
      commissionPct: 10,
      platformFee: devFee,
      netAmount: Number((estimatedHourly - devFee).toFixed(2)),
      paymentProvider: 'none',
      paymentStatus: 'n_a',
      summary: `${params.roleType === 'model' ? 'Model ($100/hr base)' : 'Photographer'} • Categories: ${nonPricingFields.categories.join(', ')}`,
    });
  } catch (error) {
    handleFirestoreError(
      error,
      params.existing ? OperationType.UPDATE : OperationType.CREATE,
      `serviceDirectoryProfiles/${uid}`,
    );
  }
}

export async function ownerSetServiceDirectoryPricing(params: {
  providerUid: string;
  approvedPriceUsd: number;
  pricingApproved: boolean;
  ownerPricingNote: string;
  priceUnit: string;
  isFeatured: boolean;
}): Promise<void> {
  try {
    await updateDoc(doc(db, 'serviceDirectoryProfiles', params.providerUid), {
      approvedPriceUsd: Math.max(0, Math.min(500000, Number(params.approvedPriceUsd.toFixed(2)))),
      pricingApproved: Boolean(params.pricingApproved),
      ownerPricingNote: clampString(params.ownerPricingNote, 200),
      priceUnit: clampString(params.priceUnit || 'per hour', 32),
      isFeatured: Boolean(params.isFeatured),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `serviceDirectoryProfiles/${params.providerUid}`);
  }
}

export async function createDirectoryBooking(params: {
  provider: ServiceDirectoryProfile;
  client: PublicProfile;
  clientUser: User;
  category: string;
  eventDate: string;
  location: string;
  notes: string;
  hours: number;
}): Promise<{ booking: DirectoryBookingRequest; checkoutUrl: string | null }> {
  const hours = Math.max(1, Math.min(24, Math.round(params.hours || 1)));
  const hourlyRateUsd = params.provider.approvedPriceUsd;
  const checkout = await squareCheckoutRequest({
    user: params.clientUser,
    title: `${params.provider.displayName} (${params.provider.roleType}) × ${hours}h`,
    unitPrice: hourlyRateUsd,
    quantity: hours,
    commissionPct: 10,
    transactionType: 'directory_booking',
  });

  const id = sanitizeId(`dbk_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`);
  const booking: DirectoryBookingRequest = {
    id,
    providerUid: params.provider.uid,
    providerName: safeAuthorName(params.provider.displayName),
    clientUid: params.client.uid,
    clientName: safeAuthorName(params.client.displayName),
    roleType: params.provider.roleType,
    category: clampString(params.category || params.provider.categories[0] || params.provider.roleType, 80),
    eventDate: clampString(params.eventDate, 40),
    location: clampString(params.location, 120),
    notes: clampString(params.notes, 600),
    hours,
    hourlyRateUsd,
    agreedPriceUsd: checkout.grossAmount,
    commissionPct: 10,
    platformFee: checkout.platformFee,
    providerEarnings: checkout.netEarnings,
    paymentProvider: checkout.paymentProvider,
    paymentStatus: 'paid',
    receiptNumber: checkout.receiptNumber,
    receiptUrl: clampString(checkout.checkoutUrl || '', 400),
    squarePaymentId: checkout.squarePaymentId,
    status: 'requested',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'directoryBookings', id), booking);
    await Promise.all([
      recordAdminCopy({
        recordType: 'order',
        sourceCollection: 'directoryBookings',
        sourceId: id,
        title: `${params.provider.roleType === 'model' ? 'Model' : 'Photographer'} Booking: ${params.provider.displayName} (${hours}h)`,
        actorUid: params.client.uid,
        actorName: params.client.displayName,
        providerUid: params.provider.uid,
        providerName: params.provider.displayName,
        grossAmount: checkout.grossAmount,
        commissionPct: 10,
        platformFee: checkout.platformFee,
        netAmount: checkout.netEarnings,
        paymentProvider: checkout.paymentProvider,
        paymentStatus: 'paid',
        receiptNumber: checkout.receiptNumber,
        receiptUrl: checkout.checkoutUrl || '',
        squarePaymentId: checkout.squarePaymentId,
        summary: `${params.category} • ${hours}h @ $${hourlyRateUsd}/hr • Date: ${params.eventDate} • ${params.location}`,
      }),
      sendNotification({
        recipientId: params.provider.uid,
        actorId: params.client.uid,
        actorName: params.client.displayName,
        type: 'booking',
        title: `New Square Booking · Receipt ${checkout.receiptNumber}`,
        body: `${params.client.displayName} booked ${hours}h ($${checkout.grossAmount.toFixed(2)}, your net $${checkout.netEarnings.toFixed(2)})`,
        targetPath: 'services',
      }),
    ]);
    return { booking, checkoutUrl: checkout.checkoutUrl };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `directoryBookings/${id}`);
  }
}

export async function fetchMyClientBookings(uid: string): Promise<DirectoryBookingRequest[]> {
  try {
    const snap = await getDocs(query(collection(db, 'directoryBookings'), where('clientUid', '==', uid), limit(50)));
    return sortByCreatedDesc(snap.docs.map((d) => d.data() as DirectoryBookingRequest));
  } catch {
    return [];
  }
}

export async function fetchMyProviderBookings(uid: string): Promise<DirectoryBookingRequest[]> {
  try {
    const snap = await getDocs(query(collection(db, 'directoryBookings'), where('providerUid', '==', uid), limit(50)));
    return sortByCreatedDesc(snap.docs.map((d) => d.data() as DirectoryBookingRequest));
  } catch {
    return [];
  }
}

export async function updateDirectoryBookingStatus(
  bookingId: string,
  status: DirectoryBookingRequest['status'],
): Promise<void> {
  try {
    await updateDoc(doc(db, 'directoryBookings', bookingId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `directoryBookings/${bookingId}`);
  }
}

// ---------- Automotive Clubs & Hierarchical Club Leadership ----------

export async function fetchClubs(): Promise<AutomotiveClub[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'clubs'), where('visibility', '==', 'public'), limit(60)),
    );
    return sortByCreatedDesc(snap.docs.map((d) => d.data() as AutomotiveClub));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'clubs');
  }
}

export async function createClub(params: {
  president: PublicProfile;
  name: string;
  logoUrl: string;
  coverUrl: string;
  description: string;
  category: string;
  location: string;
  isPrivate: boolean;
}): Promise<string> {
  const clubId = sanitizeId(`clb_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`);
  const batch = writeBatch(db);
  batch.set(doc(db, 'clubs', clubId), {
    id: clubId,
    name: clampString(params.name, 80),
    logoUrl: clampString(params.logoUrl || '', 240),
    coverUrl: clampString(params.coverUrl || DIRECTORY_IMAGE_ASSETS.clubRally, 240),
    description: clampString(params.description, 800),
    category: clampString(params.category, 64),
    location: clampString(params.location, 120),
    isPrivate: Boolean(params.isPrivate),
    presidentId: params.president.uid,
    presidentName: safeAuthorName(params.president.displayName),
    membersCount: 1,
    isFeatured: false,
    visibility: 'public',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'clubs', clubId, 'members', params.president.uid), {
    uid: params.president.uid,
    displayName: safeAuthorName(params.president.displayName),
    username: params.president.username,
    avatarUrl: clampString(params.president.avatarUrl, 240),
    role: 'president',
    title: 'President',
    vpCanApproveMembers: true,
    vpCanManageContent: true,
    vpCanCreateEvents: true,
    joinedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    return clubId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `clubs/${clubId}`);
  }
}

export async function updateClubInfo(params: {
  clubId: string;
  name: string;
  logoUrl: string;
  coverUrl: string;
  description: string;
  category: string;
  location: string;
  isPrivate: boolean;
}): Promise<void> {
  try {
    await updateDoc(doc(db, 'clubs', params.clubId), {
      name: clampString(params.name, 80),
      logoUrl: clampString(params.logoUrl, 240),
      coverUrl: clampString(params.coverUrl, 240),
      description: clampString(params.description, 800),
      category: clampString(params.category, 64),
      location: clampString(params.location, 120),
      isPrivate: Boolean(params.isPrivate),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `clubs/${params.clubId}`);
  }
}

export async function ownerFeatureClub(clubId: string, isFeatured: boolean): Promise<void> {
  try {
    await updateDoc(doc(db, 'clubs', clubId), {
      isFeatured,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `clubs/${clubId}`);
  }
}

export async function deleteClub(clubId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'clubs', clubId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `clubs/${clubId}`);
  }
}

export async function fetchClubMembers(clubId: string): Promise<ClubMember[]> {
  try {
    const snap = await getDocs(query(collection(db, 'clubs', clubId, 'members'), limit(100)));
    return snap.docs.map((d) => d.data() as ClubMember);
  } catch {
    return [];
  }
}

export async function joinPublicClub(clubId: string, member: PublicProfile): Promise<void> {
  const batch = writeBatch(db);
  batch.set(doc(db, 'clubs', clubId, 'members', member.uid), {
    uid: member.uid,
    displayName: safeAuthorName(member.displayName),
    username: member.username,
    avatarUrl: clampString(member.avatarUrl, 240),
    role: 'member',
    title: 'Club Member',
    vpCanApproveMembers: false,
    vpCanManageContent: false,
    vpCanCreateEvents: false,
    joinedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.update(doc(db, 'clubs', clubId), {
    membersCount: increment(1),
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `clubs/${clubId}/members/${member.uid}`);
  }
}

export async function leaveClub(clubId: string, uid: string): Promise<void> {
  const batch = writeBatch(db);
  batch.delete(doc(db, 'clubs', clubId, 'members', uid));
  batch.update(doc(db, 'clubs', clubId), {
    membersCount: increment(-1),
    updatedAt: serverTimestamp(),
  });
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `clubs/${clubId}/members/${uid}`);
  }
}

export async function fetchClubJoinRequests(clubId: string): Promise<ClubJoinRequest[]> {
  try {
    const snap = await getDocs(query(collection(db, 'clubs', clubId, 'joinRequests'), limit(60)));
    return sortByCreatedDesc(snap.docs.map((d) => d.data() as ClubJoinRequest));
  } catch {
    return [];
  }
}

export async function submitClubJoinRequest(params: {
  club: AutomotiveClub;
  requester: PublicProfile;
  message: string;
}): Promise<void> {
  try {
    await setDoc(doc(db, 'clubs', params.club.id, 'joinRequests', params.requester.uid), {
      uid: params.requester.uid,
      displayName: safeAuthorName(params.requester.displayName),
      username: params.requester.username,
      avatarUrl: clampString(params.requester.avatarUrl, 240),
      message: clampString(params.message || 'Would like to join the club', 240),
      status: 'pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await sendNotification({
      recipientId: params.club.presidentId,
      actorId: params.requester.uid,
      actorName: params.requester.displayName,
      type: 'club',
      title: `New Club Join Request: ${params.club.name}`,
      body: `${params.requester.displayName} requested to join your club.`,
      targetPath: `clubs:${params.club.id}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `clubs/${params.club.id}/joinRequests/${params.requester.uid}`);
  }
}

export async function presidentApproveJoinRequest(params: {
  club: AutomotiveClub;
  req: ClubJoinRequest;
  approver: PublicProfile;
}): Promise<void> {
  const batch = writeBatch(db);
  batch.update(doc(db, 'clubs', params.club.id, 'joinRequests', params.req.uid), {
    status: 'approved',
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'clubs', params.club.id, 'members', params.req.uid), {
    uid: params.req.uid,
    displayName: safeAuthorName(params.req.displayName),
    username: params.req.username,
    avatarUrl: clampString(params.req.avatarUrl, 240),
    role: 'member',
    title: 'Club Member',
    vpCanApproveMembers: false,
    vpCanManageContent: false,
    vpCanCreateEvents: false,
    joinedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.update(doc(db, 'clubs', params.club.id), {
    membersCount: increment(1),
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    await sendNotification({
      recipientId: params.req.uid,
      actorId: params.approver.uid,
      actorName: params.approver.displayName,
      type: 'club',
      title: `Approved to join ${params.club.name}`,
      body: `Welcome! You are now a member of ${params.club.name}.`,
      targetPath: `clubs:${params.club.id}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `clubs/${params.club.id}/members/${params.req.uid}`);
  }
}

export async function presidentRejectJoinRequest(clubId: string, uid: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'clubs', clubId, 'joinRequests', uid), {
      status: 'rejected',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `clubs/${clubId}/joinRequests/${uid}`);
  }
}

export async function presidentUpdateClubMemberRole(params: {
  clubId: string;
  targetUid: string;
  role: 'vice_president' | 'member';
  title: string;
  vpCanApproveMembers: boolean;
  vpCanManageContent: boolean;
  vpCanCreateEvents: boolean;
}): Promise<void> {
  try {
    await updateDoc(doc(db, 'clubs', params.clubId, 'members', params.targetUid), {
      role: params.role,
      title: clampString(params.title || (params.role === 'vice_president' ? 'Vice President' : 'Club Member'), 50),
      vpCanApproveMembers: params.role === 'vice_president' ? Boolean(params.vpCanApproveMembers) : false,
      vpCanManageContent: params.role === 'vice_president' ? Boolean(params.vpCanManageContent) : false,
      vpCanCreateEvents: params.role === 'vice_president' ? Boolean(params.vpCanCreateEvents) : false,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `clubs/${params.clubId}/members/${params.targetUid}`);
  }
}

export async function presidentRemoveClubMember(clubId: string, targetUid: string): Promise<void> {
  const batch = writeBatch(db);
  batch.delete(doc(db, 'clubs', clubId, 'members', targetUid));
  batch.update(doc(db, 'clubs', clubId), {
    membersCount: increment(-1),
    updatedAt: serverTimestamp(),
  });
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `clubs/${clubId}/members/${targetUid}`);
  }
}

export async function fetchClubPosts(clubId: string): Promise<ClubPostItem[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'clubs', clubId, 'posts'), where('visibility', '==', 'public'), limit(60)),
    );
    return sortByCreatedDesc(snap.docs.map((d) => d.data() as ClubPostItem));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `clubs/${clubId}/posts`);
  }
}

export async function createClubPost(params: {
  clubId: string;
  author: PublicProfile;
  authorTitle: string;
  postType: ClubPostItem['postType'];
  title: string;
  body: string;
  imageUrls: string[];
}): Promise<void> {
  const id = sanitizeId(`cp_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`);
  try {
    await setDoc(doc(db, 'clubs', params.clubId, 'posts', id), {
      id,
      clubId: params.clubId,
      authorId: params.author.uid,
      authorName: safeAuthorName(params.author.displayName),
      authorTitle: clampString(params.authorTitle || 'Club Member', 50),
      postType: params.postType,
      title: clampString(params.title || '', 120),
      body: clampString(params.body, 1000),
      imageUrls: params.imageUrls.slice(0, 10).map((u) => clampString(u, 240)).filter(Boolean),
      visibility: 'public',
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `clubs/${params.clubId}/posts/${id}`);
  }
}

export async function deleteClubPost(clubId: string, postId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'clubs', clubId, 'posts', postId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `clubs/${clubId}/posts/${postId}`);
  }
}

// ---------- Events & Promotional Flyer Center ----------

export async function fetchEvents(): Promise<EventListing[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'events'), where('visibility', '==', 'public'), limit(80)),
    );
    return sortByCreatedDesc(snap.docs.map((d) => d.data() as EventListing));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'events');
  }
}

export async function createEvent(params: {
  creator: PublicProfile;
  clubId?: string;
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
}): Promise<void> {
  const id = sanitizeId(`evt_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`);
  try {
    await setDoc(doc(db, 'events', id), {
      id,
      creatorId: params.creator.uid,
      creatorName: safeAuthorName(params.creator.displayName),
      clubId: clampString(params.clubId || '', 128),
      organizerName: clampString(params.organizerName || params.creator.businessName || params.creator.displayName, 80),
      title: clampString(params.title, 120),
      description: clampString(params.description, 1200),
      category: clampString(params.category, 64),
      eventDate: clampString(params.eventDate, 40),
      startTime: clampString(params.startTime || '', 24),
      endTime: clampString(params.endTime || '', 24),
      location: clampString(params.location, 140),
      contactInfo: clampString(params.contactInfo || '', 120),
      admissionPrice: Math.max(0, Math.min(50000, Number(params.admissionPrice.toFixed(2)))),
      registrationUrl: clampString(params.registrationUrl || '', 240),
      flyerUrl: clampString(params.flyerUrl || DIRECTORY_IMAGE_ASSETS.carShowEvent, 240),
      mediaUrls: params.mediaUrls.slice(0, 10).map((u) => clampString(u, 240)).filter(Boolean),
      videoUrl: clampString(params.videoUrl || '', 240),
      likesCount: 0,
      commentsCount: 0,
      sharesCount: 0,
      rsvpCount: 0,
      isFeatured: false,
      visibility: 'public',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `events/${id}`);
  }
}

export async function ownerFeatureEvent(eventId: string, isFeatured: boolean): Promise<void> {
  try {
    await updateDoc(doc(db, 'events', eventId), {
      isFeatured,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `events/${eventId}`);
  }
}

export async function deleteEvent(eventId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'events', eventId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `events/${eventId}`);
  }
}

export async function checkEventLiked(eventId: string, uid: string): Promise<boolean> {
  try {
    const snap = await getDoc(doc(db, 'events', eventId, 'likes', uid));
    return snap.exists();
  } catch {
    return false;
  }
}

export async function toggleLikeEvent(params: {
  event: EventListing;
  actor: PublicProfile;
  currentlyLiked: boolean;
}): Promise<void> {
  const { event, actor, currentlyLiked } = params;
  const batch = writeBatch(db);
  const parentRef = doc(db, 'events', event.id);
  const likeRef = doc(db, 'events', event.id, 'likes', actor.uid);

  if (currentlyLiked) {
    batch.delete(likeRef);
    batch.update(parentRef, { likesCount: increment(-1), updatedAt: serverTimestamp() });
  } else {
    batch.set(likeRef, { userId: actor.uid, createdAt: serverTimestamp() });
    batch.update(parentRef, { likesCount: increment(1), updatedAt: serverTimestamp() });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `events/${event.id}/likes/${actor.uid}`);
  }
}

export async function incrementEventShare(eventId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'events', eventId), {
      sharesCount: increment(1),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `events/${eventId}`);
  }
}

export async function fetchEventComments(eventId: string): Promise<SocialComment[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'events', eventId, 'comments'), where('visibility', '==', 'public'), limit(50)),
    );
    return snap.docs.map((d) => d.data() as SocialComment);
  } catch {
    return [];
  }
}

export async function addEventComment(params: {
  event: EventListing;
  actor: PublicProfile;
  text: string;
}): Promise<void> {
  const id = sanitizeId(`ecm_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`);
  const batch = writeBatch(db);
  batch.set(doc(db, 'events', params.event.id, 'comments', id), {
    id,
    targetId: params.event.id,
    parentCommentId: '',
    authorId: params.actor.uid,
    authorName: safeAuthorName(params.actor.displayName),
    authorUsername: params.actor.username,
    text: clampString(params.text, PLATFORM_LIMITS.commentMax),
    visibility: 'public',
    createdAt: serverTimestamp(),
  });
  batch.update(doc(db, 'events', params.event.id), {
    commentsCount: increment(1),
    updatedAt: serverTimestamp(),
  });
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `events/${params.event.id}/comments/${id}`);
  }
}

export async function fetchEventRsvp(eventId: string, uid: string): Promise<EventRsvp | null> {
  try {
    const snap = await getDoc(doc(db, 'events', eventId, 'rsvps', uid));
    return snap.exists() ? (snap.data() as EventRsvp) : null;
  } catch {
    return null;
  }
}

export async function fetchEventRsvpsList(eventId: string): Promise<EventRsvp[]> {
  try {
    const snap = await getDocs(query(collection(db, 'events', eventId, 'rsvps'), limit(60)));
    return snap.docs.map((d) => d.data() as EventRsvp);
  } catch {
    return [];
  }
}

export async function setEventRsvp(params: {
  event: EventListing;
  actor: PublicProfile;
  status: 'interested' | 'going' | null;
  existing: EventRsvp | null;
}): Promise<void> {
  const rsvpRef = doc(db, 'events', params.event.id, 'rsvps', params.actor.uid);
  const evtRef = doc(db, 'events', params.event.id);
  const batch = writeBatch(db);

  if (params.status === null) {
    if (!params.existing) return;
    batch.delete(rsvpRef);
    batch.update(evtRef, { rsvpCount: increment(-1), updatedAt: serverTimestamp() });
  } else if (params.existing) {
    await updateDoc(rsvpRef, { status: params.status });
    return;
  } else {
    batch.set(rsvpRef, {
      uid: params.actor.uid,
      displayName: safeAuthorName(params.actor.displayName),
      status: params.status,
      createdAt: serverTimestamp(),
    });
    batch.update(evtRef, { rsvpCount: increment(1), updatedAt: serverTimestamp() });
  }

  try {
    await batch.commit();
    if (params.status && params.event.creatorId !== params.actor.uid) {
      await sendNotification({
        recipientId: params.event.creatorId,
        actorId: params.actor.uid,
        actorName: params.actor.displayName,
        type: 'event',
        title: `${params.actor.displayName} is ${params.status} for ${params.event.title}`,
        body: `${params.event.eventDate} · ${params.event.location}`,
        targetPath: `events:${params.event.id}`,
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `events/${params.event.id}/rsvps/${params.actor.uid}`);
  }
}

export async function fetchSavedEventIds(uid: string): Promise<string[]> {
  try {
    const snap = await getDocs(query(collection(db, 'users', uid, 'savedEvents'), limit(100)));
    return snap.docs.map((d) => d.id);
  } catch {
    return [];
  }
}

export async function toggleSaveEvent(
  uid: string,
  eventId: string,
  currentlySaved: boolean,
): Promise<void> {
  const ref = doc(db, 'users', uid, 'savedEvents', eventId);
  try {
    if (currentlySaved) {
      await deleteDoc(ref);
    } else {
      await setDoc(ref, { eventId, createdAt: serverTimestamp() });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}/savedEvents/${eventId}`);
  }
}

