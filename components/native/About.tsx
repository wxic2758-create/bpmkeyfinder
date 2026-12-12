import { useHomeLocale } from '../../lib/home-i18n';
import { method } from '../../locales/method';
import type { NativeRouteProps } from "./registry";
import { Header, Section, FAQ } from "./Sections";

export default function About({ content }: NativeRouteProps) {
  const {locale} = useHomeLocale();
  const m = locale === 'zh-CN' ? method.zh : method.en;
  return (
    <main id="main" className="track-page">
      <Header c={content} />
      <section id="tests" lang={locale === 'zh-CN' ? locale : 'en'} dir="ltr">
        <h2>{m.test}</h2>
        <p>{m.intro}</p>
        <div className="test-grid">
          {m.rows.map(([title,body],i) => {
            const src = '/practice/' + ['a','b','change'][i] + '.wav';
            return <article key={src}>
              <h3>{title}</h3><p>{body}</p>
              <audio controls preload="none" src={src} aria-label={title}/>
              <a href={src} download aria-label={m.download + ' ' + title}>{m.download} ↓</a>
            </article>;
          })}
        </div>
        <a className="cta-link" href="/#tool">{m.try}</a>
      </section>
      <section lang={locale === 'zh-CN' ? locale : 'en'} dir="ltr">
        <h2>{m.limits}</h2>
        <p>{m.window}</p><p>{m.key}</p><p>{m.pair}</p>
      </section>
      {content.sections.map((section) => (
        <Section key={section.id} s={section} />
      ))}
      <FAQ c={content} />
    </main>
  );
}
