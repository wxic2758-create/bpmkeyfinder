'use client';

import {
  createContext,
  useContext,
  useState,
  useEffect,
  useRef,
  useId,
  type ReactNode,
  type MouseEvent,
} from 'react';
import {
  AudioLines,
  Bookmark,
  ChartPie,
  Globe2,
  Disc3,
  MousePointerClick,
  X,
  Trash2,
  ArrowRight,
  Menu,
} from 'lucide-react';
import { LOCALES, languageName, useHomeLocale, type HomeStrings, type Locale } from '../../lib/home-i18n';
import { type Print, keyName, num, parsePrint, sleeves, token, trackEvent, wheel } from '../../lib/music';
import Tools from './Tools';

type Link = { label: string; href: string };
type Group = { title: string; links: Link[] };
const KEY = 'tunebpmkey-prints-v1';
type Library = {
  saved: string[];
  toggle: (p: Print) => void;
  reference: Print | null;
  setReference: (p: Print | null) => void;
  invited: boolean;
  unavailable: boolean;
  visit: (e: MouseEvent<HTMLAnchorElement>, path: string) => void;
};
const LibraryContext = createContext<Library | null>(null);
export function useLibrary() {
  return useContext(LibraryContext)!;
}
export function Dialog({
  title,
  children,
  onClose,
}: {
  title: string;
  children: ReactNode;
  onClose: () => void;
}) {
  const id = useId(),
    ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    el.querySelector<HTMLButtonElement>('.tap')?.focus({ preventScroll: true });
    return () => el.close();
  }, []);
  return (
    <dialog
      data-clarity-mask="true"
      className="sheet"
      ref={ref}
      aria-labelledby={id}
      onCancel={onClose}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
    >
      <div className="sheet-pad">
        <div className="bar">
          <h2 id={id}>{title}</h2>
          <button className="icon" aria-label={useHomeLocale().t.close} onClick={onClose}>
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
function localizedLabel(link: Link, t: HomeStrings): string {
  const labels: Record<string, string> = {
    '/': t.navTool,
    '/studio/': t.studioTitle,
    '/pricing/': t.navPricing,
    '/about/': t.navAbout,
    '/contact/': t.navContact,
    '/privacy/': t.navPrivacy,
    '/terms/': t.navTerms,
    '/cookies/': t.navCookies,
    '/refund/': t.navRefunds,
    '/tap-tempo/': t.tapTitle,
    '/camelot-wheel/': t.wheelTitle,
  };
  return labels[link.href] ?? link.label;
}
export function Brand() {
  const { t, href } = useHomeLocale();
  const { visit } = useLibrary();
  return (
    <a
      className="wordmark"
      href={href('/')}
      aria-label={t.brandHome}
      dir="ltr"
      onClick={(e) => visit(e, '/')}
    >
      <img width={36} height={32} src="/favicon.svg" alt="" />
      TuneBPMKey
    </a>
  );
}
export default function SiteShell({
  children,
  isHome,
  footerGroups,
  footerNote,
}: {
  children: ReactNode;
  isHome: boolean;
  currentPath: string;
  brand: string;
  navLinks: Link[];
  footerGroups: Group[];
  footerNote?: string;
}) {
  const { locale, setLocale, t, href, currentPath, openView } = useHomeLocale();
  const [modal, setModal] = useState<'tap' | 'wheel' | 'saved' | 'menu' | null>(null);
  const [saved, setSaved] = useState<string[]>([]);
  const [unavailable, storageError] = useState(false);
  const [target, setTarget] = useState<Print | null>(null);
  const [invited, invite] = useState(false);
  const lastFragment = useRef<string | null>(null);
  useEffect(() => {
    function load() {
      try {
        const data: unknown = JSON.parse(localStorage.getItem(KEY) || '[]');
        if (Array.isArray(data))
          setSaved([...new Set(data.filter((v) => typeof v === 'string' && parsePrint(v)))]);
      } catch {
        storageError(true);
      }
    }
    function readHash() {
      if (!isHome || lastFragment.current === location.hash) return;
      lastFragment.current = location.hash;
      const [, kind, code] = /^#(mix|saved)=(.*)$/.exec(location.hash) || [];
      const next = parsePrint(code);
      setTarget(next);
      invite(!!next && kind === 'mix');
      if (next) trackEvent(kind === 'mix' ? 'invite_open' : 'saved_open', { pair: !!next.previous });
    }
    load();
    readHash();
    // Entries created with pushState can restore a new fragment without
    // firing hashchange. Listen for both events and deduplicate the visit.
    window.addEventListener('popstate', readHash);
    window.addEventListener('hashchange', readHash);
    window.addEventListener('storage', load);
    return () => {
      window.removeEventListener('popstate', readHash);
      window.removeEventListener('hashchange', readHash);
      window.removeEventListener('storage', load);
    };
  }, [isHome]);
  function setReference(p: Print | null) {
    const hash = p ? '#saved=' + token(p) : '';
    if (hash !== location.hash) history.replaceState(null, '', location.pathname + location.search + hash);
    lastFragment.current = hash;
    setTarget(p);
    invite(false);
  }
  function toggle(p: Print) {
    const key = token(p),
      next = saved.includes(key) ? saved.filter((k) => k !== key) : [key, ...saved];
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
      setSaved(next);
      storageError(false);
      trackEvent(next.includes(key) ? 'card_save' : 'card_remove');
    } catch {
      storageError(true);
    }
  }
  const links = [
    { path: '/', label: t.navTool, icon: AudioLines, mode: null },
    { path: '/studio/', label: t.studioTitle, icon: Disc3, mode: null },
    { path: '/tap-tempo/', label: t.tapTitle, icon: MousePointerClick, mode: 'tap' },
    { path: '/camelot-wheel/', label: t.wheelTitle, icon: ChartPie, mode: 'wheel' },
  ] as const;
  function visit(e: MouseEvent<HTMLAnchorElement>, path: string) {
    if (!isHome || e.button !== 0 || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
    const link = links.find((link) => link.path === path);
    if (!link) return;
    e.preventDefault();
    setModal(link.mode);
    if (link.mode) return;
    if (link.path === '/') {
      if (currentPath === '/') setReference(null);
      else {
        setTarget(null);
        invite(false);
        lastFragment.current = '';
      }
    }
    if (link.path === '/studio/' && currentPath !== '/studio/')
      trackEvent('studio_open', { source: 'navigation' });
    openView(link.path);
  }
  const navigation = (menu = false) => (
    <nav className="studio-nav" aria-label={t.primaryNav}>
      {links
        .filter((link) => !menu || link.mode)
        .map(({ path, label, icon: Icon }) => (
          <a
            key={path}
            href={href(path)}
            aria-current={path === currentPath ? 'page' : undefined}
            onClick={(e) => visit(e, path)}
          >
            <Icon size={18} />
            {label}
          </a>
        ))}
    </nav>
  );
  return (
    <LibraryContext.Provider
      value={{ saved, toggle, reference: target, setReference, invited, unavailable, visit }}
    >
      <a
        className="skip-link"
        href="#main"
        onClick={(e) => {
          const el = document.getElementById('main');
          if (!isHome || !el) return;
          e.preventDefault();
          el.focus();
          el.scrollIntoView();
        }}
      >
        {t.skipLink}
      </a>
      <header className="masthead">
        <div className="rim">
          <Brand />
          {navigation()}
          <div className="utilities">
            <button className="library-btn" aria-label={t.saved} onClick={() => setModal('saved')}>
              <Bookmark fill={saved.length ? 'currentColor' : 'none'} />
              <span>{t.saved}</span>
            </button>
            <label className="language-control">
              <Globe2 />
              <select
                aria-label={t.languageLabel}
                value={locale}
                onChange={(e) => setLocale(e.target.value as Locale)}
              >
                {LOCALES.map((code) => (
                  <option key={code} value={code}>
                    {languageName(code)}
                  </option>
                ))}
              </select>
            </label>
            <button className="menu-btn icon" aria-label={t.primaryNav} onClick={() => setModal('menu')}>
              <Menu />
            </button>
          </div>
        </div>
      </header>
      {children}
      <footer className="support-footer">
        <div className="footer-grid">
          <div>
            <Brand />
            {footerNote ? <p className="footer-note">{t.footerNote}</p> : null}
          </div>
          {footerGroups.map((group, i) => (
            <div key={group.title} className="footer-group">
              <p className="footer-heading">
                {i === 2 ? t.footerPolicies : i === 0 ? t.navTool : t.footerSite}
              </p>
              <ul className="footer-links">
                {[
                  ...group.links,
                  ...(i === 0 ? links.slice(1).map((l) => ({ href: l.path, label: l.label })) : []),
                ].map((link) => (
                  <li key={link.href}>
                    <a href={href(link.href)} onClick={(e) => visit(e, link.href)}>
                      {localizedLabel(link, t)}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </footer>
      {modal && (
        <Dialog
          key={modal}
          title={
            modal === 'menu'
              ? t.primaryNav
              : modal === 'saved'
                ? t.saved
                : modal === 'tap'
                  ? t.tapTitle
                  : t.wheelTitle
          }
          onClose={() => setModal(null)}
        >
          {modal === 'menu' ? (
            navigation(true)
          ) : modal === 'saved' ? (
            <>
              <p className="muted">{t.saveHint}</p>
              {unavailable && <p role="alert">{t.saveFail}</p>}
              {saved.map((k) => {
                const p = parsePrint(k)!;
                return (
                  <div className="bar shelf" key={k}>
                    <img src={'/records/' + sleeves[p.art] + '.webp'} alt="" width="48" height="48" />
                    <div>
                      {p.previous && <small>{t.duet}</small>}
                      <bdi dir="ltr">
                        {p.previous && (
                          <>
                            {num(locale, p.previous.bpm)} · {p.previous.code} →{' '}
                          </>
                        )}
                        {num(locale, p.bpm)} BPM · {p.code}
                      </bdi>
                      <small>{keyName(wheel.find((n) => n.code === p.code)!.key, t)}</small>
                    </div>
                    <button
                      onClick={() => {
                        if (!isHome) {
                          location.assign(href('/studio/') + '#saved=' + k);
                          return;
                        }
                        setModal(null);
                        openView('/studio/');
                        setReference(p);
                        trackEvent('saved_open');
                      }}
                    >
                      {t.compare}
                      <ArrowRight />
                    </button>
                    <button className="icon" aria-label={t.remove} onClick={() => toggle(p)}>
                      <Trash2 />
                    </button>
                  </div>
                );
              })}
              {!saved.length && (
                <a className="cta-link" href={href('/')} onClick={(e) => visit(e, '/')}>
                  {t.navTool}
                  <ArrowRight />
                </a>
              )}
            </>
          ) : (
            <Tools mode={modal} embedded />
          )}
        </Dialog>
      )}
    </LibraryContext.Provider>
  );
}
