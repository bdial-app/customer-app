import apiClient from "@/utils/axios";
import { PRODUCT_URLS } from "@/utils/urls";

/** The free first boost, earned by listing enough priced items with a photo. */
export interface BoostTrialStatus {
  /** On offer: boosts are on, the trial is on, and this business never boosted. */
  available: boolean;
  /** Items needed, and how many already count (active, priced, with a photo). */
  required: number;
  qualifying: number;
  /** How long the free boost runs. */
  days: number;
  /** The trial once earned, running or finished. */
  trial: { startsAt: string; endsAt: string; active: boolean } | null;
}

export const getBoostTrial = async (): Promise<BoostTrialStatus | null> => {
  const { data } = await apiClient.get(PRODUCT_URLS.BOOST_TRIAL);
  return data ?? null;
};

/** Starts the free boost for an owner who already qualifies. */
export const claimBoostTrial = async (): Promise<BoostTrialStatus | null> => {
  const { data } = await apiClient.post(PRODUCT_URLS.BOOST_TRIAL_CLAIM);
  return data ?? null;
};
