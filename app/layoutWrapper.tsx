"use client";
import { App } from "konsta/react";
import { AppProvider, useAppContext } from "./context/AppContext";
import { LanguageProvider } from "./context/LanguageContext";
import { QueryClient, QueryClientProvider, onlineManager, useQueryClient } from "@tanstack/react-query";
import { useState, useEffect, useCallback, useRef } from "react";
import { usePathname } from "next/navigation";
import { Provider as ReduxProvider } from "react-redux";
import { store } from "@/store";
import { NotificationProvider } from "./context/NotificationContext";
import { ThemeProvider } from "./context/ThemeContext";
import { AppToast } from "./components/app-toast";
import { hydrateAuth, clearUser, setProfile } from "@/store/slices/authSlice";
import { setFcmToken } from "@/store/slices/notificationSlice";
import { unregisterDevice } from "@/services/notification.service";
import { useLanguageSync } from "./context/LanguageContext";
import { useServiceWorker } from "@/hooks/useServiceWorker";
import { onAccountPaused, onInappropriateContent, isNetworkError } from "@/utils/axios";
import { AuthGateProvider } from "./context/AuthGateContext";
import AuthGateSheet from "./components/auth-gate-sheet";
import { resumeMyAccount } from "@/services/user.service";
import { getMyProviderStatus } from "@/services/provider.service";
import { useRouter } from "next/navigation";
import { useNotification } from "./context/NotificationContext";
import { AppDialog } from "./components/app-dialog";
import { pauseCircleOutline } from "ionicons/icons";
import { usePushNotifications } from "@/hooks/usePushNotifications";
import { usePostHogIdentify } from "@/hooks/usePostHogIdentify";
import { persistQueryCache, restoreQueryCache } from "@/utils/query-cache-persist";
import { useDeepLinks } from "@/hooks/useDeepLinks";
import { resolveDeepLink, markDeepLinkLaunch } from "@/utils/deep-link";
import { isNativePlatform } from "@/utils/platform";
import BackNavigation from "./components/back-navigation";
import { trackNavigation } from "@/hooks/useBackNavigation";
import OfflineBanner from "./components/offline-banner";
import AppUpdatePrompt from "./components/app-update-prompt";
import WhatsAppConsentPrompter from "./components/whatsapp-consent-prompter";
import AppReviewPrompter from "./components/app-review-prompter";
import BoostSpotlight from "./components/monetization/boost-spotlight";
import LegalGate from "@/app/components/legal/legal-gate";
import PendingLinkOpener from "./components/pending-link-opener";
import MaintenanceGate from "./components/maintenance-gate";
import PopupAds from "./components/popup-ad";
import PermissionPrompt from "./components/permission-prompt";
import DeepLinkLoadingScreen from "./components/deep-link-loading-screen";
import WelcomeTour from "./components/onboarding/welcome-tour";
import CustomerTourController from "./components/onboarding/customer-tour/customer-tour-controller";
import { hasSeenWelcomeTour, isWelcomeTourShowing, subscribeWelcomeTour } from "@/utils/welcome-tour";
import { useStorageReady } from "@/hooks/useStorageReady";
import PermissionReminderBanner from "./components/permission-reminder-banner";
import LocationDeniedSheet from "./components/location-denied-sheet";
import SmartAppBanner from "./components/smart-app-banner";
import { initSentry } from "@/utils/sentry";
import { hydrateStorageCache, removeItemSync } from "@/utils/storage";
import { useStatusBar } from "@/hooks/useStatusBar";
import { onReconnect } from "@/hooks/useNetworkStatus";
import { useAppSelector } from "@/hooks/useAppStore";
import { isAxiosError } from "axios";
import { QueryRecovery } from "@/app/components/query-recovery";

// Initialize Sentry as early as possible
initSentry();

type CapacitorWindow = Window & {
  Capacitor?: { isNativePlatform?: () => boolean };
};

// Wire react-query's onlineManager to Capacitor Network plugin for native offline support
if (typeof window !== "undefined" && (window as CapacitorWindow).Capacitor?.isNativePlatform?.()) {
  import("@capacitor/network").then(({ Network }) => {
    Network.getStatus().then((status) => {
      onlineManager.setOnline(status.connected);
    });
    Network.addListener("networkStatusChange", (status) => {
      onlineManager.setOnline(status.connected);
    });
  });
}

