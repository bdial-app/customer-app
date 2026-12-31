"use client";
/**
 * The paid pamphlet shown when someone opens the app or the website: one per
 * open, each running ad in turn (utils/popup-ads).
 *
 *   an open    a fresh launch (on the website, a new tab), or coming back
 *              after 30 minutes away
 *   shown      once the home screen is loaded and nothing else is on it
 *   never      on someone's first ever launch, when a link or notification
 *              opened the app, in business mode, to search engines, or twice
 *              in one open. Only on the home screen, so a shared business
 *              page opens without one.
 *
 * If the moment doesn't come soon after opening, this open goes without one.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { IonIcon } from "@ionic/react";
import { close as closeIcon } from "ionicons/icons";
import { useAppContext } from "@/app/context/AppContext";
import { useAppSelector } from "@/hooks/useAppStore";
import { hasOpenOverlay, subscribeBackStack, topOverlay, useBackDismiss } from "@/hooks/useBackDismiss";
import { parseAppUrl } from "@/hooks/useDeepLinks";
import { useIsClient } from "@/hooks/useIsClient";
import { useStorageReady } from "@/hooks/useStorageReady";
import { countPopupAd, getPopupAds, type PopupAd } from "@/services/popup-ads.service";
import { isDeepLinkLaunch } from "@/utils/deep-link";
import { adsInTurn, rememberShown } from "@/utils/popup-ads";
import { claimSessionPrompt, resetSessionPrompt } from "@/utils/session-prompt";
import { hasSeenWelcomeTour, isWelcomeTourShowing } from "@/utils/welcome-tour";

/** Away this long, coming back counts as opening the app again. */
const NEW_OPEN_AFTER_MS = 30 * 60_000;
/** An ad that isn't up this soon after the app has loaded waits for the next open. */
const SHOW_WITHIN_MS = 20_000;
/** The home screen stays clear this long before the ad comes up. */
const SETTLE_MS = 1200;
const CHECK_EVERY_MS = 300;
/** A link that arrives just before we hear the app is back is what opened it. */
const LINK_LEAD_MS = 3000;

/** Search engines and page checkers aren't people; and Google marks down pages that open with a popup. */
const isRobot = () =>
  typeof navigator === "undefined" ||
  navigator.webdriver ||
  /bot|crawl|spider|slurp|lighthouse|headless|preview/i.test(navigator.userAgent);

const loadImage = (src: string) =>
  new Promise<boolean>((resolve) => {
    const img = new Image();
    img.onload = () => resolve(true);
    img.onerror = () => resolve(false);
    img.src = src;
  });

/** The next ad whose image loads; a broken one doesn't hold up the rest. */
async function nextAd(): Promise<PopupAd | null> {
  for (const ad of adsInTurn(await getPopupAds())) {
    if (await loadImage(ad.imageUrl)) return ad;
  }
  return null;
}

const actionLabel = (link: string) => {
  if (link.startsWith("/")) return "View details";
  if (link.startsWith("tel:")) return "Call now";
  return link.startsWith("https://wa.me/") ? "Chat on WhatsApp" : "Visit website";
};

