'use client';

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  useCallback,
  useRef,
  type ReactNode,
} from 'react';
import type en from '../locales/en.json';
import type { PageCopy } from './page-dictionaries';
import { direction, localeHref, ogLocaleFor, socialImage, toolContent } from './localized-content';
import { localizedGraphText } from './localized-graph';

export const LOCALES = [
  'en',
  'ar',
  'ca',
  'cs',
  'da',
  'de',
  'el',
  'es-ES',
  'es-MX',
  'fi',
  'fr-FR',
  'fr-CA',
  'he',
  'hi',
  'hr',
  'hu',
  'id',
  'it',
  'ja',
  'ko',
  'ms',
  'nl',
  'no',
  'pl',
  'pt-BR',
  'pt-PT',
  'ro',
  'ru',
  'sk',
  'sv',
  'th',
  'tr',
  'uk',
  'vi',
  'zh-CN',
  'zh-TW',
] as const;
export type Locale = (typeof LOCALES)[number];
export type HomeStrings = typeof en;
export type HomeStringKey = keyof HomeStrings;

function matchLocale(requested: string): Locale | null {
  const normalized = requested
    .trim()
    .replaceAll('_', '-')
    .toLowerCase()
    .split(/-[a-z0-9]-/)[0];
  const exact = LOCALES.find((code) => code.toLowerCase() === normalized);
  if (exact) return exact;
  const base = normalized.split('-')[0];
  if (/^zh-(hant|tw|hk|mo)\b/.test(normalized)) return 'zh-TW';
  if (normalized.startsWith('zh-hans')) return 'zh-CN';
  const fallback: Record<string, Locale> = {
    es: 'es-ES',
    fr: 'fr-FR',
    pt: 'pt-BR',
    zh: 'zh-CN',
    nb: 'no',
    nn: 'no',
    iw: 'he',
    in: 'id',
  };
  return Object.hasOwn(fallback, base)
    ? fallback[base]
    : (LOCALES.find((code) => code.toLowerCase() === base) ?? null);
}

type LocaleData = { locale: Locale; t: HomeStrings; pageCopy: PageCopy };
export type AnalyzerView = '/' | '/studio/';
type LocaleValue = LocaleData & {
  setLocale: (code: Locale) => void;
  href: (path: string) => string;
  currentPath: string;
  openView: (path: AnalyzerView) => void;
};
const LocaleContext = createContext<LocaleValue | null>(null);
const STORAGE_KEY = 'tunebpmkey-language';

function pageFaq(copy: PageCopy, key: string) {
  const entries: { question: string; answer: string }[] = [];
  for (let i = 0; ; i++) {
    const prefix = key + '.faq.' + i;
    const question = copy[prefix + '.question'];
    const answer = copy[prefix + '.answer'];
    if (!question || !answer) return entries;
    entries.push({ question, answer });
  }
}

