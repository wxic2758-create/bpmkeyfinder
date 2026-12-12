const { chromium } = require('playwright-core');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const chrome = process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const base = process.env.TUNEBPMKEY_TEST_URL || 'http://127.0.0.1:3000';
const routes = ['pricing','about','contact','privacy','cookies','terms','refund'];
const codes = ['en','ar','ca','cs','da','de','el','es-ES','es-MX','fi','fr-FR','fr-CA','he','hi','hr','hu','id','it','ja','ko','ms','nl','no','pl','pt-BR','pt-PT','ro','ru','sk','sv','th','tr','uk','vi','zh-CN','zh-TW'];
(async () => {
  const browser = await chromium.launch({ headless: true, executablePath: chrome, args: ['--no-sandbox'] });
  const page = await browser.newPage({ locale:'en-US', viewport: { width: 320, height: 720 } });
  const errors = []; page.on('pageerror', error => errors.push(error.message));
  for (const route of routes) {
    await page.goto(`${base}/${route}/`, { waitUntil: 'networkidle' });
    for (const code of codes) {
      await page.locator('.language-control select').selectOption(code);
      await page.waitForFunction(expected => document.documentElement.lang === expected, code);
      const dictionary = JSON.parse(readFileSync(join(__dirname, '..', 'locales', 'pages', `${code}.json`), 'utf8'));
      await page.getByRole('heading', { level: 1, name: dictionary[`${route}.h1`] }).waitFor({ timeout: 30000 });
      assert.equal(await page.locator('h1').innerText(), dictionary[`${route}.h1`], `${route}/${code} H1`);
      assert.equal(await page.title(), dictionary[`${route}.title`], `${route}/${code} title`);
      assert.equal(await page.locator('html').getAttribute('dir'), ['ar','he'].includes(code) ? 'rtl' : 'ltr');
      const width = await page.evaluate(() => document.body.scrollWidth);
      assert.ok(width <= 320, `${route}/${code}: horizontal overflow ${width}`);
    }
  }
  assert.deepEqual(errors, []);
  console.log(`${routes.length} pages × ${codes.length} locales at 320px: H1, title, direction, overflow and console passed.`);
  await page.close();
  await browser.close();
})().catch(error => { console.error(error); process.exit(1); });
