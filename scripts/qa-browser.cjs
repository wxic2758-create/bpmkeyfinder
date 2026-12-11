// Run against the local preview only: node scripts/qa-generate-audio.mjs && npm run qa:browser
const { chromium } = require('playwright-core');
const assert = require('node:assert/strict');
const { join } = require('node:path');
const { existsSync, readFileSync } = require('node:fs');
const { execFileSync } = require('node:child_process');

const chrome = process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const base = process.env.TUNEBPMKEY_TEST_URL || 'http://127.0.0.1:3000';
const fixtures = process.env.TUNEBPMKEY_FIXTURES || '/tmp/tunebpmkey-fixtures';
const cases = [
  ['60-a-minor-pluck.wav', 60, 'A minor'],
  ['75-d-major-bright.wav', 75, 'D major'],
  ['90-d-minor-bright.wav', 90, 'D minor'],
  ['120-c-major-pluck.wav', 120, 'C major'],
  ['150-d-minor-bright.wav', 150, 'D minor'],
  ['180-a-minor-pluck.wav', 180, 'A minor'],
];

(async () => {
  assert.ok(existsSync(chrome), `Set CHROME_PATH to Chrome/Chromium: ${chrome}`);
  assert.ok(existsSync(join(fixtures, cases[0][0])), `First run: node scripts/qa-generate-audio.mjs ${fixtures}`);
  const browser = await chromium.launch({ headless: true, executablePath: chrome, args: ['--no-sandbox'] });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, permissions: ['clipboard-read', 'clipboard-write'] });
  const page = await context.newPage();
  const errors = [], uploads = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  page.on('request', request => { if (request.method() !== 'GET') uploads.push([request.method(), request.url()]); });
  await page.goto(base, { waitUntil: 'networkidle' });
  await page.locator('.language-control select').selectOption('en');
  await page.evaluate(() => { window.__events = []; window.gtag = (...args) => window.__events.push(args); });
  await page.locator('[data-tool-run]').click();
  assert.equal(await page.locator('[data-tool-output]').getAttribute('data-state'), 'error');
  assert.match(await page.locator('[data-tool-output]').innerText(), /Choose an MP3/);
  const results = [];
  if (existsSync(join(fixtures, '120-c-major-pluck.mp3'))) cases.push(['120-c-major-pluck.mp3', 120, 'C major']);
  else { try { execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-i', join(fixtures, '120-c-major-pluck.wav'), join(fixtures, '120-c-major-pluck.mp3')]); cases.push(['120-c-major-pluck.mp3', 120, 'C major']); } catch { console.log('ffmpeg unavailable: MP3 browser fixture skipped'); } }
  for (const [name, targetBpm, targetKey] of cases) {
    await page.locator('input[type=file]').setInputFiles(join(fixtures, name));
    assert.equal(await page.locator('[data-tool-output]').getAttribute('data-state'), 'ready');
    await page.locator('[data-tool-run]').click();
    await page.locator('[data-tool-output][data-state="success"]').waitFor({ timeout: 30000 });
    const bpm = Number((await page.locator('.metric').nth(0).locator('strong').innerText()).replace(/\D/g, ''));
    const key = await page.locator('.metric').nth(1).locator('strong').innerText();
    results.push({ name, bpm, key });
    assert.ok(Math.abs(bpm - targetBpm) <= 2, `${name}: ${bpm} BPM`);
    assert.equal(key, targetKey, `${name}: ${key}`);
  }
  await page.getByRole('button', { name: 'Play audio' }).click();
  await page.getByRole('button', { name: 'Pause' }).click();
  await page.getByRole('button', { name: 'Resume' }).click();
  await page.locator('[data-clicks="alternate"]').click();
  assert.equal(await page.locator('[data-clicks="alternate"]').getAttribute('aria-pressed'), 'true');
  await page.getByRole('button', { name: 'Copy result' }).click();
  await page.getByRole('button', { name: 'Copied' }).waitFor();
  assert.match(await page.evaluate(() => navigator.clipboard.readText()), /BPM/);
  await page.getByRole('button', { name: 'Analyze again' }).click();
  await page.locator('[data-state="success"]').waitFor({ timeout: 30000 });
  const invalidCases = [
    ['invalid.mp3', /could not decode/i], ['silent.wav', /silent/i],
    ['short.wav', /under 4 seconds/i], ['long.wav', /exceeds 10 minutes/i],
  ];
  for (const [name, pattern] of invalidCases) {
    await page.locator('input[type=file]').setInputFiles(join(fixtures, name));
    await page.locator('[data-tool-run]').click();
    await page.locator('[data-state="error"]').waitFor({ timeout: 30000 });
    assert.match(await page.locator('[data-tool-output]').innerText(), pattern);
  }
  await page.locator('input[type=file]').setInputFiles(join(fixtures, 'too-large.wav'));
  assert.match(await page.locator('[data-tool-output]').innerText(), /exceeds 25 MB/i);
  await page.getByRole('button', { name: 'Choose another track' }).click();
  assert.equal(await page.locator('[data-state="idle"]').count(), 1);
  await page.locator('[data-tool-sample]').click();
  await page.locator('[data-state="success"]').waitFor({ timeout: 30000 });
  // Replacing a file while another run is active must leave only the new result.
  await page.locator('input[type=file]').setInputFiles(join(fixtures, '60-a-minor-pluck.wav'));
  await page.locator('[data-tool-run]').click();
  await page.locator('[data-state="running"]').waitFor();
  await page.locator('input[type=file]').setInputFiles(join(fixtures, '90-d-minor-bright.wav'));
  await page.locator('[data-tool-run]').click();
  await page.locator('[data-state="success"]').waitFor({ timeout: 30000 });
  assert.match(await page.locator('.metric').nth(1).innerText(), /D minor/);
  await page.locator('input[type=file]').setInputFiles(join(fixtures, '120-c-major-pluck.wav'));
  await page.locator('[data-tool-run]').click();
  await page.locator('[data-state="running"]').waitFor();
  await page.getByRole('button', { name: 'Cancel analysis' }).click();
  assert.equal(await page.locator('[data-tool-output]').getAttribute('data-state'), 'ready');
  await page.locator('[data-tool-run]').click();
  await page.locator('[data-state="success"]').waitFor({ timeout: 30000 });
  // A real File dropped onto the chooser follows the same path as file input.
  const dropped = readFileSync(join(fixtures, '75-d-major-bright.wav')).toString('base64');
  await page.evaluate(base64 => {
    const bytes = Uint8Array.from(atob(base64), char => char.charCodeAt(0));
    const file = new File([bytes], '75-d-major-bright.wav', { type: 'audio/wav' });
    const transfer = new DataTransfer(); transfer.items.add(file);
    document.querySelector('.dropzone').dispatchEvent(new DragEvent('drop', { bubbles: true, dataTransfer: transfer }));
  }, dropped);
  assert.equal(await page.locator('[data-tool-output]').getAttribute('data-state'), 'ready');
  await page.locator('[data-tool-run]').click();
  await page.locator('[data-state="success"]').waitFor({ timeout: 30000 });
  assert.match(await page.locator('.metric').nth(1).innerText(), /D major/);
  const events = await page.evaluate(() => window.__events.map(event => event[1]));
  for (const event of ['task_start', 'readable_file', 'task_complete', 'check_play']) assert.ok(events.includes(event), event);
  assert.deepEqual(uploads, [], 'Audio should not trigger a POST request');
  assert.deepEqual(errors, [], 'Browser console/page errors');
  console.log(JSON.stringify({ results, testedErrors: invalidCases.map(x => x[0]).concat('too-large.wav'), raceCancelAndDrop: 'passed', events: [...new Set(events)], uploads, errors }, null, 2));
  await browser.close();
})().catch(error => { console.error(error); process.exit(1); });
