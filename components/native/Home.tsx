'use client';

import Scenery from './Scenery';

import Analyzer from './Analyzer';
import TempoExample from './TempoExample';
import { useLibrary } from './SiteShell';
import { useHomeLocale } from '../../lib/home-i18n';
import { Plus, ArrowUpRight, Bookmark, AudioLines, Share2 } from 'lucide-react';

export default function Home() {
  const { t, href, currentPath, locale } = useHomeLocale();
  const { reference, invited, visit } = useLibrary();
  const studio = currentPath === '/studio/';
  const questions = [
    [t.methodQ, t.methodA],
    [t.privacyQ, t.privacyA],
    [t.faqOneQ, t.faqOneA],
    [t.tempoExampleQ, t.tempoExampleA],
    [t.faqTwoQ, t.faqTwoA],
    [t.faqThreeQ, t.faqThreeA],
    [t.faqFourQ, t.faqFourA],
  ];
  const guide = [
    [t.howOneTitle, t.howOneBody, t.tapTitle, '/tap-tempo/'],
    [t.howTwoTitle, t.howTwoBody, t.wheelTitle, '/camelot-wheel/'],
    [t.howThreeTitle, t.howThreeBody, t.studioTitle, '/studio/'],
  ];
  return (
    <main id="main" tabIndex={-1} className={studio ? 'studio studio-view' : 'quick-home'}>
      <header className={studio ? 'studio-intro' : 'quick-intro'}>
        {studio && <Scenery />}
        <h1>{studio ? t.studioTitle : t.heroTitle}</h1>
        <p>
          {invited
            ? reference?.previous
              ? t.duetQuestion
              : t.challenge
            : studio
              ? t.studioLead
              : locale.startsWith('zh')
                ? t.heroLead.split(/(?<=。)/).map((line, i) => <span key={i}>{line}</span>)
                : t.heroLead}
        </p>
      </header>
      <Analyzer />
      {studio ? (
        <section className="guide studio-guide" aria-label={t.howTitle}>
          <div className="steps">
            <article>
              <AudioLines />
              <h2>{t.blend}</h2>
              <p>{t.fade}</p>
            </article>
            <article>
              <Bookmark />
              <h2>{t.saved}</h2>
              <p>{t.saveHint}</p>
            </article>
            <article>
              <Share2 />
              <h2>{t.share}</h2>
              <p>{t.shareHint}</p>
            </article>
          </div>
          <article className="studio-example">
            <h2>{t.tempoExampleQ}</h2>
            <p>{t.tempoExampleA}</p>
            <TempoExample />
          </article>
        </section>
      ) : (
        <>
          <section className="quick-guide" aria-labelledby="guide-title">
            <div className="bar">
              <h2 id="guide-title">{t.howTitle}</h2>
              <a href={href('/about/')}>
                {t.navAbout}
                <ArrowUpRight />
              </a>
            </div>
            <div className="steps">
              {guide.map(([heading, body, label, url], i) => (
                <article key={url}>
                  <span aria-hidden="true">0{i + 1}</span>
                  <h3>{heading}</h3>
                  <p>{body}</p>
                  <a href={href(url)} onClick={(e) => visit(e, url)}>
                    {label}
                    <ArrowUpRight />
                  </a>
                </article>
              ))}
            </div>
          </section>
          <section className="answers" aria-labelledby="faq-title">
            <h2 id="faq-title">{t.faqTitle}</h2>
            {questions.map(([q, a], i) => (
              <details key={i}>
                <summary>
                  {q}
                  <Plus />
                </summary>
                <p>{a}</p>
                {q === t.tempoExampleQ && <TempoExample />}
              </details>
            ))}
          </section>
        </>
      )}
    </main>
  );
}
