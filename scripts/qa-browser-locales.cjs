const { chromium } = require('playwright-core');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const chrome = process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const base = process.env.TUNEBPMKEY_TEST_URL || 'http://127.0.0.1:3000';
const codes = [
  'en',
  'ar',
  'ca',
  'cs',
  'da',
  'de',
  'el',
  'es-ES',
  'es-MX',
  'fi',
  'fr-FR',
  'fr-CA',
  'he',
  'hi',
  'hr',
  'hu',
  'id',
  'it',
  'ja',
  'ko',
  'ms',
  'nl',
  'no',
  'pl',
  'pt-BR',
  'pt-PT',
  'ro',
  'ru',
  'sk',
  'sv',
  'th',
  'tr',
  'uk',
  'vi',
  'zh-CN',
  'zh-TW',
];

async function checkDocument(page, code, section = '') {
  await page.waitForFunction((expected) => document.documentElement.lang === expected, code);
  const t = JSON.parse(readFileSync(join(__dirname, '..', 'locales', code + '.json'), 'utf8'));
  const state = await page.evaluate(() => {
    const og = (key) => document.querySelector('meta[property="og:' + key + '"]')?.content;
    const meta = (key) => document.querySelector('meta[name="' + key + '"]')?.content;
    const alts = [...document.querySelectorAll('link[rel=alternate][hreflang]')];
    const scripts = [...document.querySelectorAll('script[type="application/ld+json"]')];
    return {
      dir: document.documentElement.dir,
      title: document.title,
      description: meta('description'),
      h1: document.querySelector('h1').textContent,
      width: document.body.scrollWidth,
      viewport: innerWidth,
      result: document.querySelector('[data-tool-output]')?.dataset.state,
      path: location.pathname,
      canonical: document.querySelector('link[rel=canonical]').href,
      ogTitle: og('title'),
      image: og('image'),
      twitterImage: meta('twitter:image'),
      ogDescription: og('description'),
      ogUrl: og('url'),
      ogLocale: og('locale'),
      twitterTitle: meta('twitter:title'),
      twitterDescription: meta('twitter:description'),
      otherLocales: [...document.querySelectorAll('meta[property="og:locale:alternate"]')].map(
        (tag) => tag.content,
      ),
      links: Object.fromEntries(alts.map((tag) => [tag.hreflang, tag.href])),
      graphs: scripts.map((script) => JSON.parse(script.textContent)['@graph']),
      questions: [...document.querySelectorAll('.answers details, .faq-section details')].map((detail) => [
        detail.querySelector('summary').textContent,
        detail.querySelector('p').textContent,
      ]),
    };
  });
  const lang = new Intl.Locale(code).maximize();
  const home = code === 'en' ? '/' : '/' + code + '/';
  const origin = new URL(state.canonical).origin;
  assert.equal(state.path, home + section, code);
  assert.equal(state.canonical, origin + state.path, code);
  assert.equal(state.ogTitle, state.title, code);
  assert.equal(
    state.image,
    origin + '/records/share/' + code + '/' + (section.slice(0, -1) || 'home') + '.jpg',
    code,
  );
  assert.equal(state.image, state.twitterImage, code);
  assert.equal(state.ogDescription, state.description, code);
  assert.equal(state.twitterTitle, state.title, code);
  assert.equal(state.twitterDescription, state.description, code);
  assert.equal(state.ogUrl, state.canonical, code);
  assert.equal(state.ogLocale, lang.language + '_' + lang.region, code);
  assert.equal(state.otherLocales.length, codes.length - 1, code);
  assert.equal(new Set([state.ogLocale, ...state.otherLocales]).size, codes.length, code);
  assert.equal(Object.keys(state.links).length, codes.length + 1, code);
  assert.equal(state.links[code], state.canonical, code);
  assert.equal(state.links['x-default'], state.links.en, code);
  assert.equal(state.dir, ['ar', 'he'].includes(code) ? 'rtl' : 'ltr', code);
  assert.equal(state.graphs.length, 1, code);
  const [primary, ...nodes] = state.graphs[0];
  const node = (type) => nodes.find((n) => n['@type'] === type);
  assert.equal(primary.url, state.canonical, code);
  assert.equal(primary.description, state.description, code);
  assert.equal(primary.inLanguage, code, code);
  if (primary['@type'] === 'SoftwareApplication') {
    assert.equal(primary['@id'], state.canonical + '#app', code);
    assert.equal(primary.publisher['@id'], origin + '/#organization', code);
  }
  if (section) {
    assert.equal(primary.name, state.h1, code);
    const trail = node('BreadcrumbList').itemListElement;
    assert.deepEqual(
      trail.map((crumb) => [crumb.name, crumb.item['@id'], crumb.item.url]),
      [
        [t.heroTitle, origin + home, origin + home],
        [state.h1, state.canonical, state.canonical],
      ],
      code,
    );
  } else {
    assert.equal(state.title, t.metaTitle, code);
    assert.equal(state.description, t.metaDescription, code);
    assert.equal(state.h1, t.heroTitle, code);
    assert.equal(node('WebSite').inLanguage, code, code);
    assert.equal(node('WebSite').description, state.description, code);
    assert.equal(node('WebSite')['@id'], origin + '/#website', code);
    assert.equal(node('Organization')['@id'], origin + '/#organization', code);
    assert.equal(state.questions.length, 7, code);
  }
  const faq = node('FAQPage');
  if (section === 'pricing/') assert.equal(state.questions.length, 2, code);
  if (state.questions.length) {
    assert.equal(faq.inLanguage, code, code);
    assert.equal(faq.url, state.canonical, code);
    assert.equal(faq['@id'], state.canonical + '#faq', code);
    assert.deepEqual(
      faq.mainEntity.map((q) => [q.name, q.acceptedAnswer.text]),
      state.questions,
      code,
    );
  } else assert.equal(faq, undefined, code);
  return state;
}

