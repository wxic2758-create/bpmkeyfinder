import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const read = path => readFileSync('dist/'+path,'utf8');
const origin='https://tunebpmkey.com';
const preview=process.env.NEXT_PUBLIC_BUILD_ENV!=='production';
const paths=['/','/pricing/','/about/','/contact/','/terms/','/privacy/','/cookies/','/refund/'];
const map=read('sitemap.xml');
const allowed=preview?[]:paths.slice(0,3);
assert.deepEqual([...map.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1]),allowed.map(route=>origin+route));
assert.ok(read('robots.txt').includes(preview?'Disallow: /':'Sitemap: '+origin+'/sitemap.xml'));
for (const route of paths){
  const html=read(route.slice(1)+'index.html');
  const only=regex=>{
    const matches=[...html.matchAll(regex)];
    assert.equal(matches.length,1,route+' '+regex);
    return matches[0][1];
  };
  assert.equal(only(/<link rel="canonical" href="([^"]+)"/g),origin+route);
  assert.equal(only(/<meta property="og:url" content="([^"]+)"/g),origin+route);
  assert.ok(only(/<meta property="og:image" content="([^"]+)"/g).startsWith(origin+'/'));
  assert.equal(only(/<meta name="robots" content="([^"]+)"/g),preview?'noindex, nofollow':allowed.includes(route)?'index, follow':'noindex, follow');
  assert.equal(only(/<meta name="description" content="([^"]+)"/g),only(/<meta property="og:description" content="([^"]+)"/g));
  assert.ok(only(/<h1[^>]*>([^<]+)/g));
  const graph=JSON.parse(only(/<script type="application\/ld\+json">([^<]+)<\/script>/g));
  assert.doesNotMatch(JSON.stringify(graph),/site\.example|shipsite-preview|aggregateRating/i);
  assert.doesNotMatch(html,/<link[^>]+hreflang/i);
  if(preview) assert.doesNotMatch(html,/<script[^>]+(gtag|clarity|googletagmanager)/i);
  if(route==='/'){
    assert.match(html,/<h1>Free BPM and key finder<\/h1>/);
    assert.match(html,/href="\/about\/#tests"/);
    for(const q of graph['@graph'].find(node=>node['@type']==='FAQPage').mainEntity){
      const main=html.split('<main')[1].split('</main>')[0];
      assert.ok(main.includes(q.name)&&main.includes(q.acceptedAnswer.text));
    }
  }
  if(route==='/about/'){
    assert.equal([...html.matchAll(/<audio /g)].length,3);
    assert.match(html,/href="\/#tool"/);
  }
}
console.log('Static HTML, canonical/robots/OG/schema, bidirectional links and sitemap passed for 8 routes, preview='+preview);
