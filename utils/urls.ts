export const AUTH_URLS = {
  SEND_OTP: "/auth/send-otp",
  VERIFY_OTP: "/auth/verify-otp",
  REGISTER: "/users/me",
  GOOGLE_SIGNIN: "/auth/google/signin",
  REGISTER_SEND_OTP: "/auth/register/send-otp",
};

export const USER_URLS = {
  ME: "/users/me",
  DELETE_ME: "/users/me",
  PAUSE_ME: "/users/me/pause",
  RESUME_ME: "/users/me/resume",
  DATA_EXPORT: "/users/me/data-export",
  CATEGORY_WEIGHTS: "/users/me/category-weights",
  RECOMMENDED_CATEGORIES: "/users/me/recommended-categories",
  CATEGORY_PREFERENCES: "/users/me/category-preferences",
  CATEGORY_INTERACTION: "/users/me/category-interaction",
  APP_REVIEW_ASKED: "/users/me/app-review-asked",
};

export const CATEGORY_URLS = {
  LIST: "/categories",
  TOP_LEVEL: "/categories/top-level",
  SUGGEST: "/categories/suggest",
  SEARCH: "/categories/search",
  BY_ID: (id: string) => `/categories/${id}`,
  SUB_CATEGORIES: (id: string) => `/categories/${id}/sub-categories`,
};

export const GEOCODE_URLS = {
  REVERSE: "/geocode/reverse",
  SEARCH: "/geocode/search",
};

export const SAVED_LOCATION_URLS = {
  LIST: "/saved-locations",
  CREATE: "/saved-locations",
  DELETE: (id: string) => `/saved-locations/${id}`,
};

export const PROVIDER_URLS = {
  NEARBY: "/providers/nearby",
  FEATURED: "/providers/featured",
  WOMEN_LED: "/providers/women-led",
  BY_ID: (id: string) => `/providers/${id}`,
  DETAILS: (id: string) => `/providers/${id}/details`,
  INSTAGRAM: (id: string) => `/providers/${id}/instagram`,
  UPDATE: (id: string) => `/providers/${id}`,
  BECOME_PROVIDER: "/providers/become-provider",
  MY_STATUS: "/providers/my-status",
  SEND_OTP: "/providers/send-otp",
  VERIFY_OTP: "/providers/verify-otp",
  WEBSITE_META: "/providers/website-meta",
  SUBMIT_VERIFICATION: "/providers/submit-verification",
  MY_ANALYTICS: "/providers/my-analytics",
  MY_OFFERS: "/providers/my-offers",
  OFFER_LIMITS: "/providers/my-offers/limits",
  UPDATE_OFFER: (offerId: string) => `/providers/my-offers/${offerId}`,
  DELETE_OFFER: (offerId: string) => `/providers/my-offers/${offerId}`,
  SPONSORSHIP_PLANS: "/providers/sponsorship-plans",
  MY_SPONSORSHIPS: "/providers/my-sponsorships",
  UPDATE_SPONSORSHIP: (id: string) => `/providers/my-sponsorships/${id}`,
  DISABLE_PROVIDER: "/providers/my-provider/disable",
  ENABLE_PROVIDER: "/providers/my-provider/enable",
  DELETE_PROVIDER: "/providers/my-provider",
  COOLDOWN_STATUS: "/providers/my-provider/cooldown-status",
  UPDATE_CATEGORIES: (id: string) => `/providers/${id}/categories`,
  UPDATE_CONTACT_NUMBER: (id: string) => `/providers/${id}/contact-number`,
};

export const PHOTO_URLS = {
  UPLOAD_PROVIDER: (providerId: string) => `/photos/provider/${providerId}`,
  UPLOAD_PROFILE_IMAGE: (providerId: string) => `/photos/provider/${providerId}/profile-image`,
  DELETE_PROVIDER: (photoId: string) => `/photos/provider/${photoId}`,
  REORDER_PROVIDER: (providerId: string) => `/photos/provider/${providerId}/reorder`,
};

