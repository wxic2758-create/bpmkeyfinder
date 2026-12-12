// Exercise the invitation loop against a local build. No audio or messages leave the browser.
const { chromium, webkit } = require('playwright-core');
const assert = require('node:assert/strict');
const { mkdirSync, readdirSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');
const sharp = require('sharp');
const jsQR = require('jsqr');
const root = new URL(process.env.TUNEBPMKEY_TEST_URL || 'http://127.0.0.1:3000');
assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(root.hostname));
const base = root.origin;
const fixtures = process.env.TUNEBPMKEY_FIXTURES || '/tmp/tunebpmkey-fixtures';
const evidence = process.env.TUNEBPMKEY_EVIDENCE;
const chrome = process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const issues = [];
const observations = [];
const single = '120-8B-0';
const pair = '116-8A-1~120-8B-0';
const storageKey = 'tunebpmkey-prints-v1';
const editor = '.postcard>img';
const sample = '[data-tool-sample]';
const mainAction = '.card-actions .primary';
const close = '.sheet-pad > .bar button.icon';
const narrow = { width: 320, height: 568 };
const small = { width: 375, height: 667 };
const invite = (code, value) => (code === 'en' ? '' : '/' + code) + '/studio/#mix=' + value;
const getEvents = (page) => page.evaluate(() => window.auditEvents);
const go = async (page, path) => {
  await page.goto(base + path, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  if (path.includes('#mix=')) await page.locator('.reference').waitFor();
  else if (/^\/([^/]+\/)?$/.test(path) && !/tap-tempo|camelot-wheel|pricing/.test(path))
    await page.locator('.continue-mix:not(.waiting)').waitFor();
};
async function shot(page, name) {
  if (!evidence) return;
  mkdirSync(evidence, { recursive: true });
  await page.screenshot({ path: join(evidence, name + '.png'), animations: 'disabled' });
}
async function fixture(browser, size = narrow) {
  const context = await browser.newContext({
    viewport: size,
    locale: 'en-US',
    hasTouch: true,
    isMobile: true,
  });
  await context.route('**/*', (route) => {
    const req = route.request();
    if (req.method() !== 'GET' || ![base, 'null'].includes(new URL(req.url()).origin)) {
      issues.push([req.method(), req.resourceType(), new URL(req.url()).pathname]);
      return route.abort();
    }
    return route.continue();
  });
  await context.addInitScript(() => {
    window.auditEvents = [];
    window.gtag = (kind, event, fields) => {
      if (kind === 'event') window.auditEvents.push({ event, fields });
    };
    window.__copy = [];
    window.__share = [];
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        writeText: async (value) => {
          if (window.denyCopy) throw new DOMException('No access', 'NotAllowedError');
          window.__copy.push(value);
        },
      },
    });
    Object.defineProperty(navigator, 'share', { value: undefined, writable: true, configurable: true });
  });
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  page.on('pageerror', (error) => issues.push([page.url(), error.message]));
  return page;
}
async function stable(page) {
  await page.evaluate(async () => {
    await document.fonts.ready;
    // Include any automatic scrolling that follows result rendering.
    let last = -1,
      unchanged = 0;
    for (let frame = 0; frame < 65 && unchanged < 5; frame++) {
      await new Promise((resolve) => requestAnimationFrame(resolve));
      if (last === scrollY) unchanged++;
      else unchanged = 0;
      last = scrollY;
    }
  });
}
async function within(page, selector, label) {
  const items = await page.locator(selector).evaluateAll((els) =>
    els.map((el) => {
      const { top, left, bottom, right, width, height } = el.getBoundingClientRect();
      const hit = el.contains(document.elementFromPoint(left + width / 2, top + height / 2));
      return {
        top: Math.round(top),
        bottom: Math.round(bottom),
        left: Math.round(left),
        right: Math.round(right),
        hit,
        visible:
          top >= -1 &&
          left >= -1 &&
          right <= innerWidth + 1 &&
          bottom <= innerHeight + 1 &&
          width >= 24 &&
          height >= 24,
      };
    }),
  );
  assert.ok(
    items.length && items.every((item) => item.visible && item.hit),
    label + ' ' + selector + ' ' + JSON.stringify(items),
  );
  return items;
}
async function fits(page, label) {
  const overflow = await page.evaluate(() =>
    [document.documentElement, document.body, ...document.querySelectorAll('dialog,.sheet-pad,.postcard')]
      .filter((n) => n.scrollWidth > innerWidth + 1)
      .map((n) => [n.tagName, n.className, n.scrollWidth, innerWidth]),
  );
  assert.deepEqual(overflow, [], label);
}
async function qr(page, name) {
  await page.locator(editor).waitFor();
  const bytes = await page.locator(editor).evaluate(async (img) => {
    await img.decode();
    const reader = new FileReader();
    const loaded = new Promise((resolve) => (reader.onload = () => resolve(reader.result.split(',')[1])));
    reader.readAsDataURL(await (await fetch(img.src)).blob());
    return loaded;
  });
  const file = Buffer.from(bytes, 'base64');
  if (evidence && name) writeFileSync(join(evidence, name + '.png'), file);
  const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  assert.deepEqual([info.width, info.height], [1080, 1350]);
  const value = jsQR(new Uint8ClampedArray(data), info.width, info.height)?.data;
  assert.ok(value, 'Image needs a readable QR');
  return value;
}
async function openEditor(page, selector, label) {
  const trigger = page.locator(selector);
  await trigger.focus();
  await trigger.press('Enter');
  await page.locator(editor).waitFor();
  assert.ok(
    await page.locator(close).evaluate((el) => el === document.activeElement),
    label + ' initial focus',
  );
  await within(page, '.card-actions button', label);
  await fits(page, label);
}
async function exitEditor(page, selector) {
  await page.keyboard.press('Escape');
  await page.locator('dialog').waitFor({ state: 'detached' });
  assert.ok(
    await page.locator(selector).evaluate((el) => el === document.activeElement),
    'restore focus to ' + selector,
  );
}
async function invitationSizes(browser) {
  const page = await fixture(browser);
  for (const [width, height] of [
    [320, 568],
    [360, 740],
    [375, 667],
    [390, 844],
    [430, 932],
  ]) {
    await page.setViewportSize({ width, height });
    for (const value of [single, pair]) {
      const label = width + '-' + (value === single ? 'single' : 'pair');
      await page.goto('about:blank');
      await go(page, invite('zh-CN', value));
      await stable(page);
      await shot(page, label + '-open');
      await within(page, '.reply-pad .melody-reply', label);
      await within(page, sample, label);
      await page.locator(sample).click();
      await page.locator('.reply-cta').waitFor();
      await stable(page);
      await shot(page, label + '-matched');
      const [pos] = await within(page, '.reply-cta', label);
      await fits(page, label);
      await openEditor(page, '.reply-cta', label);
      await shot(page, label + '-reply');
      const record = { label, height, top: pos.top, bottom: pos.bottom };
      observations.push(record);
      console.log(label, pos.top + '–' + pos.bottom + ' / ' + height);
      const events = await getEvents(page);
      assert.ok(events.some((e) => e.event === 'invite_match' && e.fields.source === 'sample'));
      assert.ok(events.some((e) => e.event === 'invite_reply_open' && e.fields.entry === 'reply'));
      assert.ok(!events.some((e) => ['invite_copy', 'invite_shared', 'card_download'].includes(e.event)));
      if (width === 375) {
        const url = await qr(page, label + '-art');
        const join = value === single ? '116-8A-1~120-8B-0' : '84-7A-2~116-8A-1';
        assert.equal(url, base + invite('zh-CN', join));
        await page.locator(mainAction).click();
        const caption = await page.evaluate(() => window.__copy.at(-1));
        assert.ok(caption.endsWith('\n' + url) && caption.includes('第三首'));
      }
      await exitEditor(page, '.reply-cta');
    }
  }
  await page.context().close();
}
async function pairAndRetention(browser) {
  const page = await fixture(browser, small);
  const loc = (selector) => page.locator(selector);
  await go(page, '/zh-CN/');
  await shot(page, 'home');
  await loc('.preview-pair').click();
  await loc('[data-deck=B][data-state=success]').waitFor();
  await page.waitForFunction(() => document.querySelector('.blend-progress progress')?.value > 0);
  assert.match(await loc('.blend-note').innerText(), /原速/);
  const elapsed = await loc('.blend-progress progress').evaluate((el) => el.value);
  await page.waitForFunction((v) => document.querySelector('.blend-progress progress')?.value > v, elapsed);
  await loc('.blend-toggle').click();
  const comparison = loc('.pair-listen .comparison');
  const check = async () => {
    const text = await comparison.innerText();
    assert.match(text, /-4 BPM/);
    assert.match(text, /\+3\.4%/);
    assert.doesNotMatch(text, /-62/);
  };
  await check();
  await loc('[data-deck=B] [data-clicks=alternate]').click();
  await check();
  assert.match(await comparison.innerText(), /58 ×2 = 116/);
  assert.match(await loc('.inline-tempo').innerText(), /-4 BPM/);
  await shot(page, 'half-speed');
  await loc('[data-deck=B] [data-clicks=primary]').click();
  await check();
  for (const [selector, caption, token] of [
    ['.share-pair', '分享双曲合辑', pair],
    ['[data-deck=A] .result-actions .primary', '只分享 A', single],
    ['[data-deck=B] .result-actions .primary', '只分享 B', '116-8A-1'],
  ]) {
    assert.equal((await loc(selector).innerText()).trim(), caption);
    await openEditor(page, selector, caption);
    assert.equal(await qr(page), base + invite('zh-CN', token), caption);
    await exitEditor(page, selector);
  }
  await loc('.library-btn').click();
  await loc('.save-candidate').click();
  await loc('.shelf').waitFor();
  assert.deepEqual(await page.evaluate((k) => JSON.parse(localStorage.getItem(k)), storageKey), [pair]);
  await page.keyboard.press('Escape');
  await page.reload();
  await loc('.resume-beat').waitFor();
  await shot(page, 'return-home');
  await loc('.resume-beat').click();
  await loc('.reference').waitFor();
  assert.equal(page.url(), base + '/zh-CN/studio/#saved=' + pair);
  assert.equal(await loc('.reference.invited').count(), 0);
  await stable(page);
  await shot(page, 'return-studio');
  await within(page, '.reference .motif', 'return to saved reference');
  const stages = await getEvents(page);
  assert.equal(stages.filter((e) => e.event === 'saved_available').length, 1);
  assert.ok(stages.some((e) => e.event === 'saved_open' && e.fields.entry === 'continue'));
  assert.ok(!stages.some((e) => e.event === 'invite_open'));
  await loc(sample).click();
  await loc('.reply-cta').waitFor();
  assert.equal((await loc('.reply-cta').innerText()).trim(), '分享双曲合辑');
  await openEditor(page, '.reply-cta', 'return mix');
  assert.equal(await qr(page), base + invite('zh-CN', '84-7A-2~116-8A-1'));
  assert.ok(!(await getEvents(page)).some((e) => /^invite_(reply_open|match)$/.test(e.event)));
  await page.context().close();
  console.log('Beat gap, progress, pair/A/B QR, focus and saved return passed.');
}

