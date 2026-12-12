// Additional browser cases. Use a local preview; do not send live events.
const { chromium } = require('playwright-core');
const assert = require('node:assert/strict');
const { readFileSync, readdirSync } = require('node:fs');
const { join } = require('node:path');
const codes = readdirSync('locales')
  .filter((n) => n.endsWith('.json'))
  .map((n) => n.slice(0, -5));
const base = process.env.TUNEBPMKEY_TEST_URL || 'http://127.0.0.1:3000';
const fixtures = process.env.TUNEBPMKEY_FIXTURES || '/tmp/tunebpmkey-fixtures';
const path = (n) => join(fixtures, n);
const wav = path('120-c-major-pluck.wav');
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  });
  const ctx = await browser.newContext({ locale: 'en-US', viewport: { width: 320, height: 736 } });
  const errors = [];
  ctx.on('page', (p) => {
    p.setDefaultTimeout(7000);
    p.on('pageerror', (err) => errors.push([p.url(), String(err)]));
    p.on('console', (m) => {
      if (m.type() === 'error') errors.push([p.url(), m.text().slice(0, 160)]);
    });
  });
  const page = await ctx.newPage();
  await page.goto(base + '/studio/#mix=120-8B-0', { waitUntil: 'networkidle' });
  await page.locator('.reference .motif').click();
  await page.locator('.motif').filter({ hasText: 'Pause' }).click();
  await page.locator('.reference button.icon').click();
  assert.equal(new URL(page.url()).hash, '');
  await page.locator('.album .cover').first().click();
  await page.getByRole('button', { name: 'Pause · Golden Hour' }).waitFor();
  await page.locator('.album-info').last().click();
  await page.locator('[data-state=success]').waitFor();
  assert.equal(await page.locator('.metric strong').first().textContent(), '84');
  assert.equal(await page.locator('.metric strong').nth(1).innerText(), 'D minor');
  await page.locator('.passage summary').click();
  const slider = page.locator('.passage input');
  await slider.press('End');
  const start = Number(await slider.inputValue());
  await page.locator('.passage button').click();
  await page.locator('[data-state=success]').waitFor();
  assert.ok(start > 5);
  assert.match(
    await page.locator('.audition p').innerText(),
    new RegExp(new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 }).format(start)),
  );
  await page.locator('.text-btn').click();
  const file = page.locator('input[type=file]');
  await file.setInputFiles(Array(12).fill(wav));
  await page.locator('.tracklist h3').filter({ hasText: '12/12' }).waitFor({ timeout: 30000 });
  assert.equal(await page.locator('.queue-line').count(), 12);
  await page.locator('.next-song').click();
  await page.locator('.blend button').click();
  await page.locator('.blend button').filter({ hasText: 'Pause' }).click();
  await page.locator('.queue-line button.icon').first().click();
  assert.equal(await page.locator('.queue-line').count(), 11);
  await page.locator('.text-btn').click();
  const name = '=2+3,' + 'a'.repeat(170) + '.wav';
  await file.setInputFiles({ name, mimeType: 'audio/wav', buffer: readFileSync(wav) });
  await page.locator('[data-state=success]').waitFor();
  assert.ok(await page.evaluate(() => document.body.scrollWidth <= innerWidth));
  const download = page.waitForEvent('download');
  await page.getByText('Export CSV', { exact: true }).click();
  const csv = readFileSync(await (await download).path(), 'utf8');
  assert.ok(csv.includes('"\'=2+3,'));
  await page.evaluate(() => {
    navigator.share = async (data) => {
      window.__share = data.url;
    };
  });
  await page.locator('.result-actions .primary').click();
  await page.locator('.postcard>img').waitFor();
  await page.getByRole('button', { name: 'Share', exact: true }).click();
  assert.match(await page.evaluate(() => window.__share), /#mix=120-8B-0$/);
  await page.keyboard.press('Escape');
  await page.goto(base + '/studio/#mix=120-99A-3', { waitUntil: 'networkidle' });
  assert.equal(await page.locator('.reference').count(), 0);
  console.log(
    'Batch of 12, section change, demo audio, motif, CSV escaping, ranking, crossfade, Web Share stub, malformed link passed.',
  );
  const pending = codes.slice();
  await Promise.all(
    Array.from({ length: 3 }, async () => {
      const tab = await ctx.newPage();
      while (pending.length) {
        const code = pending.shift();
        const prefix = base + (code === 'en' ? '' : '/' + code);
        for (const slug of ['/', '/studio/', '/tap-tempo/', '/camelot-wheel/']) {
          await tab.goto(prefix + slug, { waitUntil: 'load' });
          await tab.evaluate(() => document.fonts.ready);
          if (slug === '/camelot-wheel/') {
            await tab.locator('.lookup a').first().click();
            const firstKey = tab.locator('.wheel button[aria-pressed=true]').filter({ hasText: /^1A$/ });
            await firstKey.waitFor();
            await tab.locator('.wheel button').nth(4).click();
            await tab.locator('.lookup a').first().click();
            await firstKey.waitFor();
          } else if (slug === '/tap-tempo/') {
            await tab.locator('.tap').click();
            await tab.locator('.tap').click({ delay: 220 });
            await tab.waitForFunction(() => !document.querySelector('output').textContent.includes('—'));
          }
          const state = await tab.evaluate(() => ({
            width: document.body.scrollWidth,
            lang: document.documentElement.lang,
          }));
          assert.equal(state.lang, code, tab.url());
          assert.ok(state.width <= 320, tab.url() + ' overflow ' + state.width);
        }
      }
      await tab.close();
    }),
  );
  await browser.close();
  assert.deepEqual(errors, []);
  console.log(
    codes.length +
      ' locales × 4 directly loaded tools, 320px widths, hydration, key selection, tapping passed.',
  );
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
