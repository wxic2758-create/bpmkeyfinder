// Only exercise a local static export. Sharing and clipboard writes are simulated.
const { chromium, webkit } = require('playwright-core');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const base = process.env.TUNEBPMKEY_TEST_URL || 'http://127.0.0.1:3000';
assert.ok(['localhost','127.0.0.1'].includes(new URL(base).hostname));
const captures = process.env.CAPTURES;
async function coldStart(browser) {
  const page = await browser.newPage({viewport:{width:390,height:844},locale:'zh-CN',hasTouch:true});
  page.setDefaultTimeout(20000);
  let unlock;
  const waitForTest = new Promise(resolve => { unlock = resolve; });
  await page.route('**/*.js',async route=>{
    await waitForTest;
    await route.continue();
  });
  await page.goto(base, { waitUntil:'domcontentloaded' });
  const choose = page.locator('.choose-button'), sample = page.locator('[data-tool-sample]');
  assert.match(await page.locator('h1').innerText(),/Free BPM/);
  assert.equal(await choose.isDisabled(),true);
  assert.equal(await sample.isDisabled(),true);
  await page.waitForTimeout(1450);
  assert.equal(await page.locator('.load-actions').getAttribute('aria-busy'),'true');
  unlock();
  await sample.tap();
  await page.locator('[data-state=success]').waitFor();
  await page.locator('.clear').tap();
  const [picker] = await Promise.all([page.waitForEvent('filechooser'),choose.tap()]);
  await picker.setFiles('public/practice/b.wav');
  await page.locator('[data-tool-run]:focus').waitFor();
  await page.keyboard.press('Enter');
  await page.locator('[data-state=success]').waitFor();
  assert.equal(await page.locator('.metric strong').first().innerText(),'60');
  await page.close();
  console.log('Slow scripts, single tap sample, chooser and Enter passed.');
}

