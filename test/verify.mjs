import { readdirSync, readFileSync } from 'node:fs';
import { Script } from 'node:vm';
import assert from 'node:assert/strict';
const base = 'https://smarttools-hub-e6q.pages.dev/';
const publisher = '4399306982518531';
const adMeta = '<meta name="google-adsense-account" content="ca-pub-' + publisher + '">';
assert.equal(readFileSync('ads.txt','utf8').trim(), 'google.com, pub-' + publisher + ', DIRECT, f08c47fec0942fa0');
assert.ok(readFileSync('index.html','utf8').includes('google-site-verification'));
const sitemap = readFileSync('sitemap.xml', 'utf8');
const routes = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]);
assert.equal(routes.length, 26);
assert.equal(new Set(routes).size, routes.length);
assert.ok(readFileSync('robots.txt','utf8').includes(base + 'sitemap.xml'));
for (const url of routes) {
  assert.ok(url.startsWith(base) && !url.endsWith('.html'));
  const file = url === base ? 'index.html' : url.slice(base.length) + '.html';
  const html = readFileSync(file,'utf8');
  assert.ok(html.includes('<link rel="canonical" href="' + url + '">'), file + ': canonical URL');
  assert.ok(html.split('</head>')[0].includes(adMeta), file + ': AdSense verification');
  if (html.includes('id="grid"')) {
    assert.equal((html.match(/class="tile"/g) || []).length, 21, file + ': static navigation');
    const script = html.match(/<script>([\s\S]*?)<\/script>/);
    assert.ok(script, file + ': script');
    new Script(script[1]);
  }
}
new Script(readFileSync('qr.js','utf8'));
assert.ok(readFileSync('QR-LICENSE.txt','utf8').includes('MIT'));
assert.ok(!readFileSync('404.html','utf8').includes('index,follow'));
console.log('26 canonical routes, 21 tool links per tool page, sitemap, robots and JavaScript syntax verified.');
