// Run after npm run build. Checks the actual HTML and metadata sent to bots,
// without relying on hydration or a synthesized React tree.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';

const dist = process.argv[2] || 'dist';
const read = (path) => readFileSync(join(dist, path), 'utf8');
const json = (path) => JSON.parse(readFileSync(path, 'utf8'));
const config = json('lib/site-config.json');
const languages = readdirSync('locales')
  .filter((file) => file.endsWith('.json'))
  .map((file) => file.slice(0, -5));
const xml = read('sitemap.xml');
const urls = new Set([...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]));
const origin = new URL([...urls][0]).origin;
const robots = read('robots.txt');
const preview = /^Disallow:\s*\/$/im.test(robots);
const brief = read('llms.txt');
const full = read('llms-full.txt');
const expected = new Set();
const previews = new Set();
const languagePath = (code, path) => (code === 'en' ? path : '/' + code + path);

function decode(text) {
  return text
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&quot;', '"')
    .replace(/&#x27;|&#39;|&apos;/g, "'")
    .replaceAll('&amp;', '&');
}
function tags(head, name) {
  return [...head.matchAll(new RegExp('<' + name + '\\b([^>]+)>', 'gi'))].map(([, attrs]) =>
    Object.fromEntries(
      [...attrs.matchAll(/([a-z:-]+)="([^"]*)"/gi)].map(([, key, value]) => [
        key.toLowerCase(),
        decode(value),
      ]),
    ),
  );
}
function one(list, label) {
  assert.equal(list.length, 1, label);
  return list[0];
}

assert.equal(languages.length, 36);
if (process.env.NEXT_PUBLIC_BUILD_ENV)
  assert.equal(preview, process.env.NEXT_PUBLIC_BUILD_ENV !== 'production');
