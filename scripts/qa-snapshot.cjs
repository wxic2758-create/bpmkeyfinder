// Point at two locally served static builds. No external fonts, tags or requests.
const { chromium } = require('playwright-core');
const assert = require('node:assert/strict');
const ports = process.argv.slice(2);
assert.ok(ports.length === 2 && ports.every(s => /^\d+$/.test(s)));
async function snapshot(browser, width, port, n) {
  const origin = 'http://127.0.0.1:' + port;
  const page = await browser.newPage({
    viewport: {width, height: width === 390 ? 844 : 900},
    locale:'zh-CN', reducedMotion:'reduce',
  });
  await page.route('**/*', r => r.request().method() === 'GET' && r.request().url().startsWith(origin+'/')
    ? r.continue() : r.abort());
  await page.goto(origin, {waitUntil:'networkidle'});
  const metrics = () => page.evaluate(() => ({
    nodes: document.querySelectorAll('*').length,
    heap: performance.memory.usedJSHeapSize,
    js: performance.getEntriesByType('resource').filter(x=>x.name.endsWith('.js')).reduce((sum,x)=>sum+x.decodedBodySize,0),
    btn: Array.from(document.querySelectorAll('button')).filter(b=>b.offsetHeight).map(x=>[x.innerText,Math.round(x.getBoundingClientRect().y)]),
    load: Math.round(performance.getEntriesByType('navigation')[0].loadEventEnd),
  }));
  const before = await metrics();
  const ms = await page.evaluate(()=> new Promise((resolve,reject) => {
    const t=performance.now();
    const timeout=setTimeout(()=>reject(new Error('No result')),10000);
    const observer=new MutationObserver(()=>{
      if (document.querySelector('[data-state=success]')) {
        observer.disconnect();
        clearTimeout(timeout);
        resolve(Math.round(performance.now()-t));
      }
    });
    observer.observe(document.body,{attributes:true,subtree:true});
    document.querySelector('[data-tool-sample]').click();
  }));
  await page.waitForTimeout(200);
  const after=await metrics();
  console.log(JSON.stringify({port,width,n,ms,before,after}));
  await page.close();
}
(async()=>{
  const browser=await chromium.launch({channel:'chrome',args:['--enable-precise-memory-info']});
  try {
    for(const width of [390,1440]) for(let n=0;n<5;n++)
      for(const port of n%2 ? ports.slice().reverse() : ports) await snapshot(browser,width,port,n);
  } finally { await browser.close(); }
})().catch(error=>{console.error(error);process.exit(1)});
