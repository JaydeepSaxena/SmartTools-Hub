import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const base = 'https://smarttools-hub-e6q.pages.dev/';
const localXml = readFileSync('sitemap.xml','utf8');
const urls = xml => [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1]);
const expected = urls(localXml);
assert.ok(expected.length > 0);

async function get(url, mime) {
  const response = await fetch(url,{redirect:'manual',signal:AbortSignal.timeout(20000),headers:{'User-Agent':'SmartToolsHub-DeploymentCheck/1.0'}});
  assert.equal(response.status,200,url+' HTTP status');
  assert.match(response.headers.get('content-type')||'',mime,url+' MIME type');
  assert.ok(!response.headers.has('cf-mitigated'),url+' no challenge response');
  assert.ok(!/noindex/i.test(response.headers.get('x-robots-tag')||''),url+' no noindex HTTP header');
  return response;
}
const xmlResponse = await get(base+'sitemap.xml',/^(application|text)\/xml\b/i);
const xml = await xmlResponse.text();
assert.match(xml,/<urlset\b[^>]*xmlns="http:\/\/www.sitemaps.org\/schemas\/sitemap\/0.9"/);
assert.match(xml,/<\/urlset>\s*$/);
assert.deepEqual(urls(xml),expected,'Live sitemap matches the production repository');
assert.equal(xml.match(/<loc>https:\/\/smarttools-hub-e6q.pages.dev\/<\/loc><lastmod>([^<]+)<\/lastmod>/)?.[1],localXml.match(/<loc>https:\/\/smarttools-hub-e6q.pages.dev\/<\/loc><lastmod>([^<]+)<\/lastmod>/)?.[1],'Homepage lastmod matches source');
const txt = await (await get(base+'sitemap.txt',/^text\/plain\b/i)).text();
assert.deepEqual(txt.trim().split(/\r?\n/),expected,'Public text and XML sitemaps agree');
const robots = await (await get(base+'robots.txt',/^text\/plain\b/i)).text();
assert.equal(robots.trim(),readFileSync('robots.txt','utf8').trim(),'Live robots configuration matches source');
const favicon = Buffer.from(await (await get(base+'favicon.png',/^image\/png\b/i)).arrayBuffer());
assert.equal(favicon.readUInt32BE(0),0x89504e47);
assert.equal(favicon.readUInt32BE(16),96);
assert.equal(favicon.readUInt32BE(20),96);
const legacyIcon = Buffer.from(await (await get(base+'favicon.ico',/^image\/(x-icon|vnd\.microsoft\.icon)\b/i)).arrayBuffer());
assert.deepEqual(legacyIcon,readFileSync('favicon.ico'),'Legacy favicon is served as the matching ICO');

assert.equal(await (await get(base+'ads.txt',/^text\/plain\b/i)).text(),readFileSync('ads.txt','utf8'),'ads.txt preserved');
for (let i=0;i<expected.length;i+=4) {
  await Promise.all(expected.slice(i,i+4).map(async url=>{
    assert.equal(new URL(url).origin,new URL(base).origin);
    const html=await (await get(url,/^text\/html\b/i)).text();
    assert.ok(html.includes('<link rel="canonical" href="'+url+'">'),url+' canonical');
    assert.ok(!/<meta\b[^>]*name="robots"[^>]*content="[^"]*noindex/i.test(html),url+' no noindex meta');
    assert.ok(html.includes('<link rel="icon" type="image/png" sizes="96x96" href="/favicon.png">'),url+' favicon');
    if(url===base) {
      const schema=JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
      assert.equal(schema.name,'SmartTools Hub');
      assert.equal(schema.url,base);
      assert.equal(schema['@type'],'WebSite');
      const source=readFileSync('index.html','utf8');
      for(const name of ['google-site-verification','google-adsense-account']) {
        const tag=source.match(new RegExp('<meta name="'+name+'"[^>]*>'))?.[0];
        assert.ok(tag && html.includes(tag),name+' preserved');
      }
      assert.ok(html.includes('id="public-guides"')&&html.includes('id="how-it-works"')&&html.includes('id="upload-check"'),'Public homepage content and preflight checker available');
      assert.ok(html.indexOf('id="upload-check"')<html.indexOf('id="welcome-form"'),'Useful public functionality before signup');
      for(const guide of expected.filter(url=>!['/','/about','/privacy','/terms','/help','/tools'].includes(new URL(url).pathname))) assert.ok(html.includes('href="'+new URL(guide).pathname+'"'),guide+' homepage discovery');
      assert.ok(!html.includes('href="/use/'),'No legacy links on homepage');
    }
    if(!['/','/about','/privacy','/terms','/help','/tools'].includes(new URL(url).pathname)) {assert.ok(html.includes('id="panel"')&&html.includes('src="/tool-runtime.js"')&&!html.includes('id="tool-auth-gate"'),url+' public interactive tool');const legacy=await fetch(base+'use/'+new URL(url).pathname.slice(1),{redirect:'manual'});assert.equal(legacy.status,301);assert.equal(new URL(legacy.headers.get('location'),base).href,url);}
    console.log('OK',url);
  }));
}
console.log('Live SEO checks passed for '+expected.length+' public pages, sitemaps, robots, favicon and verification. This does not establish Google indexing.');