async function melodyAndSharing(browser) {
  const page = await fixture(browser);
  const loc = (selector) => page.locator(selector);
  await go(page, '/zh-CN/');
  await openEditor(page, '.continue-mix .melody-reply', 'daily');
  await shot(page, 'daily');
  const melody = await qr(page);
  assert.match(melody, /studio\/#mix=[^~]+~[^~]+$/);
  await loc('.card-preview .motif').click();
  await loc('.card-preview .motif').filter({ hasText: '暂停' }).waitFor();
  await loc('.card-preview .motif').click();
  await loc('.postcard .card-preview .icon').click();
  await loc('.postcard .card-preview .icon[aria-pressed=true]').waitFor();
  assert.equal(await qr(page), melody, 'first save must not close the daily editor');
  await loc('.postcard .card-preview .icon').click();
  await exitEditor(page, '.continue-mix .melody-reply');
  await go(page, invite('zh-CN', single));
  const trigger = '.reply-pad .melody-reply';
  await openEditor(page, trigger, 'melody');
  for (const [i, code] of ['8A', '7B', '9B'].entries()) {
    await loc('.swatches button').nth(i).click();
    await loc('.swatches button[aria-pressed=true] .lucide-square').waitFor();
    const url = base + invite('zh-CN', '120-' + code + '-' + i + '~120-8B-0');
    assert.equal(await qr(page, 'melody-' + i), url);
    assert.ok((await loc('.swatches button').nth(i).getAttribute('aria-pressed')) === 'true');
    assert.equal(await loc('.include-track input').isChecked(), true);
  }
  await page.evaluate(() => (window.denyCopy = true));
  await loc(mainAction).click();
  const text = await loc('.card-actions textarea').inputValue();
  assert.ok(
    text.includes('花开') &&
      text.includes('不用准备音频') &&
      text.includes('第三首') &&
      text.endsWith('#mix=120-9B-2~120-8B-0'),
  );
  assert.deepEqual(await page.evaluate(() => window.__copy), []);
  await within(page, '.card-actions button', 'fallback');
  await page.evaluate(() => (window.denyCopy = false));
  await loc(mainAction).click();
  await loc('.return-prompt').waitFor();
  await within(page, '.card-actions button', 'after copy');
  assert.deepEqual(await page.evaluate(() => window.__copy), [text]);
  await shot(page, 'after-copy');
  await loc('.return-prompt button').click();
  assert.deepEqual(await page.evaluate((k) => JSON.parse(localStorage.getItem(k)), storageKey), [
    '120-9B-2~120-8B-0',
  ]);
  await exitEditor(page, trigger);
  await page.evaluate(() => {
    window.shareMode = 'cancel';
    navigator.canShare = (data) => data.files?.[0]?.type === 'image/png';
    navigator.share = async (data) => {
      if (window.shareMode === 'cancel') throw new DOMException('Dismissed', 'AbortError');
      if (window.shareMode === 'deny') throw new DOMException('No', 'NotAllowedError');
      window.__share.push({ url: data.url, file: data.files?.[0]?.name, caption: data.text });
    };
  });
  await openEditor(page, trigger, 'native');
  await within(page, '.card-actions button', 'native');
  const expected = await qr(page);
  await loc(mainAction).click();
  await stable(page);
  assert.deepEqual(await page.evaluate(() => window.__copy), [text]);
  assert.deepEqual(await page.evaluate(() => window.__share), []);
  assert.equal(await loc('textarea,.return-prompt').count(), 0);
  assert.ok(!(await getEvents(page)).some((e) => e.event === 'invite_shared'));
  await page.evaluate(() => (window.shareMode = 'deny'));
  await loc(mainAction).click();
  assert.ok((await loc('textarea').inputValue()).endsWith(expected));
  await page.evaluate(() => (window.shareMode = 'ok'));
  await loc(mainAction).click();
  const [sent] = await page.evaluate(() => window.__share);
  assert.equal(await loc('textarea').count(), 0);
  assert.ok(sent.caption.includes('午夜') && sent.caption.includes('不用准备音频'));
  assert.equal(sent.file, 'TuneBPMKey.png');
  assert.equal(sent.url, expected);
  const events = await getEvents(page);
  assert.equal(events.filter((e) => e.event === 'invite_shared').length, 1);
  assert.equal(events.filter((e) => e.event === 'invite_copy').length, 1);
  assert.ok(events.some((e) => e.event === 'card_save' && e.fields.entry === 'after_share'));
  assert.ok(events.some((e) => e.event === 'invite_match' && e.fields.source === 'melody'));
  assert.doesNotMatch(JSON.stringify(events), /https?:|#mix|#saved|8B|9B|\.wav|\.mp3/);
  await page.context().close();
  console.log('Daily beat, all mood QRs, denied clipboard, cancellation, Web Share stub and privacy passed.');
}

async function recoveryAndPlayback(browser) {
  const page = await fixture(browser, { width: 1366, height: 768 });
  const loc = (selector) => page.locator(selector);
  const files = (names) => names.map((n) => join(fixtures, n));
  const good = ['120-c-major-pluck.wav', '90-d-minor-bright.wav', '150-d-minor-bright.wav'];
  await go(page, '/studio/');
  await loc('input[type=file]').setInputFiles(files([...good, 'short.wav', 'invalid.mp3']));
  await loc('.queue-heading h3').filter({ hasText: 'To replace 2' }).waitFor();
  const jump = loc('.jump-queue');
  assert.ok((await jump.innerText()).includes('5'));
  await jump.click();
  await stable(page);
  assert.equal(await page.evaluate(() => document.activeElement.className), 'tracklist');
  await within(page, '.queue-heading select', 'queue');
  await shot(page, 'queue');
  const replace = async (name, file) => {
    await loc('.queue-line button').filter({ hasText: name }).first().click();
    const update = loc('.progress .primary');
    assert.equal(await update.innerText(), 'Replace file');
    const next = page.waitForEvent('filechooser');
    await update.click();
    const choice = await next;
    assert.equal(choice.isMultiple(), false);
    await choice.setFiles(join(fixtures, file));
    await loc('[data-state=success]').waitFor();
    assert.equal(await loc('.queue-line').count(), 5);
    assert.equal(await loc('.queue-line bdi').filter({ hasText: name }).count(), 0);
  };
  await replace('short.wav', '60-a-minor-pluck.wav');
  await loc('.queue-heading h3').filter({ hasText: 'To replace 1' }).waitFor();
  await replace('invalid.mp3', '75-d-major-bright.wav');
  assert.deepEqual(await loc('.queue-line bdi').allTextContents(), [
    ...good,
    '60-a-minor-pluck.wav',
    '75-d-major-bright.wav',
  ]);
  assert.match(await loc('.queue-heading h3').innerText(), /5\/5/);
  await loc('.result-actions .primary').click();
  await loc(editor).waitFor();
  await loc(mainAction).click();
  assert.doesNotMatch(await page.evaluate(() => window.__copy.at(-1)), /wav|mp3|pluck|bright/);
  assert.doesNotMatch(JSON.stringify(await getEvents(page)), /wav|mp3|pluck|bright|#mix|#saved/);
  await page.keyboard.press('Escape');
  await go(page, '/');
  const explain = loc('details').filter({ has: loc('.tempo-example') });
  await explain.locator('summary').click();
  const buttons = explain.locator('button');
  for (let i = 0; i < 3; i++) {
    await buttons.nth(i).click();
    await buttons.nth(i).and(loc('[aria-pressed=true]')).waitFor();
    assert.equal(await explain.locator('[aria-pressed=true]').count(), 1);
  }
  await explain.locator('summary').click();
  await page.waitForFunction(() => !document.querySelector('.tempo-example [aria-pressed=true]'));
  await page.context().close();
  console.log('Queue focus, two invalid-file replacements, privacy and interactive tempo example passed.');
}

async function scenery(browser) {
  const page = await fixture(browser);
  const paths = () =>
    page.evaluate(() =>
      performance
        .getEntriesByType('resource')
        .filter(({ name }) => name.includes('/records/valley-'))
        .map(({ name, initiatorType }) => [new URL(name).pathname, initiatorType]),
    );
  await go(page, '/');
  assert.deepEqual(await paths(), [], 'No mountains on the home page');
  for (const [width, image] of [
    [375, 'mobile'],
    [740, 'mobile'],
    [741, '1200'],
    [1110, '1200'],
    [1111, '2172'],
    [1366, '2172'],
  ]) {
    await page.goto('about:blank');
    await page.setViewportSize({ width, height: 780 });
    await go(page, invite('zh-CN', single));
    await stable(page);
    assert.deepEqual(await paths(), [['/records/valley-' + image + '.webp', 'link']], String(width));
  }
  await page.context().close();
  console.log('Exactly one media-matched preload per studio viewport, none on the homepage.');
}

async function locales(browser) {
  const codes = readdirSync('locales')
    .filter((file) => file.endsWith('.json'))
    .map((file) => file.slice(0, -5));
  const widths = [];
  const failures = [];
  await Promise.all(
    Array.from({ length: 3 }, async () => {
      const page = await fixture(browser);
      while (codes.length) {
        const code = codes.shift();
        try {
          await go(page, invite(code, pair));
          await fits(page, code);
          await within(page, '.reply-pad .melody-reply', code + ' first view');
          await within(page, '.language-control select', code + ' language');
          assert.equal(await page.locator('.language-control select').inputValue(), code);
          const trigger = '.reply-pad .melody-reply';
          await page.locator(trigger).click();
          await page.locator(editor).waitFor();
          await fits(page, code + ' melody card');
          await within(page, '.card-actions button', code + ' actions');
          if (['ar', 'ja', 'de', 'hi', 'he', 'th', 'en', 'fr-FR', 'uk', 'vi', 'tr'].includes(code)) {
            await shot(page, code + '-compose');
            const url = await qr(page, code + '-card');
            assert.equal(new URL(url).pathname, code === 'en' ? '/studio/' : '/' + code + '/studio/');
          }
          await page.keyboard.press('Escape');
          await page.locator(sample).click();
          await page.locator('.reply-cta').waitFor();
          await stable(page);
          await fits(page, code + ' reply');
          await within(page, '.reply-cta', code + ' reply');
          widths.push(code);
        } catch (error) {
          failures.push([code, error.message.slice(0, 210)]);
          await shot(page, 'issue-' + code);
        }
      }
      await page.context().close();
    }),
  );
  assert.deepEqual(failures, []);
  assert.equal(widths.length, 36);
  console.log('36 languages at 320 × 568, new replies, editor actions, overflow and sample QR scans passed.');
}

async function main() {
  const browser =
    process.env.TUNEBPMKEY_TEST_ENGINE === 'webkit'
      ? await webkit.launch()
      : await chromium.launch({ executablePath: chrome });
  try {
    const suites = [
      invitationSizes,
      pairAndRetention,
      melodyAndSharing,
      recoveryAndPlayback,
      scenery,
      locales,
    ];
    const tests = process.argv.slice(2);
    for (const test of tests)
      assert.ok(
        suites.some((fn) => fn.name === test),
        'Unknown relay test ' + test,
      );
    if (evidence) mkdirSync(evidence, { recursive: true });
    for (const test of suites) if (!tests.length || tests.includes(test.name)) await test(browser);
    assert.deepEqual(issues, []);
    if (evidence && observations.length)
      writeFileSync(join(evidence, 'sizes.json'), JSON.stringify(observations, null, 2));
  } finally {
    await browser.close();
  }
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
