const { chromium } = require('playwright-core');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const chrome = process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const base = process.env.TUNEBPMKEY_TEST_URL || 'http://127.0.0.1:3000';
const codes = ['en','ar','ca','cs','da','de','el','es-ES','es-MX','fi','fr-FR','fr-CA','he','hi','hr','hu','id','it','ja','ko','ms','nl','no','pl','pt-BR','pt-PT','ro','ru','sk','sv','th','tr','uk','vi','zh-CN','zh-TW'];
(async () => {
  const browser = await chromium.launch({ headless: true, executablePath: chrome, args: ['--no-sandbox'] });
  for (const width of [390, 320]) {
    const page = await browser.newPage({ viewport: { width, height: 844 } });
    const errors = []; page.on('pageerror', error => errors.push(error.message));
    await page.goto(base, { waitUntil: 'networkidle' });
    await page.locator('.language-control select').selectOption('en');
    await page.locator('[data-tool-sample]').click();
    await page.locator('[data-state="success"]').waitFor({ timeout: 30000 });
    for (const code of codes) {
      await page.locator('.language-control select').selectOption(code);
      await page.waitForFunction(expected => document.documentElement.lang === expected, code);
      const dictionary = JSON.parse(readFileSync(join(__dirname, '..', 'locales', `${code}.json`), 'utf8'));
      const state = await page.evaluate(() => ({ dir: document.documentElement.dir, title: document.title, width: document.body.scrollWidth, viewport: innerWidth, result: document.querySelector('[data-tool-output]').dataset.state }));
      assert.equal(state.dir, ['ar', 'he'].includes(code) ? 'rtl' : 'ltr', code);
      assert.equal(state.title, dictionary.metaTitle, code);
      assert.ok(state.width <= state.viewport, `${code} ${width}: horizontal overflow ${state.width}`);
      assert.equal(state.result, 'success', code);
    }
    await page.locator('.language-control select').selectOption('ar');
    await page.reload({ waitUntil: 'networkidle' });
    assert.equal(await page.locator('html').getAttribute('lang'), 'ar');
    assert.deepEqual(errors, []);
    await page.close();
  }
  console.log(`${codes.length} locales × 2 mobile widths: lang, dir, title, result retention, overflow, preference and console passed.`);
  await browser.close();
})().catch(error => { console.error(error); process.exit(1); });