// The viewport meta lets the keyboard overlay the page (interactive-widget=
// overlays-content) — right for the native app, where the Keyboard plugin
// reports its height. A mobile browser has no such plugin and, in that mode,
// tells the page nothing, so sheets stayed behind the keyboard. In the browser
// go back to Chrome's default: the keyboard shrinks the visual viewport, which
// useKeyboardOffset measures, while the layout (and the bottom nav) stays put.
// After hydration, so React's <meta> matches the server's.
function useBrowserKeyboardViewport() {
  useEffect(() => {
    if (isNativePlatform()) return;
    const meta = document.querySelector<HTMLMetaElement>('meta[name="viewport"]');
    if (meta?.content.includes("interactive-widget=overlays-content")) {
      meta.content = meta.content.replace("interactive-widget=overlays-content", "interactive-widget=resizes-visual");
    }
  }, []);
}

/** True once the welcome tour is out of the way, so prompts can queue behind it. */
function useTourFinished(): boolean {
  const [done, setDone] = useState(false);
  const storageReady = useStorageReady();
  useEffect(() => {
    if (!storageReady) return;
    const read = () => setDone(hasSeenWelcomeTour() && !isWelcomeTourShowing());
    read();
    return subscribeWelcomeTour(read);
  }, [storageReady]);
  return done;
}

function PermissionPromptAfterTour() {
  const tourDone = useTourFinished();
  if (!tourDone) return null;
  return <PermissionPrompt />;
}

function LanguageSyncBridge() {
  useLanguageSync();
  useServiceWorker();
  return null;
}

function PostHogIdentifyBridge() {
  usePostHogIdentify();
  useStatusBar();
  return null;
}

/** Refetch all active queries and reconnect chat when the device comes back online. */
function ReconnectRefresher() {
  const queryClient = useQueryClient();
  useEffect(() => {
    const unsub = onReconnect(() => {
      // Small delay to let DNS / sockets stabilise
      setTimeout(() => {
        queryClient.refetchQueries({ type: "active" });
        queryClient.invalidateQueries({ queryKey: ["conversations"] });
        queryClient.invalidateQueries({ queryKey: ["unreadCount"] });
        queryClient.invalidateQueries({ queryKey: ["notifications"] });
      }, 500);
    });
    return unsub;
  }, [queryClient]);
  return null;
}

/**
 * Prevents the Android hardware back button from closing the PWA when the user
 * is on the first page of the history stack. Pushes a sentinel entry so that
 * `popstate` fires before the app would close, letting us push the entry again.
 */
function PwaHistoryGuard() {
  const pathname = usePathname();

  useEffect(() => {
    // Only activate in standalone PWA mode
    const isStandalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true;
    if (!isStandalone) return;

    // Push a sentinel state so the back button triggers popstate instead of closing the app
    const SENTINEL = "__pwa_guard__";
    if (!window.history.state?.[SENTINEL]) {
      window.history.replaceState({ ...window.history.state, [SENTINEL]: true }, "");
    }

    const handlePopState = () => {
      // Re-push sentinel when back pops to prevent the app from closing
      if (!window.history.state?.[SENTINEL]) {
        window.history.pushState({ [SENTINEL]: true }, "", window.location.href);
      }
    };

    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, [pathname]);

  return null;
}

function DeepLinkBridge() {
  useDeepLinks();
  return null;
}

/** Increments navigation depth on every route change so useBackNavigation works across remounts. */
function NavigationTracker() {
  const pathname = usePathname();
  const last = useRef(pathname);

  useEffect(() => {
    if (pathname !== last.current) {
      trackNavigation();
      last.current = pathname;
    }
  }, [pathname]);

  return null;
}

function PushNotificationBridge() {
  usePushNotifications();
  const router = useRouter();
  const { setUserMode, providerStatus } = useAppContext();

  useEffect(() => {
    // Listen for foreground push notification events (dispatched by usePushNotifications)
    const handlePush = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (detail?.title) {
        // Could integrate with NotificationContext here if needed
        // For now, foreground messages are handled by the onMessage callback in usePushNotifications
      }
    };
    window.addEventListener("push-notification", handlePush);

    // Listen for native notification taps (Capacitor) — deep link navigation
    const handleNativeTap = (e: Event) => {
      const data = (e as CustomEvent).detail || {};
      let params = {};
      if (data.params) {
        if (typeof data.params === "string") {
          try { params = JSON.parse(data.params); } catch { params = {}; }
        } else {
          params = data.params;
        }
      }
      // A push about their business opens the business side of the app.
      if (data.targetMode === "provider" && providerStatus !== "not_applied") setUserMode("provider");
      else if (data.targetMode === "customer") setUserMode("customer");
      const targetUrl = resolveDeepLink({ route: data.route, params });
      if (targetUrl && targetUrl !== "/") markDeepLinkLaunch();
      router.push(targetUrl);
    };
    window.addEventListener("native-notification-tap", handleNativeTap);

    // Listen for notification click messages from service worker (deep link navigation)
    const handleSWMessage = (e: MessageEvent) => {
      if (e.data?.type === "NOTIFICATION_CLICK" && e.data?.url) {
        router.push(e.data.url);
      }
    };
    navigator.serviceWorker?.addEventListener("message", handleSWMessage);

    return () => {
      window.removeEventListener("push-notification", handlePush);
      window.removeEventListener("native-notification-tap", handleNativeTap);
      navigator.serviceWorker?.removeEventListener("message", handleSWMessage);
    };
  }, [router, setUserMode, providerStatus]);

  return null;
}

