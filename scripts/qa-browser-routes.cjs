const { chromium } = require('playwright-core');
const assert = require('node:assert/strict');
const chrome = process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const base = process.env.TUNEBPMKEY_TEST_URL || 'http://127.0.0.1:3000';
(async () => {
  const browser = await chromium.launch({ headless: true, executablePath: chrome, args: ['--no-sandbox'] });
  const page = await browser.newPage({locale:'en-US'});
  const errors = []; page.on('pageerror', error => errors.push(error.message));
  const routes = ['/', '/studio/', '/tap-tempo/', '/camelot-wheel/', '/pricing/', '/about/', '/contact/', '/privacy/', '/cookies/', '/terms/', '/refund/'];
  for (const route of routes) {
    const response = await page.goto(base + route, { waitUntil: 'networkidle' });
    assert.equal(response.status(), 200, route);
    const canonical = await page.locator('link[rel="canonical"]').getAttribute('href');
    assert.ok(canonical.endsWith(route), `${route}: canonical ${canonical}`);
    assert.match(await page.locator('meta[name="robots"]').last().getAttribute('content'), /noindex/, route);
    assert.ok((await page.locator('h1').innerText()).length > 3, route);
  }
  let submitted = null;
  await page.route('**/api/_site/contact', async route => {
    submitted = JSON.parse(route.request().postData());
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true }) });
  });
  await page.goto(base + '/contact/', { waitUntil: 'networkidle' });
  await page.locator('.language-control select').selectOption('en');
  await page.locator('input[name="name"]').fill('Preview test');
  await page.locator('input[name="email"]').fill('test@example.invalid');
  await page.locator('textarea[name="message"]').fill('Synthetic isolated contact test');
  await page.locator('.language-control select').selectOption('ar');
  assert.equal(await page.locator('textarea[name="message"]').inputValue(), 'Synthetic isolated contact test');
  await page.locator('form[data-shipsite-contact] button[type="submit"]').click();
  await page.getByText('تم استلام الرسالة.').waitFor();
  await page.locator('.language-control select').selectOption('en');
  await page.getByText('Message received.').waitFor();
  assert.deepEqual(submitted, { email: 'test@example.invalid', message: 'Synthetic isolated contact test', name: 'Preview test' });
  assert.deepEqual(errors, []);
  console.log(`${routes.length} routes, canonical/noindex, isolated mocked contact form and browser errors: passed.`);
  await page.unrouteAll({ behavior: 'ignoreErrors' });
  await page.close();
  await browser.close();
})().catch(error => { console.error(error); process.exit(1); });
