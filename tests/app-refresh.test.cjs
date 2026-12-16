const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const source=fs.readFileSync('app-refresh.js','utf8');
const release=JSON.parse(fs.readFileSync('app-version.json','utf8')).release;
const pages=['index.html','tienda.html','en/shop.html','trenzas.html','partners.html','en/partners.html'];
test('all pages carry the same app release; HTML and catalog are not cached',()=>{
 for(const page of pages)assert.ok(fs.readFileSync(page,'utf8').includes('src="/app-refresh.js?v='+release+'" data-release="'+release+'"'));
 const headers=fs.readFileSync('_headers','utf8');
 for(const route of ['/','/tienda','/en/shop','/app-version.json','/shop-products.json'])assert.ok(headers.includes(route+'\n  Cache-Control: no-store'));
});
function setup({remote=release,standalone=true,href='https://example.test/tienda?id=0001#product-0001',offline=false,editing=false,lang='es',fail=false}={}){
 let now=1000000,requests=0;
 const de={},we={},moves=[],state={remote,editing,fail};
 const document={currentScript:{dataset:{release}},documentElement:{lang},visibilityState:'visible',activeElement:null,querySelector:()=>state.editing?{}:null,querySelectorAll:()=>[],addEventListener:(k,v)=>de[k]=v};
 const navigator={standalone,onLine:!offline};
 const window={matchMedia:()=>({matches:false}),addEventListener:(k,v)=>we[k]=v};
 vm.runInNewContext(source,{document,navigator,window,URL,location:{href,replace:url=>moves.push(url)},Date:{now:()=>now},AbortController,setTimeout:()=>1,clearTimeout(){},fetch:async(url,opt)=>{requests++;assert.ok(url.startsWith('/app-version.json?t='));assert.equal(opt.cache,'no-store');if(state.fail)throw Error('offline');return {ok:true,json:async()=>({release:state.remote})}}});
 const settle=async()=>{for(let n=0;n<12;n++)await Promise.resolve()};
 return {document,navigator,de,we,moves,state,settle,advance:n=>now+=n,requests:()=>requests};
}
test('new release refreshes exactly once and preserves deep link and language route',async()=>{
 for(const lang of ['es','en']){
  const href='https://example.test/'+(lang==='en'?'en/shop':'tienda')+'?id=0001#product-0001';
  const m=setup({remote:'future-1',href,lang});await m.settle();
  assert.equal(m.moves.length,1);const url=new URL(m.moves[0]);assert.equal(url.searchParams.get('id'),'0001');assert.equal(url.hash,'#product-0001');assert.equal(url.searchParams.get('_apprev'),'future-1');assert.equal(url.pathname,new URL(href).pathname);
  m.we.focus();await m.settle();assert.equal(m.requests(),1);
  const retry=setup({remote:'future-1',href:m.moves[0]});await retry.settle();assert.equal(retry.moves.length,0);
 }
});
test('same release, ordinary Safari tab, offline, malformed response and active dialog do not reload',async()=>{
 for(const opts of [{},{standalone:false,remote:'future-1'},{offline:true,remote:'future-1'},{fail:true},{remote:'https://bad.example'},{editing:true,remote:'future-1'}]){const m=setup(opts);await m.settle();assert.equal(m.moves.length,0);}
});
test('foreground after a long absence refreshes even without a release bump',async()=>{
 const m=setup();await m.settle();m.document.visibilityState='hidden';m.de.visibilitychange();m.advance(301000);m.document.visibilityState='visible';m.de.visibilitychange();await m.settle();assert.equal(m.moves.length,1);assert.equal(new URL(m.moves[0]).searchParams.get('id'),'0001');m.we.focus();await m.settle();assert.equal(m.moves.length,1);
});
test('updates while backgrounded or editing do not erase inputs; later focus can retry',async()=>{
 const m=setup({editing:true,remote:'future-1'});await m.settle();assert.equal(m.requests(),0);m.state.editing=false;m.advance(21000);m.we.focus();await m.settle();assert.equal(m.moves.length,1);
});
