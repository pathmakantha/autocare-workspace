'use client';

import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';

const ID = (process.env.NEXT_PUBLIC_CLARITY_PROJECT_ID ?? '').trim();
type Recorder = ((...args: unknown[]) => void) & { q?: unknown[] };
type PrivacyWindow = Window & { clarity?: Recorder };
const KEY = 'riyalog:clarity-consent:v1';
const copy = {
  en: { prompt: 'Help improve RiyaLog by allowing optional, masked website session analytics.', accept: 'Allow analytics', reject: 'Decline', revoke: 'Turn off analytics' },
  si: { prompt: 'වෙබ් අඩවිය වැඩිදියුණු කිරීමට අනන්‍යතා සඟවා ඇති විකල්ප විශ්ලේෂණයට අවසර දෙන්න.', accept: 'අවසර දෙන්න', reject: 'එපා', revoke: 'විශ්ලේෂණය අක්‍රිය කරන්න' },
  ta: { prompt: 'இணையதளத்தை மேம்படுத்த விருப்பத்திற்குரிய, மறைக்கப்பட்ட அமர்வு பகுப்பாய்வை அனுமதிக்கவும்.', accept: 'அனுமதி', reject: 'வேண்டாம்', revoke: 'பகுப்பாய்வை முடக்கு' },
};

function allowed(path: string) {
  return /^\/(en|si|ta)(\/(plans|legal|privacy|refunds|terms))?\/?$/.test(path);
}
function eligible(path: string) {
  const nav = navigator as Navigator & { globalPrivacyControl?: boolean };
  return /^[a-z0-9]{6,20}$/.test(ID) && !nav.globalPrivacyControl && nav.doNotTrack !== '1' &&
    allowed(path) && !location.search && !location.hash;
}
function stop() {
  const w = window as PrivacyWindow;
  w.clarity?.('consentv2', { ad_Storage: 'denied', analytics_Storage: 'denied' });
  w.clarity?.('stop');
}

/** Only public explicitly consented pages may start recording. App tracking is disabled. */
export function Clarity() {
  const pathname = usePathname();
  const [choice, setChoice] = useState<'allow' | 'deny' | 'unknown'>('unknown');
  const [safe, setSafe] = useState(false);
  useEffect(() => {
    const check = () => {
      const ok = eligible(pathname);
      setSafe(ok);
      if (!ok) stop();
    };
    const initial = window.setTimeout(() => {
      check();
      try {
        const remembered = localStorage.getItem(KEY);
        setChoice(remembered === 'allow' || remembered === 'deny' ? remembered : 'unknown');
      } catch { setChoice('unknown'); }
    }, 0);
    addEventListener('hashchange', check);
    addEventListener('popstate', check);
    return () => { window.clearTimeout(initial); removeEventListener('hashchange', check); removeEventListener('popstate', check); stop(); };
  }, [pathname]);
  useEffect(() => {
    if (!safe || choice !== 'allow' || !eligible(pathname)) return;
    const w = window as PrivacyWindow;
    document.body.setAttribute('data-clarity-mask', 'true');
    if (w.clarity) {
      w.clarity('consentv2', { ad_Storage: 'denied', analytics_Storage: 'granted' });
      w.clarity('start');
    } else {
      const queue: Recorder = (...args) => { (queue.q ??= []).push(args); };
      w.clarity = queue;
      queue('consentv2', { ad_Storage: 'denied', analytics_Storage: 'granted' });
      const script = document.createElement('script');
      script.async = true;
      script.src = `https://www.clarity.ms/tag/${ID}`;
      document.head.appendChild(script);
    }
    // Stop before an anchor can transition to an excluded page.
    const beforeNav = (e: MouseEvent) => {
      const anchor = (e.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null;
      if (anchor && (anchor.origin !== location.origin || !allowed(anchor.pathname) || anchor.search || anchor.hash)) stop();
    };
    document.addEventListener('click', beforeNav, true);
    return () => { document.removeEventListener('click', beforeNav, true); stop(); };
  }, [safe, choice, pathname]);
  if (!safe) return null;
  const lang = pathname.split('/')[1] as keyof typeof copy;
  const t = copy[lang] ?? copy.en;
  function select(value: 'allow' | 'deny') {
    try { localStorage.setItem(KEY, value); } catch { if (value === 'allow') return; }
    if (value === 'deny') {
      stop();
      if (choice === 'allow') { location.reload(); return; }
    }
    setChoice(value);
  }
  return (
    <aside aria-label={t.prompt} style={{ position: 'fixed', zIndex: 80, bottom: 16, left: 16, maxWidth: 'min(360px, calc(100vw - 32px))', padding: 12, background: '#fff', color: '#17324e', border: '1px solid #d7e3ed', borderRadius: 12, boxShadow: '0 2px 14px #17324e18' }}>
      {choice === 'unknown' ? <><p>{t.prompt}</p><button type="button" onClick={() => select('allow')}>{t.accept}</button>{' · '}<button type="button" onClick={() => select('deny')}>{t.reject}</button></> : choice === 'allow' ? <button type="button" onClick={() => select('deny')}>{t.revoke}</button> : <button type="button" onClick={() => select('allow')}>{t.accept}</button>}
    </aside>
  );
}
