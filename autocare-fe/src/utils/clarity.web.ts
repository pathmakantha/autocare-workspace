import type { ClarityEvent } from './clarity';

/**
 * Microsoft Clarity session recordings, when EXPO_PUBLIC_CLARITY_PROJECT_ID is set at build
 * time. It runs on the Subscription screen only and stops on leaving it, because other
 * screens show documents, registration numbers and Fuel Pass codes. The whole page is masked
 * except the plan cards (see SubscriptionScreen). It sets no cookies, and browsers asking not
 * to be tracked are skipped. The website has its own copy in autocare-landing Analytics.tsx.
 */
const ID = (process.env.EXPO_PUBLIC_CLARITY_PROJECT_ID ?? '').trim();
type Clarity = ((...args: unknown[]) => void) & { q?: unknown[] };
const w = (typeof window === 'undefined' ? {} : window) as { clarity?: Clarity };

export function recordPlanScreen(): () => void {
  const nav = navigator as Navigator & { globalPrivacyControl?: boolean };
  if (process.env.NODE_ENV !== 'production' || !/^[a-z0-9]{6,20}$/.test(ID) || nav.globalPrivacyControl || nav.doNotTrack === '1') return () => {};
  if (w.clarity) w.clarity('start');
  else {
    document.body.setAttribute('data-clarity-mask', 'true');
    const queue: Clarity = function clarity(...args: unknown[]) { (queue.q ??= []).push(args); };
    w.clarity = queue;
    queue('consentv2', { ad_Storage: 'denied', analytics_Storage: 'denied' });
    const script = document.createElement('script');
    script.async = true;
    script.src = `https://www.clarity.ms/tag/${ID}`;
    document.head.appendChild(script);
  }
  return () => w.clarity?.('stop');
}

export function clarityEvent(name: ClarityEvent): void {
  w.clarity?.('event', name);
}