if (process.env.NEXT_PUBLIC_SITE_URL) assert.equal(origin, new URL(process.env.NEXT_PUBLIC_SITE_URL).origin);
if (!preview) {
  assert.equal(origin, 'https://' + config.domain);
  assert.ok(robots.includes('Sitemap: ' + origin + '/sitemap.xml'));
}
for (const route of config.routes.filter((route) => route.index)) {
  assert.ok(brief.includes(origin + route.canonical + ')'), route.path + ' missing from llms.txt');
  assert.ok(full.includes(origin + route.canonical), route.path + ' missing from llms-full.txt');
}
for (const code of languages) {
  const t = json('locales/' + code + '.json');
  const copy = json('locales/pages/' + code + '.json');
  assert.ok(brief.includes(origin + languagePath(code, '/') + ')'), code + ' language link');
  for (const route of config.routes) {
    const path = languagePath(code, route.canonical);
    const url = origin + path;
    if (route.index) expected.add(url);
    const html = read(path + 'index.html');
    const head = html.split('</head>')[0];
    const body = html.split('<body')[1].replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '');
    const visible = decode(body.replace(/<[^>]*>/g, ''));
    const page = one(tags(head, 'html'), path + ' html');
    const links = tags(head, 'link');
    const metas = tags(head, 'meta');
    const meta = (name) =>
      one(
        metas.filter((tag) => tag.name === name || tag.property === name),
        path + ' ' + name,
      ).content;
    assert.equal(page.lang, code, path);
    assert.equal(page.dir, ['ar', 'he'].includes(code) ? 'rtl' : 'ltr', path);
    assert.equal(
      one(
        links.filter((link) => link.rel === 'canonical'),
        path + ' canonical',
      ).href,
      url,
    );
    const key = route.contentKey;
    const title =
      key === 'home'
        ? t.metaTitle
        : key === 'studio'
          ? t.studioMeta + ' | TuneBPMKey'
          : key === 'tap-tempo'
            ? t.tapMeta + ' | TuneBPMKey'
            : key === 'camelot-wheel'
              ? t.wheelMeta + ' | TuneBPMKey'
              : copy[key + '.title'];
    const h1 =
      key === 'home'
        ? t.heroTitle
        : key === 'studio'
          ? t.studioTitle
          : key === 'tap-tempo'
            ? t.tapTitle
            : key === 'camelot-wheel'
              ? t.wheelTitle
              : copy[key + '.h1'];
    const headingHtml = one([...body.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/gi)], path + ' h1')[1];
    assert.equal(decode(headingHtml.replace(/<[^>]*>/g, '')), h1, path + ' visible h1');
    assert.equal(decode(one([...head.matchAll(/<title>(.*?)<\/title>/gi)], path + ' title')[1]), title);
    assert.equal(meta('og:title'), title);
    assert.equal(meta('og:url'), url);
    const image = '/records/share/' + code + '/' + (route.index ? key : 'home') + '.jpg';
    assert.equal(meta('og:image'), origin + image, path);
    assert.equal(meta('og:image:alt'), title, path);
    assert.equal(meta('twitter:image:alt'), title, path);
    assert.equal(meta('twitter:title'), title, path);
    if (!previews.has(image)) {
      const jpg = await sharp(join(dist, image)).metadata();
      assert.equal(jpg.format, 'jpeg', path);
      assert.deepEqual([jpg.width, jpg.height], [1200, 630], path);
      assert.deepEqual([+meta('og:image:width'), +meta('og:image:height')], [jpg.width, jpg.height], path);
      previews.add(image);
    }
    const background = links.filter(
      ({ rel, href }) => rel === 'preload' && href?.startsWith('/records/valley-'),
    );
    const scenic = ['studio', 'tap-tempo', 'camelot-wheel'].includes(key);
    assert.equal(background.length, scenic ? 3 : 0, path + ' scenery');
    if (scenic) {
      assert.ok(
        background.every((link) => link.as === 'image' && link.fetchpriority === 'high' && link.media),
        path,
      );
      assert.equal(new Set(background.map((link) => link.href)).size, 3, path);
    }
    assert.equal(meta('twitter:image'), meta('og:image'));
    assert.equal(meta('description'), meta('og:description'));
    assert.equal(meta('robots').includes('noindex'), preview || !route.index, path + ' robots');
    if (preview) assert.doesNotMatch(head, /googletagmanager\.com|clarity\.ms/);
    const alternates = links.filter((link) => link.rel === 'alternate' && link.hreflang);
    assert.equal(alternates.length, route.index ? languages.length + 1 : 0, path + ' hreflang count');
    if (route.index) {
      for (const variant of [...languages, 'x-default']) {
        const alt = one(
          alternates.filter((link) => link.hreflang === variant),
          path + ' ' + variant,
        );
        assert.equal(
          alt.href,
          origin + languagePath(variant === 'x-default' ? 'en' : variant, route.canonical),
        );
      }
    }
    const graph = JSON.parse(
      one(
        [...head.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/gi)],
        path + ' JSON-LD',
      )[1],
    )['@graph'];
    assert.ok(
      graph.some((node) => node.url === url && node.inLanguage === code),
      path + ' page identity',
    );
    if (route.routeArchetype === 'tool' || key === 'home') {
      assert.ok(
        graph.some((node) => node['@type'] === 'SoftwareApplication' && node.url === url),
        path + ' software',
      );
    }
    if (key === 'tap-tempo' || key === 'camelot-wheel') {
      const table = one([...body.matchAll(/<tbody>([\s\S]+?)<\/tbody>/g)], path + ' reference')[1];
      const rows = [...table.matchAll(/<tr>([\s\S]+?)<\/tr>/g)];
      assert.equal(rows.length, key === 'tap-tempo' ? 12 : 24, path + ' table length');
      for (const [, row] of rows) {
        const values = [...row.matchAll(/<t[hd]\b[^>]*>([\s\S]*?)<\/t[hd]>/g)].map(([, cell]) =>
          decode(cell.replace(/<[^>]+>/g, '')),
        );
        assert.equal(values.length, key === 'tap-tempo' ? 2 : 3);
        if (code === 'en')
          assert.ok(
            full.includes('| ' + values.join(' | ') + ' |'),
            path + ' mismatch with llms-full.txt ' + values,
          );
      }
    }
    if (key === 'home' || key === 'studio') {
      for (const hint of [t.fileRules, t.fileDuration, t.tempoExampleQ, t.tempoExampleA])
        assert.ok(visible.includes(hint), path + ' missing ' + hint);
    }
    if (key === 'studio') {
      assert.equal(meta('description'), t.studioLead, path);
      for (const text of [t.studioLead, t.fade, t.saveHint, t.shareHint])
        assert.ok(visible.includes(text), path + ' missing ' + text);
    }
    if (key === 'home') {
      assert.ok(visible.includes(t.demoPair), path + ' demo pair');
      assert.ok(
        tags(body, 'a').some((a) => a.href === languagePath(code, '/studio/')),
        path + ' studio link',
      );
      const faq = one(
        graph.filter((node) => node['@type'] === 'FAQPage'),
        path + ' FAQPage',
      );
      assert.equal(faq.mainEntity.length, 7);
      if (code === 'en') assert.ok(full.includes(t.tempoExampleA), 'llms-full.txt tempo example');
      for (const item of faq.mainEntity) {
        assert.ok(visible.includes(item.name), path + ' missing visible question ' + item.name);
        assert.ok(visible.includes(item.acceptedAnswer.text), path + ' missing visible answer ' + item.name);
      }
    }
  }
}
assert.equal(previews.size, expected.size, 'all discoverable routes have a localized preview');
assert.deepEqual(urls, expected, 'sitemap must list every and only indexable variant');
assert.equal([...xml.matchAll(/<xhtml:link\b/g)].length, expected.size * (languages.length + 1));
console.log(
  `${config.routes.length * languages.length} exported pages, ${urls.size} sitemap URLs, ${preview ? 'preview' : 'production'} metadata, language alternates and visible FAQs passed.`,
);
