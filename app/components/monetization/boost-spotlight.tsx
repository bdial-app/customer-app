"use client";
/**
 * Boost Spotlight: the one premium pop-up that sells Boost to business owners.
 *
 * It says one true thing at the right moment, picked from where the owner is:
 *   - trial_progress  "Your first boost is free": list N more priced items
 *   - trial_ready     "You've earned a free boost": start it in one tap
 *   - trial_results   the free boost ended: what it brought, keep it going
 *   - renew           a paid boost ended: what it brought, run it again
 *   - pitch           otherwise: their own numbers and a preview of their card
 *
 * Owner mode only, never while a boost runs, never over another sheet, at most
 * one owner pop-up per session (shared with the WhatsApp prompt), and each kind
 * waits days before it asks again, longer every time it's waved off.
 * Claims stay inside what's true: visibility, not promised sales.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { IonIcon } from "@ionic/react";
import {
  addOutline,
  checkmarkCircle,
  chevronForward,
  eyeOutline,
  rocket,
  searchOutline,
  sparkles,
  storefrontOutline,
} from "ionicons/icons";
import posthog from "posthog-js";
import { useQueryClient } from "@tanstack/react-query";
import { Sheet } from "@/app/components/ui/sheet";
import { useAppSelector } from "@/hooks/useAppStore";
import { useAppContext } from "@/app/context/AppContext";
import { useNotification } from "@/app/context/NotificationContext";
import { useFeatureFlags } from "@/hooks/useFeatureFlags";
import { useMyProvider, useMySponsorships, useSponsorshipPlans, MY_SPONSORSHIPS_KEY } from "@/hooks/useMyProvider";
import { useMyProducts } from "@/hooks/useProduct";
import { useAnalyticsSummary } from "@/hooks/useProviderAnalytics";
import { useBoostTrial, useClaimBoostTrial } from "@/hooks/useBoostTrial";
import { usePayment } from "@/hooks/usePayment";
import { hasBudgetLeft, type SponsoredListing, type SponsorshipPlan } from "@/services/provider.service";
import { hasOpenOverlay, subscribeBackStack } from "@/hooks/useBackDismiss";
import { readBusinessTour, subscribeBusinessTour } from "@/utils/business-tour";
import { claimSessionPrompt, sessionPromptTaken } from "@/utils/session-prompt";

/** Let the app settle, and let the WhatsApp prompt (4 s) go first. */
const SETTLE_MS = 7000;
const DAY = 86_400_000;
/** Days before each kind asks again; multiplied by (1 + times waved off). */
const COOLDOWN_DAYS: Record<Kind, number> = {
  trial_ready: 2,
  trial_progress: 6,
  trial_results: 3,
  renew: 4,
  pitch: 5,
};
const MAX_COOLDOWN_DAYS = 21;
/** A finished boost is "recent" enough to talk about for this long. */
const RESULTS_WINDOW_DAYS = 30;

type Kind = "trial_ready" | "trial_progress" | "trial_results" | "renew" | "pitch";
type Variant =
  | { kind: "trial_ready"; days: number }
  | { kind: "trial_progress"; have: number; need: number; days: number }
  | { kind: "trial_results"; impressions: number; clicks: number }
  | { kind: "renew"; impressions: number; clicks: number }
  | { kind: "pitch" };

interface Memory {
  lastAt: number;
  lastKind?: Kind;
  dismissed: Partial<Record<Kind, number>>;
}
const memoryKey = (userId: string) => `tijarah_boost_spotlight:${userId}`;
const readMemory = (userId: string): Memory => {
  try {
    const raw = localStorage.getItem(memoryKey(userId));
    if (raw) return { dismissed: {}, ...JSON.parse(raw) };
  } catch {
    /* fall through */
  }
  return { lastAt: 0, dismissed: {} };
};
const writeMemory = (userId: string, m: Memory) => {
  try {
    localStorage.setItem(memoryKey(userId), JSON.stringify(m));
  } catch {
    /* ignore */
  }
};
const coolingDown = (m: Memory, kind: Kind) => {
  const days = Math.min(COOLDOWN_DAYS[kind] * (1 + (m.dismissed[kind] ?? 0)), MAX_COOLDOWN_DAYS);
  return Date.now() - m.lastAt < days * DAY;
};