async function checkViews(browser) {
  const { join } = require('node:path');
  const dir = process.env.TUNEBPMKEY_FIXTURES || '/tmp/tunebpmkey-fixtures';
  const page = await browser.newPage({ locale: 'en-US', viewport: { width: 390, height: 844 } });
  const errors = [],
    requests = [],
    uploads = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('request', (req) => {
    if (req.resourceType() === 'document') requests.push(req.url());
    if (req.method() !== 'GET') uploads.push(req.url());
  });
  page.setDefaultTimeout(6000);
  const loc = (selector) => page.locator(selector);
  const deck = (which) => loc('[data-deck=' + which + '][data-state=success]');
  const studioLink = () => loc('.masthead a[href$="/studio/"]');
  const language = async (code) => loc('.language-control select').selectOption(code);
  const verify = async (code, studio) => {
    const t = JSON.parse(readFileSync(join(__dirname, '..', 'locales', code + '.json'), 'utf8'));
    await page.waitForFunction(
      (expected) => document.title === expected,
      studio ? t.studioMeta + ' | TuneBPMKey' : t.metaTitle,
    );
    const state = await checkDocument(page, code, studio ? 'studio/' : '');
    assert.equal(await loc('.masthead [aria-current=page]').getAttribute('href'), state.path);
    assert.ok(state.width <= state.viewport, state.path + ' overflow');
  };
  await page.goto(base + '/zh-CN/?from=qa', { waitUntil: 'networkidle' });
  await verify('zh-CN', false);
  assert.ok(await studioLink().isVisible());
  await loc('.preview-pair').click();
  await deck('B').waitFor();
  await loc('.blend-toggle').filter({ hasText: '暂停' }).waitFor();
  const pause = await loc('.blend-toggle').boundingBox();
  assert.ok(pause.y >= 0 && pause.y + pause.height < 844, 'transition controls visible');
  await loc('[data-deck=A] .play').click();
  await loc('.blend-toggle').filter({ hasText: '试听过渡' }).waitFor();
  await loc('[data-deck=A] .play').click();
  await loc('[data-deck=A] .check-key').click();
  const chords = loc('.tonic-check button');
  assert.match(await chords.first().innerText(), /C 大调 · 8B/);
  assert.match(await chords.last().innerText(), /A 小调 · 8A/);
  await chords.first().click();
  await loc('.tonic-check button[aria-pressed=true]').first().waitFor();
  await chords.last().click();
  assert.equal(await chords.first().getAttribute('aria-pressed'), 'false');
  assert.equal(await chords.last().getAttribute('aria-pressed'), 'true');
  await page.keyboard.press('Escape');
  await loc('[data-deck=B] [data-clicks=alternate]').click();
  assert.match(await deck('B').innerText(), /58/);
  await loc('.share-pair').click();
  await loc('.postcard>img').waitFor();
  assert.equal(await loc('.include-track input').isChecked(), true);
  assert.match(await loc('.postcard>img').getAttribute('alt'), /120 BPM.*58 BPM/);
  await page.keyboard.press('Escape');
  await loc('.quick-to-studio a').press('Enter');
  await verify('zh-CN', true);
  assert.equal(new URL(page.url()).search, '?from=qa');
  assert.equal(await loc('.queue-line').count(), 2);
  assert.match(await loc('.result-head').innerText(), /Midnight Drive/);
  assert.equal(await loc('.metric strong').first().textContent(), '58');
  await language('fr-CA');
  await verify('fr-CA', true);
  await page.goBack();
  await verify('zh-CN', false);
  assert.equal(await deck('B').locator('.metric strong').first().textContent(), '58');
  await page.goForward();
  await verify('fr-CA', true);
  assert.equal(await loc('.queue-line').count(), 2);
  await loc('.masthead .wordmark').click();
  await verify('fr-CA', false);
  await language('en');
  await verify('en', false);
  await loc('.menu-btn').click();
  await loc('dialog a[href="/tap-tempo/"]').click();
  await loc('dialog .tap').waitFor();
  await page.keyboard.press('Escape');
  await loc('.quick-guide a[href="/camelot-wheel/"]').click();
  await loc('dialog .wheel').waitFor();
  await page.keyboard.press('Escape');
  await loc('footer a[href="/studio/"]').click();
  await verify('en', true);
  assert.equal(await loc('.queue-line').count(), 2);
  await loc('.text-btn').click();
  await loc('.masthead .wordmark').click();
  await verify('en', false);
  const input = loc('input[type=file]');
  const files = ['120-c-major-pluck.wav', '90-d-minor-bright.wav', '150-d-minor-bright.wav'].map((file) =>
    join(dir, file),
  );
  await input.setInputFiles(files.slice(0, 1));
  await deck('A').waitFor();
  await input.setInputFiles(files.slice(1, 2));
  await deck('B').waitFor();
  await studioLink().click();
  await verify('en', true);
  assert.equal(await loc('.queue-line').count(), 2);
  await loc('.masthead a[href="/"]').last().click();
  await verify('en', false);
  assert.match(await deck('B').innerText(), /90-d-minor-bright.wav/);
  await input.setInputFiles(files.slice(2));
  await verify('en', true);
  await loc('.tracklist h3').filter({ hasText: '3/3' }).waitFor();
  assert.match(await loc('.result-head').innerText(), /150-d-minor-bright.wav/);
  await page.goBack();
  await verify('en', false);
  await loc('.quick-to-studio a').click();
  await verify('en', true);
  assert.equal(await loc('.queue-line').count(), 3);
  await loc('.text-btn').click();
  await loc('.masthead .wordmark').click();
  await input.setInputFiles(files);
  await verify('en', true);
  await loc('.tracklist h3').filter({ hasText: '3/3' }).waitFor();
  assert.equal(requests.length, 1, 'switching views, language, back/forward kept the same document');
  await page.goto(base + '/studio/#mix=120-8B-0', { waitUntil: 'networkidle' });
  await loc('.reference').waitFor();
  await loc('.masthead .wordmark').click();
  await verify('en', false);
  await loc('.quick-load').waitFor();
  assert.equal(new URL(page.url()).hash, '');
  await page.goBack();
  await verify('en', true);
  await loc('.reference').waitFor();
  await loc('[data-tool-sample]').click();
  await loc('[data-state=success]').waitFor();
  assert.match(await loc('.result-head').innerText(), /Midnight Drive/);
  assert.match(await loc('.comparison').innerText(), /Relative major and minor/);
  await loc('.text-btn').click();
  await page.goForward();
  await verify('en', false);
  await loc('.quick-load').waitFor();
  assert.deepEqual(errors, []);
  assert.deepEqual(uploads, []);
  console.log(
    'Pair playback, duet, in-memory files, native history, nav, batch handoff and invitation return passed.',
  );
  await page.close();
}

