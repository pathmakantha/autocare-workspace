'use client';

import { usePathname } from 'next/navigation';
import { useEffect } from 'react';

const ID = (process.env.NEXT_PUBLIC_CLARITY_PROJECT_ID ?? '').trim();
type Recorder = ((...args: unknown[]) => void) & { q?: unknown[] };

/**
 * Microsoft Clarity recordings, only when NEXT_PUBLIC_CLARITY_PROJECT_ID is set at build time.
 * Cookies are refused, what people type is always masked, and browsers asking not to be tracked
 * are skipped. The contact page asks for personal details, so it is never recorded: not when
 * opened directly, and recording stops on the way there from another page. The web app has its
 * own copy in autocare-fe/src/utils/clarity.web.ts.
 */
export function Clarity() {
  const pathname = usePathname();
  useEffect(() => {
    const nav = navigator as Navigator & { globalPrivacyControl?: boolean };
    const w = window as Window & { clarity?: Recorder };
    if (!/^[a-z0-9]{6,20}$/.test(ID) || nav.globalPrivacyControl || nav.doNotTrack === '1') return;
    if (/\/contact\/?$/.test(pathname)) return;
    if (w.clarity) w.clarity('start');
    else {
      const queue: Recorder = (...args) => { (queue.q ??= []).push(args); };
      w.clarity = queue;
      queue('consentv2', { ad_Storage: 'denied', analytics_Storage: 'denied' });
      const script = document.createElement('script');
      script.async = true;
      script.src = `https://www.clarity.ms/tag/${ID}`;
      document.head.appendChild(script);
    }
    return () => w.clarity?.('stop');
  }, [pathname]);
  return null;
}