export function HomeLocaleProvider({
  children,
  initialLocale,
  currentPath: initialPath,
  initialStrings,
  initialPageCopy,
}: {
  children: ReactNode;
  initialLocale: Locale;
  currentPath: string;
  initialStrings: HomeStrings;
  initialPageCopy?: PageCopy;
}) {
  const [data, setData] = useState<LocaleData>({
    locale: initialLocale,
    t: initialStrings,
    pageCopy: initialPageCopy ?? {},
  });
  // The two analyzer layouts share an in-memory track list. Keep the component
  // mounted across these routes without persisting File objects or audio.
  const [currentPath, setCurrentPath] = useState(initialPath);
  const view = useRef(initialPath);
  const sequence = useRef(0);
  const metadataKey = useRef(initialLocale + initialPath);
  const openView = useCallback(
    (path: AnalyzerView) => {
      const url = localeHref(data.locale, path);
      if (view.current !== '/' && view.current !== '/studio/') {
        location.assign(url);
        return;
      }
      if (view.current !== path) {
        const hash = path === '/studio/' && /^#(mix|saved)=/.test(location.hash) ? location.hash : '';
        history.pushState(null, '', url + location.search + hash);
        view.current = path;
        setCurrentPath(path);
      }
      window.scrollTo({ top: 0, behavior: 'instant' });
      requestAnimationFrame(() => document.getElementById('main')?.focus({ preventScroll: true }));
    },
    [data.locale],
  );
  const select = useCallback(
    async (code: Locale, explicit: boolean) => {
      const request = ++sequence.current;
      try {
        // Do not ship every dictionary with every visit. Apply the nav and any
        // translated form together, preserving the current component tree.
        const [t, pageCopy] = await Promise.all([
          code === initialLocale
            ? initialStrings
            : import(`../locales/${code}.json`).then((m) => m.default as HomeStrings),
          code === initialLocale
            ? initialPageCopy
            : initialPageCopy
              ? import('./page-dictionaries').then((m) => m.loadPageCopy[code]())
              : undefined,
        ]);
        if (request !== sequence.current) return;
        setData({ locale: code, t, pageCopy: pageCopy ?? {} });
        if (explicit) {
          try {
            localStorage.setItem(STORAGE_KEY, code);
          } catch {
            /* the URL still carries the selection */
          }
        }
        // Inferred and explicit choices both get a reloadable, shareable path.
        // Keep private mix data in the fragment and leave the player mounted.
        const path = localeHref(code, view.current);
        if (location.pathname !== path)
          history.replaceState(null, '', path + location.search + location.hash);
      } catch {
        // A failed chunk request must never reload the page or discard a mix.
        if (request === sequence.current) setData((previous) => ({ ...previous }));
      }
    },
    [initialLocale, initialPageCopy, initialStrings],
  );

  useEffect(() => {
    if (initialPath !== '/' && initialPath !== '/studio/') return;
    function restore() {
      const path = location.pathname.endsWith('/studio/') ? '/studio/' : '/';
      const language = LOCALES.find((code) => localeHref(code, path) === location.pathname);
      if (!language) return;
      view.current = path;
      setCurrentPath(path);
      if (language !== data.locale) void select(language, false);
      else sequence.current++;
    }
    window.addEventListener('popstate', restore);
    return () => window.removeEventListener('popstate', restore);
  }, [initialPath, data.locale, select]);

  useEffect(() => {
    // An explicitly localized link wins over any previous browser preference.
    const cancelPending = () => {
      sequence.current++;
    };
    if (initialLocale !== 'en') return cancelPending;
    let preferred: Locale | null = null;
    try {
      preferred = matchLocale(localStorage.getItem(STORAGE_KEY) ?? '');
    } catch {
      /* private browsing */
    }
    if (!preferred) {
      for (const code of navigator.languages ?? [navigator.language]) {
        preferred = matchLocale(code);
        if (preferred) break;
      }
    }
    if (preferred && preferred !== initialLocale) void select(preferred, false);
    return cancelPending;
  }, [initialLocale, select]);

  // On an inferred language change the router may finish mounting the
  // original static title *after* the translated controls are in place.
  // Keep the one existing title aligned while this document serves an
  // alternate language. The static page still owns its initial metadata.
  useEffect(() => {
    if (data.locale === initialLocale && currentPath === initialPath) return;
    const key = currentPath.replaceAll('/', '') || 'home';
    const title = toolContent(key, data.t)?.title ?? data.pageCopy[key + '.title'];
    if (!title) return;
    function syncTitle() {
      if (title && document.title !== title) document.title = title;
    }
    const observer = new MutationObserver(syncTitle);
    observer.observe(document.head, { childList: true, subtree: true, characterData: true });
    syncTitle();
    return () => observer.disconnect();
  }, [currentPath, data, initialLocale, initialPath]);

  useEffect(() => {
    const { locale, t, pageCopy } = data;
    if (metadataKey.current === locale + currentPath) return;
    metadataKey.current = locale + currentPath;
    document.documentElement.lang = locale;
    document.documentElement.dir = direction(locale);
    const key = currentPath.replaceAll('/', '') || 'home';
    const tool = toolContent(key, t);
    const title = tool?.title ?? pageCopy[key + '.title'];
    const description = (tool?.description ?? pageCopy[key + '.description'])?.slice(0, 300);
    const h1 = tool?.h1 ?? pageCopy[key + '.h1'];
    if (title) {
      document.title = title;
      document
        .querySelectorAll(
          'meta[property="og:title"],meta[name="twitter:title"],meta[property="og:image:alt"],meta[name="twitter:image:alt"]',
        )
        .forEach((tag) => tag.setAttribute('content', title));
    }
    if (description) {
      document
        .querySelectorAll(
          'meta[name=description],meta[property="og:description"],meta[name="twitter:description"]',
        )
        .forEach((tag) => tag.setAttribute('content', description));
    }
    // hreflang includes the active page and stays identical across the
    // cluster. Open Graph lists only the *other* languages as alternates.
    const active = document.querySelector<HTMLMetaElement>('meta[property="og:locale"]');
    const target = ogLocaleFor(locale);
    if (active && active.content !== target) {
      const alternates = document.querySelectorAll<HTMLMetaElement>('meta[property="og:locale:alternate"]');
      const alternate = Array.from(alternates).find((tag) => tag.content === target);
      if (alternate) alternate.content = active.content;
      active.content = target;
    }
    const canonical = document.querySelector<HTMLLinkElement>('link[rel=canonical]');
    if (canonical) {
      canonical.href = new URL(localeHref(locale, currentPath), canonical.href).href;
      document.querySelectorAll<HTMLLinkElement>('link[rel=alternate][hreflang]').forEach((link) => {
        const code = link.hreflang === 'x-default' ? 'en' : (link.hreflang as Locale);
        link.href = new URL(localeHref(code, currentPath), canonical.href).href;
      });
      document.querySelector('meta[property="og:url"]')?.setAttribute('content', canonical.href);
      const image = new URL(socialImage(key, locale), canonical.href).href;
      document
        .querySelectorAll('meta[property="og:image"],meta[name="twitter:image"]')
        .forEach((tag) => tag.setAttribute('content', image));
      const script = document.querySelector<HTMLScriptElement>('script[type="application/ld+json"]');
      if (script?.textContent && h1 && description) {
        script.textContent = localizedGraphText(JSON.parse(script.textContent), {
          language: locale,
          canonical: canonical.href,
          localizedHome: new URL(localeHref(locale, '/'), canonical.href).href,
          homeTitle: t.heroTitle,
          h1,
          description,
          faq: tool?.faq ?? pageFaq(pageCopy, key),
        });
      }
    }
  }, [currentPath, data]);

  const value = useMemo<LocaleValue>(
    () => ({
      ...data,
      currentPath,
      openView,
      href: (path) => localeHref(data.locale, path),
      setLocale: (code) => {
        void select(code, true);
      },
    }),
    [data, select, currentPath, openView],
  );
  return <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>;
}

