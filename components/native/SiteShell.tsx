'use client';

import type { ReactNode } from 'react';
import { HomeLocaleProvider, LOCALES, languageName, useHomeLocale, type HomeStrings, type Locale } from '../../lib/home-i18n';

type Link = { label: string; href: string };
type Group = { title: string; links: Link[] };

function localizedLabel(link: Link, t: HomeStrings): string {
  const labels: Record<string, string> = {
    '/': t.navTool,
    '/pricing/': t.navPricing,
    '/about/': t.navAbout,
    '/contact/': t.navContact,
    '/privacy/': t.navPrivacy,
    '/terms/': t.navTerms,
    '/cookies/': t.navCookies,
    '/refund/': t.navRefunds,
  };
  return labels[link.href] ?? link.label;
}

function Interior({ children, isHome, currentPath, brand, navLinks, footerGroups, footerNote }: {
  children: ReactNode; isHome: boolean; currentPath: string; brand: string;
  navLinks: Link[]; footerGroups: Group[]; footerNote?: string;
}) {
  const { locale, setLocale, t } = useHomeLocale();
  return <>
    <a className="skip-link" href="#main">{t.skipLink}</a>
    <header className="site-header" id={isHome ? "mix-note" : undefined}>
      <a className="site-brand" href="/" aria-label={t.brandHome}><span className="mark" aria-hidden="true"/>{brand}</a>
      <div className="site-header-right">
        <nav className="site-nav" aria-label={t.primaryNav}>
          {navLinks.map((item) => <a key={item.href} href={isHome && item.href === "/" ? "#tool" : item.href} aria-current={item.href === currentPath ? 'page' : undefined}>{localizedLabel(item, t)}</a>)}
        </nav>
        <label className="language-control">
          <span>{t.languageLabel}</span>
          <select aria-label={t.languageLabel} value={locale} onChange={(event) => setLocale(event.target.value as Locale)}>
            {LOCALES.map((code) => <option key={code} value={code}>{languageName(code)}</option>)}
          </select>
        </label>
      </div>
    </header>
    {children}
    <footer className="support-footer">
      <div className="footer-grid">
        {footerGroups.map((group) => <div key={group.title} className="footer-group">
          <p className="footer-heading">{group.title === 'Policies' ? t.footerPolicies : group.title === 'Analyzer' ? t.navTool : t.footerSite}</p>
          <ul className="footer-links">{group.links.map((link) => <li key={link.href}><a href={link.href}>{localizedLabel(link, t)}</a></li>)}</ul>
        </div>)}
      </div>
      {footerNote ? <p className="footer-note">{t.footerNote}</p> : null}
    </footer>
  </>;
}

export default function SiteShell(props: {
  children: ReactNode; isHome: boolean; currentPath: string; brand: string;
  navLinks: Link[]; footerGroups: Group[]; footerNote?: string;
}) {
  return <HomeLocaleProvider active={true}><Interior {...props} /></HomeLocaleProvider>;
}