async function checkPreferences(browser) {
  const page = await browser.newPage({ locale: 'zh-CN' });
  const requests = [],
    errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('request', (request) => {
    if (request.resourceType() === 'document') requests.push(request.url());
  });
  const preference = () => page.evaluate(() => localStorage.getItem('tunebpmkey-language'));
  const invitation = '?from=friend#mix=120-8B-0~116-7B-2';
  await page.goto(new URL('/' + invitation, base).href, { waitUntil: 'networkidle' });
  await checkDocument(page, 'zh-CN');
  assert.equal(await preference(), null);
  assert.equal(page.url(), new URL('/zh-CN/' + invitation, base).href);
  await page.locator('.language-control select').selectOption('fr-CA');
  await checkDocument(page, 'fr-CA');
  assert.equal(await preference(), 'fr-CA');
  assert.equal(page.url(), new URL('/fr-CA/' + invitation, base).href);
  assert.match(await page.locator('.reference').innerText(), /7B.*8B/s);
  // A localized URL wins over both the browser and the persisted language.
  await page.goto(new URL('/zh-TW/pricing/', base).href, { waitUntil: 'networkidle' });
  await checkDocument(page, 'zh-TW', 'pricing/');
  assert.equal(await preference(), 'fr-CA');
  await page.locator('.language-control select').selectOption('ar');
  await checkDocument(page, 'ar', 'pricing/');
  await page.goto(new URL('/camelot-wheel/?source=guide#7B', base).href, { waitUntil: 'networkidle' });
  await checkDocument(page, 'ar', 'camelot-wheel/');
  await page.locator('.language-control select').selectOption('en');
  await checkDocument(page, 'en', 'camelot-wheel/');
  assert.equal(page.url(), new URL('/camelot-wheel/?source=guide#7B', base).href);
  assert.equal(await page.locator('.wheel button[aria-pressed="true"]').textContent(), '7B');
  assert.equal(requests.length, 3, 'Language changes should keep the current document');
  assert.deepEqual(errors, []);
  await page.close();
}

