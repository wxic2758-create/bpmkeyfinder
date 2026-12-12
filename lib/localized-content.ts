import type { PageContent } from './content';
import type { HomeStrings, Locale } from './home-i18n';
import type { PageCopy } from './page-dictionaries';

// URL slugs stay consistent across the app, static export, nav and shared cards.
export function localeHref(locale: Locale, href: string) {
  if (locale === 'en' || !/^\/(?!\/)/.test(href)) return href;
  return '/' + locale + href;
}

export function direction(locale: string) {
  return locale === 'ar' || locale === 'he' ? 'rtl' : 'ltr';
}

// The URL fragment is intentionally local. Only the tool and language
// determine the public image used by social preview crawlers.
export function socialImage(key: string, language: string) {
  const section = ['studio', 'tap-tempo', 'camelot-wheel', 'pricing'].includes(key) ? key : 'home';
  return '/records/share/' + language + '/' + section + '.jpg';
}

/** Preserve regional variants (fr_CA, zh_TW), filling only missing regions. */
export function ogLocaleFor(code: string, override?: string): string {
  if (override) return override;
  const locale = new Intl.Locale(code.replace('_', '-')).maximize();
  return locale.language + '_' + locale.region;
}

export function toolContent(key: string, t: HomeStrings): PageContent | null {
  if (key === 'studio') {
    return {
      title: t.studioMeta + ' | TuneBPMKey',
      description: t.studioLead,
      h1: t.studioTitle,
      heroText: t.studioLead,
      ctas: [],
      sections: [
        { id: 'tracks', title: t.listen, body: t.listenLead },
        { id: 'compare', title: t.blend, body: t.fade },
        { id: 'save', title: t.saved, body: t.saveHint },
        { id: 'share', title: t.share, body: t.shareHint },
        { id: 'tempo', title: t.tempoExampleQ, body: t.tempoExampleA },
      ],
    };
  }
  if (key === 'home') {
    return {
      title: t.metaTitle,
      description: t.metaDescription,
      h1: t.heroTitle,
      heroText: t.heroLead,
      ctas: [],
      sections: [
        {
          id: 'guide',
          title: t.howTitle,
          body: '',
          steps: [
            { title: t.howOneTitle, body: t.howOneBody },
            { title: t.howTwoTitle, body: t.howTwoBody },
            { title: t.howThreeTitle, body: t.howThreeBody },
          ],
        },
      ],
      faq: [
        [t.methodQ, t.methodA],
        [t.privacyQ, t.privacyA],
        [t.faqOneQ, t.faqOneA],
        [t.tempoExampleQ, t.tempoExampleA],
        [t.faqTwoQ, t.faqTwoA],
        [t.faqThreeQ, t.faqThreeA],
        [t.faqFourQ, t.faqFourA],
      ].map(([question, answer]) => ({ question, answer })),
    };
  }
  if (key !== 'tap-tempo' && key !== 'camelot-wheel') return null;
  const tap = key === 'tap-tempo';
  const h1 = tap ? t.tapTitle : t.wheelTitle;
  const heroText = tap ? t.tapLead : t.wheelLead;
  return {
    h1,
    heroText,
    title: (tap ? t.tapMeta : t.wheelMeta) + ' | TuneBPMKey',
    description: heroText,
    ctas: [],
    sections: [{ id: key, title: '', body: tap ? t.tapBody : t.wheelBody }],
  };
}

// The same page dictionary drives the exported HTML, JSON-LD and live switches.
// Paths come from the existing page structure, never from arbitrary input.
export function translatedPage(key: string, source: PageContent, copy: PageCopy): PageContent {
  function translate(value: unknown, path: string): unknown {
    if (typeof value === 'string') return copy[path] ?? value;
    if (Array.isArray(value)) return value.map((item, i) => translate(item, path + '.' + i));
    if (value && typeof value === 'object') {
      return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, translate(v, path + '.' + k)]));
    }
    return value;
  }
  return translate(source, key) as PageContent;
}
