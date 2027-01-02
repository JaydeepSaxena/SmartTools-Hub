import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, mkdtemp, rm } from 'node:fs/promises';
import { dirname, join, resolve, extname, basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
import { createHash } from 'node:crypto';
import { chromium } from 'playwright';
import { PDFDocument, rgb } from 'pdf-lib';
import { Document, Packer, Paragraph } from 'docx';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const tmp = await mkdtemp(join(tmpdir(), 'smarttools-browser-'));
const mime = {'.html':'text/html; charset=utf-8','.js':'application/javascript','.xml':'application/xml','.txt':'text/plain','.png':'image/png','.css':'text/css; charset=utf-8'};
const server = createServer(async (req,res) => {
  const url = new URL(req.url,'http://localhost');
  if(/^\/use\/[a-z0-9-]+(?:\.html)?$/.test(url.pathname)){res.writeHead(301,{Location:url.pathname.replace(/^\/use/,'').replace(/\.html$/,'')});res.end();return;}
  // Match the production Pages extensionless routing.
  if (url.pathname.endsWith('.html')) {
    res.writeHead(301,{Location:url.pathname === '/index.html' ? '/' : url.pathname.slice(0,-5)});res.end();return;
  }
  const path = url.pathname === '/' ? 'index.html' : url.pathname.slice(1) + (extname(url.pathname)?'':'.html');
  try {
    const absolute = resolve(root,path);
    if (!absolute.startsWith(root+'/')) throw new Error('Invalid path');
    const data = await readFile(absolute);
    res.writeHead(200,{'Content-Type':mime[extname(absolute)]||'application/octet-stream'});res.end(data);
  } catch {res.writeHead(404);res.end('Not found');}
});
await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
const base = 'http://127.0.0.1:'+server.address().port;
let browser;
try {
  browser = await chromium.launch({headless:true});
  const mockAuth=`
    let listener;
    const storageKey='mock.firebase.user';
    const hydrate=value=>value?{...value,getIdToken:async()=>''}:null;
    const auth={currentUser:hydrate(JSON.parse(localStorage.getItem(storageKey)||'null'))};
    const user=(email,verified=false)=>({uid:email,email,emailVerified:verified,displayName:'',providerData:[{providerId:'password'}],metadata:{creationTime:'2026-12-26T00:00:00Z'},getIdToken:async()=>''});
    function change(value){auth.currentUser=value;if(value)localStorage.setItem(storageKey,JSON.stringify(value));else localStorage.removeItem(storageKey);listener?.(value)}
    window.addEventListener('storage',e=>{if(e.key===storageKey){auth.currentUser=hydrate(JSON.parse(e.newValue||'null'));listener?.(auth.currentUser)}});
    export function getAuth(){return auth}
    export function onAuthStateChanged(a,fn){listener=fn;queueMicrotask(()=>fn(a.currentUser));return ()=>{}}
    export async function createUserWithEmailAndPassword(a,email,password){const u=user(email);change(u);return {user:u}}
    export async function signInWithEmailAndPassword(a,email,password){if(password==='wrongpass')throw {code:'auth/invalid-credential'};const u=user(email,true);change(u);return {user:u}}
    export async function updateProfile(u,info){Object.assign(u,info);localStorage.setItem(storageKey,JSON.stringify(u))}
    export async function sendEmailVerification(u){}
    export async function sendPasswordResetEmail(a,email){}
    export async function reload(u){u.emailVerified=true;localStorage.setItem(storageKey,JSON.stringify(u))}
    export async function signOut(a){change(null)}
    export async function deleteUser(u){change(null)}
    export class GoogleAuthProvider{setCustomParameters(){}}
    export async function signInWithPopup(a,p){const u=user('google@example.test',true);u.displayName='Google Test';u.providerData=[{providerId:'google.com'}];change(u);return {user:u}}
  `;
  const routeFirebase=ctx=>ctx.route('https://www.gstatic.com/firebasejs/13.5.1/**',route=>route.fulfill({body:route.request().url().endsWith('firebase-app.js')?'export const initializeApp = cfg => cfg;':mockAuth,contentType:'application/javascript',headers:{'Access-Control-Allow-Origin':'*'}}));
  const ctx=await browser.newContext({acceptDownloads:true});
  await routeFirebase(ctx);

  const deps = {
    'pdf-lib.min.js':'pdf-lib/dist/pdf-lib.min.js',
    'pdf.min.mjs':'pdfjs-dist/build/pdf.min.mjs',
    'pdf.worker.min.mjs':'pdfjs-dist/build/pdf.worker.min.mjs',
    'mammoth.browser.min.js':'mammoth/mammoth.browser.min.js'
  };
  // Test the same pinned library builds, without depending on a live CDN.
  await ctx.route('https://cdn.jsdelivr.net/**', async route=>{
    const file=deps[basename(new URL(route.request().url()).pathname)];
    if (!file) return route.abort();
    await route.fulfill({path:join(root,'node_modules',file),contentType:'application/javascript',headers:{'Access-Control-Allow-Origin':'*'}});
  });
  // Prevent the headless print dialog while preserving actual print-preview DOM.
  await ctx.addInitScript(()=>{window.print=()=>{window.__printInvoked=true;};const open=window.open;window.open=function(...args){const w=open.apply(window,args);if(w)w.print=()=>{w.__printInvoked=true;};return w;};});
  const p=await ctx.newPage();p.setDefaultTimeout(12000);
  await p.goto(base+'/tools');
  await p.locator('#workspace').waitFor({state:'visible'});
  assert.equal(await p.locator('.tile').count(),21);
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'desktop homepage must not overflow');
  const sitemapResponse = await p.request.get(base+'/sitemap.xml',{maxRedirects:0});
  assert.equal(sitemapResponse.status(),200);
  assert.match(sitemapResponse.headers()['content-type'], /application\/xml/);
  const publicRoutes = [...(await sitemapResponse.text()).matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => new URL(m[1]).pathname);
  assert.equal(publicRoutes.length,27);
  for(const route of publicRoutes){
    const response = await p.request.get(base+route,{maxRedirects:0});
    assert.equal(response.status(),200,route+' should serve without a redirect');
    assert.match(response.headers()['content-type'],/text\/html/,route);
  }
  const txtResponse = await p.request.get(base+'/sitemap.txt',{maxRedirects:0});
  assert.equal(txtResponse.status(),200);
  assert.match(txtResponse.headers()['content-type'],/text\/plain/);
  assert.deepEqual((await txtResponse.text()).trim().split(/\r?\n/).map(url=>new URL(url).pathname),publicRoutes);
  const css = await p.request.get(base+'/theme.css');
  assert.equal(css.status(),200);
  assert.match(css.headers()['content-type'], /text\/css/);
  // The icon is decorative, local and keyed by href, not its position in the grid.
  const iconAsset = await p.request.get(base+'/tool-icons.png');
  assert.equal(iconAsset.status(),200);
  assert.equal(iconAsset.headers()['content-type'],'image/png');
  const iconBytes=await iconAsset.body();
  assert.equal(iconBytes.readUInt32BE(16),1092);
  assert.equal(iconBytes.readUInt32BE(20),468);
  const readIcons=page=>page.locator('.tile').evaluateAll(cards=>cards.map(card=>{
    const style=getComputedStyle(card,'::before');
    return {href:card.getAttribute('href'),position:style.backgroundPosition,image:style.backgroundImage,content:style.content};
  }));
  const fullIcons=await readIcons(p);
  const expectedIcons=new Map(fullIcons.map(icon=>[icon.href,icon.position]));
  assert.equal(expectedIcons.size,21);
  assert.equal(new Set(expectedIcons.values()).size,21);
  assert.ok(fullIcons.every(icon=>icon.image.includes('/tool-icons.png')&&icon.content==='""'));
  async function checkIcons(page,expectedCount){
    const icons=await readIcons(page);
    assert.equal(icons.length,expectedCount);
    for(const icon of icons) {
      assert.equal(icon.position,expectedIcons.get(icon.href),icon.href+' icon must remain stable');
      assert.ok(icon.image.includes('/tool-icons.png'));
    }
  }
  const staticContext=await browser.newContext({javaScriptEnabled:false,viewport:{width:390,height:844}});
  const staticPage=await staticContext.newPage();
  await staticPage.goto(base+'/tools');
  assert.ok(await staticPage.locator('#workspace').isVisible());
  assert.ok(await staticPage.locator('.tile').first().isVisible());
  await staticPage.goto(base+'/word-counter');
  assert.ok(await staticPage.locator('#public-tool-main').isVisible());
  assert.ok(await staticPage.locator('#panel').isVisible());
  assert.ok(await staticPage.locator('.guide').first().isVisible());
  await staticContext.close();
  await p.locator('button[data-category="pdf"]').click();
  assert.equal(await p.locator('.tile').count(),6);
  await checkIcons(p,6);
  assert.equal(await p.locator('button[data-category="pdf"]').getAttribute('aria-pressed'),'true');
  await p.locator('#search').fill('no matching tool xyz');
  assert.equal(await p.locator('.tile').count(),0);
  assert.ok(await p.locator('.empty-state').isVisible());
  await p.locator('#search').fill('');
  await p.locator('button[data-category="all"]').click();
  assert.equal(await p.locator('.tile').count(),21);
  await checkIcons(p,21);

  assert.equal(await p.locator('meta[property="og:site_name"]').getAttribute('content'),'SmartTools Hub');
  const favicon = await p.request.get(base+'/favicon.png');
  assert.equal(favicon.status(),200);
  assert.equal(favicon.headers()['content-type'],'image/png');
  assert.ok(await p.locator('header img').evaluate(img=>img.complete&&img.naturalWidth===96));
  const png=Buffer.from(await p.evaluate(()=>{const c=document.createElement('canvas');c.width=80;c.height=40;c.getContext('2d').fillRect(0,0,80,40);return c.toDataURL('image/png').split(',')[1];}),'base64');
  const img={name:'test.png',mimeType:'image/png',buffer:png};
  const pdf=await PDFDocument.create();for(let i=0;i<2;i++){const pg=pdf.addPage([300,300]);pg.drawRectangle({x:20,y:20,width:100,height:100,color:rgb(.2,.4,.6)});}
  const data=Buffer.from(await pdf.save());
  const docs=[{name:'first.pdf',mimeType:'application/pdf',buffer:data},{name:'second.pdf',mimeType:'application/pdf',buffer:data}];
  const doc=await Packer.toBuffer(new Document({sections:[{children:[new Paragraph('Alignment check'),new Paragraph('Example Word content')]}]}));
  async function go(slug){
    await p.goto(base+'/tools');
    await p.locator('a.tile[href="/'+slug+'"]').click();
    await p.waitForURL(base+'/'+slug);
    await p.locator('#panel').waitFor({state:'visible'});
  }
  async function textCase(slug, value, expected, mode){
    await go(slug);await p.locator('#text').fill(value);
    if(mode)await p.locator('#mode').selectOption({label:mode});
    await p.locator('#run').click();
    const got=await p.locator('#out').innerText();
    assert.equal(got,expected);
  }
  async function getDownload(){
    const link=p.locator('#result a[download]');
    try{await link.waitFor({timeout:25000});}catch(e){throw Error('No download: '+await p.locator('#status').innerText());}
    const [d]=await Promise.all([p.waitForEvent('download'),link.click()]);
    const filename=join(tmp,d.suggestedFilename());await d.saveAs(filename);
    const bytes=await readFile(filename);assert.ok(bytes.length>0);return bytes;
  }
  async function image(slug,configure,dimensions,format){
    await go(slug);await p.locator('#file').setInputFiles(img);if(configure)await configure();
    await p.locator('#run').click();const bytes=await getDownload();
    const meta=await p.evaluate(async({b64,format})=>{const a=Uint8Array.from(atob(b64),c=>c.charCodeAt(0));const b=await createImageBitmap(new Blob([a],{type:format}));return [b.width,b.height];},{b64:bytes.toString('base64'),format});
    assert.deepEqual(meta,dimensions);
    if(format==='image/png')assert.equal(bytes.readUInt32BE(0),0x89504e47);
    if(format==='image/jpeg')assert.equal(bytes.readUInt16BE(0),0xffd8);
  }
  async function imageTarget(){
    await go('image-compressor');
    await p.locator('#file').setInputFiles(img);
    await p.locator('#target-kb').fill('10');
    await p.locator('#run').click();
    const bytes=await getDownload();assert.ok(bytes.length<=10000);
    assert.match(await p.locator('#status').innerText(),/Target met/);
    await p.locator('#format').selectOption('image/png');
    await p.locator('#run').click();
    assert.match(await p.locator('#status').innerText(),/Choose JPEG or WebP/);
    const noise=Buffer.from(await p.evaluate(()=>{const c=document.createElement('canvas');c.width=500;c.height=500;const x=c.getContext('2d'),a=x.createImageData(500,500);let seed=12345;for(let i=0;i<a.data.length;i+=4){for(let j=0;j<3;j++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;a.data[i+j]=seed>>>24;}a.data[i+3]=255;}x.putImageData(a,0,0);return c.toDataURL('image/png').split(',')[1];}),'base64');
    await p.locator('#file').setInputFiles({name:'noise.png',mimeType:'image/png',buffer:noise});
    await p.locator('#format').selectOption('image/jpeg');await p.locator('#target-kb').fill('1');
    await p.locator('#run').click();
    const larger=await getDownload();assert.ok(larger.length>1000);
    assert.match(await p.locator('#status').innerText(),/Target not met/);
  }
  async function PDF(slug,files,count,configure){
    await go(slug);await p.locator('#file').setInputFiles(files);if(configure)await configure();
    await p.locator('#run').click();const bytes=await getDownload();
    assert.equal((await PDFDocument.load(bytes)).getPageCount(),count);
  }
  async function printText(){
    await go('text-to-pdf');await p.locator('#text').fill('Example text');
    const [win]=await Promise.all([p.waitForEvent('popup'),p.locator('#run').click()]);
    await win.locator('pre').waitFor();assert.equal(await win.locator('pre').innerText(),'Example text');
    const bytes=await win.pdf();assert.ok(bytes.length>500);await win.close();
  }
  async function word(){
    await go('word-to-pdf-aligner');
    await p.locator('#wordfile').setInputFiles({name:'sample.docx',mimeType:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',buffer:doc});
    await p.locator('#importword').click();await p.locator('#wordpreview').getByText('Example Word content').waitFor({timeout:25000});
    await p.locator('#align').selectOption('center');assert.equal(await p.locator('#wordpreview').evaluate(e=>getComputedStyle(e).textAlign),'center');
    const [win]=await Promise.all([p.waitForEvent('popup'),p.locator('#run').click()]);
    await win.getByText('Example Word content').waitFor();
    assert.equal(await win.locator('body').evaluate(e=>getComputedStyle(e).textAlign),'center');
    const bytes=await win.pdf();assert.ok(bytes.length>500);await win.close();
  }
  const cases={
    'Image compressor':()=>image('image-compressor',null,[80,40],'image/jpeg'),
    'Image converter':()=>image('image-converter',()=>p.locator('#format').selectOption('image/png'),[80,40],'image/png'),
    'Image resizer':()=>image('image-resizer',async()=>{await p.locator('#w').fill('40');await p.locator('#h').fill('20');},[40,20],'image/jpeg'),
    'Word counter':()=>textCase('word-counter','hello world','Words: 2\nCharacters: 11\nLines: 1'),
    'Case converter':()=>textCase('case-converter','hello','HELLO','Uppercase'),
    'Remove duplicate lines':()=>textCase('remove-duplicate-lines','a\nb\na','a\nb'),
    'JSON formatter':()=>textCase('json-formatter','{"a":1}','{\n  "a": 1\n}'),
    'Base64':async()=>{await textCase('base64-encoder-decoder','hello','aGVsbG8=','Encode');await textCase('base64-encoder-decoder','aGVsbG8=','hello','Decode');},
    'URL encoder':async()=>{await textCase('url-encoder-decoder','hello world','hello%20world','Encode');await textCase('url-encoder-decoder','hello%20world','hello world','Decode');},
    'Password generator':async()=>{await go('password-generator');await p.locator('#length').fill('24');await p.locator('#run').click();assert.match(await p.locator('#out').innerText(),/^[A-Za-z0-9!@]{24}$/);},
    'Percentage calculator':async()=>{await go('percentage-calculator');await p.locator('#percent').fill('25');await p.locator('#amount').fill('200');await p.locator('#run').click();assert.equal(await p.locator('#out').innerText(),'50');},
    'Text to PDF':printText,
    'Merge PDF':()=>PDF('merge-pdf',docs,4),
    'Compress PDF':()=>PDF('compress-pdf',docs[0],2),
    'QR generator':async()=>{await go('qr-code-generator');await p.locator('#text').fill('https://example.com');await p.locator('#run').click();const bytes=await getDownload();assert.equal(bytes.readUInt32BE(0),0x89504e47);assert.ok(bytes.readUInt32BE(16)>100);},
    'Split PDF':()=>PDF('split-pdf',docs[0],1,async()=>{await p.locator('#start').fill('2');await p.locator('#end').fill('2');}),
    'Images to PDF':()=>PDF('images-to-pdf',[img,{...img,name:'test2.png'}],2),
    'Text sorter':()=>textCase('text-sorter','z\na\nb','a\nb\nz'),
    'SHA-256':()=>textCase('sha-256-hash','abc',createHash('sha256').update('abc').digest('hex')),
    'CSV to JSON':()=>textCase('csv-to-json','name,city\nJaydeep,Ahmedabad',JSON.stringify([{name:'Jaydeep',city:'Ahmedabad'}],null,2)),
    'Word to PDF aligner':word
  };
  let passed=0;const failures=[];
  for(const [name,fn] of Object.entries(cases)){
    try{await fn();passed++;console.log('PASS '+name);}
    catch(e){failures.push(name);console.error('FAIL '+name+' — '+e.message);}
  }
  await p.goto(base+'/tools');await p.locator('#search').fill('Word to PDF');assert.equal(await p.locator('.tile').count(),1);
  await checkIcons(p,1);
  await p.setViewportSize({width:375,height:812});await p.goto(base+'/tools');assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  console.log('Browser results: '+passed+'/21, navigation/search/mobile check complete.');
  assert.deepEqual(failures,[]);

  // Exercise account UI against a controlled Firebase SDK double. No real accounts,
  // passwords or email messages are created by the CI job.
  await imageTarget();
  console.log('PASS image target-size compression: attainable, impossible and unsupported PNG targets.');
  const preflight=await ctx.newPage();
  await preflight.goto(base);
  // Sample and real files, actual signature rather than claimed MIME type.
  await preflight.locator('#upload-sample').click();
  await preflight.getByText('All selected checks passed',{exact:true}).waitFor();
  assert.match(await preflight.locator('#upload-results').innerText(),/600 × 450 px/);
  await preflight.locator('#upload-file').setInputFiles(img);
  await preflight.locator('#upload-width').fill('80');
  await preflight.locator('#upload-height').fill('40');
  await preflight.locator('#upload-run').click();
  await preflight.getByText('All selected checks passed',{exact:true}).waitFor();
  await preflight.locator('#upload-width').fill('90');
  await preflight.locator('#upload-run').click();
  await preflight.getByText('Some checks need attention',{exact:true}).waitFor();
  assert.match(await preflight.locator('#upload-results').innerText(),/80 × 40 px/);
  await preflight.locator('#upload-file').setInputFiles({name:'pretend.png',mimeType:'image/png',buffer:Buffer.from('not an image')});
  await preflight.locator('#upload-run').click();
  await preflight.getByText('Some checks need attention',{exact:true}).waitFor();
  assert.match(await preflight.locator('#upload-results').innerText(),/File signature is not/);
  await preflight.locator('#upload-file').setInputFiles({name:'document.pdf',mimeType:'application/pdf',buffer:data});
  await preflight.locator('#upload-format').selectOption('PDF');
  await preflight.locator('#upload-width').fill('');await preflight.locator('#upload-height').fill('');
  await preflight.locator('#upload-run').click();
  await preflight.getByText('All selected checks passed',{exact:true}).waitFor();
  assert.match(await preflight.locator('#upload-results').innerText(),/PDF signature and size checked only/);
  await preflight.locator('#upload-limit').fill('0');await preflight.locator('#upload-run').click();
  await preflight.getByText(/Maximum size must be a whole number/).waitFor();
  await preflight.close();
  console.log('PASS public upload checker: sample, image dimensions, forged file, PDF and invalid limit.');
  // First-run homepage registration uses the same auth operations as /account.
  const welcomeCtx=await browser.newContext({viewport:{width:390,height:844},reducedMotion:'reduce'});
  await routeFirebase(welcomeCtx);
  const w=await welcomeCtx.newPage();w.setDefaultTimeout(12000);
  await w.goto(base);
  await w.locator('#welcome-form').waitFor({state:'visible'});
  await w.waitForFunction(()=>!document.querySelector('#welcome-fields').disabled);
  assert.ok(await w.locator('h1').isVisible());
  assert.equal(await w.locator('.tile').count(),0,'Registration has no tool catalogue');
  assert.equal(w.url(),base+'/','Guest homepage must not redirect');
  assert.equal(await w.locator('#public-guides .public-guide-links a').count(),21,'Public guides accessible from root');
  assert.ok(await w.locator('#how-it-works').isVisible(),'Public help visible to guest');
  await w.locator('#public-guides a[href="/compress-pdf"]').click();
  await w.waitForURL(base+'/compress-pdf');
  assert.ok(await w.locator('#public-tool-main').isVisible());
  assert.ok(await w.locator('#panel').isVisible());
  await w.goto(base); await w.waitForFunction(()=>!document.querySelector('#welcome-fields').disabled);

  assert.equal(await w.locator('#welcome-login').getAttribute('href'),'/account?mode=login');
  assert.ok(await w.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'mobile homepage must not overflow');
  await w.locator('#welcome-login').click();await w.waitForURL(base+'/account?mode=login');
  await w.locator('#login-form').waitFor({state:'visible'});
  await w.goto(base);await w.waitForFunction(()=>!document.querySelector('#welcome-fields').disabled);
  await w.locator('#welcome-name').fill('First Visitor');
  await w.locator('#welcome-email').fill('first@example.test');
  await w.locator('#welcome-password').fill('test-password-123');
  await w.locator('#welcome-confirm').fill('other-password-123');
  await w.locator('#welcome-submit').click();
  assert.match(await w.locator('#welcome-status').innerText(),/Passwords do not match/);
  await w.locator('#welcome-confirm').fill('test-password-123');
  await w.locator('#welcome-submit').click();
  await w.waitForURL(base+'/tools');
  await w.locator('#workspace').waitFor({state:'visible'});
  await w.getByText('Welcome, First Visitor.',{exact:true}).waitFor();
  await w.locator('#workspace-notice').waitFor({state:'visible'});assert.match(await w.locator('#workspace-notice').innerText(),/Account created/);
  assert.equal(await w.locator('.tile:visible').count(),21);
  await w.goto(base);await w.locator('#welcome-member').waitFor({state:'visible'});
  await w.goto(base+'/tools');await w.locator('#workspace-logout').waitFor({state:'visible'});
  await w.locator('#workspace-logout').click();await w.locator('#workspace-logout').waitFor({state:'hidden'});await w.goto(base);
  await w.locator('#welcome-form').waitFor({state:'visible'});
  assert.equal(await w.locator('.tile').count(),0);
  await w.goto(base);await w.waitForFunction(()=>!document.querySelector('#welcome-fields').disabled);
  await w.locator('#welcome-google').click();await w.waitForURL(base+'/tools');
  await w.getByText('Welcome, Google Test.',{exact:true}).waitFor();
  await w.locator('#workspace-logout').click();await w.locator('#workspace-logout').waitFor({state:'hidden'});await w.goto(base);
  await w.goto(base+'/account?mode=login&next=tools');
  await w.locator('#login-form').waitFor({state:'visible'});
  await w.locator('#login-email').fill('first@example.test');
  await w.locator('#login-password').fill('test-password-123');
  await w.locator('#login-submit').click();await w.waitForURL(base+'/tools');
  await w.locator('#workspace').waitFor({state:'visible'});
  await welcomeCtx.close();
  console.log('PASS first-run homepage registration, existing-user login, email and Google flows, member dashboard, public content and mobile layout (mock Firebase).');

  const authCtx=await browser.newContext({viewport:{width:375,height:812}});
  await routeFirebase(authCtx);
  const a=await authCtx.newPage();a.setDefaultTimeout(12000);
  const guest=await authCtx.newPage();
  // The main search was filtered just before this test: retrieve the full catalogue.
  await p.goto(base+'/tools');
  const allRoutes=await p.locator('.tile').evaluateAll(tiles=>tiles.map(t=>t.getAttribute('href').replace(/^\//,'')));
  assert.equal(allRoutes.length,21);
  assert.ok(allRoutes.every(slug=>/^[a-z0-9-]+$/.test(slug)), 'canonical rendered tile destinations');
  await guest.goto(base+'/tools');
  assert.equal(await guest.locator('.tile').count(),21);
  for(const slug of allRoutes){
    await guest.goto(base+'/'+slug);
    await guest.locator('#panel').waitFor({state:'visible'});
    assert.equal(guest.url(),base+'/'+slug);
    assert.ok(await guest.locator('#run').isVisible());
    await guest.goto(base+'/use/'+slug);
    assert.equal(guest.url(),base+'/'+slug);
  }
  console.log('PASS all 21 tools public and legacy links redirect.');
  await guest.close();
  await a.goto(base+'/account?mode=register&next=word-counter');
  await a.locator('#register-form').waitFor({state:'visible'});
  assert.ok(await a.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await a.locator('#register-name').fill('Test Member');
  await a.locator('#register-email').fill('member@example.test');
  await a.locator('#register-password').fill('test-password-123');
  await a.locator('#register-confirm').fill('another-password');
  await a.locator('#register-submit').click();
  assert.match(await a.locator('#account-notice').innerText(),/Passwords do not match/);
  await a.locator('#register-confirm').fill('test-password-123');
  await a.locator('#register-submit').click();
  await a.waitForURL(base+'/word-counter');
  await a.locator('#panel').waitFor({state:'visible'});
  await a.goto(base+'/account');
  await a.locator('#member-account').waitFor({state:'visible'});
  await a.getByText('Account created.',{exact:false}).waitFor();
  assert.match(await a.locator('#member-title').innerText(),/Test Member/);
  assert.equal(await a.locator('#avatar-initials').innerText(),'TM');
  await a.locator('[data-avatar-choice="ocean"]').click();
  assert.equal(await a.locator('#member-avatar').getAttribute('data-color'),'ocean');
  await a.reload();await a.locator('#member-account').waitFor({state:'visible'});
  assert.equal(await a.locator('#member-avatar').getAttribute('data-color'),'ocean');
  assert.ok(await a.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await a.locator('#refresh-verification').click();
  await a.getByText('Your email is verified.',{exact:true}).waitFor();
  await a.locator('#favorite-select').selectOption('word-counter');
  await a.locator('#favorite-form button').click();
  assert.ok(await a.locator('#favorite-list a[href="/word-counter"]').isVisible());
  await a.locator('#history-enabled').check();
  const toolPage=await authCtx.newPage();
  await toolPage.goto(base+'/word-counter');
  await toolPage.waitForFunction(()=>JSON.parse(localStorage.getItem('smarttools.preferences.v1')).recent.includes('word-counter'));
  await toolPage.locator('#panel').waitFor({state:'visible'});
  await a.locator('#history-list a[href="/word-counter"]').waitFor({state:'visible'});
  await a.locator('#clear-history').click();
  assert.match(await a.locator('#history-list').innerText(),/No recent visits/);
  await a.locator('#profile-name').fill('Updated Name');
  await a.locator('#profile-form button').click();
  await a.getByText('Hello, Updated Name',{exact:true}).waitFor();
  await a.locator('#logout').click();
  await a.locator('#guest-account').waitFor({state:'visible'});
  assert.equal(toolPage.url(),base+'/word-counter');assert.ok(await toolPage.locator('#panel').isVisible());await toolPage.close();
  await a.locator('#login-tab').click();
  await a.locator('#login-email').fill('member@example.test');
  await a.locator('#reset-password').click();
  await a.getByText('If an account exists',{exact:false}).waitFor();
  await a.locator('#login-password').fill('wrongpass');
  await a.locator('#login-submit').click();
  await a.getByText('Sign-in failed.',{exact:false}).waitFor();
  await a.locator('#login-password').fill('test-password-123');
  await a.locator('#login-submit').click();
  await a.waitForURL(base+'/tools');
  await a.locator('#workspace').waitFor({state:'visible'});
  await a.goto(base+'/account');await a.locator('#member-account').waitFor({state:'visible'});
  await a.locator('#logout').click();
  await a.locator('#guest-account').waitFor({state:'visible'});
  await a.locator('#google-signin').click();
  await a.waitForURL(base+'/tools');await a.locator('#workspace').waitFor({state:'visible'});
  await a.goto(base+'/account');await a.getByText('Hello, Google Test',{exact:true}).waitFor();
  await a.locator('.delete-account summary').click();
  a.once('dialog',d=>d.accept());
  await a.locator('#delete-account').click();
  await a.getByText('Your account was deleted.',{exact:true}).waitFor();
  await authCtx.close();
  const anonCtx=await browser.newContext();
  await routeFirebase(anonCtx);
  await anonCtx.addInitScript(()=>localStorage.setItem('mock.firebase.user',JSON.stringify({uid:'anon',isAnonymous:true})));
  const anon=await anonCtx.newPage();await anon.goto(base+'/tools');
  assert.equal(anon.url(),base+'/tools');
  assert.equal(await anon.locator('.tile').count(),21);
  await anonCtx.close();
  const offline=await browser.newContext();
  await offline.route('https://www.gstatic.com/**',route=>route.abort());
  const off=await offline.newPage();
  await off.goto(base);assert.ok(await off.locator('a.primary-link[href="/tools"]').isVisible());
  await off.goto(base+'/tools');assert.equal(await off.locator('.tile').count(),21);
  await off.goto(base+'/word-counter');await off.locator('#text').fill('hello world');
  await off.locator('#run').click();assert.match(await off.locator('#out').innerText(),/Words: 2/);
  await offline.close();
  console.log('PASS account UI: signup, validation, verification, profile, favourites, opt-in history, reset, sign-in and sign-out, Google flow and deletion (mock Firebase).');

}finally{
  if(browser)await browser.close();
  await new Promise(ok=>server.close(ok));
  await rm(tmp,{recursive:true,force:true});
}
