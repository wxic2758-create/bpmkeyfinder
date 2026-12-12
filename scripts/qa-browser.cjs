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
  assert.ok(
    existsSync(join(fixtures, cases[0][0])),
    `First run: node scripts/qa-generate-audio.mjs ${fixtures}`,
  );
  const browser = await chromium.launch({ headless: true, executablePath: chrome, args: ['--no-sandbox'] });
  const context = await browser.newContext({
    locale: 'en-US',
    viewport: { width: 1440, height: 900 },
    permissions: ['clipboard-read', 'clipboard-write'],
  });
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  const errors = [],
    uploads = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('request', (request) => {
    if (request.method() !== 'GET' && !request.url().includes('/_next/'))
      uploads.push([request.method(), request.url()]);
  });
  await page.goto(base + '/studio/', { waitUntil: 'networkidle' });
  await page.locator('.language-control select').selectOption('en');
  await page.evaluate(() => {
    window.__events = [];
    window.gtag = (...args) => window.__events.push(args);
  });
  const results = [];
  if (existsSync(join(fixtures, '120-c-major-pluck.mp3')))
    cases.push(['120-c-major-pluck.mp3', 120, 'C major']);
  else {
    try {
      execFileSync('ffmpeg', [
        '-hide_banner',
        '-loglevel',
        'error',
        '-y',
        '-i',
        join(fixtures, '120-c-major-pluck.wav'),
        join(fixtures, '120-c-major-pluck.mp3'),
      ]);
      cases.push(['120-c-major-pluck.mp3', 120, 'C major']);
    } catch {
      console.log('ffmpeg unavailable: MP3 browser fixture skipped');
    }
  }
  const choose = (values) => page.locator('input[type=file]').setInputFiles(values);
  const button = (name) => page.getByRole('button', { name, exact: true });
  const success = () => page.locator('[data-state=success]').waitFor({ timeout: 12000 });
  const failure = () => page.locator('[data-state=error]').waitFor({ timeout: 12000 });
  const reset = () => page.locator('.deck-controls .text-btn').click();
  const path = (name) => join(fixtures, name);
  const source = path('120-c-major-pluck.wav');
  const picker = page.waitForEvent('filechooser');
  await button('Choose files').click();
  assert.ok((await picker).isMultiple());
  assert.equal(await page.locator('[data-state=idle]').count(), 1);
  for (const ext of ['flac', 'm4a']) {
    const name = '120-c-major-pluck.' + ext;
    try {
      execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-i', source, path(name)]);
      cases.push([name, 120, 'C major']);
    } catch {
      console.log('No ffmpeg fixture for ' + ext);
    }
  }
  for (const [name, targetBpm, targetKey] of cases) {
    if (results.length) await reset();
    await choose(path(name));
    await success();
    const bpm = Number(await page.locator('.metric strong').nth(0).innerText());
    const key = await page.locator('.metric strong').nth(1).innerText();
    results.push({ name, bpm, key });
    assert.ok(Math.abs(bpm - targetBpm) <= 2, name + ': ' + bpm);
    assert.equal(key, targetKey, name + ': ' + key);
  }
  await button('Play audio').click();
  await button('Pause').click();
  await button('Resume').click();
  await page.locator('[data-clicks=alternate]').click();
  assert.equal(await page.locator('[data-clicks=alternate]').getAttribute('aria-pressed'), 'true');
  await button('Copy result').click();
  await button('Copied').waitFor();
  assert.match(await page.evaluate(() => navigator.clipboard.readText()), /^60 BPM · C major · 8B$/);
  await button('Analyze again').click();
  await success();
  const invalidCases = [
    ['invalid.mp3', /decode/i],
    ['silent.wav', /silent/i],
    ['short.wav', /under 4 seconds/i],
    ['long.wav', /exceeds 10 minutes/i],
    ['too-large.wav', /exceeds 25 MB/i],
  ];
  for (const [name, pattern] of invalidCases) {
    await reset();
    await choose(path(name));
    await failure();
    assert.match(await page.locator('.tool-output').innerText(), pattern);
  }
  await reset();
  await choose(Array(13).fill(source));
  await page.getByText(/choose up to 12 tracks at a time/i).waitFor();
  await page.locator('[data-tool-sample]').click();
  await success();
  const dropped = readFileSync(path('75-d-major-bright.wav')).toString('base64');
  await page.evaluate((base64) => {
    const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
    const transfer = new DataTransfer();
    transfer.items.add(new File([bytes], '75-d-major-bright.wav', { type: 'audio/wav' }));
    document
      .querySelector('.dropzone')
      .dispatchEvent(new DragEvent('drop', { bubbles: true, dataTransfer: transfer }));
  }, dropped);
  await success();
  assert.match(await page.locator('.metric').nth(1).innerText(), /D major/);
  await reset();
  // Hold the worker for the next selection so cancellation and rapid replacement
  // exercise a real in-flight request regardless of CPU speed.
  await page.evaluate(() => {
    window.RealWorker = window.Worker;
    window.Worker = class extends Worker {
      postMessage(...args) {
        setTimeout(() => super.postMessage(...args), 650);
      }
    };
  });
  await choose(path(cases[0][0]));
  await button('Cancel analysis').click();
  assert.equal(await page.locator('[data-state=ready]').count(), 1);
  await button('Analyze again').click();
  await page.locator('[data-state=running]').waitFor();
  await choose(path('90-d-minor-bright.wav'));
  await success();
  assert.match(await page.locator('.metric').nth(1).innerText(), /D minor/);
  await page.evaluate(() => {
    window.Worker = window.RealWorker;
  });
  await reset();
  await choose([path('invalid.mp3'), source, path('90-d-minor-bright.wav')]);
  await page.locator('.tracklist h3').filter({ hasText: '2/3' }).waitFor();
  const sort = page.locator('.queue-heading select');
  const list = () => page.locator('.queue-line bdi').allTextContents();
  const ascending = ['90-d-minor-bright.wav', '120-c-major-pluck.wav', 'invalid.mp3'];
  const descending = [ascending[1], ascending[0], ascending[2]];
  for (const [direction, expected] of [
    ['tempo-down', descending],
    ['key-down', descending],
    ['key-up', ascending],
    ['tempo-up', ascending],
  ]) {
    await sort.selectOption(direction);
    assert.deepEqual(await list(), expected);
  }
  await page.locator('.queue-line button').filter({ hasText: '120-c-major' }).click();
  await success();
  await button('Preview transition').click();
  await page.locator('.blend button').filter({ hasText: 'Pause' }).click();
  const csvFile = page.waitForEvent('download');
  await button('Export CSV').click();
  const csv = readFileSync(await (await csvFile).path(), 'utf8');
  assert.match(csv, /120-c-major-pluck.wav.*120,.*8B/);
  assert.match(csv, /90-d-minor-bright.wav.*90,.*7A/);
  assert.doesNotMatch(csv, /invalid/);
  assert.ok(csv.indexOf('90-d-minor-bright.wav') < csv.indexOf('120-c-major-pluck.wav'));
  await sort.selectOption('added');
  assert.deepEqual(await list(), [ascending[2], ascending[1], ascending[0]]);
  await button('Save').click();
  assert.doesNotMatch(await page.evaluate(() => JSON.stringify(localStorage)), /\.wav|\.mp3/);
  await button('Share card').click();
  await page.locator('.swatches button').nth(1).click();
  await page.locator('.postcard>img').waitFor();
  const imgFile = page.waitForEvent('download');
  await button('Save image').click();
  const file = await imgFile;
  const png = await require('sharp')(await file.path())
    .ensureAlpha()
    .raw()
    .toBuffer();
  const qr = require('jsqr')(new Uint8ClampedArray(png), 1080, 1350);
  const image = await require('sharp')(await file.path()).metadata();
  assert.equal(image.width, 1080);
  assert.equal(image.height, 1350);
  await button('Copy link').click();
  await button('Copied').waitFor();
  const link = await page.evaluate(() => navigator.clipboard.readText());
  assert.equal(qr?.data, link, 'QR code resolves to exact share URL');
  assert.equal(link, new URL('/studio/#mix=120-8B-1', base).href);
  await page.keyboard.press('Escape');
  const receiver = await browser.newPage({ locale: 'en-US', viewport: { width: 390, height: 844 } });
  receiver.on('pageerror', (e) => errors.push(e.message));
  await receiver.goto(link, { waitUntil: 'networkidle' });
  await receiver.getByText('Your friend’s beat').waitFor();
  await receiver.locator('.album-info').nth(1).click();
  await receiver.getByText('Compatible keys').waitFor();
  assert.match(await receiver.locator('.comparison').innerText(), /\+3\.4%/);
  await receiver.getByText('Make a reply card').click();
  await receiver.locator('.postcard>img').waitFor();
  await receiver.getByText('Our two-track mix').waitFor();
  const duetImage = receiver.waitForEvent('download');
  await receiver.getByRole('button', { name: 'Save image' }).click();
  const duetPng = await require('sharp')(await (await duetImage).path())
    .ensureAlpha()
    .raw()
    .toBuffer();
  const duetQr = require('jsqr')(new Uint8ClampedArray(duetPng), 1080, 1350);
  const pairLink = new URL('/studio/#mix=116-8A-1~120-8B-1', base).href;
  assert.equal(duetQr?.data, pairLink);
  await receiver.locator('.card-preview .icon').click();
  await receiver.locator('.include-track input').uncheck();
  await receiver.locator('.postcard>img').waitFor();
  assert.match(await receiver.locator('.postcard>img').getAttribute('alt'), /^116 BPM/);
  await receiver.reload({ waitUntil: 'networkidle' });
  await receiver.locator('.library-btn').click();
  await receiver.locator('.shelf').getByText('Our two-track mix').waitFor();
  await receiver.locator('.shelf').getByText('Compare').click();
  await receiver.locator('.reference').getByText('Play both generated melodies').click();
  await receiver.locator('.reference').getByText('Pause').click();
  await receiver.close();
  const third = await browser.newPage({ locale: 'en-US', viewport: { width: 320, height: 716 } });
  third.on('pageerror', (e) => errors.push(e.message));
  await third.goto(pairLink, { waitUntil: 'networkidle' });
  await third.locator('.reference').getByText('Our two-track mix').waitFor();
  assert.ok(await third.evaluate(() => document.body.scrollWidth <= innerWidth));
  await third.locator('.album-info').first().click();
  await third.getByText('Make a reply card').click();
  const poster = third.locator('.postcard>img');
  await poster.waitFor();
  assert.match(await poster.getAttribute('alt'), /^116 BPM .*→ 120 BPM/);
  const image3 = third.waitForEvent('download');
  await third.getByRole('button', { name: 'Save image' }).click();
  const png3 = await require('sharp')(await (await image3).path())
    .ensureAlpha()
    .raw()
    .toBuffer();
  const link3 = require('jsqr')(new Uint8ClampedArray(png3), 1080, 1350);
  assert.equal(
    link3?.data,
    new URL('/studio/#mix=120-8B-0~116-8A-1', base).href,
    'A third pick drops the original reference.',
  );
  await third.close();
  const events = await page.evaluate(() => window.__events.map((event) => event[1]));
  for (const event of [
    'task_start',
    'readable_file',
    'task_complete',
    'check_play',
    'card_save',
    'invite_copy',
    'transition_play',
    'csv_download',
  ])
    assert.ok(events.includes(event), event);
  assert.doesNotMatch(await page.evaluate(() => JSON.stringify(window.__events)), /\.mp3|\.wav|#mix/);
  await page.reload({ waitUntil: 'networkidle' });
  await page.locator('.library-btn').click();
  await button('Compare').click();
  await page.locator('.reference').waitFor();
  await page.locator('.library-btn').click();
  await button('Remove').click();
  assert.equal(await page.locator('.shelf').count(), 0);
  await page.keyboard.press('Escape');
  await page.locator('.masthead a[href="/tap-tempo/"]').click();
  for (let i = 0; i < 4; i++) {
    await page.keyboard.press('Space');
    await page.waitForTimeout(240);
  }
  assert.match(await page.locator('.tapper output').innerText(), /\d+ BPM/);
  await page.keyboard.press('Escape');
  await page.locator('.masthead a[href="/camelot-wheel/"]').click();
  await page.locator('.wheel button').nth(19).click();
  assert.match(await page.locator('.wheel strong').innerText(), /C major/);
  assert.equal(await page.locator('.wheel [data-near=true]').count(), 3);
  assert.deepEqual(uploads, [], 'Audio should not trigger a POST request');
  assert.deepEqual(errors, [], 'Browser console/page errors');
  console.log(
    JSON.stringify(
      { results, errors, uploads, events: [...new Set(events)], raceCancelDropBatchShareSave: 'passed' },
      null,
      2,
    ),
  );
  await browser.close();
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