function InappropriateContentHandler() {
  const { notify } = useNotification();

  useEffect(() => {
    return onInappropriateContent((message) => {
      notify({
        title: "Inappropriate Language",
        subtitle: message,
        variant: "error",
      });
    });
  }, [notify]);

  return null;
}

function AccountPausedHandler() {
  const [showDialog, setShowDialog] = useState(false);
  const [isResuming, setIsResuming] = useState(false);
  const [resumeError, setResumeError] = useState<string | null>(null);
  const router = useRouter();
  const { setProviderStatus, setUserMode } = useAppContext();

  useEffect(() => {
    return onAccountPaused(() => setShowDialog(true));
  }, []);

  const handleResume = useCallback(async () => {
    setIsResuming(true);
    setResumeError(null);
    try {
      const updatedUser = await resumeMyAccount();
      // Update Redux store + localStorage with the now-active user — no page reload needed
      if (updatedUser) {
        store.dispatch(setProfile(updatedUser));
      }
      // Refresh provider status — after unpause, provider is disabled
      try {
        const providerRes = await getMyProviderStatus();
        if (providerRes.providerStatus) {
          setProviderStatus(providerRes.providerStatus);
        }
        // Force customer mode since provider is disabled
        if (providerRes.providerStatus === 'disabled') {
          setUserMode('customer');
        }
      } catch {}
      setShowDialog(false);
    } catch (err: unknown) {
      const msg =
        (isAxiosError<{ message?: string }>(err) && err.response?.data?.message) ||
        "Failed to reactivate. Please try again.";
      setResumeError(msg);
    } finally {
      setIsResuming(false);
    }
  }, [setProviderStatus, setUserMode]);

  const handleDismiss = useCallback(() => {
    const fcmToken = store.getState().notification.fcmToken;
    if (fcmToken) {
      unregisterDevice(fcmToken).catch(() => {});
      store.dispatch(setFcmToken(null));
    }
    removeItemSync("user");
    removeItemSync("token");
    store.dispatch(clearUser());
    setShowDialog(false);
    setResumeError(null);
    router.push("/");
  }, [router]);

  return (
    <AppDialog
      open={showDialog}
      onClose={handleDismiss}
      icon={pauseCircleOutline}
      iconColor="text-amber-500"
      iconBg="bg-amber-50"
      title="Account Paused"
      description={
        resumeError
          ? resumeError
          : "Your account is currently paused. Would you like to reactivate it?"
      }
      confirmLabel="Yes, Reactivate"
      cancelLabel="Log Out"
      onConfirm={handleResume}
      confirmColor="blue"
      isLoading={isResuming}
      loadingLabel="Reactivating..."
    />
  );
}

// Resolves the real provider status once per login at the app level, so the
// home tab (and any other mode-dependent UI) knows the user's true mode without
// waiting for the Profile tab to mount. Marks providerStatusResolved so the UI
// can skeleton-gate instead of flashing the customer/"apply" default first.
function ProviderStatusBootstrap() {
  const user = useAppSelector((state) => state.auth.user);
  const {
    setProviderStatus,
    setProviderInfo,
    setUserMode,
    setProviderStatusResolved,
  } = useAppContext();
  const resolvedForUserRef = useRef<string | null>(null);

  useEffect(() => {
    if (!user?.id) {
      resolvedForUserRef.current = null;
      return;
    }
    // Already resolved for this user in this session — don't refetch on re-render.
    const userId = user.id;
    if (resolvedForUserRef.current === userId) return;
    resolvedForUserRef.current = userId;

    let cancelled = false;
    let settled = false;
    getMyProviderStatus()
      .then((result) => {
        if (cancelled) return;
        setProviderStatus(result.providerStatus);
        if (result.provider) {
          setProviderInfo({
            id: result.provider.id,
            brandName: result.provider.brandName,
          });
        }
        if (
          result.preferredMode &&
          result.providerStatus !== "disabled" &&
          result.providerStatus !== "deleted"
        ) {
          setUserMode(result.preferredMode);
        } else if (
          result.providerStatus === "disabled" ||
          result.providerStatus === "deleted"
        ) {
          setUserMode("customer");
        }
      })
      .catch(() => {
        // Allow a retry on next mount if the fetch failed.
        if (!cancelled) resolvedForUserRef.current = null;
      })
      .finally(() => {
        settled = true;
        // Whether or not the fetch succeeded, stop gating — a failed fetch
        // should fall back to the (storage-derived) status rather than hang
        // on a skeleton forever.
        if (!cancelled) setProviderStatusResolved(true);
      });

    return () => {
      cancelled = true;
      // If this run is torn down before its request settles — React Strict Mode
      // does exactly that on every mount in dev — release the guard. Otherwise
      // the re-run sees the ref already set, returns early without fetching,
      // and the cancelled request never flips providerStatusResolved: the home
      // tab sits on its skeleton forever.
      if (!settled && resolvedForUserRef.current === userId) {
        resolvedForUserRef.current = null;
      }
    };
  }, [user?.id, setProviderStatus, setProviderInfo, setUserMode, setProviderStatusResolved]);

  return null;
}