export const REVIEW_URLS = {
  BY_PROVIDER: (providerId: string) => `/reviews/provider/${providerId}`,
  REPLY: (reviewId: string) => `/reviews/${reviewId}/reply`,
  CREATE: "/reviews",
  REPORT: (reviewId: string) => `/reviews/${reviewId}/report`,
};

export const PRODUCT_URLS = {
  BY_ID: (id: string) => `/products/${id}`,
  CREATE: "/products",
  MINE: "/products/mine",
  BOOST_TRIAL: "/products/mine/boost-trial",
  BOOST_TRIAL_CLAIM: "/products/mine/boost-trial/claim",
  UPDATE: (id: string) => `/products/${id}`,
  DELETE: (id: string) => `/products/${id}`,
  UPLOAD_IMAGE: "/products/upload-image",
  SIMILAR: (id: string) => `/products/${id}/similar`,
};

export const CATALOG_URLS = {
  SHELVES: "/products/catalog/shelves",
  BROWSE: "/products/catalog/browse",
  SELLER: (providerId: string) => `/products/catalog/seller/${providerId}`,
};

export const HOME_URLS = {
  FEED: '/home/feed',
  BANNERS: '/home/banners',
  TRENDING: '/home/trending',
  REVIEWS: '/home/reviews',
  STATS: '/home/stats',
  LIVE_ACTIVITY: '/home/live-activity',
  CATEGORY_PROVIDERS: '/home/category-providers',
  COLLECTIONS: '/home/collections',
  COLLECTION: (id: string) => `/home/collections/${id}`,
};

export const EXPLORE_URLS = {
  FEED: '/explore/feed',
  TRACK: '/explore/track',
  DEALS: '/explore/deals',
};

export const POPUP_AD_URLS = {
  LIST: "/popup-ads",
  COUNT: (id: string, what: "view" | "tap") => `/popup-ads/${id}/${what}`,
};

export const INVITE_URLS = {
  TRACK: '/invite/track',
  COUNT: '/invite/count',
};

export const SAVED_ITEM_URLS = {
  TOGGLE: '/saved-items/toggle',
  LIST: '/saved-items',
  IDS: '/saved-items/ids',
  CHECK: (itemId: string, itemType: string) => `/saved-items/check/${itemId}/${itemType}`,
};

export const CHAT_URLS = {
  CONVERSATIONS: '/chat/conversations',
  CONVERSATION: (id: string) => `/chat/conversations/${id}`,
  MESSAGES: (id: string) => `/chat/conversations/${id}/messages`,
  MARK_READ: (id: string) => `/chat/conversations/${id}/read`,
  ARCHIVE: (id: string) => `/chat/conversations/${id}/archive`,
  BLOCK: (id: string) => `/chat/conversations/${id}/block`,
  UPLOAD_MEDIA: (id: string) => `/chat/conversations/${id}/media`,
  TYPING: (id: string) => `/chat/conversations/${id}/typing`,
  UNREAD_COUNT: '/chat/unread-count',
  HEARTBEAT: '/chat/heartbeat',
  PRESENCE: (userId: string) => `/chat/presence/${userId}`,
  CUSTOMER: (id: string) => `/chat/conversations/${id}/customer`,
  MUTE: (id: string) => `/chat/conversations/${id}/mute`,
  QUICK_REPLIES: '/chat/quick-replies',
};

export const ANALYTICS_URLS = {
  EVENTS: '/analytics/events',
  SUMMARY: '/analytics/summary',
  LEADS: '/analytics/leads',
  LEAD_DETAIL: (id: string) => `/analytics/leads/${id}`,
  UNLOCK_LEAD: (id: string) => `/analytics/leads/${id}/unlock`,
  TOP_PRODUCTS: '/analytics/top-products',
  PEAK_HOURS: '/analytics/peak-hours',
  VISITOR_INSIGHTS: '/analytics/visitor-insights',
};

