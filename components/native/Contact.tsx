'use client';

import { useState, type FormEvent } from 'react';

import type { NativeRouteProps } from './registry';
import { Header, Section, FAQ } from './Sections';

export default function Contact({ content }: NativeRouteProps) {
  const [pending, setPending] = useState(false);
  const [status, setStatus] = useState('');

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
    setStatus('Sending…');
    try {
      const response = await fetch('/api/_site/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!response.ok || (await response.json()).ok !== true) throw new Error();
      form.reset();
      setStatus('Message received.');
    } catch {
      setStatus('Message not sent. Your draft is still here. Please try again later.');
    } finally {
      setPending(false);
    }
  }

  return (
    <main id="main" className="track-page">
      <Header c={content} />
      <form data-shipsite-contact method="post" action="/api/_site/contact" onSubmit={send}>
        <label>
          Name (optional)
          <input type="text" name="name" autoComplete="name" maxLength={120} readOnly={pending} />
        </label>
        <label>
          Reply email
          <input type="email" name="email" autoComplete="email" maxLength={254} required readOnly={pending} />
        </label>
        <label>
          Message
          <textarea name="message" rows={5} maxLength={4000} required readOnly={pending} />
        </label>
        <button className="primary" type="submit" disabled={pending}>
          Send message
        </button>
        <p data-shipsite-status role="status" aria-live="polite">
          {status}
        </p>
      </form>
      {content.sections.map((section) => (
        <Section key={section.id} s={section} />
      ))}
      <FAQ c={content} />
    </main>
  );
}
