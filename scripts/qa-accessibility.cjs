// Axe rules on the static build, including hydrated controls and dialogs.
// Block third-party requests so this also works on a local production build.
const { chromium } = require('playwright-core');
const { AxeBuilder } = require('@axe-core/playwright');
const assert = require('node:assert/strict');
const base = process.env.TUNEBPMKEY_TEST_URL || 'http://127.0.0.1:3000';
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  });
  const context = await browser.newContext({
    locale: 'en-US',
    viewport: { width: 1280, height: 870 },
    reducedMotion: 'reduce',
  });
  await context.route('**/*', (route) =>
    new URL(route.request().url()).origin === new URL(base).origin
      ? route.continue()
      : route.fulfill({ body: '' }),
  );
  const page = await context.newPage();
  const errors = [];
  const findings = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 200));
  });
  page.setDefaultTimeout(6000);
  async function check(label) {
    const scan = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze();
    console.log(label, scan.violations.length, 'issues');
    for (const rule of scan.violations)
      findings.push({
        label,
        rule: rule.id,
        selector: rule.nodes[0].target,
        issue: rule.nodes[0].failureSummary,
      });
  }
  for (const url of [
    '/',
    '/studio/',
    '/tap-tempo/',
    '/camelot-wheel/',
    '/pricing/',
    '/contact/',
    '/ar/studio/#mix=120-8B-0',
  ]) {
    if (url.includes('/ar/')) await page.setViewportSize({ width: 320, height: 720 });
    await page.goto(base + url, { waitUntil: 'networkidle' });
    await check(url);
    if (url === '/ar/studio/#mix=120-8B-0') {
      await page.locator('.menu-btn').click();
      await check('mobile menu');
      await page.keyboard.press('Escape');
    }
    if (url === '/') {
      await page.evaluate(() =>
        Object.defineProperty(navigator, 'share', { value: undefined, configurable: true }),
      );
      await page.locator('.continue-mix .melody-reply').click();
      await page.locator('.postcard>img').waitFor();
      await check('daily melody');
      await page.evaluate(() =>
        Object.defineProperty(navigator, 'clipboard', {
          configurable: true,
          value: { writeText: async () => {} },
        }),
      );
      await page.locator('.card-actions .primary').click();
      await page.locator('.return-prompt').waitFor();
      await check('after copy');
      await page.keyboard.press('Escape');
      await page.locator('.library-btn').click();
      await check('library');
      await page.keyboard.press('Escape');
      await page.locator('.preview-pair').click();
      await page.locator('[data-deck=B][data-state=success]').waitFor();
      await check('home pair');
      await page.locator('[data-deck=A] .check-key').click();
      await page.locator('.tonic-check button').first().click();
      await check('tonic comparison');
      await page.keyboard.press('Escape');
      await page.locator('[data-deck=B] .result-actions .primary').click();
      await page.locator('.postcard>img').waitFor();
      await check('home B');
      await page.keyboard.press('Escape');
      await page.locator('.share-pair').click();
      await page.locator('.postcard>img').waitFor();
      await check('home duet');
      await page.keyboard.press('Escape');
    }
    if (url === '/studio/' || url.includes('/ar/')) {
      await page.locator('[data-tool-sample]').click();
      await page.locator('[data-state=success]').waitFor();
      await check('analysis ' + url);
      if (url.includes('/ar/')) {
        await page.locator('.track-options summary').click();
        await check('track management');
      }
      await page.locator(url.includes('/ar/') ? '.reply-cta' : '.result-actions .primary').click();
      await page.locator('.postcard>img').waitFor();
      await check('share ' + url);
      await page.keyboard.press('Escape');
    }
  }
  await browser.close();
  assert.deepEqual(errors, []);
  console.log(JSON.stringify(findings, null, 2));
  assert.equal(findings.length, 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
