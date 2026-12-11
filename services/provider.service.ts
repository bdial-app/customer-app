import apiClient from "@/utils/axios";
import { PROVIDER_URLS, REVIEW_URLS } from "@/utils/urls";
import type { UserProfile } from "@/services/user.service";

// ─── Types ──────────────────────────────────────────────────────────

export interface ProviderNearbyParams {
  lat?: number;
  lng?: number;
  radius?: number;
  page?: number;
  limit?: number;
  search?: string;
  city?: string;
  categoryIds?: string[];
  sortBy?: 'distance' | 'rating' | 'newest' | 'reviews';
  minRating?: number;
  verifiedOnly?: boolean;
  womenLedOnly?: boolean;
  sinceDays?: number;
}

/** A provider row from the nearby endpoint, merged with distance and review stats. */
export interface NearbyProvider extends ProviderData {
  distance: number | null;
  rating: number | null;
  reviewCount: number;
  services: string | null;
  isWomenLed?: boolean;
  /** Set on category pages when a live boost places this business first. */
  isSponsored?: boolean;
  sponsoredListingId?: string;
  roadDistance?: string;
  roadDistanceMeters?: number;
}

export interface NearbyProviderResponse {
  data: NearbyProvider[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
    radius: number;
  };
}

export interface BecomeProviderPayload {
  userId: string;
  brandName: string;
  description: string;
  contactNumber: string;
  city: string;
  area: string;
  address: string;
  pincode: string;
  openTime?: string;
  closeTime?: string;
  profilePhotoUrl?: string;
  bannerImageUrl?: string;
  bannerImage?: File;
  profileImage?: File;
  ijamatNumber?: string;
  ijamatExpiry?: string;
  ijamatDocUrl?: string;
  latitude?: string;
  longitude?: string;
  aadhaarFile?: File;
  isWomenLed?: boolean;
  categoryIds?: string[];
  products?: Array<{ name: string; description?: string; price?: number; currency?: string; imageCount?: number }>;
  productImages?: File[];
  websiteUrl?: string;
  instagramHandle?: string;
  facebookHandle?: string;
  youtubeHandle?: string;
  whatsappNumber?: string;
  linkedinHandle?: string;
}

export interface ProviderData {
  id: string;
  /** Badges it holds now, highest first (lists only). */
  badges?: import("@/utils/badges").BadgeRef[];
  /** Public address: /business/<slug>. Missing until the API that makes slugs is live. */
  slug?: string;
  userId: string;
  brandName: string;
  description: string | null;
  address: string | null;
  city: string;
  area: string | null;
  pincode: string | null;
  latitude: number | null;
  longitude: number | null;
  /**
   * How exact the pin is. 'city' means we only knew the town, so the pin is the
   * city centre — never quote a distance or drive someone to it.
   */
  geocodePrecision?: "rooftop" | "street" | "locality" | "pincode" | "city" | "manual" | null;
  contactNumber: string;
  openTime: string | null;
  closeTime: string | null;
  isAvailable: boolean;
  profilePhotoUrl: string | null;
  bannerImageUrl: string | null;
  status: "pending" | "in_review" | "active" | "suspended" | "unverified" | "disabled";
  isFeatured: boolean;
  createdAt: string;
  updatedAt: string;
  user?: UserProfile;
  websiteUrl?: string | null;
  websiteLogoUrl?: string | null;
  instagramHandle?: string | null;
  facebookHandle?: string | null;
  youtubeHandle?: string | null;
  whatsappNumber?: string | null;
  linkedinHandle?: string | null;
  // Google Reviews integration
  googlePlaceId?: string | null;
  googleRating?: number | null;
  googleReviewCount?: number | null;
  googleVerifiedAt?: string | null;
  combinedRating?: number | null;
  combinedReviewCount?: number | null;
  trustLevel?: 'unverified' | 'basic' | 'verified' | 'trusted';
}