const track = (event: string, props: Record<string, unknown>) => {
  try {
    posthog.capture(event, props);
  } catch {
    /* analytics must never break the app */
  }
};

const isRunning = (s: SponsoredListing) =>
  s.isActive && new Date(s.endsAt).getTime() > Date.now() && hasBudgetLeft(s);

const formatCount = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(n >= 10_000 ? 0 : 1)}k` : String(n));
const rupees = (n: number) => `₹${Math.round(n).toLocaleString("en-IN")}`;

/** The plan to lead with: the recommended one this platform can sell. */
function leadPlan(plans: SponsorshipPlan[] | undefined, isAppleIAP: boolean): SponsorshipPlan | null {
  const sellable = (plans ?? []).filter((p) => !isAppleIAP || !!p.appleProductId);
  if (!sellable.length) return null;
  return sellable.find((p) => p.recommended) ?? sellable[Math.floor(sellable.length / 2)];
}

/**
 * Mounts the spotlight only for a live business owner on the main screen with
 * Boost switched on, so its owner-only queries never run for customers.
 */
export default function BoostSpotlight() {
  const pathname = usePathname();
  const user = useAppSelector((s) => s.auth.user);
  const { providerStatus, providerStatusResolved, userMode } = useAppContext();
  const { data: flags } = useFeatureFlags();

  const eligible =
    !!user?.id &&
    providerStatusResolved &&
    userMode === "provider" &&
    (providerStatus === "approved" || providerStatus === "unverified") &&
    !!flags?.sponsorships_enabled;
  // Stays mounted once shown, so leaving "/" mid-payment doesn't tear it down.
  const [seen, setSeen] = useState(false);
  if (!seen && eligible && pathname === "/") setSeen(true);
  if (!eligible || !seen || !user?.id) return null;
  return <Spotlight userId={user.id} onHome={pathname === "/"} />;
}

function Spotlight({ userId, onHome }: { userId: string; onHome: boolean }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { notify } = useNotification();
  const enabled = onHome;

  // Cheap, cached queries the owner screens already make.
  const { data: status } = useMyProvider();
  const { data: sponsorships } = useMySponsorships();
  const { data: plans } = useSponsorshipPlans();
  const { data: trial } = useBoostTrial(enabled);
  const { data: products } = useMyProducts(enabled);
  const { data: summary } = useAnalyticsSummary("7d");
  const claim = useClaimBoostTrial();
  const { purchaseSponsorship, isAppleIAP } = usePayment();

  const provider = status?.provider ?? null;
  const plan = useMemo(() => leadPlan(plans, isAppleIAP), [plans, isAppleIAP]);

  // What there is to say right now (null: nothing worth a pop-up).
  const variant = useMemo<Variant | null>(() => {
    if (!enabled || !sponsorships || trial === undefined) return null;
    if (sponsorships.some(isRunning)) return null;

    if (trial?.available) {
      if (trial.qualifying >= trial.required) return { kind: "trial_ready", days: trial.days };
      return { kind: "trial_progress", have: trial.qualifying, need: trial.required, days: trial.days };
    }

    const recent = (s: SponsoredListing) => Date.now() - new Date(s.endsAt).getTime() < RESULTS_WINDOW_DAYS * DAY;
    const ended = sponsorships
      .filter((s) => !isRunning(s))
      .sort((a, b) => new Date(b.endsAt).getTime() - new Date(a.endsAt).getTime());
    const last = ended[0];
    if (last && recent(last) && (last.impressions ?? 0) > 0) {
      const kind = last.isTrial ? "trial_results" : "renew";
      return { kind, impressions: last.impressions ?? 0, clicks: last.clicks ?? 0 };
    }
    return plan ? { kind: "pitch" } : null;
  }, [enabled, sponsorships, trial, plan]);

  const [open, setOpen] = useState(false);
  const [shown, setShown] = useState<Variant | null>(null);
  const [busy, setBusy] = useState(false);
  const [celebrate, setCelebrate] = useState(false);
  const handled = useRef(false);

  // Wait for a quiet moment: tour done, nothing else open, slot free, not cooling down.
  useEffect(() => {
    if (!variant || open || handled.current) return;
    if (variant.kind !== "trial_ready" && variant.kind !== "trial_progress" && !plan) return;
    if (sessionPromptTaken() || coolingDown(readMemory(userId), variant.kind)) return;

    let timer: ReturnType<typeof setTimeout> | null = null;
    const tourDone = () => {
      const t = readBusinessTour(userId);
      return !!t.dismissed || t.chapters.length > 0;
    };
    const tryOpen = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        if (handled.current || hasOpenOverlay() || !tourDone()) return;
        if (!claimSessionPrompt("boost")) return;
        handled.current = true;
        writeMemory(userId, { ...readMemory(userId), lastAt: Date.now(), lastKind: variant.kind });
        setShown(variant);
        setOpen(true);
        track("boost_spotlight_shown", { kind: variant.kind, plan: plan?.id });
      }, SETTLE_MS);
    };
    tryOpen();
    const offStack = subscribeBackStack(tryOpen);
    const offTour = subscribeBusinessTour(tryOpen);
    return () => {
      if (timer) clearTimeout(timer);
      offStack();
      offTour();
    };
  }, [variant, open, userId, plan]);

  if (!shown || !provider) return null;
  const kind = shown.kind;

  const close = (dismissed: boolean) => {
    setOpen(false);
    if (dismissed) {
      const m = readMemory(userId);
      writeMemory(userId, { ...m, dismissed: { ...m.dismissed, [kind]: (m.dismissed[kind] ?? 0) + 1 } });
      track("boost_spotlight_dismissed", { kind });
    }
  };
  const goTo = (subTab: "boost" | "products") => {
    track("boost_spotlight_clicked", { kind, action: subTab });
    close(false);
    router.push(`/?tab=listings&subTab=${subTab}`);
  };

  const startTrial = async () => {
    setBusy(true);
    track("boost_spotlight_clicked", { kind, action: "claim_trial" });
    try {
      const next = await claim.mutateAsync();
      if (next?.trial?.active) {
        setCelebrate(true);
        track("boost_trial_started", { source: "spotlight" });
      } else {
        notify({ title: "Couldn't start it just now", subtitle: "Please try again from Boost.", variant: "warning" });
      }
    } catch {
      notify({ title: "Couldn't start your free boost", subtitle: "Please try again in a moment.", variant: "error" });
    } finally {
      setBusy(false);
    }
  };

  const buy = async () => {
    if (!plan) return;
    setBusy(true);
    track("boost_spotlight_clicked", { kind, action: "buy", plan: plan.id, price: plan.price });
    try {
      const start = new Date();
      const end = new Date(start);
      end.setDate(end.getDate() + plan.duration);
      await purchaseSponsorship({
        type: plan.type,
        budgetAmount: plan.price,
        startsAt: start.toISOString(),
        endsAt: end.toISOString(),
      });
      queryClient.invalidateQueries({ queryKey: MY_SPONSORSHIPS_KEY });
      track("boost_purchased", { source: "spotlight", kind, plan: plan.id, price: plan.price });
      close(false);
      notify({ title: "Boost is live", subtitle: `${provider.brandName} is now shown first near you.`, variant: "success" });
    } catch (error: unknown) {
      const msg = (error instanceof Error && error.message) || "Please try again.";
      notify({ title: "Payment didn't go through", subtitle: msg, variant: "error" });
    } finally {
      setBusy(false);
    }
  };

  // The item to show off: a hero with a photo, else any priced item with one.
  const showcase =
    (products ?? []).find((p) => p.isActive && p.isHero && p.photoUrl) ??
    (products ?? []).find((p) => p.isActive && p.photoUrl && p.price) ??
    null;
  const views = summary?.profileViews?.count ?? 0;
  const searches = summary?.searchAppearances?.count ?? 0;
  const perDay = plan ? Math.max(1, Math.round(plan.price / plan.duration)) : 0;

  return (
    <Sheet
      open={open}
      onClose={() => close(!celebrate)}
      dismissible={!busy}
      label="Tijarah Boost"
      zIndex={10000}
      wideWidth="max-w-sm"
      className="bg-[#0b0a10] text-white"
      backdropClassName="bg-black/70 backdrop-blur-[3px]"
    >
      <div className="relative overflow-hidden px-6 pt-2 pb-6 sm:pt-6">
        {/* Gold light behind the stage */}
        <div className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-[420px] h-[260px] rounded-full bg-[radial-gradient(closest-side,rgba(251,191,36,0.28),transparent)]" />

        <div className="relative flex items-center justify-center gap-1.5 text-[10.5px] font-extrabold uppercase tracking-[0.22em] text-amber-300/90">
          <IonIcon icon={sparkles} className="text-[12px]" />
          Tijarah Boost
        </div>

        {celebrate ? (
          <Celebration days={shown.kind === "trial_ready" ? shown.days : 3} brand={provider.brandName} onSee={() => goTo("boost")} />
        ) : (
          <>
            <h3 className="relative mt-3 text-center text-[23px] leading-[1.15] font-extrabold tracking-tight">
              <Headline variant={shown} brand={provider.brandName} />
            </h3>
            <p className="relative mt-2 text-center text-[13.5px] leading-relaxed text-white/70">
              <Subline variant={shown} brand={provider.brandName} views={views} searches={searches} />
            </p>

            {/* How customers will see them */}
            <PreviewCard
              brand={provider.brandName}
              city={provider.area || provider.city}
              logo={provider.profilePhotoUrl}
              item={showcase ? { name: showcase.name, price: showcase.price, photo: showcase.photoUrl } : null}
            />

            {shown.kind === "trial_progress" && <Progress have={shown.have} need={shown.need} />}

            {(shown.kind === "trial_results" || shown.kind === "renew") && (
              <div className="relative mt-4 grid grid-cols-2 gap-2">
                <Stat icon={eyeOutline} value={formatCount(shown.impressions)} label="times shown" />
                <Stat icon={storefrontOutline} value={formatCount(shown.clicks)} label="visits to you" />
              </div>
            )}

            {shown.kind === "pitch" && (searches > 0 || views > 0) && (
              <div className="relative mt-4 grid grid-cols-2 gap-2">
                <Stat icon={searchOutline} value={formatCount(searches)} label="searches showed you" />
                <Stat icon={eyeOutline} value={formatCount(views)} label="profile views" />
                <p className="col-span-2 text-center text-[10.5px] text-white/40">Your last 7 days on Tijarah</p>
              </div>
            )}

            {/* Actions */}
            <div className="relative mt-5 flex flex-col gap-2">
              {shown.kind === "trial_ready" && (
                <GoldButton onClick={startTrial} busy={busy}>
                  Start my free {shown.days}-day boost
                </GoldButton>
              )}
              {shown.kind === "trial_progress" && (
                <GoldButton onClick={() => goTo("products")} icon={addOutline}>
                  Add {shown.need - shown.have === 1 ? "one more item" : "an item"}
                </GoldButton>
              )}
              {(shown.kind === "pitch" || shown.kind === "renew" || shown.kind === "trial_results") && plan && (
                <>
                  <GoldButton onClick={buy} busy={busy}>
                    {shown.kind === "renew" ? "Run it again" : "Boost"} for {rupees(plan.price)}
                  </GoldButton>
                  <p className="text-center text-[11px] text-white/50">
                    Up to {plan.duration} days · about {rupees(perDay)} a day
                  </p>
                  <button
                    type="button"
                    onClick={() => goTo("boost")}
                    disabled={busy}
                    className="h-10 inline-flex items-center justify-center gap-1 text-[13px] font-semibold text-amber-200/90 active:opacity-70"
                  >
                    See all plans <IonIcon icon={chevronForward} className="text-[13px]" />
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => close(true)}
                disabled={busy}
                className="h-10 text-[13px] font-medium text-white/45 active:opacity-70"
              >
                Not now
              </button>
            </div>

            {(shown.kind === "pitch" || shown.kind === "renew" || shown.kind === "trial_results") && (
              <p className="relative mt-1 text-center text-[10px] leading-snug text-white/30">
                Runs until its days or its budget are used up, whichever comes first. Boost brings visibility; it
                can&apos;t promise enquiries or sales.
              </p>
            )}
          </>
        )}
      </div>
    </Sheet>
  );
}

function Headline({ variant, brand }: { variant: Variant; brand: string }) {
  const gold = (text: string) => (
    <span className="bg-gradient-to-r from-amber-200 via-amber-400 to-yellow-500 bg-clip-text text-transparent">{text}</span>
  );
  switch (variant.kind) {
    case "trial_ready":
      return <>You&apos;ve earned a {gold("free boost")}</>;
    case "trial_progress":
      return <>Your first boost is {gold("on us")}</>;
    case "trial_results":
      return <>Your free boost showed {brand} {gold(`${formatCount(variant.impressions)} times`)}</>;
    case "renew":
      return <>Put {brand} {gold("back on top")}</>;
    default:
      return <>Be the {gold("first")} business customers see</>;
  }
}

/**
 * Each line is one string: JSX drops the space before text that follows an
 * {expression} when the sentence wraps onto a second source line ("3days").
 */
function Subline({ variant, brand, views, searches }: { variant: Variant; brand: string; views: number; searches: number }) {
  switch (variant.kind) {
    case "trial_ready":
      return `Your catalogue is ready for customers to act on, so your first boost is free: ${brand} featured to customers near you for ${variant.days} days.`;
    case "trial_progress": {
      const left = Math.max(1, variant.need - variant.have);
      return `List ${left} more item${left === 1 ? "" : "s"} with a price and a photo, and we'll feature ${brand} near you for ${variant.days} days, free.`;
    }
    case "trial_results":
      return `${variant.clicks > 0 ? `${variant.clicks} customers tapped through to you. ` : ""}Keep ${brand} featured near you, at the top of Home, Explore and matching searches.`;
    case "renew":
      return `Your last boost showed you ${formatCount(variant.impressions)} times${variant.clicks > 0 ? ` and brought ${variant.clicks} visits` : ""}. Start another and stay ahead of nearby businesses.`;
    default:
      return searches + views > 0
        ? `Customers are already finding ${brand}. Boost puts you first on Home, Explore and matching searches near you.`
        : `Boost puts ${brand} first on Home, Explore and matching searches, for customers near you.`;
  }
}

