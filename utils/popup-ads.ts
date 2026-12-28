import type { PopupAd } from "@/services/popup-ads.service";
import { getItemSync, setItemSync } from "@/utils/storage";

/** The ad this phone showed last, so the next open carries on from there. */
const LAST_KEY = "tijarah.popupAd.last";

/** Sorts in the server's order, and still places an ad that has since gone. */
const positionOf = (ad: PopupAd) => `${ad.createdAt}|${ad.id}`;

/**
 * The running ads in the order this phone should try them: the one after the
 * last shown, then on round. A phone that has shown none starts at random, so
 * the first ad in the list isn't everybody's first.
 */
export function inTurn(ads: PopupAd[], last: string | null, random = Math.random): PopupAd[] {
  if (ads.length < 2) return ads;
  const sorted = [...ads].sort((a, b) => (positionOf(a) < positionOf(b) ? -1 : 1));
  let start: number;
  if (last === null) start = Math.floor(random() * sorted.length);
  else start = Math.max(0, sorted.findIndex((ad) => positionOf(ad) > last)); // none after it: back to the first
  return [...sorted.slice(start), ...sorted.slice(0, start)];
}

export const adsInTurn = (ads: PopupAd[]): PopupAd[] => inTurn(ads, getItemSync(LAST_KEY));

/** Call when an ad is actually on screen; until then it keeps its turn. */
export const rememberShown = (ad: PopupAd): void => setItemSync(LAST_KEY, positionOf(ad));
