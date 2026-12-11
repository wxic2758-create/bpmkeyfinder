import type { Route, SiteConfig } from "../../lib/site-config";
import { normalizeRoutePath } from "../../lib/site-config";
import type { PageContent } from "../../lib/content";
import dynamic from 'next/dynamic';

export type NativeRouteProps = {
  route: Route;
  content: PageContent;
  config: SiteConfig;
};

import SiteShell from "./SiteShell";
import Home from "./Home";

const LocalizedPage = dynamic(() => import('./LocalizedPage'));

function withSiteShell() {
  return function SitePage(props: NativeRouteProps) {
    const currentPath = normalizeRoutePath(props.route.path);
    const navLinks = props.config.nav?.length
      ? props.config.nav
      : [
          { label: "Analyzer", href: "/" },
          { label: "Pricing", href: "/pricing/" },
        ];
    const footerGroups = props.config.footerGroups?.length
      ? props.config.footerGroups
      : [
          {
            title: "Site",
            links: [
              { label: "Analyzer", href: "/" },
              { label: "Pricing", href: "/pricing/" },
              { label: "About", href: "/about/" },
              { label: "Contact", href: "/contact/" },
            ],
          },
        ];

    return <SiteShell
      isHome={currentPath === '/'}
      currentPath={currentPath}
      brand={props.config.brandName || 'TuneBPMKey'}
      navLinks={navLinks}
      footerGroups={footerGroups}
      footerNote={props.config.footerNote ?? undefined}
    >{currentPath === '/' ? <Home /> : <LocalizedPage {...props} />}</SiteShell>;
  };
}

export const nativeRoutes = Object.fromEntries(
  ["/privacy/", "/refund/", "/terms/", "/cookies/", "/pricing/", "/contact/", "/about/", "/"].map((path) => [path, withSiteShell()]),
);