/** A faithful miniature of the Sponsored card customers will see. */
function PreviewCard({
  brand,
  city,
  logo,
  item,
}: {
  brand: string;
  city: string | null;
  logo: string | null;
  item: { name: string; price: number | null; photo: string | null } | null;
}) {
  const image = item?.photo ?? logo;
  return (
    <div className="relative mt-5">
      <p className="mb-2 text-center text-[10.5px] font-semibold uppercase tracking-[0.16em] text-white/40">
        How customers will see you
      </p>
      <motion.div
        initial={{ y: 10, opacity: 0, rotate: -1.5 }}
        animate={{ y: 0, opacity: 1, rotate: 0 }}
        transition={{ type: "spring", stiffness: 160, damping: 18, delay: 0.1 }}
        className="relative mx-auto w-[220px] rounded-[22px] p-[1.5px] bg-gradient-to-br from-amber-200 via-amber-500 to-yellow-700 shadow-[0_18px_40px_-12px_rgba(245,158,11,0.55)]"
      >
        <div className="relative overflow-hidden rounded-[20.5px] bg-white text-slate-900">
          <div className="relative aspect-[4/3] bg-slate-100">
            {image ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={image} alt="" className="absolute inset-0 w-full h-full object-cover" />
            ) : (
              <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-amber-100 to-orange-100">
                <span className="text-4xl font-extrabold text-amber-600/70">{brand.charAt(0)}</span>
              </div>
            )}
            <span className="absolute top-2 left-2 inline-flex items-center gap-1 rounded-full bg-black/70 px-2 py-0.5 text-[9.5px] font-extrabold uppercase tracking-wider text-amber-300 backdrop-blur-sm">
              <IonIcon icon={rocket} className="text-[10px]" />
              Sponsored
            </span>
            {/* A slow sheen across the card */}
            <motion.span
              aria-hidden
              className="absolute inset-y-0 -left-1/2 w-1/2 bg-gradient-to-r from-transparent via-white/45 to-transparent skew-x-[-20deg]"
              animate={{ x: ["0%", "330%"] }}
              transition={{ duration: 1.4, repeat: Infinity, repeatDelay: 2.6, ease: "easeInOut" }}
            />
          </div>
          <div className="px-3 py-2.5 text-left">
            <p className="truncate text-[13px] font-bold">{item?.name ?? brand}</p>
            <div className="mt-0.5 flex items-center justify-between gap-2 text-[11px] text-slate-500">
              <span className="truncate">{item ? brand : city ?? "Near you"}</span>
              {item?.price ? <span className="shrink-0 font-extrabold text-slate-900">{rupees(item.price)}</span> : null}
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
}

