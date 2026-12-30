'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { homePath, plansPath } from '@/lib/site';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { gsap, ScrollTrigger, useGSAP } from '@/lib/motion';
import { appLinks } from '@/lib/links';
import { LOCALES, LOCALE_NAMES, type Dict, type Locale } from '@/i18n';
import { scrollToTarget } from './SmoothScroll';
import { Logo } from './Logo';

type Section = { id: string; label: string; href?: string };

/**
 * Frosted-glass header. Compacts after the first scroll, hides while scrolling down and
 * returns on scroll up, and never hides while a menu is open or anything in it has focus.
 */
export function Header({ t, lang, localeLinks }: { t: Dict; lang: Locale; localeLinks?: Record<Locale, string> }) {
  const sectionHref = (id: string) => `${localeLinks ? homePath(lang) : ''}#${id}`;
  const ref = useRef<HTMLElement>(null);
  const megaBtn = useRef<HTMLButtonElement>(null);
  const mobileBtn = useRef<HTMLButtonElement>(null);
  const [mega, setMega] = useState(false);
  const [mobile, setMobile] = useState(false);
  const [compact, setCompact] = useState(false);
  const reduce = useReducedMotion();
  const open = mega || mobile;
  const openRef = useRef(open);
  useEffect(() => {
    openRef.current = open;
  }, [open]);

  const sections: Section[] = [
    { id: 'how', label: t.nav.how },
    { id: 'demo', label: t.nav.demo },
    { id: 'vehicles', label: t.nav.vehicles },
    { id: 'plans', label: t.pricing.label, href: plansPath(lang) },
  ];

  useGSAP(
    () => {
      const el = ref.current!;
      let hidden = false;
      const show = (v: boolean) => {
        if (v === !hidden) return;
        hidden = !v;
        gsap.to(el, { yPercent: v ? 0 : -110, duration: reduce ? 0 : 0.45, ease: 'power3.out', overwrite: true });
      };
      const st = ScrollTrigger.create({
        start: 0,
        end: 'max',
        onUpdate(self) {
          const y = self.scroll();
          setCompact(y > 40);
          const busy = openRef.current || el.contains(document.activeElement);
          if (busy || y < 320) show(true);
          else show(self.direction !== 1);
        },
      });
      const onFocus = () => show(true);
      el.addEventListener('focusin', onFocus);
      return () => {
        st.kill();
        el.removeEventListener('focusin', onFocus);
      };
    },
    { scope: ref, dependencies: [reduce] }
  );

  // Escape closes whichever menu is open and returns focus to the button that opened it.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      // The full-screen mobile menu keeps Tab inside itself and its close button.
      if (e.key === 'Tab' && mobile) {
        const menu = document.getElementById('mobile-menu');
        const items = [mobileBtn.current, ...(menu ? Array.from(menu.querySelectorAll<HTMLElement>('a[href], button')) : [])].filter(
          (x): x is HTMLElement => !!x
        );
        const first = items[0];
        const last = items[items.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
        return;
      }
      if (e.key !== 'Escape') return;
      if (mega) {
        setMega(false);
        megaBtn.current?.focus();
      }
      if (mobile) {
        setMobile(false);
        mobileBtn.current?.focus();
      }
    };
    const onClick = (e: MouseEvent) => {
      if (mega && ref.current && !ref.current.contains(e.target as Node)) setMega(false);
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onClick);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onClick);
    };
  }, [open, mega, mobile]);

  // The page behind the mobile menu does not scroll, and focus moves into the menu.
  useEffect(() => {
    document.documentElement.classList.toggle('menu-open', mobile);
    if (!mobile) return;
    const id = requestAnimationFrame(() => document.querySelector<HTMLElement>('#mobile-menu a[href]')?.focus());
    return () => {
      cancelAnimationFrame(id);
      document.documentElement.classList.remove('menu-open');
    };
  }, [mobile]);

  const go = (id: string) => (e: React.MouseEvent) => {
    e.preventDefault();
    setMega(false);
    setMobile(false);
    scrollToTarget(`#${id}`);
    history.replaceState(null, '', `#${id}`);
  };

  const sectionClick = (id: string) => localeLinks ? undefined : go(id);
  const dur = reduce ? 0 : 0.35;

  return (
    <header ref={ref} className={`site-header${compact ? ' is-compact' : ''}`}>
      <a className="skip" href="#main">
        {t.nav.skip}
      </a>
      <div className="header-bar">
        <Link href={homePath(lang)} className="brand" aria-label="RiyaLog">
          <Logo />
          <span>RiyaLog</span>
        </Link>

        <nav className="header-nav" aria-label="Main">
          <button
            ref={megaBtn}
            type="button"
            className="nav-link"
            aria-expanded={mega}
            aria-controls="mega"
            onClick={() => setMega((v) => !v)}
          >
            {t.nav.features}
            <svg aria-hidden width="10" height="6" viewBox="0 0 10 6" className={mega ? 'chev up' : 'chev'}>
              <path d="M1 1l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.5" />
            </svg>
          </button>
          {sections.map((s) => (
            <a key={s.id} className="nav-link" href={s.href ?? sectionHref(s.id)} onClick={s.href ? undefined : sectionClick(s.id)}>
              {s.label}
            </a>
          ))}
        </nav>

        <div className="header-actions">
          <div className="lang-switch" role="group" aria-label={t.nav.language}>
            {LOCALES.map((l) => (
              <Link key={l} href={localeLinks?.[l] ?? homePath(l)} lang={l} aria-current={l === lang ? 'true' : undefined} className={l === lang ? 'is-on' : undefined}>
                {LOCALE_NAMES[l]}
              </Link>
            ))}
          </div>
          <a className="btn btn-ghost hide-sm" href={appLinks.signIn(lang)}>
            {t.nav.signIn}
          </a>
          <a className="btn btn-solid hide-sm" href={appLinks.signUp(lang)}>
            {t.nav.start}
          </a>
          <button
            ref={mobileBtn}
            type="button"
            className="burger"
            aria-expanded={mobile}
            aria-controls="mobile-menu"
            aria-label={mobile ? t.nav.close : t.nav.menu}
            onClick={() => setMobile((v) => !v)}
          >
            <span />
            <span />
          </button>
        </div>
      </div>

      <AnimatePresence>
        {mega && (
          <motion.div
            id="mega"
            className="mega"
            initial={{ opacity: 0, y: -12, clipPath: 'inset(0 0 100% 0 round 24px)' }}
            animate={{ opacity: 1, y: 0, clipPath: 'inset(0 0 0% 0 round 24px)' }}
            exit={{ opacity: 0, y: -8, clipPath: 'inset(0 0 100% 0 round 24px)' }}
            transition={{ duration: dur, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="mega-intro">
              <p className="mega-label">{t.nav.features}</p>
              <p className="mega-title">{t.nav.megaTitle}</p>
              <p className="muted">{t.nav.megaBody}</p>
              <a className="btn btn-solid" href={sectionHref('demo')} onClick={sectionClick('demo')}>
                {t.nav.megaCta}
              </a>
            </div>
            <ul className="mega-grid">
              {/* The last item is the languages, already in the header's own switcher. */}
              {t.features.items.slice(0, -1).map((f, i) => (
                <motion.li
                  key={f.title}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: dur, delay: reduce ? 0 : 0.05 + i * 0.035 }}
                >
                  <a href={sectionHref('features')} onClick={sectionClick('features')}>
                    <span className="num">{String(i + 1).padStart(2, '0')}</span>
                    <span className="mega-item-title">{f.title}</span>
                    <span className="muted small">{f.body}</span>
                  </a>
                </motion.li>
              ))}
            </ul>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {mobile && (
          <motion.div
            id="mobile-menu"
            className="mobile-menu"
            role="dialog"
            aria-modal="true"
            aria-label={t.nav.menu}
            initial={{ clipPath: 'circle(0% at calc(100% - 40px) 36px)' }}
            animate={{ clipPath: 'circle(150% at calc(100% - 40px) 36px)' }}
            exit={{ clipPath: 'circle(0% at calc(100% - 40px) 36px)' }}
            transition={{ duration: reduce ? 0 : 0.55, ease: [0.65, 0, 0.35, 1] }}
          >
            <ul>
              {[{ id: 'features', label: t.nav.features, href: undefined }, ...sections].map((s, i) => (
                <motion.li
                  key={s.id}
                  initial={{ opacity: 0, y: 24 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: reduce ? 0 : 0.4, delay: reduce ? 0 : 0.15 + i * 0.06 }}
                >
                  <a href={s.href ?? sectionHref(s.id)} onClick={s.href ? undefined : sectionClick(s.id)}>
                    {s.label}
                  </a>
                </motion.li>
              ))}
            </ul>
            <div className="mobile-actions">
              <a className="btn btn-solid btn-lg" href={appLinks.signUp(lang)}>
                {t.nav.start}
              </a>
              <a className="btn btn-ghost btn-lg" href={appLinks.signIn(lang)}>
                {t.nav.signIn}
              </a>
              <div className="lang-switch" role="group" aria-label={t.nav.language}>
                {LOCALES.map((l) => (
                  <Link key={l} href={localeLinks?.[l] ?? homePath(l)} lang={l} aria-current={l === lang ? 'true' : undefined} className={l === lang ? 'is-on' : undefined}>
                    {LOCALE_NAMES[l]}
                  </Link>
                ))}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
