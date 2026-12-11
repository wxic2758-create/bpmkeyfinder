'use client';

import { useEffect } from 'react';
import Analyzer from './Analyzer';
import { useHomeLocale } from '../../lib/home-i18n';

export default function Home() {
  const { t } = useHomeLocale();
  useEffect(() => {
    document.title = t.metaTitle;
    document.querySelector('meta[name="description"]')?.setAttribute('content', t.metaDescription);
  }, [t]);
  const steps = [
    [t.howOneTitle, t.howOneBody],
    [t.howTwoTitle, t.howTwoBody],
    [t.howThreeTitle, t.howThreeBody],
  ];
  const questions = [
    [t.faqOneQ, t.faqOneA],
    [t.faqTwoQ, t.faqTwoA],
    [t.faqThreeQ, t.faqThreeA],
    [t.faqFourQ, t.faqFourA],
  ];
  return <main id="main" className="track-page home-page">
    <header className="page-header home-hero">
      <p className="home-eyebrow">{t.eyebrow}</p>
      <h1>{t.heroTitle}</h1>
      <p className="hero-lead">{t.heroLead}</p>
      <ul className="home-benefits" aria-label={t.benefitsLabel}>
        <li>{t.benefitFree}</li><li>{t.benefitLocal}</li><li>{t.benefitNoAccount}</li>
      </ul>
    </header>
    <Analyzer />
    <section className="home-guide" aria-labelledby="guide-title">
      <div className="home-guide-heading"><p className="home-eyebrow">TuneBPMKey</p><h2 id="guide-title">{t.howTitle}</h2><p>{t.howLead}</p></div>
      <div className="home-guide-grid">{steps.map(([title, body], i) => <article className="home-guide-card" key={title}><span className="guide-number" aria-hidden="true">0{i+1}</span><h3>{title}</h3><p>{body}</p></article>)}</div>
    </section>
    <section className="faq-section home-faq" aria-labelledby="faq-title">
      <h2 id="faq-title">{t.faqTitle}</h2>
      {questions.map(([q,a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}
    </section>
  </main>;
}
