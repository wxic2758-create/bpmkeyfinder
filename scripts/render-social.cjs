// Render the actual two-deck artwork as a still, including its CSS gradients.
// Use the local English preview after 'npm run build', then rebuild with the new JPEG.
const { chromium } = require('playwright-core');
const base = process.env.TUNEBPMKEY_TEST_URL || 'http://127.0.0.1:3000';
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  });
  try {
    const page = await browser.newPage({ locale: 'en-US', viewport: { width: 1200, height: 630 } });
    await page.goto(base, { waitUntil: 'networkidle' });
    await page.evaluate(() => {
      const brand = document.querySelector('.wordmark').cloneNode(true);
      const artwork = document.querySelector('.sleeve').cloneNode(true);
      const title = document.createElement('h1');
      title.append('Free BPM', document.createElement('br'), 'and key finder');
      const promise = document.createElement('p');
      promise.textContent = 'Check the beat. Pick the next track.';
      const wrap = document.createElement('main');
      wrap.append(brand, title, promise, artwork);
      document.body.replaceChildren(wrap);
    });
    await page.addStyleTag({
      content: `
      body{background:#3e50ee;color:white}
      main{margin:0;position:relative;height:630px;width:1200px;display:block;padding:0}
      main .wordmark, main h1, main p{font-family:'DM Sans Variable', sans-serif;position:absolute;color:white;left:68px;margin:0}
      main .wordmark{font-size:40px;top:57px;letter-spacing:-.055em;gap:14px}
      .wordmark img{width:50px;height:50px;filter:brightness(75%) contrast(165%) hue-rotate(6deg)}
      main h1{top:202px;line-height:1;font-size:94px;letter-spacing:-.067em;font-weight:760}
      main p{bottom:78px;font-size:32px;line-height:1.2;letter-spacing:-.03em;font-weight:530}
      main .sleeve{position:absolute;right:53px;top:63px;width:438px;height:506px}
      main .pressing{width:336px;box-shadow:0 22px 30px #0d153a52}
      main .pressing+.pressing{inset:auto 0 0 auto}
      main .pressing i{font:780 54px/1 'DM Sans Variable',sans-serif}
    `,
    });
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: 'public/records/social.jpg', type: 'jpeg', quality: 94 });
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
