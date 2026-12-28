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
const textRoutes = readFileSync('sitemap.txt','utf8').trim().split(/\r?\n/);
assert.deepEqual(textRoutes, routes, 'XML and text sitemaps must agree');
const robots = readFileSync('robots.txt','utf8');
for (const path of ['sitemap.xml','sitemap.txt']) assert.ok(robots.includes('Sitemap: '+base+path));
assert.ok(!/^Disallow:\s*\/\s*$/m.test(robots), 'Public site must remain crawlable');
const headers = readFileSync('_headers','utf8');
assert.match(headers, /^\/sitemap\.xml\r?\n\s+Content-Type: application\/xml; charset=utf-8$/m);
assert.match(headers, /^\/sitemap\.txt\r?\n\s+Content-Type: text\/plain; charset=utf-8$/m);
assert.match(headers, /^\/robots\.txt\r?\n\s+Content-Type: text\/plain; charset=utf-8$/m);
assert.ok(headers.includes('Referrer-Policy: strict-origin-when-cross-origin'), 'Preserve origin referrers for Firebase browser key');
assert.ok(headers.includes('X-Content-Type-Options: nosniff'));
const allowedPaths = new Set(routes.map(url => new URL(url).pathname));
allowedPaths.add('/account');
// Each canonical tool route maps to one distinct, local sprite cell, including static navigation.
const theme = readFileSync('theme.css','utf8');
const sprite = readFileSync('tool-icons.png');
assert.equal(sprite.readUInt32BE(0), 0x89504e47);
assert.equal(sprite.readUInt32BE(16), 1092);
assert.equal(sprite.readUInt32BE(20), 468);
assert.match(theme, /background-image:url\("\/tool-icons\.png"\)/);
assert.match(theme, /background-size:700% 300%/);
const tileRoutes = [...home.matchAll(/class="tile" href="([^"]+)"/g)].map(m => m[1]);
assert.equal(tileRoutes.length,21);
const iconRules = [...theme.matchAll(/\.tile\[href="([^"]+)"\]\{[^}]*--icon-x:([\d.]+%);--icon-y:([\d.]+%)\}/g)];
assert.equal(iconRules.length,21);
assert.deepEqual(new Set(iconRules.map(m=>m[1])),new Set(tileRoutes));
assert.equal(new Set(iconRules.map(m=>m[2]+' '+m[3])).size,21,'Every tool has a distinct sprite cell');
const titles = new Set(), descriptions = new Set();
for (const url of routes) {
  assert.ok(url.startsWith(base) && !url.endsWith('.html'));
  const file = url === base ? 'index.html' : url.slice(base.length) + '.html';
  const html = readFileSync(file,'utf8');
  assert.ok(html.includes('<link rel="canonical" href="' + url + '">'), file + ': canonical URL');
  const head = html.split('</head>')[0];
  const title = head.match(/<title>([^<]+)<\/title>/)?.[1];
  const desc = head.match(/<meta name="description" content="([^"]+)"/)?.[1];
  assert.ok(title && !titles.has(title), file + ': distinct title');
  assert.ok(desc && !descriptions.has(desc), file + ': distinct description');
  titles.add(title); descriptions.add(desc);
  assert.ok(!/<meta\b[^>]*name="robots"[^>]*content="[^"]*noindex/i.test(head), file + ': indexable');
  assert.equal((head.match(/rel="canonical"/g)||[]).length, 1, file + ': one canonical link');
  assert.ok(!/\bhref="[^"]*\.html(?:[?#"])/i.test(html), file + ': no redirecting HTML links');
  for (const [, href] of html.matchAll(/<a\b[^>]*\bhref="([^"]+)"/gi)) {
    const destination = new URL(href, url);
    if (destination.origin !== new URL(base).origin) continue;
    assert.ok(allowedPaths.has(destination.pathname), file + ': invalid internal link ' + href);
  }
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
    assert.deepEqual(new Set([...html.matchAll(/class="tile" href="([^"]+)"/g)].map(m=>m[1])),new Set(tileRoutes),file+': icons cover every static card');
    const script = html.match(/<script>([\s\S]*?)<\/script>/);
    assert.ok(script, file + ': script');
    assert.ok(script[1].includes("b.href='/'+toolPaths[i]"), file + ': canonical dynamic navigation');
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
assert.ok(!sitemap.includes('/404'));
assert.ok(home.includes('<h1>SmartTools Hub:'), 'Visible homepage brand');
const publicFiles = readdirSync('.').filter(file => file.endsWith('.html') && !['404.html','account.html'].includes(file));
assert.deepEqual(new Set(publicFiles),new Set(routes.map(url => url === base ? 'index.html' : url.slice(base.length)+'.html')), 'All public pages must be listed');
console.log('Canonical navigation, unique SEO metadata, public routes and sitemap parity verified.');
console.log('21 distinct icon mappings and local icon sprite verified.');
for(const file of ['account.js','tool-preferences.js','account.css','tool-access.js','firebase-client.js'])assert.ok(readFileSync(file,'utf8').length>100);
assert.ok(readFileSync('privacy.html','utf8').includes('Firebase Authentication'));
console.log('Required account access, navigation, assets and privacy disclosure verified.');
