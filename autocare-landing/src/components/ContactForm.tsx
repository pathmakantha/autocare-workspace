'use client';

import Script from 'next/script';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { contactCopy } from '@/i18n/contact';

type Widget = {
  render: (element: HTMLElement, options: {
    sitekey: string;
    action: string;
    size: 'flexible';
    callback: (token: string) => void;
    'error-callback': () => void;
    'expired-callback': () => void;
  }) => string;
  reset: (id: string) => void;
  remove: (id: string) => void;
};

const endpoint = `${process.env.NEXT_PUBLIC_CONTACT_API_URL || 'https://autocare-be.vercel.app/api'}/contact`;

export function ContactForm({ copy }: { copy: typeof contactCopy.en }) {
  const [sitekey, setSitekey] = useState<string | null | undefined>();
  const [ready, setReady] = useState(false);
  const [token, setToken] = useState('');
  const [sending, setSending] = useState(false);
  const [status, setStatus] = useState('');
  const widget = useRef<{ api: Widget; id: string } | null>(null);
  const mount = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const abort = new AbortController();
    fetch(endpoint, { signal: abort.signal })
      .then(res => res.ok ? res.json() : null)
      .then(data => setSitekey(typeof data?.sitekey === 'string' ? data.sitekey : null))
      .catch(() => { if (!abort.signal.aborted) setSitekey(null); });
    return () => abort.abort();
  }, []);

  useEffect(() => {
    const api = (window as Window & { turnstile?: Widget }).turnstile;
    if (!ready || !sitekey || !api || !mount.current) return;
    const id = api.render(mount.current, {
      sitekey, action: 'contact', size: 'flexible', callback: setToken,
      'error-callback': () => { setToken(''); setStatus(copy.verification); },
      'expired-callback': () => setToken(''),
    });
    widget.current = { api, id };
    return () => { api.remove(id); widget.current = null; };
  }, [ready, sitekey, copy.verification]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!token || sending) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    setStatus('');
    setSending(true);
    try {
      const response = await fetch(endpoint, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: data.get('name'), email: data.get('email'), message: data.get('message'), token }),
        signal: AbortSignal.timeout(15000),
      });
      if (response.status !== 201) {
        const error = await response.json().catch(() => null);
        setStatus(error?.error === 'verification' ? copy.verification : copy.failure);
        return;
      }
      form.reset();
      setStatus(copy.success);
    } catch {
      setStatus(copy.failure);
    } finally {
      setSending(false);
      setToken('');
      if (widget.current) widget.current.api.reset(widget.current.id);
    }
  }

  return (
    <section className="contact-card" aria-labelledby="contact-form-title">
      <h2 id="contact-form-title">{copy.form}</h2>
      {sitekey === undefined && <p role="status">{copy.loading}</p>}
      {sitekey === null && <p>{copy.unavailable}</p>}
      {sitekey && (
        <form className="contact-form" onSubmit={submit}>
          <label>{copy.name}<input name="name" autoComplete="name" required minLength={2} maxLength={80} /></label>
          <label>{copy.email}<input type="email" name="email" autoComplete="email" required maxLength={254} /></label>
          <label>{copy.message}<textarea name="message" rows={5} required minLength={10} maxLength={3000} /></label>
          <Script src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit" onReady={() => setReady(true)} onError={() => setStatus(copy.unavailableForm)} />
          <div ref={mount} />
          <button type="submit" className="btn btn-solid" disabled={!token || sending}>{sending ? copy.sending : copy.send}</button>
          <p role="status" aria-live="polite">{status}</p>
        </form>
      )}
    </section>
  );
}