export const LayoutWrapper = ({ children }: { children: React.ReactNode }) => {
  useBrowserKeyboardViewport();
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 60 * 1000, // one minute default stale time
            gcTime: 5 * 60 * 1000, // 5 minutes default garbage collection
            refetchOnWindowFocus: false,
            refetchOnMount: false, // Prevent refetch on component remount (tab switch)
            refetchOnReconnect: true, // Auto-refetch stale queries when connectivity returns
            networkMode: "offlineFirst", // Serve cache when offline instead of erroring
            retry: (failureCount, error) => {
              // Retry network errors (transient on mobile data / 5G transitions)
              if (isNetworkError(error)) return failureCount < 2;
              return failureCount < 1; // 1 retry for server errors
            },
            retryDelay: (attempt) => Math.min(1000 * 2 ** attempt, 8000),
          },
          mutations: {
            networkMode: "offlineFirst",
          },
        },
      }),
  );

  useEffect(() => {
    // Hydrate Capacitor Preferences cache before reading tokens
    hydrateStorageCache().then(() => {
      store.dispatch(hydrateAuth());
      // Restore persisted query cache for instant load
      restoreQueryCache(queryClient);
    });
  }, [queryClient]);

  // Persist critical query data when app goes to background or unloads
  useEffect(() => {
    const handlePersist = () => persistQueryCache(queryClient);
    const handleVisibility = () => {
      if (document.visibilityState === "hidden") handlePersist();
    };
    document.addEventListener("visibilitychange", handleVisibility);
    window.addEventListener("beforeunload", handlePersist);
    // Also persist periodically (every 2 min) for safety
    const interval = setInterval(handlePersist, 2 * 60 * 1000);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
      window.removeEventListener("beforeunload", handlePersist);
      clearInterval(interval);
    };
  }, [queryClient]);

  return (
    <ReduxProvider store={store}>
      <QueryClientProvider client={queryClient}>
        <ThemeProvider>
          <LanguageProvider>
            <AppProvider>
              <AuthGateProvider>
              <ProviderStatusBootstrap />
              <PendingLinkOpener />
              <LanguageSyncBridge />
              <NavigationTracker />
              <PushNotificationBridge />
              <DeepLinkBridge />
              <ReconnectRefresher />
              <QueryRecovery />
              <PwaHistoryGuard />
              <BackNavigation />
              <WelcomeTour />
              {/* Customer tour lives here, not on the home screen, so it can walk through business and product pages */}
              <CustomerTourController />
              {isNativePlatform() && <PermissionPromptAfterTour />}
              {isNativePlatform() && <DeepLinkLoadingScreen />}
              <NotificationProvider>
                <App theme="ios">
                  <MaintenanceGate>
                  {isNativePlatform() && <PermissionReminderBanner />}
                  <OfflineBanner />
                  <AppUpdatePrompt />
                  <LegalGate />
                  <WhatsAppConsentPrompter />
                  <AppReviewPrompter />
                  <BoostSpotlight />
                  {isNativePlatform() && <PopupAds />}
                  <AppToast />
                  <PostHogIdentifyBridge />
                  <InappropriateContentHandler />
                  <AccountPausedHandler />
                  <AuthGateSheet />
                  <LocationDeniedSheet />
                  {children}
                  <SmartAppBanner />
                  </MaintenanceGate>
                </App>
              </NotificationProvider>
              </AuthGateProvider>
            </AppProvider>
          </LanguageProvider>
        </ThemeProvider>
      </QueryClientProvider>
    </ReduxProvider>
  );
};
