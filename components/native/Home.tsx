'use client';

import { useEffect, useState } from 'react';
import Analyzer from './Analyzer';
import { useHomeLocale } from '../../lib/home-i18n';

export default function Home() {
  const { t } = useHomeLocale();
  const [invited, setInvited] = useState(false);
  useEffect(() => {
    const update = () => setInvited(location.hash === '#mix-note');
    update();
    window.addEventListener('hashchange', update);
    return () => window.removeEventListener('hashchange', update);
  }, []);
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
      {invited && <p className="invitation">{t.invitation}</p>}
      <h1>{t.heroTitle}</h1>
      <p className="hero-lead">{t.heroLead}</p>
    </header>
    <Analyzer />
    <section className="home-guide" aria-labelledby="guide-title">
      <div className="home-guide-heading"><h2 id="guide-title">{t.howTitle}</h2><a href="/about/">{t.navAbout} ↗</a></div>
      <div className="home-guide-grid">{steps.map(([title, body], i) => <article className="home-guide-card" key={title}><span className="guide-number" aria-hidden="true">0{i+1}</span><h3>{title}</h3><p>{body}</p></article>)}</div>
    </section>
    <section className="faq-section home-faq" aria-labelledby="faq-title">
      <h2 id="faq-title">{t.faqTitle}</h2>
      {questions.map(([q,a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}
    </section>
  </main>;
}
