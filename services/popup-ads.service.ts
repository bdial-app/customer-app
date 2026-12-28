import apiClient from "@/utils/axios";
import { POPUP_AD_URLS } from "@/utils/urls";

/** A paid pamphlet, managed on the admin's Popup Ads page. */
export interface PopupAd {
  id: string;
  imageUrl: string;
  /** An app path (/business/…), a website, a wa.me link or a tel: number. */
  linkUrl: string | null;
  createdAt: string;
}

/** Ads running today, in the order phones rotate through them. */
export const getPopupAds = async (): Promise<PopupAd[]> => {
  const { data } = await apiClient.get(POPUP_AD_URLS.LIST);
  return Array.isArray(data) ? data : [];
};

/** Counts for the advertiser. Best-effort: never in the user's way. */
export const countPopupAd = (id: string, what: "view" | "tap"): void => {
  apiClient.post(POPUP_AD_URLS.COUNT(id, what)).catch(() => undefined);
};
