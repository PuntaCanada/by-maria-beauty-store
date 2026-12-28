const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const source=fs.readFileSync(require('node:path').join(__dirname,'../shop.js'),'utf8');
const products=require('../shop-products.json');
class E{
 constructor(tag){this.tagName=tag;this.children=[];this.handlers={};this.attributes={};this.dataset={};this.className='';this.classes=new Set();this.classList={add:k=>this.classes.add(k),remove:k=>this.classes.delete(k),toggle:(k,v)=>v?this.classes.add(k):this.classes.delete(k)};this.hidden=false;this.open=false;this.textContent='';this.value=''}
 append(...els){this.children.push(...els)} prepend(...els){this.children.unshift(...els)} replaceChildren(...els){this.children=els}
 setAttribute(k,v){this.attributes[k]=v} addEventListener(k,v){this.handlers[k]=v} focus(){this.focused=true} showModal(){this.open=true} close(){this.open=false;this.handlers.close?.()} fire(k,e={}){this.handlers[k]?.(e)}
}
const walk=e=>[e,...e.children.flatMap(walk)];
async function render(lang,data,query='',options={}){
 const nodes={};for(const id of ['shop-catalog','shop-empty','shop-notice','shop-filters','shop-results','shop-categories','category-grid','category-all','shop-favorites-link','favorite-notice','shop-demand-consent','shop-demand-opt-in','shop-breadcrumbs','shop-home-link'])nodes['#'+id]=new E('section');nodes['#shop-empty'].hidden=false;nodes['.intro h1']=new E('h1');
 const switcher=new E('a');switcher.href=lang==='en'?'/tienda':'/en/shop';switcher.dataset.language=lang==='en'?'es':'en';nodes['[data-language]']=switcher;
 const document={documentElement:{lang,dataset:{}},querySelector:s=>nodes[s],createElement:t=>new E(t),createTextNode:t=>{const e=new E('#text');e.textContent=t;return e}};
 const store=options.store||{};const events=[];const media={matches:options.mobile===true,addEventListener(type,fn){if(type==='change')this.change=fn}};
 const script=options.analytics?source.replace('const demandAnalyticsEnabled=false','const demandAnalyticsEnabled=true'):source;
 vm.runInNewContext(script,{document,location:{search:query},fetch:async(url,opt)=>{assert.match(url,/^\/shop-products\.json\?v=/);assert.equal(opt.cache,'no-store');return {ok:true,json:async()=>data}},localStorage:{getItem:k=>store[k]??null,setItem:(k,v)=>{if(options.blockStorage)throw Error('blocked');store[k]=v}},navigator:{doNotTrack:options.dnt?'1':'0'},window:{matchMedia:()=>media,umami:{track:(name,data)=>{events.push({name,data});return Promise.resolve()}}},URLSearchParams,Intl});
 for(let n=0;n<20;n++)await Promise.resolve();
 return {resize(mobile){media.matches=mobile;media.change?.()},catalog:nodes['#shop-catalog'],empty:nodes['#shop-empty'],notice:nodes['#shop-notice'],filters:nodes['#shop-filters'],results:nodes['#shop-results'],switcher,overview:nodes['#shop-categories'],categoryGrid:nodes['#category-grid'],heading:nodes['.intro h1'],favoriteNav:nodes['#shop-favorites-link'],favoriteNotice:nodes['#favorite-notice'],events,store,crumbs:nodes['#shop-breadcrumbs'],shopNav:nodes['#shop-home-link']};
}

const fixtureIds=new Set(['0001','0002','0003','0020','0026','0027','0033','0034','0035','0036','0018','0047','0037']);
const fixtures=products.filter(p=>fixtureIds.has(p.id));
const filter=(view,key)=>walk(view.filters).find(x=>x.id==='filter-'+key);
const set=(view,key,value)=>{const input=filter(view,key);assert.ok(input);input.value=value;input.fire('change')};
const ids=view=>view.catalog.children.map(x=>x.id.replace('product-',''));
const texts=view=>walk(view.catalog).map(x=>x.textContent).join(' ');
for(const lang of ['es','en']){
 test(lang+' material filter combines synthetic types, distinguishes claims, unknown, and empty human hair',async()=>{
  const v=await render(lang,fixtures,'?category=wigs',{mobile:true});
  const box=walk(v.filters).find(x=>x.className==='material-filter');
  assert.ok(box&&!box.hidden);assert.equal(box.open,false);assert.equal(filter(v,'hair').children.length,6);
  set(v,'hair','synthetic');assert.deepEqual(ids(v).sort(),['0001','0002']);assert.match(texts(v),lang==='es'?/según proveedor/:/supplier claim/);
  set(v,'hair','heat_resistant_synthetic');assert.deepEqual(ids(v),['0001']);
  set(v,'hair','human_hair_blend');assert.deepEqual(ids(v),['0027']);assert.match(texts(v),lang==='es'?/Mezcla con cabello humano.*según proveedor/:/Human hair blend.*supplier claim/);
  set(v,'hair','human_hair');assert.ok(v.catalog.hidden);assert.equal(ids(v).length,0);
  set(v,'hair','unknown');assert.ok(ids(v).includes('0003')&&ids(v).includes('0036'));assert.ok(!ids(v).includes('0027'));assert.match(texts(v),lang==='es'?/Material no confirmado/:/Material not confirmed/);
  walk(v.filters).find(x=>x.className==='filter-reset').fire('click');assert.equal(filter(v,'hair').value,'');assert.ok(ids(v).includes('0001')&&ids(v).includes('0027'));
 });
 test(lang+' material is hidden and cleared on other categories; desktop opens it',async()=>{
  const v=await render(lang,fixtures);const box=walk(v.filters).find(x=>x.className==='material-filter');assert.equal(box.open,true);
  v.resize(true);assert.equal(box.open,false);v.resize(false);assert.equal(box.open,true);
  set(v,'hair','synthetic');set(v,'category','beauty');assert.ok(box.hidden);assert.equal(filter(v,'hair').value,'');assert.ok(ids(v).includes('0018')||ids(v).includes('0047')||ids(v).includes('0017'));
  set(v,'category','wigs');assert.equal(box.hidden,false);assert.ok(ids(v).includes('0027'));
  const other=await render(lang,fixtures,'?category=clothing');assert.equal(filter(other,'hair'),undefined);
 });
}
test('current claims are conservative; all recorded material values are supported',()=>{
 assert.ok(fixtures.filter(p=>(p.category||'wigs')==='wigs').every(p=>['synthetic','heat_resistant_synthetic','human_hair_blend','unknown'].includes(p.hairMaterial)));
 assert.ok(products.filter(p=>(p.category||'wigs')==='wigs').every(p=>p.hairMaterial===undefined||['human_hair','synthetic','heat_resistant_synthetic','human_hair_blend','unknown'].includes(p.hairMaterial)));
 assert.ok(products.filter(p=>p.category&&p.category!=='wigs').every(p=>p.hairMaterial===undefined));
});