export interface ProviderVerification {
  id: string;
  userId: string;
  aadhaarDocUrl: string;
  aadhaarStatus: string;
  ijamatNumber: string | null;
  ijamatExpiry: string | null;
  ijamatDocUrl: string | null;
  ijamatStatus: string;
  status: string;
  adminNotes: string | null;
  reviewedAt: string | null;
  reviewedBy: string | null;
  reviewerName: string | null;
  createdAt: string;
}

export interface ProviderStatusResponse {
  providerStatus: "not_applied" | "pending" | "in_review" | "approved" | "rejected" | "disabled" | "deleted" | "suspended" | "unverified";
  verificationStatus: string | null;
  provider: ProviderData | null;
  verification: ProviderVerification | null;
  preferredMode?: "customer" | "provider";
  /** Business deleted: hours until they can list a new one (0: now). */
  listAgainInHours?: number;
}

export interface UpdateProviderPayload {
  brandName?: string;
  description?: string;
  address?: string;
  city?: string;
  area?: string;
  pincode?: string;
  latitude?: string;
  longitude?: string;
  contactNumber?: string;
  openTime?: string;
  closeTime?: string;
  isAvailable?: boolean;
  profilePhotoUrl?: string | null;
  bannerImageUrl?: string | null;
  websiteUrl?: string | null;
  instagramHandle?: string | null;
  facebookHandle?: string | null;
  youtubeHandle?: string | null;
  whatsappNumber?: string | null;
  linkedinHandle?: string | null;
}

// ─── API Functions ──────────────────────────────────────────────────

export const getNearbyProviders = async (
  params: ProviderNearbyParams,
): Promise<NearbyProviderResponse> => {
  const { data } = await apiClient.get(PROVIDER_URLS.NEARBY, { params });
  return data;
};

export interface WomenLedHubParams {
  page?: number;
  limit?: number;
  city?: string;
  categoryIds?: string;
  sortBy?: 'rating' | 'newest' | 'reviews';
  minRating?: number;
  lat?: number;
  lng?: number;
  search?: string;
}

export interface WomenLedProvider {
  id: string;
  name: string;
  image: string | null;
  description: string | null;
  city: string;
  area: string;
  location: string;
  rating: number;
  reviewCount: number;
  services: string | null;
  verified: boolean;
  isFeatured: boolean;
  isAvailable: boolean;
  isWomenLed: boolean;
  isSponsored: boolean;
  distance: number | null;
}

export interface WomenLedHubResponse {
  providers: WomenLedProvider[];
  stats: { total: number; categoriesCovered: number; avgRating: number };
  meta: { total: number; page: number; limit: number; totalPages: number };
}

export const getWomenLedHub = async (
  params: WomenLedHubParams,
): Promise<WomenLedHubResponse> => {
  const { data } = await apiClient.get(PROVIDER_URLS.WOMEN_LED, { params });
  return data;
};

export const getProviderById = async (id: string): Promise<ProviderData> => {
  const { data } = await apiClient.get(PROVIDER_URLS.BY_ID(id));
  return data;
};

export interface ProviderDetailsPhoto {
  id: string;
  providerId: string;
  imageUrl: string;
  storageKey: string;
  displayOrder: number;
  uploadedAt: string;
}

export interface ProviderDetailsProduct {
  id: string;
  /** Public address under its business: /business/<business slug>/<slug>. */
  slug?: string;
  providerId: string;
  name: string;
  description: string | null;
  price: number | null;
  currency: string;
  photoUrl: string | null;
  photoUrls: string[];
  isActive: boolean;
  displayOrder: number;
  isHero: boolean;
  productType?: 'product' | 'service';
  categoryId?: string | null;
  subcategoryId?: string | null;
}

export interface ProviderDetailsReview {
  id: string;
  providerId: string;
  reviewerId: string;
  starRating: number;
  reviewText: string | null;
  status: string;
  postedAt: string;
  replyText?: string | null;
  repliedAt?: string | null;
  reviewer?: {
    id: string;
    name: string;
  } | null;
  photos?: Array<{ id: string; imageUrl: string }>;
}

