'use client';

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import en from '../locales/en.json';
import { dictionaries } from './home-dictionaries';

export const LOCALES = ['en', 'ar', 'ca', 'cs', 'da', 'de', 'el', 'es-ES', 'es-MX', 'fi', 'fr-FR', 'fr-CA', 'he', 'hi', 'hr', 'hu', 'id', 'it', 'ja', 'ko', 'ms', 'nl', 'no', 'pl', 'pt-BR', 'pt-PT', 'ro', 'ru', 'sk', 'sv', 'th', 'tr', 'uk', 'vi', 'zh-CN', 'zh-TW'] as const;
export type Locale = typeof LOCALES[number];
export type HomeStrings = typeof en;
export type HomeStringKey = keyof HomeStrings;

function matchLocale(requested: string): Locale | null {
  const normalized = requested.replace('_', '-').toLowerCase();
  const exact = LOCALES.find((code) => code.toLowerCase() === normalized);
  if (exact) return exact;
  const base = normalized.split('-')[0];
  if (normalized.startsWith('zh-hant') || normalized.startsWith('zh-tw') || normalized.startsWith('zh-hk')) return 'zh-TW';
  if (normalized.startsWith('zh-hans')) return 'zh-CN';
  const fallback: Record<string, Locale> = { es: 'es-ES', fr: 'fr-FR', pt: 'pt-BR', zh: 'zh-CN', nb: 'no', nn: 'no', iw: 'he', in: 'id' };
  return fallback[base] ?? LOCALES.find((code) => code.toLowerCase() === base) ?? null;
}

type LocaleValue = { locale: Locale; t: HomeStrings; setLocale: (code: Locale) => void };
const LocaleContext = createContext<LocaleValue>({ locale: 'en', t: en, setLocale: () => {} });

export function HomeLocaleProvider({ children, active }: { children: ReactNode; active: boolean }) {
  const [locale, setLocale] = useState<Locale>('en');

  useEffect(() => {
    if (!active) return;
    let preferred: Locale | null = null;
    try { preferred = matchLocale(window.localStorage.getItem('tunebpmkey-language') ?? ''); } catch { /* storage may be unavailable */ }
    if (!preferred) {
      for (const code of navigator.languages ?? [navigator.language]) {
        preferred = matchLocale(code);
        if (preferred) break;
      }
    }
    if (preferred && dictionaries[preferred]) setLocale(preferred);
  }, [active]);

  useEffect(() => {
    if (!active) return;
    document.documentElement.lang = locale;
    document.documentElement.dir = locale === 'ar' || locale === 'he' ? 'rtl' : 'ltr';
  }, [active, locale]);

  const value = useMemo<LocaleValue>(() => ({
    locale,
    t: dictionaries[locale] ?? en,
    setLocale: (code) => {
      setLocale(code);
      try { window.localStorage.setItem('tunebpmkey-language', code); } catch { /* keep the live preference */ }
    },
  }), [locale]);
  return <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>;
}

export function useHomeLocale() { return useContext(LocaleContext); }

export function languageName(code: Locale): string {
  try { return new Intl.DisplayNames([code], { type: 'language' }).of(code) ?? code; }
  catch { return code; }
}

export function interpolate(template: string, values: Record<string, string | number>) {
  return template.replace(/\{(\w+)\}/g, (match, key: string) => key in values ? String(values[key]) : match);
}