function Progress({ have, need }: { have: number; need: number }) {
  return (
    <div className="relative mt-5">
      <div className="flex items-center justify-center gap-1.5">
        {Array.from({ length: need }, (_, i) => (
          <motion.span
            key={i}
            initial={{ scale: 0.6, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ delay: 0.15 + i * 0.06 }}
            className={`h-2 w-9 rounded-full ${
              i < have ? "bg-gradient-to-r from-amber-300 to-yellow-500" : "bg-white/12 ring-1 ring-inset ring-white/15"
            }`}
          />
        ))}
      </div>
      <p className="mt-2 text-center text-[11.5px] font-semibold text-white/60">
        {Math.min(have, need)} of {need} items with a price and photo
      </p>
    </div>
  );
}

function Stat({ icon, value, label }: { icon: string; value: string; label: string }) {
  return (
    <div className="rounded-2xl bg-white/[0.06] ring-1 ring-inset ring-white/10 px-3 py-2.5 text-center">
      <div className="flex items-center justify-center gap-1.5 text-[18px] font-extrabold tabular-nums">
        <IonIcon icon={icon} className="text-[15px] text-amber-300" />
        {value}
      </div>
      <p className="mt-0.5 text-[10.5px] text-white/50">{label}</p>
    </div>
  );
}