async function run(browser,width,locale,mode) {
  const height = width===1440 ? 900 : width===320 ? 640 : 844;
  const p = await browser.newPage({ viewport:{width,height}, locale, reducedMotion:'reduce',hasTouch:width<500 });
  p.setDefaultTimeout(10000);
  const errors=[],leaks=[];
  p.on('pageerror',e=>errors.push(e.message));
  p.on('request',r=>{
    if(r.url().startsWith("blob:"+base+"/")) return;
    if(r.method()!=='GET'||/secret|\.wav|mix-note|\.mp3/i.test(r.url())||!r.url().startsWith(base)) leaks.push(r.url());
  });
  await p.addInitScript(mode=>{
    Object.defineProperty(window,'localStorage',{get(){throw Error('Denied')}});
    window.events=[];
    window.shares=[];
    window.written='';
    window.addEventListener('tunebpmkey:studio',e=>window.events.push(e.detail));
    Object.defineProperty(navigator,'clipboard',{value:{writeText:async s=>window.written=s}});
    Object.defineProperty(navigator,'share',{value:mode==='none'?undefined:async payload=>{
      window.shares.push([payload.url,payload.text,payload.files?.[0]?.name??null]);
      if(mode==='cancel') throw new DOMException('User canceled','AbortError');
      if(mode==='error') throw new Error('Share failed');
    }});
    Object.defineProperty(navigator,'canShare',{value:()=>mode!=='text'});
  },mode);
  const shot=async name=>{
    if(captures) await p.screenshot({path:captures+'/'+name+'-'+locale+'-'+width+'.png'});
  };
  await p.goto(base+'/#mix-note',{waitUntil:'networkidle'});
  const $=s=>p.locator(s);
  const checkContrast=async(buttons)=> {
    const ratios=await buttons.evaluateAll(items=>items.map(button=>{
      const luminance=rgb=>rgb.match(/\d+/g).slice(0,3).reduce((sum,n,i)=>{
        const v=n/255;
        return sum+[.2126,.7152,.0722][i]*(v<.04045?v/12.92:((v+.055)/1.055)**2.4);
      },0);
      const style=getComputedStyle(button);
      const fg=luminance(style.color),bg=luminance(style.backgroundColor);
      return (Math.max(fg,bg)+.05)/(Math.min(fg,bg)+.05);
    }));
    assert.ok(ratios.every(r=>r>=4.5),'Button contrast '+ratios);
  };
  const visible=async s=>{
    const b=await $(s).boundingBox();
    assert.ok(b && b.y>=0 && b.y+b.height<=height, s+' '+JSON.stringify(b));
    return Math.round(b.y);
  };
  assert.equal(await $('.preview').count(),0);
  await visible('.site-brand');
  await visible('.invitation');
  if(locale==='zh-CN') assert.equal(await $('.invitation').innerText(),'下一首，你会接哪首？');
  await shot('invite');
  const pick=await visible('.choose-button'),sample=await visible('[data-tool-sample]');
  await $('[data-tool-sample]').focus();
  await p.keyboard.press('Enter');
  await $('[data-state=success]').waitFor();
  await p.waitForTimeout(100);
  const listen=await visible('.listen'),copy=await visible('.result-actions button:first-child');
  assert.equal(await $('.readout:focus').count(),1);
  await shot('recipient');
  await $('.check-key').focus();
  await p.keyboard.press('Enter');
  await $('.key-dialog').waitFor();
  assert.equal(await $('.chord[aria-pressed=true]').count(),0);
  if (locale==='zh-CN') assert.match(await $('.key-dialog').innerText(),/C 大调.*8B[\s\S]*A 小调.*8A/);
  if (locale==='en') assert.match(await $('.key-dialog').innerText(),/C major.*8B[\s\S]*A minor.*8A/);
  const chord=async i=>{
    const button=$('.chord').nth(i);
    await button.focus();
    await p.keyboard.press('Enter');
    await $('.chord[aria-pressed=true]').waitFor();
    assert.equal(await button.getAttribute('aria-pressed'),'true');
  };
  await chord(0);
  await chord(1);
  await checkContrast($('.chord'));
  await shot('key');
  await p.keyboard.press('Enter');
  assert.equal(await $('.chord[aria-pressed=true]').count(),0);
  await chord(0);
  await p.keyboard.press('Escape');
  await $('.key-dialog').waitFor({state:'detached'});
  assert.equal(await $('.check-key:focus').count(),1);
  assert.match(await $('.metric strong').first().innerText(),/120|١٢٠/);
  await $('.preview').focus();
  await $('.preview').click();
  await p.waitForFunction(()=>[...document.querySelectorAll('.exports button')].some(b=>b.innerText.includes('PNG')&&!b.disabled));
  if(locale==='zh-CN') {
    const text = await $('.select-text').innerText();
    assert.match(text,/C 大调/);assert.match(text,/下一首，你会接哪首？/);
    assert.doesNotMatch(text,/C major/);
  }
  await shot('single-card');
  await $('dialog').press('Escape');
  await $('.preview:focus').waitFor();
  await $('.listen').click();
  await $('.trace span').waitFor();
  await $('.add').click();
  await $('[data-deck=B] [data-tool-sample]').click();
  await $('.comparison').waitFor();
  assert.match(await $('.comparison').innerText(),/× 2/);
  assert.equal(await $('.trace canvas').count(),2);
  if (width<500) {
    await $('[data-deck=B] .readout:focus').waitFor();
    await shot('pair');
    const buttons=$('.pair-summary button');
    await buttons.first().scrollIntoViewIfNeeded();
    const y=await p.evaluate(()=>scrollY);
    for(const b of [buttons.first(),buttons.last()]) {
      await b.hover();
      await checkContrast(buttons);
    }
    for (const i of [1,0,1]) {
      const button=buttons.nth(i);
      if(i===0) { await button.focus(); await p.keyboard.press('Enter'); }
      else await button.tap();
      await $('[data-deck='+(i?'B':'A')+'] .trace span').waitFor();
      assert.equal(await $('.trace span').count(),1);
      assert.equal(await p.evaluate(()=>scrollY),y);
      assert.match(await button.innerText(),/Ⅱ/);
      await checkContrast(buttons);
    }
    await buttons.last().tap();
    assert.doesNotMatch(await buttons.last().innerText(),/Ⅱ/);
    assert.ok(await p.evaluate(()=>document.body.scrollWidth<=innerWidth));
  } else {
    for(const selector of ['.metrics','.trace','.listen']){
      const ys=await $(selector).evaluateAll(items=>items.map(e=>e.getBoundingClientRect().y));
      assert.ok(Math.abs(ys[0]-ys[1])<1,selector+JSON.stringify(ys));
    }
    await $('[data-deck=A] .listen').click();
  }
  await $('.language-control select').selectOption('en');
  await p.waitForFunction(()=>document.documentElement.lang==='en');
  assert.match(await $('.comparison').innerText(),/Relative major and minor/);
  for(const id of ['A','B']) {
    await $('[data-deck='+id+'] .listen').click();
    await $('[data-deck='+id+'] .listen').filter({hasText:'Pause'}).waitFor();
    assert.equal(await $('.listen').filter({hasText:'Pause'}).count(),1);
  }
  await $('[data-deck=B] .counts button:first-child').click();
  await $('[data-deck=B] .listen').click();
  const custom={name:'secret-SESSION-ID.wav',mimeType:'audio/wav',buffer:fs.readFileSync('public/practice/change.wav')};
  await $('[data-deck=B] input').setInputFiles(custom);
  assert.equal(await $('.comparison').count(),0);
  await $('[data-deck=B] [data-tool-run]').click();
  await $('.comparison').waitFor();
  assert.match(await $('.comparison').innerText(),/0 BPM/);
  await $('.preview').click();
  await $('.swatches button').nth(1).click();
  const download=$('.exports button').filter({hasText:'PNG'});
  await p.waitForFunction(()=>[...document.querySelectorAll('.exports button')].some(b=>b.innerText.includes('PNG')&&!b.disabled));
  await $('.exports button').filter({hasText:'Copy text'}).click();
  const text=await p.evaluate(()=>window.written);
  assert.match(text,/Sunset.*Estimate[\s\S]+A · 120 BPM · C major[\s\S]+B · 120 BPM · A minor[\s\S]+\/#mix-note$/);
  assert.doesNotMatch(text,/secret|SESSION|\.wav/);
  const [dl]=await Promise.all([p.waitForEvent('download'),download.click()]);
  const bytes=fs.readFileSync(await dl.path());
  assert.equal(bytes.toString('ascii',1,4),'PNG');
  assert.deepEqual([bytes.readUInt32BE(16),bytes.readUInt32BE(20)],[1080,1200]);
  assert.ok(!bytes.includes('secret'));
  if(captures)await dl.saveAs(captures+'/mix-'+width+'.png');
  const share=$('.exports button').filter({hasText:'Share'});
  assert.equal((await p.evaluate(()=>window.shares)).length,0);
  if(mode!=='none'){
    await share.click();
    const shares=await p.evaluate(()=>window.shares);
    assert.equal(shares.length,1);
    assert.equal(shares[0][0],base+'/#mix-note');
    assert.equal(shares[0][2],mode==='text'?null:'TuneBPMKey.png');
    assert.doesNotMatch(shares[0][1],/secret|SESSION|\.wav/);
    if(mode==='cancel'||mode==='error') assert.match(await $('dialog [role=status]').innerText(),mode==='cancel'?/Canceled/:/unavailable/);
  } else assert.equal(await share.count(),0);
  await $('.note-head button').click();
  await $('.remove').click();
  assert.equal(await $('.metric strong').first().innerText(),'120');
  await $('.clear').click();
  await p.evaluate(()=>location.hash='mix-note-extra');
  await $('.invitation').waitFor({state:'hidden'});
  await p.evaluate(()=>{
    document.querySelector('[data-tool-sample]').click();
    document.querySelector('select').focus();
  });
  await $('[data-state=success]').waitFor();
  assert.equal(await $('select:focus').count(),1,'do not steal focus after another action');
  assert.ok(await p.evaluate(()=>document.body.scrollWidth<=innerWidth));
  const events=await p.evaluate(()=>window.events);
  for (const e of ['visit','sample','start','result','listen','compare','preview','copy_text','download_requested','link_result']) assert.ok(events.includes(e),e);
  assert.doesNotMatch(JSON.stringify(events),/secret|SESSION|\.wav|BPM|major|minor|120/);
  assert.deepEqual(leaks,[]);assert.deepEqual(errors,[]);
  console.log(browser.version(),width,locale,mode,{pick,sample,listen,copy,bytes:bytes.length});
  await p.close();
}
(async()=>{
  const chrome=await chromium.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
  await coldStart(chrome);
  for (const [w,locale,mode] of [[390,'zh-CN','cancel'],[320,'en','none'],[1440,'en','text'],[390,'ar','error']])
    await run(chrome,w,locale,mode);
  await chrome.close();
  if(process.env.TEST_WEBKIT){
    const wk=await webkit.launch({executablePath:process.env.WEBKIT_PATH});
    await run(wk,390,'zh-CN','file');
    await wk.close();
  }
})().catch(e=>{console.error(e);process.exit(1)});