export default function PopupAds() {
  const router = useRouter();
  const pathname = usePathname();
  const storageReady = useStorageReady();
  const signedIn = useAppSelector((s) => !!s.auth.user?.id);
  const { userMode, providerStatusResolved } = useAppContext();

  // Which open this is; 0 until we know the app may show ads at all.
  const [openNumber, setOpenNumber] = useState(0);
  const [ad, setAd] = useState<PopupAd | null>(null);
  const dismiss = useCallback(() => setAd(null), []);

  // Read by the timer below, which must not restart when these change.
  const customerHome = pathname === "/" && userMode === "customer" && (!signedIn || providerStatusResolved);
  const customerHomeRef = useRef(customerHome);
  useEffect(() => {
    customerHomeRef.current = customerHome;
  }, [customerHome]);

  // A link or notification takes over: they came for something.
  const lastLinkAt = useRef(0);
  useEffect(() => {
    const onLink = () => {
      lastLinkAt.current = Date.now();
      dismiss();
    };
    window.addEventListener("tijarah-deeplink-active", onLink);
    return () => window.removeEventListener("tijarah-deeplink-active", onLink);
  }, [dismiss]);

  // Count the opens: this launch, then each return after a while away.
  useEffect(() => {
    if (!storageReady || isRobot()) return;
    // Someone's very first launch belongs to the welcome tour.
    const firstLaunch = !hasSeenWelcomeTour() || isWelcomeTourShowing();
    if (!firstLaunch && !isDeepLinkLaunch()) setOpenNumber(1);

    let awaySince = 0;
    let remove: (() => void) | null = null;
    let cancelled = false;
    import("@capacitor/app")
      .then(({ App }) =>
        App.addListener("appStateChange", ({ isActive }) => {
          if (!isActive) {
            awaySince = Date.now();
            return;
          }
          const away = awaySince ? Date.now() - awaySince : 0;
          awaySince = 0;
          if (away < NEW_OPEN_AFTER_MS) return;
          resetSessionPrompt();
          setOpenNumber((n) => n + 1);
        }),
      )
      .then((listener) => {
        if (cancelled) void listener.remove();
        else remove = () => void listener.remove();
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
      remove?.();
    };
  }, [storageReady]);

  // One try per open.
  useEffect(() => {
    if (!openNumber) return;
    const openedAt = Date.now();
    let next: PopupAd | null = null;
    let asked = false;
    let loadedAt = 0;
    let clearSince = 0;

    const timer = setInterval(() => {
      const now = Date.now();
      // The splash (and the permission screens) cover the app; a slow
      // connection must not use up the time the ad has.
      const covered = !!document.querySelector("[data-blocks-tour]");
      if (!covered) loadedAt ||= now;
      if ((loadedAt && now - loadedAt > SHOW_WITHIN_MS) || lastLinkAt.current > openedAt - LINK_LEAD_MS) {
        clearInterval(timer);
        return;
      }
      if (!customerHomeRef.current) {
        clearSince = 0;
        return;
      }
      // Fetched only for people who can see it.
      if (!asked) {
        asked = true;
        nextAd()
          .then((found) => {
            if (found) next = found;
            else clearInterval(timer);
          })
          .catch(() => clearInterval(timer));
      }
      if (covered || hasOpenOverlay() || document.hidden) {
        clearSince = 0;
        return;
      }
      clearSince ||= now;
      if (!next || now - clearSince < SETTLE_MS) return;

      clearInterval(timer);
      if (!claimSessionPrompt("popup-ad")) return;
      rememberShown(next);
      countPopupAd(next.id, "view");
      setAd(next);
    }, CHECK_EVERY_MS);
    return () => clearInterval(timer);
  }, [openNumber]);

  const openLink = (link: string) => {
    if (ad) countPopupAd(ad.id, "tap");
    dismiss();
    // Websites, WhatsApp and calls are plain links; the phone opens them.
    if (link.startsWith("/")) router.push(parseAppUrl(`https://app.local${link}`) ?? "/");
  };

  return <Pamphlet ad={ad} onClose={dismiss} onOpen={openLink} />;
}

function Pamphlet({
  ad,
  onClose,
  onOpen,
}: {
  ad: PopupAd | null;
  onClose: () => void;
  onOpen: (link: string) => void;
}) {
  const mounted = useIsClient();
  const open = !!ad;
  useBackDismiss(open, onClose);

  // Anything else that comes up (an app update, say) matters more than an ad.
  useEffect(() => {
    if (!open) return;
    const mine = topOverlay();
    return subscribeBackStack(() => {
      if (topOverlay() !== mine) onClose();
    });
  }, [open, onClose]);

  if (!mounted) return null;
  const link = ad?.linkUrl ?? null;
  const linkProps = link
    ? {
        href: link,
        ...(/^https?:/i.test(link) && { target: "_blank", rel: "noopener noreferrer" }),
        onClick: (e: React.MouseEvent) => {
          if (link.startsWith("/")) e.preventDefault();
          onOpen(link);
        },
      }
    : null;
  // Kept to a pamphlet's size, not the whole screen: at most 60% of the height,
  // and still leaves room for the row above and the button below on short screens.
  const image = ad && (
    // eslint-disable-next-line @next/next/no-img-element -- already loaded, any shape
    <img
      src={ad.imageUrl}
      alt="Advertisement"
      draggable={false}
      className="block self-center mx-auto max-w-full w-auto h-auto rounded-2xl shadow-2xl"
      style={{ maxHeight: "min(60dvh, calc(100dvh - 200px - var(--sat, env(safe-area-inset-top)) - var(--sab, env(safe-area-inset-bottom))))" }}
    />
  );

  return createPortal(
    <AnimatePresence>
      {ad && (
        <motion.div
          key={ad.id}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-[10000] flex items-center justify-center p-5 bg-slate-950/70"
          onClick={onClose}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Advertisement"
            initial={{ scale: 0.94, y: 12 }}
            animate={{ scale: 1, y: 0 }}
            exit={{ scale: 0.97 }}
            transition={{ duration: 0.22, ease: [0.2, 0.8, 0.2, 1] }}
            className="max-w-[min(280px,72vw)] sm:max-w-[380px] flex flex-col gap-2"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-end">
              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                className="w-9 h-9 -mr-1 rounded-full bg-white text-slate-900 flex items-center justify-center active:scale-95 transition-transform"
              >
                <IonIcon icon={closeIcon} className="text-xl" />
              </button>
            </div>
            {linkProps ? <a {...linkProps} aria-hidden tabIndex={-1}>{image}</a> : image}
            {linkProps && link && (
              <a
                {...linkProps}
                className="mt-1 w-full py-2.5 rounded-xl bg-amber-500 text-white text-sm font-bold text-center active:scale-95 transition-transform"
              >
                {actionLabel(link)}
              </a>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