function GoldButton({
  children,
  onClick,
  busy = false,
  icon = rocket,
}: {
  children: React.ReactNode;
  onClick: () => void;
  busy?: boolean;
  icon?: string;
}) {
  return (
    <motion.button
      whileTap={{ scale: 0.97 }}
      type="button"
      onClick={onClick}
      disabled={busy}
      className="relative h-[52px] w-full overflow-hidden rounded-2xl bg-gradient-to-r from-amber-200 via-amber-400 to-yellow-500 text-[15px] font-extrabold text-slate-950 shadow-[0_12px_30px_-10px_rgba(245,158,11,0.8)] disabled:opacity-70"
    >
      <motion.span
        aria-hidden
        className="absolute inset-y-0 -left-1/2 w-1/2 bg-gradient-to-r from-transparent via-white/60 to-transparent skew-x-[-20deg]"
        animate={{ x: ["0%", "320%"] }}
        transition={{ duration: 1.1, repeat: Infinity, repeatDelay: 2.8, ease: "easeInOut" }}
      />
      <span className="relative inline-flex items-center justify-center gap-2">
        {busy ? (
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-slate-900/30 border-t-slate-900" />
        ) : (
          <IonIcon icon={icon} className="text-[17px]" />
        )}
        {children}
      </span>
    </motion.button>
  );
}

function Celebration({ days, brand, onSee }: { days: number; brand: string; onSee: () => void }) {
  return (
    <div className="relative pt-4 text-center">
      <motion.div
        initial={{ scale: 0.4, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: "spring", stiffness: 220, damping: 14 }}
        className="mx-auto flex h-20 w-20 items-center justify-center rounded-[28px] bg-gradient-to-br from-amber-200 via-amber-400 to-yellow-600 shadow-[0_18px_40px_-10px_rgba(245,158,11,0.7)]"
      >
        <IonIcon icon={checkmarkCircle} className="text-[40px] text-slate-950" />
      </motion.div>
      <h3 className="mt-5 text-[23px] font-extrabold tracking-tight">You&apos;re live</h3>
      <p className="mt-2 text-[13.5px] leading-relaxed text-white/70">
        {`${brand} is featured to customers near you for the next ${days} days. We'll show you what it brought when it ends.`}
      </p>
      <div className="mt-6">
        <GoldButton onClick={onSee} icon={eyeOutline}>
          See my boost
        </GoldButton>
      </div>
    </div>
  );
}
