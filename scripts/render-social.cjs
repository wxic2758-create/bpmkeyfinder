// Render static public link previews from the same artwork and translations as the tool.
// Run with "npm run render:social" after changing a headline. No server or user data is used.
const { chromium } = require('playwright-core');
const sharp = require('sharp');
const { readFileSync, readdirSync, mkdirSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');

const records = 'public/records';
const font = (name) =>
  'data:font/woff2;base64,' +
  readFileSync(
    'node_modules/@fontsource-variable/dm-sans/files/dm-sans-' + name + '-wght-normal.woff2',
  ).toString('base64');
const css = `
  @font-face{font-family:DM;src:url(${font('latin')});font-weight:100 1000}
  @font-face{font-family:DM;src:url(${font('latin-ext')});font-weight:100 1000;unicode-range:U+0100-024F,U+1E00-1EFF}
  *{box-sizing:border-box;margin:0}
  body{background:radial-gradient(62% 130% at 87% 0%,#637dfa,transparent),linear-gradient(120deg,#182895,#394deb 52%,#3248dc);color:#fff;font-family:DM,system-ui,sans-serif}
  main{position:relative;width:1200px;height:630px;overflow:hidden}
  main:after,main:before{content:"";position:absolute;border-radius:50%;width:766px;height:766px;right:-176px;top:-80px;border:1px solid #ffffff28;z-index:-1}
  main:after{width:936px;height:936px;right:-260px;top:-169px}
  main:dir(rtl):after,main:dir(rtl):before{left:-176px;right:auto}
  main:dir(rtl):after{left:-260px}
  header,section,footer{position:absolute;inset-inline-start:66px}
  header{display:flex;align-items:center;gap:13px;top:58px;font-size:39px;letter-spacing:-2.3px;font-weight:780}
  section{width:565px;top:149px;height:327px;display:flex;align-items:center}
  h1{font-weight:800;letter-spacing:-.055em;line-height:1.065;text-wrap:balance;overflow-wrap:break-word}
  footer{width:550px;height:92px;top:484px;display:flex;align-items:center;color:#e2ecff}
  p{font-weight:560;letter-spacing:-.024em;line-height:1.24;text-wrap:balance}
  :is(h1,p):is(:lang(ar),:lang(th),:lang(hi),:lang(he)){letter-spacing:0;line-height:1.3}
  :is(h1,p):is(:lang(ja),:lang(zh),:lang(ko)){letter-spacing:-.02em;line-height:1.19}
  aside{position:absolute;width:485px;height:500px;inset-inline-end:51px;top:65px;}
  figure{direction:ltr;width:100%;height:100%;display:grid;place-items:center;position:relative}
  .lp,.face{box-shadow:0 26px 48px -10px #090d4b88;display:grid;place-items:center;position:absolute;font-style:normal}
  .lp{width:346px;aspect-ratio:1;border-radius:50%;background:repeating-radial-gradient(circle,#ffffff17 0 1px,transparent 1px 4px),conic-gradient(from -20deg,#101222,#454963 12%,#0a0e20 26% 47%,#505573 60%,#0e1020 74%);left:6px;top:0;transform:rotate(-16deg)}
  .lp+.lp{inset:auto 4px 0 auto;transform:rotate(16deg)}
  .lp b{display:grid;place-items:center;border-radius:50%;width:40%;aspect-ratio:1;background:#e9ebff;color:#171c43;font-size:61px}
  .lp+.lp b{background:#86d9ff}
  .face{width:310px;aspect-ratio:1;border-radius:28px;overflow:hidden;inset:24px auto auto 14px;transform:rotate(-12deg);outline:2px solid #ffffff56;outline-offset:-2px}
  .face+.face{inset:auto 15px 24px auto;transform:rotate(11deg)}
  .face img{width:100%;height:100%;object-fit:cover}
  .face span{position:absolute;bottom:18px;left:13px;background:#0a102ee6;border-radius:24px;padding:9px 14px 9px;color:#fff;font-size:22px;font-weight:650;letter-spacing:.04em}
  .tap{width:380px;height:380px;border-radius:50%;background:#f7faff;box-shadow:0 0 0 17px #fff2,0 0 0 40px #fff1,0 28px 45px #101d8180;display:grid;align-content:center;justify-items:center;color:#182895}
  .tap strong{font-size:118px;line-height:1.1;letter-spacing:-8px}
  .tap b{font-size:33px;letter-spacing:6px}
  .wave{display:flex;align-items:center;gap:9px;height:75px}
  .wave i{background:#3c51ed;width:9px;border-radius:10px}
  .wheel{height:456px;width:456px;position:relative;border-radius:50%;background:radial-gradient(closest-side,#111953 0 48%,transparent 48% 72%,#fff6 72% 73%,#ffffff30 73%),repeating-conic-gradient(from -15deg,#1d34bc 0 1deg,transparent 1deg 30deg),conic-gradient(from -15deg,#78d7ee,#afbcff,#c4acff,#bed1ff,#93c8ff,#78d7ee);box-shadow:0 20px 48px #15247773}
  .wheel b{position:absolute;top:50%;left:50%;font-weight:750;font-size:22px;color:#131f63}
  .wheel:after{content:"8A";display:grid;place-items:center;position:absolute;inset:0;font-size:82px;font-weight:800}
  .sheet{width:376px;background:#f3f6ff;border-radius:26px;padding:32px;transform:rotate(8deg);color:#142174;box-shadow:-16px 19px 0 #b4c3ff,-36px 40px 0 #92a6ff,0 40px 54px #1019679c}
  .sheet small,.sheet div{display:flex;align-items:center;justify-content:space-between}
  .sheet small{font-weight:800;font-size:27px;padding-bottom:22px}
  .sheet div{border-top:2px solid #d4dcff;padding:16px 0;font-size:33px;font-weight:670}
  .sheet img{width:68px;height:68px;border-radius:12px}
`;

function figure(key, covers) {
  if (key === 'studio')
    return ['sunset', 'midnight']
      .map(
        (cover, i) =>
          '<div class="face"><img src="' +
          covers[cover] +
          '"><span>' +
          (i ? '116 · 8A' : '120 · 8B') +
          '</span></div>',
      )
      .join('');
  if (key === 'tap-tempo')
    return (
      '<div class="tap"><span class="wave">' +
      [16, 28, 54, 26, 44, 68, 20, 39, 14].map((h) => '<i style="height:' + h + 'px"></i>').join('') +
      '</span><strong>120</strong><b>BPM</b></div>'
    );
  if (key === 'camelot-wheel')
    return (
      '<div class="wheel">' +
      Array.from({ length: 24 }, (_, i) => {
        const a = (i % 12) * 30;
        return (
          '<b style="transform:translate(-50%,-50%)rotate(' +
          a +
          'deg)translateY(-' +
          (i < 12 ? 139 : 196) +
          'px)rotate(' +
          -a +
          'deg)">' +
          ((i % 12) + 1) +
          (i < 12 ? 'A' : 'B') +
          '</b>'
        );
      }).join('') +
      '</div>'
    );
  if (key === 'pricing')
    return (
      '<div class="sheet"><small>CSV <span>BPM</span><span>KEY</span></small>' +
      ['sunset', 'midnight', 'bloom']
        .map(
          (name, i) =>
            '<div><img src="' +
            covers[name] +
            '"/><b>' +
            [120, 116, 84][i] +
            '</b><span>' +
            ['8B', '8A', '7A'][i] +
            '</span></div>',
        )
        .join('') +
      '</div>'
    );
  return '<i class="lp"><b>A</b></i><i class="lp"><b>B</b></i>';
}

async function render() {
  const languages = readdirSync('locales')
    .filter((n) => n.endsWith('.json'))
    .map((n) => n.slice(0, -5));
  const only = process.argv.slice(2);
  for (const code of only) if (!languages.includes(code)) throw Error('Unknown locale ' + code);
  const covers = {};
  for (const name of ['sunset', 'midnight', 'bloom']) {
    covers[name] =
      'data:image/webp;base64,' +
      (
        await sharp(join(records, name + '.webp'))
          .resize(512, 512)
          .webp({ quality: 95 })
          .toBuffer()
      ).toString('base64');
  }
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  });
  try {
    const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
    await page.setContent(
      '<!doctype html><meta charset="utf-8"><style>' +
        css +
        '</style><main><header><svg width="55" height="55" viewBox="0 0 64 64"><circle cx="36" cy="32" r="28" fill="#96aaff"/><circle cx="28" cy="32" r="28" fill="#fff"/><circle cx="28" cy="32" r="12" stroke="#3646de" stroke-width="3" fill="none"/><circle cx="28" cy="32" r="4" fill="#3646de"/></svg><bdi dir="ltr">TuneBPMKey</bdi></header><section><h1></h1></section><footer><p></p></footer><aside><figure></figure></aside></main>',
    );
    let total = 0;
    for (const code of only.length ? only : languages) {
      const t = JSON.parse(readFileSync('locales/' + code + '.json', 'utf8'));
      const output = join(records, 'share', code);
      mkdirSync(output, { recursive: true });
      const pages = {
        home: [t.heroTitle, t.demoPair],
        studio: [
          { 'zh-CN': '下一首，你来接。', 'zh-TW': '下一首，你來接。' }[code] || t.challenge,
          t.studioTitle + ' · ' + t.melodyReply,
        ],
        'tap-tempo': [t.tapTitle, t.tapLead],
        'camelot-wheel': [t.wheelTitle, t.wheelLead],
        pricing: [t.benefitFree, t.benefitNoAccount + ' · ' + t.benefitLocal],
      };
      for (const [key, [title, line]] of Object.entries(pages)) {
        const fit = await page.evaluate(
          async ({ code, title, line, art }) => {
            document.documentElement.lang = code;
            document.documentElement.dir = ['ar', 'he'].includes(code) ? 'rtl' : 'ltr';
            document.querySelector('h1').textContent = title;
            document.querySelector('p').textContent = line;
            document.querySelector('figure').innerHTML = art;
            await Promise.all([...document.images].map((im) => im.decode()));
            const size = (name, start, min) => {
              const el = document.querySelector(name);
              for (let i = start; i >= min; i--) {
                el.style.fontSize = i + 'px';
                if (
                  el.offsetHeight <= el.parentElement.clientHeight &&
                  el.scrollWidth <= el.parentElement.clientWidth
                )
                  return i;
              }
              throw Error('Cannot fit ' + code + ' ' + el.textContent);
            };
            size('h1', 96, 36);
            size('p', 34, 18);
            await document.fonts.ready;
            return [size('h1', 96, 36), size('p', 34, 18)];
          },
          { code, title, line, art: figure(key, covers) },
        );
        if (fit[0] < 52 || fit[1] < 23) console.log(code, key, fit);
        const image = await page.screenshot({ type: 'png' });
        const jpeg = await sharp(image).jpeg({ quality: 81, mozjpeg: true }).toBuffer();
        writeFileSync(join(output, key + '.jpg'), jpeg);
        total++;
      }
    }
    console.log('Rendered ' + total + ' local 1200 × 630 previews.');
  } finally {
    await browser.close();
  }
}
render().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
