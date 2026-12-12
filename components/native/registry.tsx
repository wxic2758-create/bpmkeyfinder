import dynamic from 'next/dynamic';
import type { Route, SiteConfig } from '../../lib/site-config';
import { splitLocalePath } from '../../lib/site-config';
import type { PageContent } from '../../lib/content';
import { HomeLocaleProvider, type Locale } from '../../lib/home-i18n';
import { dictionaries } from '../../lib/home-dictionaries';
import { loadPageCopy } from '../../lib/page-dictionaries';
import SiteShell from './SiteShell';
import Home from './Home';
import Tools from './Tools';

export type NativeRouteProps = { route: Route; content: PageContent };
const LocalizedPage = dynamic(() => import('./LocalizedPage'));

// This server component passes only the current language and page to the
// browser. The full site manifest and remaining dictionaries stay off the wire.
async function SitePage({ route, content, config }: NativeRouteProps & { config: SiteConfig }) {
  const { locale, basePath } = splitLocalePath(route.path);
  const currentPath = basePath === '/' ? '/' : basePath + '/';
  const initialLocale = (locale?.code ?? config.language) as Locale;
  const isHome = currentPath === '/' || currentPath === '/studio/';
  const mode = currentPath === '/tap-tempo/' ? 'tap' : currentPath === '/camelot-wheel/' ? 'wheel' : null;
  const copy = isHome || mode ? undefined : await loadPageCopy[initialLocale]();
  const initialPageCopy =
    copy &&
    Object.fromEntries(Object.entries(copy).filter(([key]) => key.startsWith(route.contentKey + '.')));

  return (
    <HomeLocaleProvider
      initialLocale={initialLocale}
      currentPath={currentPath}
      initialStrings={{ ...dictionaries.en, ...dictionaries[initialLocale] }}
      initialPageCopy={initialPageCopy}
    >
      <SiteShell
        isHome={isHome}
        currentPath={currentPath}
        brand={config.brandName}
        navLinks={config.nav}
        footerGroups={config.footerGroups ?? []}
        footerNote={config.footerNote ?? undefined}
      >
        {isHome ? <Home /> : mode ? <Tools mode={mode} /> : <LocalizedPage route={route} content={content} />}
      </SiteShell>
    </HomeLocaleProvider>
  );
}

export const nativeRoutes = Object.fromEntries(
  [
    '/',
    '/studio/',
    '/tap-tempo/',
    '/camelot-wheel/',
    '/privacy/',
    '/refund/',
    '/terms/',
    '/cookies/',
    '/pricing/',
    '/contact/',
    '/about/',
  ].map((path) => [path, SitePage]),
);
