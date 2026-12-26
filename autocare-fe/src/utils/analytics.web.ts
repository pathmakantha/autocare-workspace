/**
 * Google Analytics 4 for the web app, when EXPO_PUBLIC_GA_MEASUREMENT_ID is set at build
 * time. Page views for in-app navigation come from GA's enhanced measurement (browser
 * history changes). Google signals and ad personalisation stay off, no user ID is sent,
 * and browsers asking not to be tracked (Global Privacy Control, Do Not Track) are skipped.
 */
const RAW_ID = process.env.EXPO_PUBLIC_GA_MEASUREMENT_ID;
const ID = (RAW_ID ?? '').trim();

/** Dodo Payments adds the buyer's email and payment IDs to the return address. No analytics tool may see them. */
function dropPaymentDetails() {
  const url = new URL(window.location.href);
  if (url.pathname !== '/profile/plan') return;
  for (const name of ['email', 'payment_id', 'subscription_id', 'status', 'license_key']) url.searchParams.delete(name);
  if (url.href !== window.location.href) window.history.replaceState(window.history.state, '', url.href);
}

export function startAnalytics(): void {
  if (typeof window !== 'undefined') dropPaymentDetails();
  // Local development (expo start) never reports.
  if (process.env.NODE_ENV !== 'production' || !/^G-[A-Z0-9]+$/.test(ID) || typeof window === 'undefined') return;
  const w = window as Window & { dataLayer?: unknown[]; gtag?: (...args: unknown[]) => void };
  const nav = navigator as Navigator & { globalPrivacyControl?: boolean };
  if (w.gtag || nav.globalPrivacyControl || nav.doNotTrack === '1') return;

  w.dataLayer = w.dataLayer || [];
  w.gtag = function gtag() {
    // gtag.js reads the arguments object itself, not an array.
    // eslint-disable-next-line prefer-rest-params
    w.dataLayer!.push(arguments);
  };
  w.gtag('js', new Date());
  w.gtag('config', ID, { allow_google_signals: false, allow_ad_personalization_signals: false });

  const script = document.createElement('script');
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(ID)}`;
  document.head.appendChild(script);
}