export interface ProviderDetailsCategory {
  id: string;
  name: string;
  slug: string;
}

/** A badge on the business page: live ones only, highest first. */
export interface ProviderDetailsBadge {
  id: string;
  type: string;
  source: string;
  /** Why the team chose it (Tijarah Pick). */
  reason: string | null;
  since: string;
  expiresAt: string | null;
}

export interface ProviderDetailsOffer {
  id: string;
  providerId: string;
  title: string;
  description: string | null;
  discountType: string;
  discountValue: number;
  minOrderAmount?: number | string | null;
  maxDiscount?: number | string | null;
  startsAt: string;
  endsAt: string;
  isActive: boolean;
}

export interface ProviderDetailsResponse {
  provider: ProviderData;
  categories: ProviderDetailsCategory[];
  photos: ProviderDetailsPhoto[];
  products: ProviderDetailsProduct[];
  reviews: ProviderDetailsReview[];
  badges: ProviderDetailsBadge[];
  activeOffers: ProviderDetailsOffer[];
  isSponsored: boolean;
  sponsorEndsAt: string | null;
  stats: {
    rating: number;
    reviewCount: number;
    ratingDist: number[];
    photoCount: number;
    productCount: number;
    priceRange: { min: number; max: number; currency: string } | null;
  };
}

export const getProviderDetails = async (
  id: string,
): Promise<ProviderDetailsResponse> => {
  const { data } = await apiClient.get(PROVIDER_URLS.DETAILS(id));
  return data;
};

export interface InstagramPost {
  imageUrl: string;
  permalink: string;
  isVideo: boolean;
  caption: string | null;
}

export interface InstagramFeedResponse {
  handle: string | null;
  profileUrl: string | null;
  posts: InstagramPost[];
}

/** The business's five most recent Instagram posts, if it has a business account. */
export const getProviderInstagram = async (
  id: string,
): Promise<InstagramFeedResponse> => {
  const { data } = await apiClient.get(PROVIDER_URLS.INSTAGRAM(id));
  return data;
};

export const becomeProvider = async (
  payload: BecomeProviderPayload,
): Promise<{
  provider: ProviderData;
  verification: ProviderVerification | null;
  products: ProviderDetailsProduct[];
}> => {
  const { optimizeImage, optimizeImages } = await import("@/utils/compress-image");

  // Compress images before building FormData
  const [compressedBanner, compressedProfile, compressedProductImages, compressedDoc] = await Promise.all([
    payload.bannerImage ? optimizeImage(payload.bannerImage, "banner") : Promise.resolve(undefined),
    payload.profileImage ? optimizeImage(payload.profileImage, "avatar") : Promise.resolve(undefined),
    payload.productImages?.length ? optimizeImages(payload.productImages, "product") : Promise.resolve([]),
    payload.aadhaarFile ? optimizeImage(payload.aadhaarFile, "document") : Promise.resolve(undefined),
  ]);

  const formData = new FormData();
  formData.append("userId", payload.userId);
  formData.append("brandName", payload.brandName);
  formData.append("description", payload.description);
  formData.append("contactNumber", payload.contactNumber);
  formData.append("city", payload.city);
  formData.append("area", payload.area);
  formData.append("address", payload.address);
  formData.append("pincode", payload.pincode);
  if (payload.openTime) formData.append("openTime", payload.openTime);
  if (payload.closeTime) formData.append("closeTime", payload.closeTime);
  if (payload.profilePhotoUrl) formData.append("profilePhotoUrl", payload.profilePhotoUrl);
  if (payload.latitude) formData.append("latitude", payload.latitude);
  if (payload.longitude) formData.append("longitude", payload.longitude);
  if (payload.ijamatNumber) formData.append("ijamatNumber", payload.ijamatNumber);
  if (payload.ijamatExpiry) formData.append("ijamatExpiry", payload.ijamatExpiry);
  if (payload.ijamatDocUrl) formData.append("ijamatDocUrl", payload.ijamatDocUrl);
  if (payload.isWomenLed != null) formData.append("isWomenLed", String(payload.isWomenLed));
  if (compressedDoc) formData.append("file", compressedDoc);
  if (compressedBanner) formData.append("bannerImage", compressedBanner);
  if (compressedProfile) formData.append("profileImage", compressedProfile);
  if (payload.bannerImageUrl) formData.append("bannerImageUrl", payload.bannerImageUrl);
  if (payload.categoryIds?.length) {
    payload.categoryIds.forEach((id) => formData.append("categoryIds", id));
  }
  // Products as JSON string + individual image files
  if (payload.products?.length) {
    formData.append("products", JSON.stringify(payload.products));
    compressedProductImages?.forEach((img) => {
      formData.append("productImages", img);
    });
  }

  // Online presence / social links
  if (payload.websiteUrl) formData.append("websiteUrl", payload.websiteUrl);
  if (payload.instagramHandle) formData.append("instagramHandle", payload.instagramHandle);
  if (payload.facebookHandle) formData.append("facebookHandle", payload.facebookHandle);
  if (payload.youtubeHandle) formData.append("youtubeHandle", payload.youtubeHandle);
  if (payload.whatsappNumber) formData.append("whatsappNumber", payload.whatsappNumber);
  if (payload.linkedinHandle) formData.append("linkedinHandle", payload.linkedinHandle);

  const { data } = await apiClient.post(PROVIDER_URLS.BECOME_PROVIDER, formData, {
    timeout: 120_000, // 2min — multiple image uploads on mobile networks
    headers: { "Content-Type": "multipart/form-data" },
  });
  return data;
};

