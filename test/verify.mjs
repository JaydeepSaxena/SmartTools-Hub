import { readdirSync, readFileSync } from 'node:fs';
import { Script } from 'node:vm';
import assert from 'node:assert/strict';
const base = 'https://smarttools-hub-e6q.pages.dev/';
const publisher = '4399306982518531';
const adMeta = '<meta name="google-adsense-account" content="ca-pub-' + publisher + '">';
assert.equal(readFileSync('ads.txt','utf8').trim(), 'google.com, pub-' + publisher + ', DIRECT, f08c47fec0942fa0');
const home = readFileSync('index.html','utf8');
assert.ok(home.includes('<meta name="google-site-verification" content="2PH_9kROQteMtv3suyjz9ONmkR_AJjcY6UOQ_0ykAxg" />'));
const siteSchema = JSON.parse(home.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
assert.equal(siteSchema['@type'], 'WebSite');
assert.equal(siteSchema.name, 'SmartTools Hub');
assert.equal(siteSchema.url, base);
const icon = readFileSync('favicon.png');
assert.equal(icon.readUInt32BE(0), 0x89504e47);
assert.equal(icon.readUInt32BE(16), 96);
assert.equal(icon.readUInt32BE(20), 96);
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
  assert.ok(html.includes('<link rel="icon" type="image/png" sizes="96x96" href="/favicon.png">'), file + ': favicon');
  assert.ok(html.includes('<meta property="og:site_name" content="SmartTools Hub">'), file + ': site name');
  assert.ok(html.includes('<link rel="stylesheet" href="/theme.css">'), file + ': shared design');
  assert.ok(html.includes('href="/account"'), file + ': account navigation');
  if (file !== 'index.html' && html.includes('id="grid"')) {
    assert.ok(html.includes('id="tool-auth-gate"'), file + ': account gate');
    assert.ok(html.includes('id="panel" hidden inert'), file + ': initially inert tool');
    assert.ok(html.includes('src="/tool-access.js"'), file + ': access module');
    assert.ok(!html.includes('no account required'), file + ': accurate account requirement');
  }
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
console.log('26 canonical routes, 21 tool links per tool page, sitemap, robots, branding, verification and JavaScript syntax verified.');

const account = readFileSync('account.html','utf8');
assert.ok(account.includes('name="robots" content="noindex,follow"'));
assert.ok(account.includes('src="/account.js"'));
assert.ok(!account.includes('google-site-verification'));
assert.ok(!sitemap.includes('/account'));
for(const file of ['account.js','tool-preferences.js','account.css','tool-access.js','firebase-client.js'])assert.ok(readFileSync(file,'utf8').length>100);
assert.ok(readFileSync('privacy.html','utf8').includes('Firebase Authentication'));
console.log('Required account access, navigation, assets and privacy disclosure verified.');
