// Build-time content loader — the SERVER-ONLY half of the content data plane.
//
// `next build` with output: "export" renders every page in Node, so reading
// the frozen copy documents off disk is legal here and only here. It lives in
// its own module so ./content can stay client-safe: a "use client" component
// that imports a type or `resolveHref` from ./content must not drag "fs" into
// the browser bundle with it.
//
// Import this module from Server Components only (app/**/page.tsx,
// app/llms.txt/route.ts). Authored route components never call it — the page
// they render inside receives the parsed `content` as a prop.
import { promises as fs } from "fs";
import path from "path";
import type { Route } from "./site-config";
import { absoluteSiteUrl, normalizeRoutePath, splitLocalePath, siteConfig } from "./site-config";
import { dictionaries } from "./home-dictionaries";
import { toolContent, translatedPage } from "./localized-content";
import { loadPageCopy } from "./page-dictionaries";
import type { Locale } from "./home-i18n";
import { contentFromRoute, sanitizePageContent, type PageContent } from "./content";

export async function loadPageContent(key: string, route?: Route): Promise<PageContent> {
  const { locale } = splitLocalePath(route?.path ?? "/");
  const language = (locale?.code ?? siteConfig.language) as Locale;
  const tool = toolContent(key, { ...dictionaries.en, ...dictionaries[language] });
  if (tool) {
    const url = absoluteSiteUrl(route?.canonical ?? "/");
    tool.schema = {
      "@context": "https://schema.org",
      "@type": "SoftwareApplication",
      "@id": url + "#app",
      url,
      name: key === "home" ? siteConfig.brandName : tool.h1,
      description: tool.description,
      inLanguage: language,
      applicationCategory: "MultimediaApplication",
      operatingSystem: "Web browser",
      isAccessibleForFree: true,
      offers: { "@type": "Offer", price: 0, priceCurrency: "USD" },
      publisher: { "@id": absoluteSiteUrl("/") + "#organization", "@type": "Organization", name: siteConfig.brandName },
    };
    return tool;
  }
  const copy = await loadPageCopy[language]();
  const candidates = [key, normalizeRoutePath(route?.path ?? "/").slice(1) || "home"];
  for (const candidate of candidates) {
    if (!candidate) continue;
    try {
      const raw = await fs.readFile(path.join(process.cwd(), "content", `${candidate}.json`), "utf-8");
      const parsed = JSON.parse(raw) as PageContent;
      if (parsed && typeof parsed.h1 === "string") {
        const content = translatedPage(key, sanitizePageContent(parsed), copy);
        // Legacy templates hard-coded English titles and example.com URLs.
        // Let the renderer issue the real breadcrumb and page identity once.
        content.schema = {
          "@type": key === "contact" ? "ContactPage" : key === "about" ? "AboutPage" : "WebPage",
          name: content.h1, description: content.description, inLanguage: language,
          url: absoluteSiteUrl(route?.canonical ?? "/" + key + "/"),
          dateModified: route?.lastModified,
        };
        return content;
      }
    } catch {
      continue;
    }
  }
  return contentFromRoute(route);
}