export const getMyProviderStatus = async (): Promise<ProviderStatusResponse> => {
  const { data } = await apiClient.get(PROVIDER_URLS.MY_STATUS);
  return data;
};

export interface SendProviderOtpResponse {
  message: string;
  data: { mobileNumber: string; expiresIn: number; otp?: string };
}

export const sendProviderOtp = async (mobileNumber: string): Promise<SendProviderOtpResponse> => {
  const { data } = await apiClient.post(PROVIDER_URLS.SEND_OTP, { mobileNumber });
  return data;
};

export const verifyProviderOtp = async (
  mobileNumber: string,
  otp: string,
): Promise<{ verified: boolean }> => {
  const { data } = await apiClient.post(PROVIDER_URLS.VERIFY_OTP, { mobileNumber, otp });
  return data;
};

export const updateProviderContactNumber = async (
  providerId: string,
  contactNumber: string,
  otp: string,
): Promise<{ message: string; contactNumber: string }> => {
  const { data } = await apiClient.patch(PROVIDER_URLS.UPDATE_CONTACT_NUMBER(providerId), { contactNumber, otp });
  return data;
};

export const fetchWebsiteMeta = async (
  domain: string,
): Promise<{ logoUrl: string | null; title: string | null }> => {
  const { data } = await apiClient.post(PROVIDER_URLS.WEBSITE_META, { domain });
  return data;
};

export const updateProvider = async (
  id: string,
  payload: UpdateProviderPayload,
): Promise<ProviderData> => {
  const { data } = await apiClient.patch(PROVIDER_URLS.UPDATE(id), payload);
  return data;
};

export const updateProviderCategories = async (
  id: string,
  categoryIds: string[],
): Promise<{ id: string; name: string; slug: string }[]> => {
  const { data } = await apiClient.patch(
    PROVIDER_URLS.UPDATE_CATEGORIES(id),
    { categoryIds },
  );
  return data;
};

