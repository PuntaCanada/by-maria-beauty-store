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
async function render(lang,data,query='',options={}){
 const nodes={};for(const id of ['shop-catalog','shop-empty','shop-notice','shop-filters','shop-results','shop-categories','category-grid','category-all','shop-favorites-link','favorite-notice','shop-demand-consent','shop-demand-opt-in'])nodes['#'+id]=new E('section');nodes['#shop-empty'].hidden=false;nodes['.intro h1']=new E('h1');
 const switcher=new E('a');switcher.href=lang==='en'?'/tienda':'/en/shop';switcher.dataset.language=lang==='en'?'es':'en';nodes['[data-language]']=switcher;
 const document={documentElement:{lang},querySelector:s=>nodes[s],createElement:t=>new E(t),createTextNode:t=>{const e=new E('#text');e.textContent=t;return e}};
 const store=options.store||{};const events=[];
 const script=options.analytics?source.replace('const demandAnalyticsEnabled=false','const demandAnalyticsEnabled=true'):source;
 vm.runInNewContext(script,{document,location:{search:query},fetch:async(url,opt)=>{assert.match(url,/^\/shop-products\.json\?v=/);assert.equal(opt.cache,'no-store');return {ok:true,json:async()=>data}},localStorage:{getItem:k=>store[k]??null,setItem:(k,v)=>{if(options.blockStorage)throw Error('blocked');store[k]=v}},navigator:{doNotTrack:options.dnt?'1':'0'},window:{umami:{track:(name,data)=>{events.push({name,data});return Promise.resolve()}}},URLSearchParams,Intl});
 for(let n=0;n<20;n++)await Promise.resolve();
 return {catalog:nodes['#shop-catalog'],empty:nodes['#shop-empty'],notice:nodes['#shop-notice'],filters:nodes['#shop-filters'],results:nodes['#shop-results'],switcher,overview:nodes['#shop-categories'],categoryGrid:nodes['#category-grid'],heading:nodes['.intro h1'],favoriteNav:nodes['#shop-favorites-link'],favoriteNotice:nodes['#favorite-notice'],events,store};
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

for(const lang of ['es','en']){
 test(lang+' editorial tiles, current product condition and category direct link',async()=>{
  const m=await render(lang,products);assert.equal(m.overview.hidden,false);assert.equal(m.categoryGrid.children.length,4);
  assert.equal(m.categoryGrid.children[0].href,(lang==='en'?'/en/shop':'/tienda')+'?category=wigs');
  assert.equal(m.categoryGrid.children[0].children[0].src,'/assets/category-pelucas.webp');
  for(const tile of m.categoryGrid.children.slice(1)){assert.equal(tile.tagName,'div');assert.ok(tile.className.includes('upcoming'));assert.equal(tile.children[1].children[1].textContent,lang==='en'?'Coming soon':'Próximamente');}
  assert.ok(walk(m.catalog).some(x=>x.textContent===(lang==='en'?'Condition: New':'Estado: Nuevo')));
  const category=await render(lang,fixtures,'?category=clothing');assert.equal(category.catalog.children.length,4);assert.ok(category.switcher.href.endsWith('?category=clothing'));
  const detail=await render(lang,fixtures,'?id=0101');assert.equal(detail.overview.hidden,true);
  const used={...variant('0107','S','black',500),condition:'used'};const mixed=await render(lang,[...fixtures,used]);assert.equal(mixed.catalog.children.length,6);
  const filter=walk(mixed.filters).find(x=>x.id==='filter-condition');filter.value='used';filter.fire('change');assert.equal(mixed.catalog.children.length,1);assert.equal(mixed.catalog.children[0].id,'product-0107');
  assert.ok(walk(mixed.catalog).some(x=>x.textContent===(lang==='en'?'Condition: Used':'Estado: Usado')));
  const invalid=await render(lang,[{...base,condition:'unknown'}]);assert.ok(invalid.catalog.hidden&&!invalid.notice.hidden&&invalid.overview.hidden);
 });
}
test('both pages include valid CSS link and overview; mobile nav is not hidden',()=>{
 for(const page of ['tienda.html','en/shop.html']){const html=fs.readFileSync(page,'utf8');assert.match(html,/href="\/shop\.css\?v=[^"<>]+">/);assert.match(html,/id="category-grid"/);assert.match(html,/id="shop-items"/)}
 const home=fs.readFileSync('index.html','utf8');assert.doesNotMatch(home,/\.nav-links a:not\(\.nav-action\):not\(\.trenzas-link\)\{display:none\}/);
});

for(const lang of ['es','en']){
 test(lang+' one-click category route opens collection directly without anchor or duplicate tiles',async()=>{
  const home=await render(lang,fixtures);const tile=home.categoryGrid.children[0];
  const query=tile.href.slice(tile.href.indexOf('?'));assert.equal(query,'?category=wigs');
  const page=await render(lang,fixtures,query);assert.ok(page.overview.hidden);assert.equal(page.heading.textContent,lang==='en'?'Wigs':'Pelucas');assert.equal(page.catalog.children.length,1);assert.equal(page.catalog.children[0].id,'product-0001');assert.equal(page.notice.children[0].href,lang==='en'?'/en/shop':'/tienda');assert.equal(page.filters.hidden,true);
  const clothes=await render(lang,fixtures,'?category=clothing');assert.ok(clothes.overview.hidden);assert.equal(clothes.catalog.children.length,4);assert.equal(clothes.heading.textContent,lang==='en'?'Clothing':'Ropa');
  const reset=walk(clothes.filters).find(x=>x.className==='filter-reset');reset.fire('click');assert.equal(clothes.catalog.children.length,4);
  const future=await render(lang,fixtures,'?category=beauty');assert.ok(future.catalog.hidden&&future.overview.hidden);assert.equal(future.results.textContent,lang==='en'?'Coming soon':'Próximamente');assert.ok(!future.notice.hidden);
 });
}

for(const lang of ['es','en']){
 test(lang+' large upcoming ribbons only on empty categories; automatically removed on first listing',async()=>{
  const home=await render(lang,products);
  const tiles=home.categoryGrid.children;
  assert.equal(tiles.length,4);assert.ok(!walk(tiles[0]).some(x=>x.className==='category-ribbon'));
  for(const tile of tiles.slice(1)){
   const ribbon=walk(tile).find(x=>x.className==='category-ribbon');
   assert.ok(ribbon);assert.equal(ribbon.textContent,lang==='en'?'COMING SOON':'PRÓXIMAMENTE');assert.equal(ribbon.attributes['aria-hidden'],'true');assert.equal(tile.tagName,'div');
  }
  const expanded=await render(lang,fixtures);
  const clothing=expanded.categoryGrid.children[1];
  assert.equal(clothing.tagName,'a');assert.ok(!walk(clothing).some(x=>x.className==='category-ribbon'));assert.equal(clothing.href,(lang==='en'?'/en/shop':'/tienda')+'?category=clothing');
  const css=fs.readFileSync('shop.css','utf8');assert.match(css,/\.category-ribbon\{position:absolute/);assert.match(css,/background:#634c30;color:#fff;font-size:clamp\(14px,2\.7vw,21px\)/);
 });
}

for(const lang of ['es','en']){
 test(lang+' fixed wig category cover survives new stock, replacement photos, sale and removal',async()=>{
  const fixed='/assets/category-pelucas.webp';
  const next={...base,id:'0099',status:'available',preview:false,photos:['/assets/new-wig.webp']};
  const replaced={...base,photos:['/assets/received-wig.webp']};
  for(const data of [[base],[next,base],[replaced],[{...base,status:'sold',preview:false},next],[next],[{...base,hidden:true}],[]]){
   const page=await render(lang,data);const tile=page.categoryGrid.children[0];
   assert.equal(tile.children[0].src,fixed);
   const count=data.filter(x=>x.hidden!==true).length;
   assert.equal(tile.tagName,count?'a':'div');
   assert.equal(walk(tile).some(x=>x.className==='category-ribbon'),!count);
  }
  const page=await render(lang,[next],'?category=wigs');
  assert.ok(page.overview.hidden);assert.ok(walk(page.catalog).some(x=>x.src===next.photos[0]));
 });
}

for(const lang of ['es','en']){
 test(lang+' persistent favorites, independent sold status, removal and privacy',async()=>{
  const store={};const page=await render(lang,products,'',{store});
  const heart=walk(page.catalog).find(x=>x.className==='product-favorite');
  assert.equal(heart.attributes['aria-pressed'],'false');heart.fire('click');assert.equal(heart.attributes['aria-pressed'],'true');assert.equal(store['by-maria-product-favorites-v1'],'["0001"]');assert.ok(page.favoriteNav.textContent.endsWith('(1)'));assert.equal(page.events.length,0);
  const sold={...base,status:'sold',preview:false};
  const next=await render(lang,[sold,...fixtures.slice(1)],'?favorites=1',{store});
  assert.equal(next.heading.textContent,lang==='en'?'My favorites':'Mis favoritos');assert.ok(next.switcher.href.endsWith('?favorites=1'));assert.ok(next.overview.hidden);assert.equal(next.catalog.children.length,1);
  assert.ok(walk(next.catalog).some(x=>x.textContent===(lang==='en'?'SOLD OUT':'AGOTADO')));
  const wa=walk(next.catalog).find(x=>x.className==='cta whatsapp-cta');assert.ok(wa.href.includes('wa.me/'));assert.ok(wa.children.some(x=>x.src==='/assets/whatsapp-icon.svg'));assert.equal(wa.dataset.umamiEventProduct,'0001');wa.fire('click');assert.equal(next.events.length,0);
  walk(next.catalog).find(x=>x.className==='product-favorite').fire('click');assert.ok(next.catalog.hidden);assert.equal(store['by-maria-product-favorites-v1'],'[]');
  const blocked=await render(lang,products,'',{blockStorage:true});walk(blocked.catalog).find(x=>x.className==='product-favorite').fire('click');assert.ok(!blocked.favoriteNotice.hidden);
  const sort=await render(lang,[sold,...fixtures.slice(1)]);const price=walk(sort.filters).find(x=>x.id==='filter-price');for(const order of ['asc','desc']){price.value=order;price.fire('change');assert.equal(sort.catalog.children.at(-1).id,'product-0001')}
 });
 test(lang+' demand events are owner-gated, opt-in and respect DNT',async()=>{
  const store={'by-maria-shop-analytics-v1':'yes'};const sold={...base,status:'sold',preview:false};
  for(const opts of [{store,analytics:false},{store:{},analytics:true},{store,analytics:true,dnt:true}]){
   const m=await render(lang,[sold],'?id=0001',opts);walk(m.catalog).find(x=>x.className==='product-favorite').fire('click');walk(m.catalog).find(x=>x.className==='cta whatsapp-cta').fire('click');assert.equal(m.events.length,0);
  }
  const m=await render(lang,[sold],'?id=0001',{store:{'by-maria-shop-analytics-v1':'yes'},analytics:true});
  const b=walk(m.catalog).find(x=>x.className==='product-favorite');b.fire('click');b.fire('click');walk(m.catalog).find(x=>x.className==='cta whatsapp-cta').fire('click');
  assert.equal(m.events.map(e=>e.name).join(','),'shop-product-view,shop-favorite-add,shop-favorite-remove,shop-restock-interest');for(const e of m.events){assert.equal(JSON.stringify(e.data),'{"product":"0001"}')}
 });
}
