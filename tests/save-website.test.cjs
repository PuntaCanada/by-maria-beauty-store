const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const source=fs.readFileSync('save-website.js','utf8');
test('Both main pages link the manifest, app icons and shared save controls',()=>{
 for(const page of ['index.html','trenzas.html']){
  const html=fs.readFileSync(page,'utf8');
  for(const path of ['manifest.webmanifest','assets/app-icon-180.png','save-website.js','save-website.css'])assert.ok(html.includes('./'+path));
  assert.match(html,/data-umami-event="whatsapp/);
 }
 const manifest=JSON.parse(fs.readFileSync('manifest.webmanifest','utf8'));
 assert.equal(manifest.display,'standalone');assert.equal(manifest.start_url,'./');assert.equal(manifest.scope,'./');
 for(const size of [180,192,512]){
  const bytes=fs.readFileSync('assets/app-icon-'+size+'.png');
  assert.equal(bytes.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
  assert.equal(bytes.readUInt32BE(16),size);assert.equal(bytes.readUInt32BE(20),size);
 }
 assert.deepEqual(manifest.icons.map(i=>i.sizes),['192x192','512x512']);
 assert.doesNotMatch(source,/serviceWorker|localStorage|document\.cookie|caches\.open/);
 new vm.Script(source);
});
function mock(platform,userAgent,touch,lang='es'){
 const ev={},els={};
 const el=()=>({events:{},hidden:false,open:false,textContent:'',attrs:{},setAttribute(k,v){this.attrs[k]=v;if(k==='open')this.open=true},removeAttribute(k){delete this.attrs[k];if(k==='open')this.open=false},addEventListener(k,v){this.events[k]=v},focus(){this.focused=true},select(){this.selected=true}});
 const root=el();root.querySelector=s=>els[s]??(els[s]=el());
 let observer,copyText='';
 const d={documentElement:{lang},baseURI:'https://example.test/trenzas',createElement:()=>root,body:{append(){}}};
 const m={matches:false,addEventListener(){}};
 const w={addEventListener(k,v){ev[k]=v},matchMedia:()=>m};
 const n={platform,userAgent,maxTouchPoints:touch,clipboard:{async writeText(value){copyText=value}}};
 vm.runInNewContext(source,{document:d,window:w,navigator:n,URL,MutationObserver:class{constructor(fn){observer=fn}observe(){}}});
 const dialog=root.querySelector('.save-dialog');dialog.showModal=()=>dialog.open=true;dialog.close=()=>{dialog.open=false;dialog.events.close()};
 return {d,ev,els,n,observer,copyText:()=>copyText,dialog};
}
test('Device instructions, explicit opening and bilingual labels',()=>{
 for(const [p,ua,t,expected] of [['iPhone','iPhone',1,'Safari'],['MacIntel','Macintosh',5,'Safari'],['Linux','Android',0,'Añadir a pantalla'],['MacIntel','Macintosh',0,'⌘ + D'],['Win32','Windows',0,'Ctrl + D']]){
  const m=mock(p,ua,t);
  assert.equal(m.dialog.open,false);assert.ok(m.els['.save-guide'].textContent.includes(expected));
  m.els['.save-heart'].events.click();assert.equal(m.dialog.open,true);
  m.d.documentElement.lang='en';m.observer();m.observer();assert.equal(m.els['.save-heart'].title,'Save website');assert.equal(m.els['.save-close'].textContent,'Close');
  m.els['.save-close'].events.click();assert.equal(m.dialog.open,false);
 }
});
test('Native installation only on explicit action; event used once; clipboard fallback',async()=>{
 const m=mock('Win32','Windows',0,'en');let calls=0,prevented=false;
 assert.equal(m.els['.save-install'].hidden,true);
 m.ev.beforeinstallprompt({preventDefault(){prevented=true},async prompt(){calls++},userChoice:Promise.resolve({outcome:'dismissed'})});
 assert.ok(prevented);assert.equal(calls,0);assert.equal(m.els['.save-install'].hidden,false);
 await m.els['.save-install'].events.click();await m.els['.save-install'].events.click();
 assert.equal(calls,1);assert.equal(m.els['.save-install'].hidden,true);
 assert.match(m.els['.save-status'].textContent,/not confirmed/);
 await m.els['.save-copy'].events.click();assert.equal(m.copyText(),'https://example.test/');
 m.n.clipboard.writeText=async()=>{throw Error('denied')};
 await m.els['.save-copy'].events.click();assert.equal(m.els['.save-link'].hidden,false);assert.ok(m.els['.save-link'].selected);
});
