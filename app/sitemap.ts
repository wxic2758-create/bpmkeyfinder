import type { MetadataRoute } from "next";
import { absoluteSiteUrl, hreflangAlternates, siteConfig } from "../lib/site-config";

export const dynamic = "force-static";

// Use the head's bidirectional alternate cluster as the URL inventory. A
// noindex page never enters the sitemap, including its localized variants.
export default function sitemap(): MetadataRoute.Sitemap {
  return siteConfig.routes.filter(route => route.index).flatMap(route => {
    const alternates = hreflangAlternates(route.path);
    const languages = Object.fromEntries(alternates.map(({ hrefLang, href }) => [hrefLang, href]));
    const urls = new Set([absoluteSiteUrl(route.canonical), ...Object.values(languages)]);
    return Array.from(urls, url => ({
      url,
      ...(route.lastModified ? { lastModified: route.lastModified } : {}),
      ...(alternates.length ? { alternates: { languages } } : {}),
    }));
  });
}