(async () => {
  const browser = await chromium.launch({ headless: true, executablePath: chrome, args: ['--no-sandbox'] });
  await checkViews(browser);
  await checkPreferences(browser);
  for (const width of [390, 320]) {
    const page = await browser.newPage({ locale: 'en-US', viewport: { width, height: 844 } });
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto(base, { waitUntil: 'networkidle' });
    await page.locator('.language-control select').selectOption('en');
    await page.locator('[data-tool-sample]').click();
    await page.locator('[data-state="success"]').waitFor({ timeout: 30000 });
    for (const code of codes) {
      await page.locator('.language-control select').selectOption(code);
      const state = await checkDocument(page, code);
      assert.ok(state.width <= state.viewport, `${code} ${width}: horizontal overflow ${state.width}`);
      assert.equal(state.result, 'success', code);
    }
    await page.locator('.language-control select').selectOption('ar');
    await page.waitForFunction(() => document.documentElement.lang === 'ar');
    await page.reload({ waitUntil: 'networkidle' });
    assert.equal(await page.locator('html').getAttribute('lang'), 'ar');
    assert.deepEqual(errors, []);
    await page.close();
  }
  console.log(
    codes.length +
      ' locales × 2 mobile widths passed metadata, JSON-LD, FAQ, result retention, overflow, preferences, deep links and console checks.',
  );
  await browser.close();
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
