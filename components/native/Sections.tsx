'use client';

import type { ReactNode } from 'react';
import type { PageContent, PageSection } from '../../lib/content';
import { useHomeLocale } from '../../lib/home-i18n';

const INLINE_LINK_SPLIT = /(\[[^\]]+\]\((?:\/(?!\/)[^)\s]*|#[A-Za-z0-9_-]+|https:\/\/[^)\s]+)\))/g;
const INLINE_LINK_MATCH = /^\[([^\]]+)\]\(((?:\/(?!\/)[^)\s]*|#[A-Za-z0-9_-]+|https:\/\/[^)\s]+))\)$/;

function InlineLinks({ text }: { text: string }): ReactNode {
  const { href: localized } = useHomeLocale();
  if (!text || !text.includes('](')) return text;
  return text.split(INLINE_LINK_SPLIT).map((part, index) => {
    const match = INLINE_LINK_MATCH.exec(part);
    if (!match) return part;
    const [, label, href] = match;
    if (href.startsWith('https://')) {
      return (
        <a key={index} href={href} target="_blank" rel="noopener noreferrer">
          {label}
        </a>
      );
    }
    return (
      <a key={index} href={localized(href)}>
        {label}
      </a>
    );
  });
}

export function Header({ c }: { c: PageContent }) {
  return (
    <header className="page-header">
      <h1>{c.h1}</h1>
      {c.heroText ? <p className="hero-lead"><InlineLinks text={c.heroText} /></p> : null}
    </header>
  );
}

export function Section({ s }: { s: PageSection }) {
  return (
    <section id={s.id} className="content-section">
      <h2>{s.title}</h2>
      {s.body ? <p><InlineLinks text={s.body} /></p> : null}
      {s.items?.length ? (
        <div className="card-grid">
          {s.items.map((item, idx) => (
            <article key={`${item.title}-${idx}`} className="info-card">
              <h3>{item.title}</h3>
              <p><InlineLinks text={item.body} /></p>
            </article>
          ))}
        </div>
      ) : null}
      {s.steps?.length ? (
        <ol className="step-list">
          {s.steps.map((step) => (
            <li key={step.title}>
              <strong>{step.title}</strong>
              <p><InlineLinks text={step.body} /></p>
            </li>
          ))}
        </ol>
      ) : null}
      {s.table ? (
        <div className="table-wrap">
          <table>
            {s.table.caption ? <caption>{s.table.caption}</caption> : null}
            <thead>
              <tr>
                {s.table.columns.map((col) => (
                  <th key={col} scope="col">
                    {col}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {s.table.rows.map((row, rowIndex) => (
                <tr key={rowIndex}>
                  {row.cells.map((cell, cellIndex) => (
                    <td key={cellIndex}><InlineLinks text={cell} /></td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </section>
  );
}

export function FAQ({ c }: { c: PageContent }) {
  const { t } = useHomeLocale();
  if (!c.faq?.length) return null;
  return (
    <section className="faq-section" aria-label={t.faqTitle}>
      <h2>{t.faqTitle}</h2>
      {c.faq.map((entry) => (
        <details key={entry.question}>
          <summary>{entry.question}</summary>
          <p><InlineLinks text={entry.answer} /></p>
        </details>
      ))}
    </section>
  );
}
