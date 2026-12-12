'use client';

import { useState, type FormEvent } from 'react';

import type { NativeRouteProps } from './registry';
import { Header, Section, FAQ } from './Sections';
import { usePageCopy } from '../../lib/page-i18n';

export default function Contact({ content }: NativeRouteProps) {
  const copy = usePageCopy();
  const [pending, setPending] = useState(false);
  const [status, setStatus] = useState<'sending' | 'received' | 'failed' | null>(null);

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const form = event.currentTarget;
    const raw = Object.fromEntries(new FormData(form));
    const payload: { name?: string; email: string; message: string } = {
      email: String(raw.email ?? '').trim(),
      message: String(raw.message ?? '').trim(),
    };
    const name = String(raw.name ?? '').trim();
    if (name) payload.name = name;

    setPending(true);
    setStatus('sending');
    try {
      const response = await fetch('/api/_site/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!response.ok || (await response.json()).ok !== true) throw new Error();
      form.reset();
      setStatus('received');
    } catch {
      setStatus('failed');
    } finally {
      setPending(false);
    }
  }

  return (
    <main id="main" className="track-page">
      <Header c={content} />
      {process.env.NEXT_PUBLIC_STATIC_REVIEW === '1' ?
        <p lang="en" dir="ltr">The contact form is disabled in this isolated preview.</p> :
      <form data-shipsite-contact method="post" action="/api/_site/contact" onSubmit={send}>
        <label>
          {copy['contact.formName']}
          <input type="text" name="name" autoComplete="name" maxLength={120} readOnly={pending} />
        </label>
        <label>
          {copy['contact.formEmail']}
          <input type="email" name="email" autoComplete="email" maxLength={254} required readOnly={pending} />
        </label>
        <label>
          {copy['contact.formMessage']}
          <textarea name="message" rows={5} maxLength={4000} required readOnly={pending} />
        </label>
        <button className="primary" type="submit" disabled={pending}>
          {copy['contact.formSend']}
        </button>
        <p data-shipsite-status role="status" aria-live="polite">
          {status ? copy[`contact.form${status[0].toUpperCase()}${status.slice(1)}`] : ''}
        </p>
      </form>}
      {content.sections.map((section) => (
        <Section key={section.id} s={section} />
      ))}
      <FAQ c={content} />
    </main>
  );
}