export const LINK_URLS = {
  GO: (code: string) => `/go/${encodeURIComponent(code)}`,
  GO_OPEN: (code: string) => `/go/${encodeURIComponent(code)}/open`,
  GO_PENDING: '/go/pending',
  REVIEW_START: '/review-links/start',
  REVIEW_MINE: '/review-links/mine',
};

/** Readable addresses (/business/<slug>/…) → the ids everything else uses. */
export const SLUG_URLS = {
  BUSINESS: (slug: string) => `/slugs/business/${encodeURIComponent(slug)}`,
  PRODUCT: (slug: string, productSlug: string) =>
    `/slugs/business/${encodeURIComponent(slug)}/${encodeURIComponent(productSlug)}`,
  SITEMAP: '/slugs/sitemap',
  MINE_CHECK: '/slugs/mine/check',
  MINE: '/slugs/mine',
};

export const LEGAL_URLS = {
  DOCUMENTS: '/legal/documents',
  DOCUMENT: (slug: string) => `/legal/documents/${encodeURIComponent(slug)}`,
  ME: '/legal/me',
  ACCEPT: '/legal/me/accept',
};

export const WHATSAPP_CONSENT_URLS = {
  ME: '/whatsapp/consent/me',
  LATER: '/whatsapp/consent/me/later',
};

export const NOTIFICATION_URLS = {
  LIST: '/notifications',
  UNREAD_COUNT: '/notifications/unread-count',
  MARK_READ: (id: string) => `/notifications/${id}/read`,
  MARK_ALL_READ: '/notifications/read-all',
  DELETE: (id: string) => `/notifications/${id}`,
  PREFERENCES: '/notifications/preferences',
  REGISTER_DEVICE: '/notifications/devices',
  UNREGISTER_DEVICE: '/notifications/devices',
};

export const BUG_REPORT_URLS = {
  CREATE: '/bug-reports',
};

// Payment URLs
export const PAYMENT_URLS = {
  SPONSORSHIP_CHECKOUT: '/payments/sponsorship/checkout',
  LEAD_UNLOCK_CHECKOUT: '/payments/lead-unlock/checkout',
  LEAD_UNLOCK_INFO: '/payments/lead-unlock/info',
  LEAD_BULK_QUOTE: '/payments/lead-bulk/quote',
  LEAD_BULK_CHECKOUT: '/payments/lead-bulk/checkout',
  DEAL_CREATION_CHECKOUT: '/payments/deal-creation/checkout',
  DEAL_CREATION_INFO: '/payments/deal-creation/info',
  SUBSCRIPTION_CHECKOUT: '/payments/subscriptions/checkout',
  SUBSCRIPTION_PLANS: '/payments/subscriptions/plans',
  SUBSCRIPTION_CURRENT: '/payments/subscriptions/current',
  SUBSCRIPTION_CANCEL: '/payments/subscriptions/cancel',
  SUBSCRIPTION_RESUME: '/payments/subscriptions/resume',
  VALIDATE_VOUCHER: '/payments/vouchers/validate',
  HISTORY: '/payments/history',
  VERIFY_RAZORPAY: '/payments/verify/razorpay',
  VERIFY_RAZORPAY_SUBSCRIPTION: '/payments/verify/razorpay-subscription',
  VERIFY_APPLE: '/payments/verify/apple',
  VERIFY_APPLE_CONSUMABLE: '/payments/verify/apple-consumable',
  MONETIZATION_CONFIG: '/config/monetization',
};

export const CONFIG_URLS = {
  FEATURE_FLAGS: '/config/feature-flags',
  SERVICEABLE_CITIES: '/config/serviceable-cities',
  CHECK_SERVICEABILITY: '/config/check-serviceability',
  CITY_REQUESTS: '/config/city-requests',
};
