import { absoluteSiteUrl, languageSwitcherLinks, siteConfig } from "../../lib/site-config";
import { loadPageContent } from "../../lib/content-loader";

export const dynamic = "force-static";

// A compact human-readable index. The localized HTML, page graph, sitemap
// and this optional Markdown companion all describe the same tools.
export async function GET(): Promise<Response> {
  const pages = await Promise.all(siteConfig.routes.filter(route => route.index).map(async route => {
    const content = await loadPageContent(route.contentKey, route);
    return `- [${content.h1}](${absoluteSiteUrl(route.canonical)}) — ${content.description}`;
  }));
  const languages = languageSwitcherLinks("/").map(({ label, href }) => `[${label}](${absoluteSiteUrl(href)})`);
  const body = [
    `# ${siteConfig.brandName}`,
    "",
    `> ${siteConfig.description}`,
    "",
    "## Pages",
    "",
    ...pages,
    "",
    "## Optional",
    "",
    `- [Methods and answers](${absoluteSiteUrl("/llms-full.txt")})`,
    `- [Sitemap with language alternates](${absoluteSiteUrl("/sitemap.xml")})`,
    "",
    "## Languages",
    "",
    languages.join(" · "),
    "",
  ].join("\n");
  return new Response(body, { headers: { "content-type": "text/plain; charset=utf-8" } });
}
