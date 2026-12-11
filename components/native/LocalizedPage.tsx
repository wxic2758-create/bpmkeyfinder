'use client';

import { useEffect, useMemo, useState } from 'react';
import type { PageContent } from '../../lib/content';
import { useHomeLocale } from '../../lib/home-i18n';
import { defaultPageCopy, loadPageCopy, type PageCopy } from '../../lib/page-dictionaries';
import { PageCopyProvider } from '../../lib/page-i18n';
import type { NativeRouteProps } from './registry';
import Pricing from './Pricing';
import About from './About';
import Contact from './Contact';
import Privacy from './Privacy';
import Cookies from './Cookies';
import Terms from './Terms';
import Refund from './Refund';

const pages = { pricing: Pricing, about: About, contact: Contact, privacy: Privacy, cookies: Cookies, terms: Terms, refund: Refund };

export default function LocalizedPage(props: NativeRouteProps) {
  const { locale } = useHomeLocale();
  const routeName = props.route.path.replaceAll('/', '') as keyof typeof pages;
  const page = pages[routeName] ?? About;
  const [loaded, setLoaded] = useState<{ locale: string; copy: PageCopy }>({ locale: 'en', copy: defaultPageCopy });
  useEffect(() => {
    let current = true;
    void loadPageCopy[locale]().then((copy) => { if (current) setLoaded({ locale, copy }); });
    return () => { current = false; };
  }, [locale]);
  const copy = loaded.locale === locale ? loaded.copy : defaultPageCopy;
  const content = useMemo(() => {
    if (locale === 'en') return props.content;
    const clone = structuredClone(props.content) as PageContent;
    for (const [key, value] of Object.entries(copy)) {
      if (!key.startsWith(`${routeName}.`)) continue;
      const parts = key.slice(routeName.length + 1).split('.');
      let target: unknown = clone;
      for (const part of parts.slice(0, -1)) target = (target as Record<string, unknown>)[part];
      (target as Record<string, unknown>)[parts.at(-1)!] = value;
    }
    return clone;
  }, [props.content, routeName, locale, copy]);

  useEffect(() => {
    if (loaded.locale !== locale) return;
    const title = locale === 'en' ? props.content.title : copy[`${routeName}.title`];
    const description = locale === 'en' ? props.content.description : copy[`${routeName}.description`];
    if (title) document.title = title;
    if (description) document.querySelector('meta[name="description"]')?.setAttribute('content', description);
  }, [routeName, locale, loaded.locale, copy, props.content]);

  const Page = page;
  return <PageCopyProvider copy={copy}><Page {...props} content={content} /></PageCopyProvider>;
}