export function useHomeLocale() {
  const value = useContext(LocaleContext);
  if (!value) throw new Error('Missing HomeLocaleProvider');
  return value;
}

// Stable native names avoid server/browser ICU-version hydration mismatches.
const names: Record<Locale, string> = {
  en: 'English',
  ar: 'العربية',
  ca: 'Català',
  cs: 'Čeština',
  da: 'Dansk',
  de: 'Deutsch',
  el: 'Ελληνικά',
  'es-ES': 'Español (España)',
  'es-MX': 'Español (México)',
  fi: 'Suomi',
  'fr-FR': 'Français (France)',
  'fr-CA': 'Français (Canada)',
  he: 'עברית',
  hi: 'हिन्दी',
  hr: 'Hrvatski',
  hu: 'Magyar',
  id: 'Bahasa Indonesia',
  it: 'Italiano',
  ja: '日本語',
  ko: '한국어',
  ms: 'Bahasa Melayu',
  nl: 'Nederlands',
  no: 'Norsk',
  pl: 'Polski',
  'pt-BR': 'Português (Brasil)',
  'pt-PT': 'Português (Portugal)',
  ro: 'Română',
  ru: 'Русский',
  sk: 'Slovenčina',
  sv: 'Svenska',
  th: 'ไทย',
  tr: 'Türkçe',
  uk: 'Українська',
  vi: 'Tiếng Việt',
  'zh-CN': '简体中文',
  'zh-TW': '繁體中文',
};

export function languageName(code: Locale) {
  return names[code];
}

export function interpolate(template: string, values: Record<string, string | number>) {
  return template.replace(/\{(\w+)\}/g, (match, key: string) =>
    key in values ? String(values[key]) : match,
  );
}
