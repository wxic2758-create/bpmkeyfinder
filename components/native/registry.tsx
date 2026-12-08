import type { ComponentType } from "react";
import type { Route, SiteConfig } from "../../lib/site-config";
import { normalizeRoutePath } from "../../lib/site-config";
import type { PageContent } from "../../lib/content";

export type NativeRouteProps = {
  route: Route;
  content: PageContent;
  config: SiteConfig;
};

import Privacy from "./Privacy";
import Refund from "./Refund";
import Terms from "./Terms";
import Cookies from "./Cookies";
import Pricing from "./Pricing";
import Contact from "./Contact";
import About from "./About";
import Home from "./Home";

const pages: Record<string, ComponentType<NativeRouteProps>> = {
  "/privacy/": Privacy,
  "/refund/": Refund,
  "/terms/": Terms,
  "/cookies/": Cookies,
  "/pricing/": Pricing,
  "/contact/": Contact,
  "/about/": About,
  "/": Home,
};

function withSiteShell(Page: ComponentType<NativeRouteProps>) {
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

    return (
      <>
        <a className="skip-link" href="#main">
          Skip to main content
        </a>
        <header className="site-header">
          <a className="site-brand" href="/">
            {props.config.brandName || "Bpmkeyfinder"}
          </a>
          <nav className="site-nav" aria-label="Primary">
            {navLinks.map((item) => {
              const isCurrent = normalizeRoutePath(item.href) === currentPath;
              return (
                <a
                  key={item.href}
                  href={item.href}
                  aria-current={isCurrent ? "page" : undefined}
                >
                  {item.label}
                </a>
              );
            })}
          </nav>
        </header>
        <Page {...props} />
        <footer className="support-footer">
          <div className="footer-grid">
            {footerGroups.map((group) => (
              <div key={group.title} className="footer-group">
                <p className="footer-heading">{group.title}</p>
                <ul className="footer-links">
                  {group.links.map((link) => (
                    <li key={link.href}>
                      <a href={link.href}>{link.label}</a>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          {props.config.footerNote ? (
            <p className="footer-note">{props.config.footerNote}</p>
          ) : null}
        </footer>
      </>
    );
  };
}

export const nativeRoutes = Object.fromEntries(
  Object.entries(pages).map(([path, Page]) => [path, withSiteShell(Page)]),
);