export const submitVerification = async (
  file: File,
  docType?: string,
): Promise<ProviderVerification> => {
  const { optimizeImage } = await import("@/utils/compress-image");
  const formData = new FormData();
  formData.append("file", await optimizeImage(file, "document"));
  if (docType) formData.append("docType", docType);

  const { data } = await apiClient.post(PROVIDER_URLS.SUBMIT_VERIFICATION, formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return data;
};

export interface ProviderAnalytics {
  totalProducts: number;
  totalReviews: number;
  averageRating: number;
  totalEnquiries: number;
  ratingBreakdown: Record<1 | 2 | 3 | 4 | 5, number>;
  recentReviews: Array<{
    id: string;
    starRating: number;
    reviewText: string | null;
    postedAt: string;
    reviewer: { id: string; name: string } | null;
  }>;
}

export const getMyAnalytics = async (): Promise<ProviderAnalytics> => {
  const { data } = await apiClient.get(PROVIDER_URLS.MY_ANALYTICS);
  return data;
};

export const replyToReview = async (
  reviewId: string,
  replyText: string,
): Promise<ProviderDetailsReview> => {
  const { data } = await apiClient.post(`/reviews/${reviewId}/reply`, { replyText });
  return data;
};

export interface SubmitReviewPayload {
  providerId: string;
  starRating: number;
  reviewText?: string;
  /** Written from the owner's review link. */
  source?: "link";
}

export const submitReview = async (payload: SubmitReviewPayload): Promise<ProviderDetailsReview> => {
  const { data } = await apiClient.post(REVIEW_URLS.CREATE, payload);
  return data;
};

// ─── Offers / Deals ─────────────────────────────────────────────────

export interface ProviderOfferFull {
  id: string;
  providerId: string;
  title: string;
  description: string | null;
  discountType: "percentage" | "flat";
  discountValue: number;
  minOrderAmount: number | null;
  maxDiscount: number | null;
  startsAt: string;
  endsAt: string;
  isActive: boolean;
  usageCount: number;
  usageLimit: number | null;
  createdAt: string;
  updatedAt: string;
  /** free: up to 5 days · paid: bought, extendable · plan: from a subscription. Missing on older APIs. */
  tier?: "free" | "paid" | "plan";
  /** Longest it may run, extensions included; null on deals made before limits. */
  daysAllowed?: number | null;
  extensions?: number;
  /** People who saw it / tapped it in Explore, Deals and search. */
  views?: number;
  taps?: number;
}

export interface CreateOfferPayload {
  title: string;
  description?: string;
  discountType: "percentage" | "flat";
  discountValue: number;
  minOrderAmount?: number;
  maxDiscount?: number;
  startsAt: string;
  endsAt: string;
  usageLimit?: number;
  /** free: 5-day deal from the free quota · paid: 15-day deal (pay first). */
  tier?: "free" | "paid";
}

export type UpdateOfferPayload = Partial<CreateOfferPayload>;

export interface OfferLimits {
  totalDeals: number;
  maxTotalDeals: number;
  activeDeals: number;
  maxActiveDeals: number;
  requiresPayment: boolean;
  currentPlan?: string | null;
  /** Deal lengths and the extension price (newer APIs). */
  monetizationEnabled?: boolean;
  freeQuota?: number;
  freeRemaining?: number;
  freeMaxDays?: number;
  paidMaxDays?: number;
  extensionDays?: number;
  extensionPrice?: number;
}

export const getMyOffers = async (): Promise<ProviderOfferFull[]> => {
  const { data } = await apiClient.get(PROVIDER_URLS.MY_OFFERS);
  return data;
};

export const getOfferLimits = async (): Promise<OfferLimits> => {
  const { data } = await apiClient.get(PROVIDER_URLS.OFFER_LIMITS);
  return data;
};

export const createOffer = async (
  payload: CreateOfferPayload,
): Promise<ProviderOfferFull> => {
  const { data } = await apiClient.post(PROVIDER_URLS.MY_OFFERS, payload);
  return data;
};

export const updateOffer = async (
  offerId: string,
  payload: UpdateOfferPayload,
): Promise<ProviderOfferFull> => {
  const { data } = await apiClient.patch(PROVIDER_URLS.UPDATE_OFFER(offerId), payload);
  return data;
};

export const deleteOffer = async (offerId: string): Promise<{ deleted: boolean }> => {
  const { data } = await apiClient.delete(PROVIDER_URLS.DELETE_OFFER(offerId));
  return data;
};

// ─── Sponsorship Types ──────────────────────────────────────────────

export interface SponsorshipPlan {
  id: string;
  name: string;
  type: 'carousel' | 'inline' | 'top_result';
  price: number;
  duration: number;
  features: string[];
  recommended: boolean;
  /** App Store Connect product id for iOS IAP. Plans without one are hidden on iOS. */
  appleProductId?: string;
}

export interface SponsoredListing {
  id: string;
  providerId: string;
  type: 'carousel' | 'inline' | 'top_result';
  budgetAmount: number;
  spentAmount: number;
  costPerClick: number;
  impressions: number;
  clicks: number;
  targetCategoryIds: string[] | null;
  targetCities: string[] | null;
  targetRadius: number | null;
  startsAt: string;
  endsAt: string;
  isActive: boolean;
  createdAt: string;
  /** 'free' = complimentary placement granted by Tijarah; never budget-capped. */
  billingMode?: 'paid' | 'free';
  source?: 'provider_paid' | 'admin_granted';
  approvalStatus?: 'pending_approval' | 'approved' | 'rejected';
  /** The free boost earned by listing priced items (doesn't block buying a plan). */
  isTrial?: boolean;
}

/** Complimentary placements have a ₹0 budget by design — never "exhausted". */
export const isFreeSponsorship = (s: Pick<SponsoredListing, 'billingMode'>) => s.billingMode === 'free';

export const hasBudgetLeft = (s: Pick<SponsoredListing, 'billingMode' | 'spentAmount' | 'budgetAmount'>) =>
  isFreeSponsorship(s) || Number(s.spentAmount) < Number(s.budgetAmount);

export interface CreateSponsorshipPayload {
  type: 'carousel' | 'inline' | 'top_result';
  budgetAmount: number;
  costPerClick?: number;
  targetCategoryIds?: string[];
  targetCities?: string[];
  targetRadius?: number;
  startsAt: string;
  endsAt: string;
}

export interface UpdateSponsorshipPayload {
  budgetAmount?: number;
  isActive?: boolean;
  endsAt?: string;
}

// ─── Sponsorship API Functions ──────────────────────────────────────

export const getSponsorshipPlans = async (): Promise<SponsorshipPlan[]> => {
  const { data } = await apiClient.get(PROVIDER_URLS.SPONSORSHIP_PLANS);
  return data;
};

export const getMySponsorships = async (): Promise<SponsoredListing[]> => {
  const { data } = await apiClient.get(PROVIDER_URLS.MY_SPONSORSHIPS);
  return data;
};

export const createSponsorship = async (payload: CreateSponsorshipPayload): Promise<SponsoredListing> => {
  const { data } = await apiClient.post(PROVIDER_URLS.MY_SPONSORSHIPS, payload);
  return data;
};

export const updateSponsorship = async (id: string, payload: UpdateSponsorshipPayload): Promise<SponsoredListing> => {
  const { data } = await apiClient.patch(PROVIDER_URLS.UPDATE_SPONSORSHIP(id), payload);
  return data;
};

// ─── Provider Disable / Enable / Delete ─────────────────────────────

export const disableMyProvider = async (): Promise<{ message: string; status: string }> => {
  const { data } = await apiClient.post(PROVIDER_URLS.DISABLE_PROVIDER);
  return data;
};

export const enableMyProvider = async (): Promise<{ message: string; status: string }> => {
  const { data } = await apiClient.post(PROVIDER_URLS.ENABLE_PROVIDER);
  return data;
};

export const deleteMyProvider = async (): Promise<{ message: string }> => {
  const { data } = await apiClient.delete(PROVIDER_URLS.DELETE_PROVIDER);
  return data;
};

export const getProviderCooldownStatus = async (): Promise<{
  canReEnable: boolean;
  disableRemainingHours: number | null;
  disabledAt: string | null;
  cooldownHours: number;
}> => {
  const { data } = await apiClient.get(PROVIDER_URLS.COOLDOWN_STATUS);
  return data;
};
