'use client';

import { useMemo } from 'react';
import { useHomeLocale } from '../../lib/home-i18n';
import { translatedPage } from '../../lib/localized-content';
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

export default function LocalizedPage({ route, content }: NativeRouteProps) {
  const { pageCopy } = useHomeLocale();
  const page = route.contentKey as keyof typeof pages;
  const Page = pages[page];
  const translated = useMemo(() => translatedPage(page, content, pageCopy), [content, page, pageCopy]);
  return <PageCopyProvider copy={pageCopy}><Page route={route} content={translated} /></PageCopyProvider>;
}
