const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const source=fs.readFileSync('shop.js','utf8');
const products=JSON.parse(fs.readFileSync('shop-products.json','utf8'));
class E{
 constructor(tag){this.tagName=tag;this.children=[];this.handlers={};this.attributes={};this.dataset={};this.className='';this.classes=new Set();this.classList={add:k=>this.classes.add(k),remove:k=>this.classes.delete(k),toggle:(k,v)=>v?this.classes.add(k):this.classes.delete(k)};this.hidden=true;this.open=false;this.textContent='';this.value=''}
 append(...els){this.children.push(...els)} prepend(...els){this.children.unshift(...els)} replaceChildren(...els){this.children=els}
 setAttribute(k,v){this.attributes[k]=v} addEventListener(k,v){this.handlers[k]=v} focus(){this.focused=true} showModal(){this.open=true} close(){this.open=false;this.handlers.close?.()} fire(k,e={}){this.handlers[k]?.(e)}
}
const walk=e=>[e,...e.children.flatMap(walk)];
async function render(lang,data,query=''){
 const nodes={};for(const id of ['shop-catalog','shop-empty','shop-notice','shop-filters','shop-results'])nodes['#'+id]=new E('section');nodes['#shop-empty'].hidden=false;
 const switcher=new E('a');switcher.href=lang==='en'?'/tienda':'/en/shop';switcher.dataset.language=lang==='en'?'es':'en';nodes['[data-language]']=switcher;
 const document={documentElement:{lang},querySelector:s=>nodes[s],createElement:t=>new E(t),createTextNode:t=>{const e=new E('#text');e.textContent=t;return e}};
 vm.runInNewContext(source,{document,location:{search:query},fetch:async(url,opt)=>{assert.match(url,/^\/shop-products\.json\?v=/);assert.equal(opt.cache,'no-store');return {ok:true,json:async()=>data}},localStorage:{setItem(){}},URLSearchParams,Intl});
 for(let n=0;n<20;n++)await Promise.resolve();
 return {catalog:nodes['#shop-catalog'],empty:nodes['#shop-empty'],notice:nodes['#shop-notice'],filters:nodes['#shop-filters'],results:nodes['#shop-results'],switcher};
}
const base=products.find(x=>x.id==='0001');
const variant=(id,size,color,price,status='available')=>({...base,id,model:'fixture',category:'clothing',size,color:{es:color==='black'?'Negro':'Blanco',en:color==='black'?'Black':'White'},price,status,preview:status==='ordered',name:{es:'Camiseta de prueba',en:'Test shirt'}});
const fixtures=[base,variant('0101','S','black',600),variant('0102','M','black',700),variant('0103','S','white',800),variant('0104','M','white',900,'reserved'),{...variant('0105','S','black',600),hidden:true},{...variant('0106','S','black',600),category:'accessories',hidden:true}];
for(const lang of ['es','en']){
 test(lang+' public preview and gallery',async()=>{
 const actual=await render(lang,products);const text=walk(actual.catalog).map(x=>x.textContent).join(' ');
 assert.ok(!actual.catalog.hidden);assert.ok(actual.filters.hidden);
 assert.ok(text.includes(base.description[lang]));assert.ok(text.includes('RD$ '+new Intl.NumberFormat(lang==='en'?'en-US':'es-DO',{maximumFractionDigits:2}).format(base.price)));
 assert.ok(text.includes(lang==='en'?'COMING SOON':'PRÓXIMAMENTE'));assert.doesNotMatch(text,/0 units available|0 unidades disponibles/);
 const gallery=walk(actual.catalog),main=gallery.find(x=>x.className==='photo-open');gallery.find(x=>x.className==='photo-next').fire('click');assert.equal(main.children[0].src,base.photos[1]);main.fire('click');assert.ok(gallery.find(x=>x.tagName==='dialog').open);
 assert.ok(gallery.some(x=>x.href?.includes('wa.me/')));
 });
 test(lang+' category, size, color, availability, sort, reset and variant links',async()=>{
 const m=await render(lang,fixtures);assert.equal(m.catalog.children.length,5);assert.equal(m.filters.hidden,false);
 const f=walk(m.filters);const pick=(key,value)=>{const e=f.find(x=>x.id==='filter-'+key);e.value=value;e.fire('change')};
 assert.equal(f.find(x=>x.id==='filter-category').children.map(x=>x.value).join(','),',wigs,clothing');
 pick('category','clothing');assert.equal(m.catalog.children.length,4);pick('size','S');assert.equal(m.catalog.children.length,2);pick('color',lang==='en'?'White':'Blanco');assert.equal(m.catalog.children[0].id,'product-0103');assert.equal(m.catalog.children.length,1);pick('status','reserved');assert.ok(m.catalog.hidden);f.find(x=>x.className==='filter-reset').fire('click');assert.equal(m.catalog.children.length,5);pick('price','asc');assert.equal(m.catalog.children[0].id,'product-0101');pick('price','desc');assert.equal(m.catalog.children[0].id,'product-0001');
 const deep=await render(lang,fixtures,'?id=0103');assert.equal(deep.catalog.children.length,1);assert.equal(deep.catalog.children[0].id,'product-0103');assert.ok(deep.switcher.href.endsWith('?id=0103'));
 const bad=await render(lang,[{...base,category:'unknown'}]);assert.ok(bad.catalog.hidden&&!bad.notice.hidden);
 const hidden=await render(lang,fixtures,'?id=0105');assert.ok(hidden.catalog.hidden&&!hidden.notice.hidden);
 });
}
