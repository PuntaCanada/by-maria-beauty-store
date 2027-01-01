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
 const nodes={};for(const id of ['shop-catalog','shop-empty','shop-notice','shop-filters','shop-results','shop-categories','category-grid','category-all','shop-favorites-link','favorite-notice','shop-demand-consent','shop-demand-opt-in','shop-breadcrumbs','shop-home-link'])nodes['#'+id]=new E('section');nodes['#shop-empty'].hidden=false;nodes['.intro h1']=new E('h1');nodes['meta[name="description"]']=new E('meta');nodes['link[rel="canonical"]']=new E('link');
 const switcher=new E('a');switcher.href=lang==='en'?'/tienda':'/en/shop';switcher.dataset.language=lang==='en'?'es':'en';nodes['[data-language]']=switcher;
 const document={documentElement:{lang},querySelector:s=>nodes[s],querySelectorAll:s=>[],createElement:t=>new E(t),createTextNode:t=>{const e=new E('#text');e.textContent=t;return e}};
 const store=options.store||{};const events=[];
 const script=options.analytics?source.replace('const demandAnalyticsEnabled=false','const demandAnalyticsEnabled=true'):source;
 vm.runInNewContext(script,{document,location:{search:query,origin:'https://by-maria-beauty-store.pages.dev'},fetch:async(url,opt)=>{assert.match(url,/^\/shop-products\.json\?v=/);assert.equal(opt.cache,'no-store');return {ok:true,json:async()=>data}},localStorage:{getItem:k=>store[k]??null,setItem:(k,v)=>{if(options.blockStorage)throw Error('blocked');store[k]=v}},navigator:{doNotTrack:options.dnt?'1':'0'},window:{umami:{track:(name,data)=>{events.push({name,data});return Promise.resolve()}}},URLSearchParams,Intl});
 for(let n=0;n<20;n++)await Promise.resolve();
 return {catalog:nodes['#shop-catalog'],empty:nodes['#shop-empty'],notice:nodes['#shop-notice'],filters:nodes['#shop-filters'],results:nodes['#shop-results'],switcher,overview:nodes['#shop-categories'],categoryGrid:nodes['#category-grid'],heading:nodes['.intro h1'],favoriteNav:nodes['#shop-favorites-link'],favoriteNotice:nodes['#favorite-notice'],events,store,crumbs:nodes['#shop-breadcrumbs'],shopNav:nodes['#shop-home-link']};
}
const base=products.find(x=>x.id==='0001');
const variant=(id,size,color,price,status='available')=>({...base,id,model:'fixture-'+id,category:'clothing',size,color:{es:color==='black'?'Negro':'Blanco',en:color==='black'?'Black':'White'},price,status,preview:status==='ordered',name:{es:'Camiseta de prueba',en:'Test shirt'}});
const fixtures=[base,variant('0101','S','black',600),variant('0102','M','black',700),variant('0103','S','white',800),variant('0104','M','white',900,'reserved'),{...variant('0105','S','black',600),hidden:true},{...variant('0106','S','black',600),category:'accessories',hidden:true}];
for(const lang of ['es','en']){
 test(lang+' public preview and gallery',async()=>{
 const actual=await render(lang,[base]);const text=walk(actual.catalog).map(x=>x.textContent).join(' ');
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
  const m=await render(lang,[base]);assert.equal(m.overview.hidden,false);assert.equal(m.categoryGrid.children.length,4);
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
  const home=await render(lang,[base]);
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
  const store={};const page=await render(lang,[base],'',{store});
  const heart=walk(page.catalog).find(x=>x.className==='product-favorite');
  assert.equal(heart.attributes['aria-pressed'],'false');heart.fire('click');assert.equal(heart.attributes['aria-pressed'],'true');assert.equal(store['by-maria-product-favorites-v1'],'["0001"]');assert.ok(page.favoriteNav.textContent.endsWith('(1)'));assert.equal(page.events.length,0);
  const sold={...base,status:'sold',preview:false};
  const next=await render(lang,[sold,...fixtures.slice(1)],'?favorites=1',{store});
  assert.equal(next.heading.textContent,lang==='en'?'My favorites':'Mis favoritos');assert.ok(next.switcher.href.endsWith('?favorites=1'));assert.ok(next.overview.hidden);assert.equal(next.catalog.children.length,1);
  assert.ok(walk(next.catalog).some(x=>x.textContent===(lang==='en'?'SOLD OUT':'AGOTADO')));
  const wa=walk(next.catalog).find(x=>x.className==='cta whatsapp-cta');assert.ok(wa.href.includes('wa.me/'));assert.ok(wa.children.some(x=>x.src==='/assets/whatsapp-icon.svg'));assert.equal(wa.dataset.umamiEventProduct,'0001');wa.fire('click');assert.equal(next.events.length,0);
  walk(next.catalog).find(x=>x.className==='product-favorite').fire('click');assert.ok(next.catalog.hidden);assert.equal(store['by-maria-product-favorites-v1'],'[]');
  const blocked=await render(lang,[base],'',{blockStorage:true});walk(blocked.catalog).find(x=>x.className==='product-favorite').fire('click');assert.ok(!blocked.favoriteNotice.hidden);
  const sort=await render(lang,[sold,...fixtures.slice(1)]);const price=walk(sort.filters).find(x=>x.id==='filter-price');for(const order of ['asc','desc']){price.value=order;price.fire('change');assert.equal(sort.catalog.children.at(-1).className,'sold-out-section');assert.ok(walk(sort.catalog.children.at(-1)).some(x=>x.id==='product-0001'))}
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

for(const lang of ['es','en']){
 test(lang+' live catalog: both clothing sizes, all six photos, availability inquiries and independent favorites',async()=>{
  const top=products.filter(p=>p.model==='M0004'&&p.color.en==='White');assert.equal(top.length,2);
  assert.equal(top.map(p=>p.id+':'+p.size).join(','),'0004:S,0005:M');
  for(const p of top){assert.equal(p.price,700);assert.equal(p.status,'available');assert.equal(p.preview,undefined);assert.equal(p.photos.length,6);assert.equal(p.category,'clothing');assert.equal(new Set(p.photos).size,6)}
  const home=await render(lang,products);assert.equal(home.categoryGrid.children[1].tagName,'a');assert.ok(home.categoryGrid.children[1].href.endsWith('?category=clothing')||home.categoryGrid.children[1].href.endsWith('/ropa-de-mujer'));assert.equal(home.categoryGrid.children[1].children[0].src,top[0].photos[2]);assert.equal(home.categoryGrid.children[0].children[0].src,'/assets/category-pelucas.webp');
  const store={};const clothes=await render(lang,products.filter(p=>p.model!=='M0004'||p.color.en==='White'),'?category=clothing',{store});assert.equal(clothes.catalog.children.length,11);assert.ok(clothes.overview.hidden);assert.ok(clothes.switcher.href.endsWith('?category=clothing'));
  for(const [i,p] of top.entries()){
   const c=clothes.catalog.children[0];if(i)walk(c).find(x=>x.className.startsWith('variant-option')&&x.textContent===p.size).fire('click');const nodes=walk(c);assert.equal(c.id,'product-'+p.id);assert.ok(nodes.some(x=>x.textContent===(lang==='en'?'Available':'Disponible')));assert.ok(nodes.some(x=>x.textContent==='RD$ 700'));assert.ok(nodes.some(x=>x.textContent.includes((lang==='en'?'Size: ':'Talla: ')+p.size)));assert.ok(!nodes.some(x=>/0 units available|0 unidades disponibles/.test(x.textContent)));
   const main=nodes.find(x=>x.className==='photo-open'),next=nodes.find(x=>x.className==='photo-next');for(const photo of p.photos.slice(1)){next.fire('click');assert.equal(main.children[0].src,photo)}
   const wa=nodes.find(x=>x.className==='cta whatsapp-cta');assert.ok(wa.href.includes('wa.me/'));assert.ok(decodeURIComponent(wa.href).includes(p.id));assert.ok(decodeURIComponent(wa.href).includes((lang==='en'?'Size: ':'Talla: ')+p.size));assert.ok(wa.children.some(x=>x.src==='/assets/whatsapp-icon.svg'));
   const deep=await render(lang,products,'?id='+p.id);assert.equal(deep.catalog.children.length,1);assert.equal(deep.catalog.children[0].id,'product-'+p.id);
  }
  walk(clothes.catalog.children[0]).find(x=>x.className.startsWith('variant-option')&&x.textContent==='S').fire('click');
  walk(clothes.catalog.children[0]).find(x=>x.className==='product-favorite').fire('click');
  const saved=await render(lang,products,'?favorites=1',{store});assert.equal(saved.catalog.children.length,1);assert.equal(saved.catalog.children[0].id,'product-0004');
  const size=walk(clothes.filters).find(x=>x.id==='filter-size');size.value='M';size.fire('change');assert.equal(clothes.catalog.children.length,9);assert.equal(clothes.catalog.children[0].id,'product-0005');assert.ok(clothes.catalog.children.some(c=>c.id==='product-0023'));assert.ok(clothes.catalog.children.some(c=>c.id==='product-0025'));assert.ok(clothes.catalog.children.some(c=>c.id==='product-0029'));
 });
}

for(const lang of ['es','en']){
 test(lang+' one model, real color gallery, size, price, stock, favorite and WhatsApp changes',async()=>{
  const white=products.filter(p=>p.model==='M0004'&&p.color.en==='White');
  const pink={...white[0],id:'0190',size:'S',status:'available',preview:false,price:750,color:{es:'Rosado',en:'Pink'},photos:['/assets/fixture-pink-front.webp','/assets/fixture-pink-back.webp']};
  const sold={...pink,id:'0191',size:'M',status:'sold',price:800};
  const data=[...white,pink,sold];const store={};
  const m=await render(lang,data,'?category=clothing',{store});assert.equal(m.catalog.children.length,1);assert.equal(m.results.textContent,lang==='en'?'1 product':'1 producto');
  const c=m.catalog.children[0],nodes=()=>walk(c),option=label=>nodes().find(x=>x.className.startsWith('variant-option')&&x.textContent===label);
  const check=(p)=>{assert.equal(c.id,'product-'+p.id);assert.equal(nodes().find(x=>x.className==='photo-open').children[0].src,p.photos[0]);const wa=nodes().find(x=>x.className==='cta whatsapp-cta');assert.equal(wa.dataset.umamiEventProduct,p.id);assert.ok(decodeURIComponent(wa.href).includes(p.id));assert.ok(decodeURIComponent(wa.href).includes(p.color[lang]));assert.ok(decodeURIComponent(wa.href).includes(p.size));assert.ok(nodes().some(x=>x.href?.endsWith('?id='+p.id)));};
  check(pink);assert.ok(option(lang==='en'?'White':'Blanco').children.some(x=>x.src===white[0].photos[0]));option(lang==='en'?'White':'Blanco').fire('click');check(white[0]);option('M').fire('click');check(white[1]);assert.ok(nodes().some(x=>x.textContent==='RD$ 700'));nodes().find(x=>x.className==='product-favorite').fire('click');assert.equal(store['by-maria-product-favorites-v1'],'["0005"]');
  option(lang==='en'?'Pink':'Rosado').fire('click');check(pink);assert.ok(nodes().some(x=>x.textContent==='RD$ 750'));assert.equal(nodes().find(x=>x.className==='product-favorite').attributes['aria-pressed'],'false');option('M').fire('click');check(sold);assert.ok(nodes().some(x=>x.textContent===(lang==='en'?'SOLD OUT':'AGOTADO')));assert.ok(option('M').className.includes('variant-sold'));
  nodes().find(x=>x.className==='photo-next').fire('click');assert.equal(nodes().find(x=>x.className==='photo-open').children[0].src,pink.photos[1]);
  const deep=await render(lang,data,'?id=0005');assert.equal(deep.catalog.children[0].id,'product-0005');assert.ok(deep.switcher.href.endsWith('?id=0005'));walk(deep.catalog).find(x=>x.className.startsWith('variant-option')&&x.textContent==='S').fire('click');assert.ok(deep.switcher.href.endsWith('?id=0004'));
  const saved=await render(lang,data,'?favorites=1',{store});assert.equal(saved.catalog.children.length,1);assert.equal(saved.catalog.children[0].id,'product-0005');
  const filter=walk(m.filters).find(x=>x.id==='filter-color');filter.value=lang==='en'?'Pink':'Rosado';filter.fire('change');assert.equal(m.catalog.children.length,1);assert.equal(m.catalog.children[0].id,'product-0190');assert.ok(!walk(m.catalog).some(x=>x.src===white[0].photos[0]));
  const hidden=await render(lang,[...white,{...pink,hidden:true}]);assert.ok(!walk(hidden.catalog).some(x=>x.src===pink.photos[0]));
 });
}

for(const lang of ['es','en']){
 test(lang+' actual white and lilac model gallery and independent S/M variants',async()=>{
  const units=products.filter(p=>p.model==='M0004');
  assert.equal(units.length,4);assert.equal(units.map(p=>p.id+':'+p.size+':'+p.color.en).join(','),'0004:S:White,0005:M:White,0006:S:Lilac,0007:M:Lilac');
  for(const p of units){assert.equal(p.price,700);assert.equal(p.status,p.color.en==='White'?'available':'ordered');assert.equal(p.photos.length,p.color.en==='White'?6:4)}
  const m=await render(lang,products,'?category=clothing');assert.equal(m.catalog.children.length,11);assert.equal(m.results.textContent,lang==='en'?'11 products':'11 productos');
  const card=m.catalog.children[0];const opt=s=>walk(card).find(x=>x.className.startsWith('variant-option')&&x.textContent===s);
  opt(lang==='en'?'Lilac':'Lila').fire('click');
  assert.equal(card.id,'product-0006');assert.equal(walk(card).find(x=>x.className==='photo-open').children[0].src,units[2].photos[0]);
  opt('M').fire('click');assert.equal(card.id,'product-0007');const wa=walk(card).find(x=>x.className==='cta whatsapp-cta');assert.ok(decodeURIComponent(wa.href).includes('0007'));assert.ok(decodeURIComponent(wa.href).includes(lang==='en'?'Lilac':'Lila'));
  for(const photo of units[3].photos.slice(1)){walk(card).find(x=>x.className==='photo-next').fire('click');assert.equal(walk(card).find(x=>x.className==='photo-open').children[0].src,photo)}
  opt(lang==='en'?'White':'Blanco').fire('click');assert.equal(card.id,'product-0005');assert.equal(walk(card).find(x=>x.className==='photo-open').children[0].src,units[1].photos[0]);
 });
}

for(const lang of ['es','en']){
 test(lang+' persistent shop navigation, accessible back and breadcrumb links',async()=>{
  const path=lang==='en'?'/en/shop':'/tienda',back=lang==='en'?'← Back to shop':'← Volver a la tienda';
  const home=await render(lang,products);
  assert.equal(home.shopNav.attributes['aria-current'],'page');assert.ok(home.crumbs.hidden);
  for(const [query,current] of [['?category=clothing',lang==='en'?'Clothing':'Ropa'],['?category=beauty',lang==='en'?'Makeup & Beauty':'Maquillaje y belleza'],['?favorites=1',lang==='en'?'My favorites':'Mis favoritos'],['?id=9999',lang==='en'?'Item':'Artículo']]){
   const page=await render(lang,products,query);const button=walk(page.notice).find(x=>x.className==='shop-back');
   assert.equal(button.href,path);assert.equal(button.textContent,back);assert.ok(!page.crumbs.hidden);assert.equal(page.crumbs.children[0].href,path);assert.equal(page.crumbs.children.at(-1).textContent,current);assert.equal(page.crumbs.children.at(-1).attributes['aria-current'],'page');assert.equal(page.shopNav.attributes['aria-current'],undefined);
  }
  const detail=await render(lang,products,'?id=0006');
  assert.equal(detail.crumbs.children[2].href,path+'?category=clothing');assert.equal(detail.crumbs.children.at(-1).textContent,products.find(p=>p.id==='0006').name[lang]);assert.equal(detail.notice.children[0].href,path);
  const white=walk(detail.catalog).find(x=>x.className.startsWith('variant-option')&&x.textContent===(lang==='en'?'White':'Blanco'));white.fire('click');assert.ok(detail.switcher.href.endsWith('?id=0004'));assert.equal(detail.crumbs.children.at(-1).textContent,products.find(p=>p.id==='0004').name[lang]);
  const html=fs.readFileSync(lang==='en'?'en/shop.html':'tienda.html','utf8');assert.ok(html.includes('id="shop-home-link" href="'+path+'"'));assert.match(html,/id="shop-breadcrumbs" class="shop-breadcrumbs" aria-label="[^"]+"/);
  const css=fs.readFileSync('shop.css','utf8');assert.match(css,/\.shop-back\{[^}]*min-height:48px/);assert.match(css,/header \.links a\{min-height:44px/);
 });
}

for(const lang of ['es','en']){
 test(lang+' permanent absolute WhatsApp link and confirmed price for every actual product',async()=>{
  const path=lang==='en'?'/en/shop':'/tienda',origin='https://by-maria-beauty-store.pages.dev';
  for(const p of products.filter(p=>p.hidden!==true)){
   const page=await render(lang,products,'?id='+p.id);
   const card=page.catalog.children[0];assert.equal(card.id,'product-'+p.id);
   const wa=walk(card).find(x=>x.className==='cta whatsapp-cta');
   const message=decodeURIComponent(wa.href.split('?text=')[1]);
   assert.equal(message.split('\n').at(-1),origin+path+'?id='+p.id);
   assert.equal(wa.dataset.umamiEventProduct,p.id);
   if(p.size)assert.ok(message.includes((lang==='en'?'Size: ':'Talla: ')+p.size));
   if(p.color)assert.ok(message.includes('Color: '+p.color[lang]));
   if(p.price===null||p.status==='sold')assert.doesNotMatch(message,/RD\$/);
   else assert.ok(message.includes((lang==='en'?'Listed price: RD$ ':'Precio anunciado: RD$ ')+new Intl.NumberFormat(lang==='en'?'en-US':'es-DO',{maximumFractionDigits:2}).format(p.price)));
   assert.doesNotMatch(message,/temu\.com|_apprev|20261216-/);
  }
  const m=await render(lang,products,'?category=clothing');
  const card=m.catalog.children[0],option=s=>walk(card).find(x=>x.className.startsWith('variant-option')&&x.textContent===s);
  option(lang==='en'?'Lilac':'Lila').fire('click');
  option('M').fire('click');
  const message=decodeURIComponent(walk(card).find(x=>x.className==='cta whatsapp-cta').href);
  assert.ok(message.endsWith(origin+path+'?id=0007'));
 });
 test(lang+' price policy for available, reserved, upcoming, unknown and sold items',async()=>{
  const path=lang==='en'?'/en/shop':'/tienda';
  const label=lang==='en'?'Listed price: RD$ ':'Precio anunciado: RD$ ';
  for(const [status,price] of [['available',830],['reserved',830],['ordered',830],['ordered',null],['sold',830]]){
   const item={...base,id:'0180',status,price,preview:status==='ordered'};
   const page=await render(lang,[item],'?id=0180');
   const wa=walk(page.catalog).find(x=>x.className==='cta whatsapp-cta');
   const message=decodeURIComponent(wa.href.split('?text=')[1]);
   assert.equal(message.split('\n').at(-1),'https://by-maria-beauty-store.pages.dev'+path+'?id=0180');
   if(status==='sold'||price===null)assert.doesNotMatch(message,/RD\$|830|null/);
   else assert.ok(message.includes(label+'830'));
   if(status==='sold')assert.ok(message.includes(lang==='en'?'Will it be available again':'¿Volverá a estar disponible'));
   if(status==='ordered')assert.ok(message.includes(lang==='en'?'when it arrives':'cuando llegue'));
   if(status==='reserved')assert.ok(message.includes(lang==='en'?'if it becomes available again':'si vuelve a estar disponible'));
  }
 });
}


for(const lang of ['es','en']){
 test(lang+' ordered eyelashes: one card, forty exact unit links and approved price',async()=>{
  const units=products.filter(p=>p.model==='M0005');
  assert.equal(units.length,40);
  assert.deepEqual(units.map(p=>p.id),[...Array.from({length:10},(_,i)=>String(8+i).padStart(4,'0')),...Array.from({length:30},(_,i)=>String(54+i).padStart(4,'0'))]);
  const home=await render(lang,products);
  assert.equal(home.categoryGrid.children[3].tagName,'a');
  assert.equal(home.categoryGrid.children[3].href,lang==='en'?'/en/shop?category=beauty':'/productos-de-belleza');
  const category=await render(lang,products,'?category=beauty');
  assert.equal(category.catalog.children.length,3);
  assert.ok(category.catalog.children.some(card=>card.id==='product-0008'));
  for(const p of units){
   assert.equal(p.price,100);assert.equal(p.status,'ordered');
   assert.equal(p.photos.length,3);
   const detail=await render(lang,products,'?id='+p.id);
   assert.equal(detail.catalog.children[0].id,'product-'+p.id);
   const wa=walk(detail.catalog).find(x=>x.className==='cta whatsapp-cta');
   assert.ok(decodeURIComponent(wa.href).endsWith('?id='+p.id));
   assert.ok(decodeURIComponent(wa.href).includes((lang==='en'?'Listed price: RD$ ':'Precio anunciado: RD$ ')+'100'));
   assert.ok(walk(detail.catalog).some(x=>x.textContent==='RD$ 100'));
  }
 });
}

for(const lang of ['es','en']){
 test(lang+' clothing category prefers existing worn front photo, falls back without it, and preserves gallery',async()=>{
  const units=products.filter(p=>p.model==='M0004');
  const white=units[0], lilac=units.find(p=>p.id==='0006');
  for(const p of [white,lilac]){
   const home=await render(lang,[base,p]);assert.equal(home.categoryGrid.children[1].children[0].src,p.photos[2]);
   const detail=await render(lang,[base,p],'?id='+p.id);assert.equal(walk(detail.catalog).find(x=>x.className==='photo-open').children[0].src,p.photos[0]);
   const noWorn={...p,photos:p.photos.filter(x=>!x.endsWith('-modelo-frente.webp'))};
   const fallback=await render(lang,[base,noWorn]);assert.equal(fallback.categoryGrid.children[1].children[0].src,p.photos[0]);
  }
  const empty=await render(lang,[base]);assert.equal(empty.categoryGrid.children[1].children[0].src,'/assets/category-clothing.svg');
  assert.equal(empty.categoryGrid.children[0].children[0].src,'/assets/category-pelucas.webp');
 });
}

for(const lang of ['es','en']){
 test(lang+' ordered lace spray: exact single unit, price, all eight images and arrival inquiry',async()=>{
  const units=products.filter(p=>p.model==='M0006');
  assert.equal(units.length,1);assert.equal(units[0].id,'0018');assert.ok(!products.some(p=>p.id==='0019'));
  const p=units[0];assert.equal(p.price,450);assert.equal(p.status,'ordered');assert.equal(p.preview,true);assert.equal(p.category,'beauty');assert.equal(p.photos.length,8);
  assert.equal(new Set(p.photos).size,8);
  for(const image of p.photos)assert.ok(fs.statSync('.'+image).size>0);
  assert.deepEqual(Object.keys(p).sort(),['category','condition','description','id','model','name','photos','preview','price','status'].sort());
  const cat=await render(lang,products,'?category=beauty');assert.ok(cat.catalog.children.some(c=>c.id==='product-0018'));
  const page=await render(lang,products,'?id=0018');const card=page.catalog.children[0];assert.equal(card.id,'product-0018');
  assert.ok(walk(card).some(x=>x.textContent==='RD$ 450'));
  assert.ok(walk(card).some(x=>x.textContent===(lang==='en'?'COMING SOON':'PRÓXIMAMENTE')));
  const main=walk(card).find(x=>x.className==='photo-open');assert.equal(main.children[0].src,p.photos[0]);
  for(const photo of p.photos.slice(1)){walk(card).find(x=>x.className==='photo-next').fire('click');assert.equal(main.children[0].src,photo);}
  main.fire('click');assert.ok(walk(card).some(x=>x.tagName==='dialog'&&x.open));
  const wa=walk(card).find(x=>x.className==='cta whatsapp-cta');const msg=decodeURIComponent(wa.href.split('?text=')[1]);
  assert.ok(msg.includes(lang==='en'?'when it arrives':'cuando llegue'));assert.ok(msg.includes('RD$ 450'));
  assert.ok(msg.endsWith((lang==='en'?'/en/shop':'/tienda')+'?id=0018'));
  assert.doesNotMatch(msg,/0019|temu\.com|256|512/);
  const privateLink=await render(lang,products,'?id=0019');assert.ok(privateLink.catalog.hidden);
 });
}

for(const lang of ['es','en']){
 test(lang+' reserved wig 0020 and ordered 0026: same model, approved preview, four originals, unverified supplier dimensions and permanent inquiries',async()=>{
  const units=products.filter(p=>p.model==='M0007');assert.deepEqual(units.map(p=>p.id),['0020','0026']);const p=units[0];assert.deepEqual(units[1],{...p,id:'0026',status:'ordered',preview:true});
  assert.equal(p.id,'0020');assert.equal(p.price,3500);assert.equal(p.status,'reserved');assert.equal(p.preview,undefined);assert.equal(p.category,'wigs');assert.equal(p.photos.length,4);assert.equal(new Set(p.photos).size,4);
  assert.deepEqual(Object.keys(p).sort(),['category','condition','description','hairMaterial','id','model','name','photos','price','status'].sort());
  for(const image of p.photos)assert.ok(fs.statSync('.'+image).size>0);
  assert.ok(p.description[lang].includes('26'));assert.ok(p.description[lang].includes('13'));assert.ok(p.description[lang].includes(lang==='en'?'not yet been verified':'aún no se han verificado'));
  const home=await render(lang,products);assert.equal(home.categoryGrid.children[0].children[0].src,'/assets/category-pelucas.webp');
  const cat=await render(lang,products,'?category=wigs');assert.equal(cat.catalog.children.length,9);assert.ok(cat.catalog.children.some(c=>c.id==='product-0033'));assert.ok(cat.catalog.children.some(c=>c.id==='product-0027'));assert.ok(cat.catalog.children.some(c=>c.id==='product-0020'));assert.ok(cat.catalog.children.some(c=>c.id==='product-0001'));
  const page=await render(lang,products,'?id=0020');const card=page.catalog.children[0];assert.equal(card.id,'product-0020');
  const price='RD$ '+new Intl.NumberFormat(lang==='en'?'en-US':'es-DO').format(3500);
  assert.ok(walk(card).some(x=>x.textContent===price));
  assert.ok(walk(card).some(x=>x.textContent===(lang==='en'?'In Higüey · Reserved':'Ya en Higüey · Reservado')));
  const main=walk(card).find(x=>x.className==='photo-open');assert.equal(main.children[0].src,p.photos[0]);
  for(const photo of p.photos.slice(1)){walk(card).find(x=>x.className==='photo-next').fire('click');assert.equal(main.children[0].src,photo);}
  main.fire('click');assert.ok(walk(card).some(x=>x.tagName==='dialog'&&x.open));
  const wa=walk(card).find(x=>x.className==='cta whatsapp-cta');const msg=decodeURIComponent(wa.href.split('?text=')[1]);
  assert.ok(msg.includes(lang==='en'?'if it becomes available again':'si vuelve a estar disponible'));assert.ok(msg.includes(price));assert.ok(msg.endsWith((lang==='en'?'/en/shop':'/tienda')+'?id=0020'));
  assert.doesNotMatch(msg,/2148|2[.,]148|1318|1[.,]318|601101241680280|temu/);
  const restock=await render(lang,products,'?id=0026');assert.equal(restock.catalog.children.length,1);const restockMsg=decodeURIComponent(walk(restock.catalog.children[0]).find(x=>x.className==='cta whatsapp-cta').href.split('?text=')[1]);assert.ok(restockMsg.endsWith((lang==='en'?'/en/shop':'/tienda')+'?id=0026'));assert.ok(restockMsg.includes(price));assert.doesNotMatch(restockMsg,/1318|1[.,]318|temu/);
 });
}

for(const lang of ['es','en']){
 test(lang+' available bob wig 0003: stable article, five originals, price and availability WhatsApp inquiry',async()=>{
  const units=products.filter(p=>p.model==='M0003');assert.equal(units.length,1);const p=units[0];
  assert.equal(p.id,'0003');assert.equal(p.price,1500);assert.equal(p.status,'available');assert.equal(p.preview,undefined);assert.equal(p.category,'wigs');assert.equal(p.photos.length,5);assert.equal(new Set(p.photos).size,5);
  assert.deepEqual(Object.keys(p).sort(),['category','color','condition','description','hairMaterial','id','model','name','photos','price','status'].sort());
  for(const image of p.photos)assert.ok(fs.statSync('.'+image).size>0);
  assert.ok(p.description[lang].includes('12'));assert.ok(p.description[lang].includes('Protein Silk'));
  const home=await render(lang,products);assert.equal(home.categoryGrid.children[0].children[0].src,'/assets/category-pelucas.webp');
  const cat=await render(lang,products,'?category=wigs');assert.deepEqual(cat.catalog.children.map(c=>c.id).sort(),['product-0001','product-0002','product-0003','product-0020','product-0027','product-0033','product-0034','product-0035','product-0036']);
  const page=await render(lang,products,'?id=0003');const card=page.catalog.children[0];assert.equal(card.id,'product-0003');
  const price='RD$ '+new Intl.NumberFormat(lang==='en'?'en-US':'es-DO').format(1500);
  assert.ok(walk(card).some(x=>x.textContent===price));assert.ok(walk(card).some(x=>x.textContent===(lang==='en'?'Available':'Disponible')));
  const main=walk(card).find(x=>x.className==='photo-open');assert.equal(main.children[0].src,p.photos[0]);for(const photo of p.photos.slice(1)){walk(card).find(x=>x.className==='photo-next').fire('click');assert.equal(main.children[0].src,photo);}
  main.fire('click');assert.ok(walk(card).some(x=>x.tagName==='dialog'&&x.open));
  const wa=walk(card).find(x=>x.className==='cta whatsapp-cta');const msg=decodeURIComponent(wa.href.split('?text=')[1]);
  assert.ok(msg.includes(lang==='en'?'Is it available?':'¿Está disponible?'));assert.ok(msg.includes(price));assert.ok(msg.includes(p.color[lang]));assert.ok(msg.endsWith((lang==='en'?'/en/shop':'/tienda')+'?id=0003'));assert.doesNotMatch(msg,/749|606798597700431|temu/);
 });
}

for(const lang of ['es','en']){
 test(lang+' ordered ombre wig 0002: stable article, four originals, price and upcoming WhatsApp inquiry',async()=>{
  const units=products.filter(p=>p.model==='M0002');assert.equal(units.length,1);const p=units[0];
  assert.equal(p.id,'0002');assert.equal(p.price,2000);assert.equal(p.status,'ordered');assert.equal(p.preview,true);assert.equal(p.category,'wigs');assert.equal(p.photos.length,4);assert.equal(new Set(p.photos).size,4);
  assert.deepEqual(Object.keys(p).sort(),['category','color','condition','description','id','model','name','photos','preview','price','status'].sort());
  for(const image of p.photos)assert.ok(fs.statSync('.'+image).size>0);
  assert.ok(p.description[lang].includes('20'));assert.ok(p.description[lang].includes(lang==='en'?'synthetic fiber':'fibra sintética'));
  const home=await render(lang,products);assert.equal(home.categoryGrid.children[0].children[0].src,'/assets/category-pelucas.webp');
  const cat=await render(lang,products,'?category=wigs');assert.deepEqual(cat.catalog.children.map(c=>c.id).sort(),['product-0001','product-0002','product-0003','product-0020','product-0027','product-0033','product-0034','product-0035','product-0036']);
  const page=await render(lang,products,'?id=0002');const card=page.catalog.children[0];assert.equal(card.id,'product-0002');
  const price='RD$ '+new Intl.NumberFormat(lang==='en'?'en-US':'es-DO').format(2000);
  assert.ok(walk(card).some(x=>x.textContent===price));assert.ok(walk(card).some(x=>x.textContent===(lang==='en'?'COMING SOON':'PRÓXIMAMENTE')));
  const main=walk(card).find(x=>x.className==='photo-open');assert.equal(main.children[0].src,p.photos[0]);for(const photo of p.photos.slice(1)){walk(card).find(x=>x.className==='photo-next').fire('click');assert.equal(main.children[0].src,photo);}
  main.fire('click');assert.ok(walk(card).some(x=>x.tagName==='dialog'&&x.open));
  const wa=walk(card).find(x=>x.className==='cta whatsapp-cta');const msg=decodeURIComponent(wa.href.split('?text=')[1]);
  assert.ok(msg.includes(lang==='en'?'when it arrives':'cuando llegue'));assert.ok(msg.includes(price));assert.ok(msg.includes(p.color[lang]));assert.ok(msg.endsWith((lang==='en'?'/en/shop':'/tienda')+'?id=0002'));assert.doesNotMatch(msg,/1025|1[.,]025|606931171305414|temu/);
 });
}

for(const lang of ['es','en']){
 test(lang+' available shaver 0021: original photos, negotiable price, priority, permanent inquiry',async()=>{
  const units=products.filter(p=>p.model==='M0008');assert.equal(units.length,1);const p=units[0];
  assert.equal(p.id,'0021');assert.equal(p.price,5000);assert.equal(p.negotiable,true);assert.equal(p.status,'available');assert.equal(p.preview,undefined);assert.equal(p.category,'beauty');assert.equal(p.photos.length,3);assert.deepEqual(p.photos,['/assets/afeitadora-M0008-anuncio.webp','/assets/afeitadora-M0008-adaptador.webp','/assets/afeitadora-M0008-contenido.webp']);
  assert.deepEqual(Object.keys(p).sort(),['category','condition','description','id','model','name','negotiable','photos','price','status'].sort());
  for(const image of p.photos)assert.ok(fs.statSync('.'+image).size>0);
  const cat=await render(lang,products,'?category=beauty');assert.equal(cat.catalog.children.length,3);assert.equal(cat.catalog.children[0].id,'product-0021');
  const page=await render(lang,products,'?id=0021');const card=page.catalog.children[0];assert.equal(card.id,'product-0021');
  const price='RD$ '+new Intl.NumberFormat(lang==='en'?'en-US':'es-DO').format(5000);
  assert.ok(walk(card).some(x=>x.textContent===price+(lang==='en'?' · Negotiable':' · Negociable')));
  assert.ok(walk(card).some(x=>x.textContent===(lang==='en'?'Available':'Disponible')));assert.ok(walk(card).some(x=>x.textContent===(lang==='en'?'1 unit available':'1 unidad disponible')));
  assert.ok(!walk(card).some(x=>x.className.startsWith('photo-status')));
  const main=walk(card).find(x=>x.className==='photo-open');assert.equal(main.children[0].src,p.photos[0]);walk(card).find(x=>x.className==='photo-next').fire('click');assert.equal(main.children[0].src,p.photos[1]);
  walk(card).find(x=>x.className==='photo-next').fire('click');assert.equal(main.children[0].src,p.photos[2]);
  assert.ok(walk(card).some(x=>x.className==='preview-note'&&x.textContent.includes(lang==='en'?'unverified':'sin verificar')));
  for(const changed of [{...p,price:4500},{...p,status:'sold'},{...p,negotiable:false},{...p,status:'reserved'}]){const x=await render(lang,[changed],'?id=0021');assert.equal(walk(x.catalog).find(x=>x.className==='photo-open').children[0].src,p.photos[1]);assert.ok(!walk(x.catalog).some(x=>x.src===p.photos[0]));}
  const wa=walk(card).find(x=>x.className==='cta whatsapp-cta');const msg=decodeURIComponent(wa.href.split('?text=')[1]);
  assert.ok(msg.includes(lang==='en'?'Is it available?':'¿Está disponible?'));assert.ok(msg.includes(price+(lang==='en'?' (negotiable)':' (negociable)')));assert.ok(msg.endsWith((lang==='en'?'/en/shop':'/tienda')+'?id=0021'));assert.doesNotMatch(msg,/privateSale|costDop|temu/);
  const sold=await render(lang,[{...p,status:'sold'}],'?id=0021');const soldMessage=decodeURIComponent(walk(sold.catalog).find(x=>x.className==='cta whatsapp-cta').href);
  assert.doesNotMatch(soldMessage,/RD\$|5000|5,000/);
  const malformed=await render(lang,[{...p,negotiable:'yes'}]);assert.ok(malformed.catalog.hidden);
 });
}

for(const lang of ['es','en']){
 test(lang+' beauty category prefers current eyelash photo without changing available-stock priority',async()=>{
  const lash=products.find(p=>p.id==='0008'),shaver=products.find(p=>p.id==='0021');
  for(const stock of [[shaver,lash],[{...lash,status:'sold',preview:false},shaver],[{...lash,photos:['/assets/new-lash.webp']},shaver]]){
   const home=await render(lang,stock);
   assert.equal(home.categoryGrid.children[3].children[0].src,stock.find(p=>p.id==='0008').photos[0]);
   assert.equal(home.categoryGrid.children[3].href,(lang==='en'?'/en/shop':'/tienda')+'?category=beauty');
   const cat=await render(lang,stock,'?category=beauty');assert.equal(cat.catalog.children[0].id,'product-0021');
  }
  for(const stock of [[shaver],[shaver,{...lash,hidden:true}]]){
   const home=await render(lang,stock);assert.equal(home.categoryGrid.children[3].children[0].src,shaver.photos[0]);
  }
  const empty=await render(lang,[base]);assert.equal(empty.categoryGrid.children[3].children[0].src,'/assets/category-beauty.svg');
 });
}

for(const lang of ['es','en']){
 test(lang+' red corset top 0022/0023: one model, both sizes, four originals, availability inquiries and stable links',async()=>{
  const units=products.filter(p=>p.model==='M0009');assert.deepEqual(units.map(p=>[p.id,p.size]),[['0022','S'],['0023','M']]);
  const expected=['frente','atras','manga','detalle'].map(x=>'/assets/top-M0009-'+x+'.webp');
  const hashes=['7410de3a66c2f851d5276b7b5a4cbc9da7d8dc71c49c567ea5e2c61714f984cb','df657eebca52d74e876aed0e2337b3ba5244edf01609c90e0f436b1c3d99836e','cbe2481b3ce7bffc344b9008fd9fe8dec08b49996585f4af997e7d4cbdaf8076','1785ced3511bc963f2437abe6217d64a293e0c2138658aec92bb51de936522fa'];
  for(const [i,path] of expected.entries())assert.equal(require('node:crypto').createHash('sha256').update(fs.readFileSync('.'+path)).digest('hex'),hashes[i]);
  for(const p of units){assert.deepEqual(Object.keys(p).sort(),['category','color','condition','description','id','model','name','photos','price','size','status'].sort());assert.equal(p.price,1500);assert.equal(p.status,'available');assert.equal(p.preview,undefined);assert.deepEqual(p.photos,expected);assert.equal(p.color[lang],lang==='en'?'Red':'Rojo');}
  const home=await render(lang,products);assert.equal(home.categoryGrid.children[1].children[0].src,'/assets/top-M0004-modelo-frente.webp');
  const cat=await render(lang,products,'?category=clothing');assert.equal(cat.catalog.children.filter(c=>c.className!=='sold-out-section').length,11);assert.equal(cat.catalog.children.filter(c=>['product-0022','product-0023'].includes(c.id)).length,1);
  const card=cat.catalog.children.find(c=>c.id==='product-0022');walk(card).find(x=>x.className.startsWith('variant-option')&&x.textContent==='M').fire('click');assert.equal(card.id,'product-0023');
  for(const p of units){const page=await render(lang,products,'?id='+p.id);const c=page.catalog.children[0];assert.equal(c.id,'product-'+p.id);const main=walk(c).find(x=>x.className==='photo-open');assert.equal(main.children[0].src,expected[0]);for(const photo of expected.slice(1)){walk(c).find(x=>x.className==='photo-next').fire('click');assert.equal(main.children[0].src,photo);}
   assert.ok(walk(c).some(x=>x.textContent===(lang==='en'?'Available':'Disponible')));const msg=decodeURIComponent(walk(c).find(x=>x.className==='cta whatsapp-cta').href.split('?text=')[1]);assert.ok(msg.includes(p.id));assert.ok(msg.includes((lang==='en'?'Size: ':'Talla: ')+p.size));assert.ok(msg.includes('Color: '+p.color[lang]));assert.ok(msg.includes('RD$ '+new Intl.NumberFormat(lang==='en'?'en-US':'es-DO').format(1500)));assert.ok(msg.includes(lang==='en'?'Is it available?':'¿Está disponible?'));assert.ok(msg.endsWith((lang==='en'?'/en/shop':'/tienda')+'?id='+p.id));assert.doesNotMatch(msg,/883|temu|606753500573957|libfile/);
  }
 });
}

for(const lang of ['es','en']){
 test(lang+' palm-print dress 0024/0025: one model, both sizes, original photo and no accessories',async()=>{
  const units=products.filter(p=>p.model==='M0010');assert.deepEqual(units.map(p=>[p.id,p.size]),[['0024','S'],['0025','M']]);
  const photo='/assets/vestido-M0010-frente.webp';
  assert.equal(require('node:crypto').createHash('sha256').update(fs.readFileSync('.'+photo)).digest('hex'),'eda77c49c54c0be376d818bfdf4aa4f84639ad0b49ed2ef09d4916ba2f0797d5');
  for(const p of units){assert.deepEqual(Object.keys(p).sort(),['category','color','condition','description','id','model','name','photos','price','size','status'].sort());assert.equal(p.price,1700);assert.equal(p.status,'available');assert.equal(p.preview,undefined);assert.deepEqual(p.photos,[photo]);assert.match(p.description[lang],lang==='en'?/Dress only; jewelry, bag and shoes are not included/:/Solo incluye el vestido; joyas, bolso y zapatos no incluidos/);}
  const home=await render(lang,products);assert.equal(home.categoryGrid.children[1].children[0].src,'/assets/top-M0004-modelo-frente.webp');
  const cat=await render(lang,products,'?category=clothing');assert.equal(cat.catalog.children.length,11);assert.equal(cat.catalog.children.filter(c=>['product-0024','product-0025'].includes(c.id)).length,1);
  const card=cat.catalog.children.find(c=>c.id==='product-0024');walk(card).find(x=>x.className.startsWith('variant-option')&&x.textContent==='M').fire('click');assert.equal(card.id,'product-0025');
  for(const p of units){const page=await render(lang,products,'?id='+p.id);const c=page.catalog.children[0];assert.equal(c.id,'product-'+p.id);const main=walk(c).find(x=>x.className==='photo-open');assert.equal(main.children[0].src,photo);assert.ok(!walk(c).some(x=>['photo-next','photo-prev'].includes(x.className)));assert.ok(walk(c).some(x=>x.textContent===(lang==='en'?'Available':'Disponible')));assert.ok(walk(c).some(x=>x.textContent===p.description[lang]));
   const msg=decodeURIComponent(walk(c).find(x=>x.className==='cta whatsapp-cta').href.split('?text=')[1]);assert.ok(msg.includes(p.id));assert.ok(msg.includes((lang==='en'?'Size: ':'Talla: ')+p.size));assert.ok(msg.includes('Color: '+p.color[lang]));assert.ok(msg.includes('RD$ '+new Intl.NumberFormat(lang==='en'?'en-US':'es-DO').format(1700)));assert.ok(msg.includes(lang==='en'?'Is it available?':'¿Está disponible?'));assert.ok(msg.endsWith((lang==='en'?'/en/shop':'/tienda')+'?id='+p.id));assert.doesNotMatch(msg,/997|temu|605634024017025|libfile/);
  }
 });
}

for(const lang of ['es','en']){
 test(lang+' new 0027–0030 previews, prices, galleries, sizes and privacy',async()=>{
  const rows=products.filter(p=>['0027','0028','0029','0030'].includes(p.id));assert.deepEqual(rows.map(p=>[p.id,p.model,p.price,p.size??null,p.photos.length]),[['0027','M0011',3200,null,7],['0028','M0012',1000,'S',4],['0029','M0012',1000,'M',4],['0030','M0013',1300,'US 8',1]]);
  assert.deepEqual(rows[1].photos,rows[2].photos);assert.equal(rows[1].photos[0],'/assets/vestido-M0012-modelo-frente.webp');assert.equal(rows[0].photos[0],'/assets/peluca-M0011-modelo.webp');
  const clothes=await render(lang,products,'?category=clothing');const card=clothes.catalog.children.find(x=>x.id==='product-0028');assert.ok(card);assert.equal(clothes.catalog.children.filter(x=>['product-0028','product-0029'].includes(x.id)).length,1);walk(card).find(x=>x.className.startsWith('variant-option')&&x.textContent==='M').fire('click');assert.equal(card.id,'product-0029');
  for(const p of rows){assert.equal(p.status,'ordered');assert.equal(p.preview,true);assert.ok(Object.keys(p).every(k=>['id','model','name','description','price','status','preview','photos','category','condition','color','size'].includes(k)));for(const photo of p.photos)assert.ok(fs.statSync('.'+photo).size>0);const page=await render(lang,products,'?id='+p.id);const c=page.catalog.children[0];assert.equal(c.id,'product-'+p.id);const main=walk(c).find(x=>x.className==='photo-open');assert.equal(main.children[0].src,p.photos[0]);for(const photo of p.photos.slice(1)){walk(c).find(x=>x.className==='photo-next').fire('click');assert.equal(main.children[0].src,photo)}assert.ok(walk(c).some(x=>x.textContent===(lang==='en'?'COMING SOON':'PRÓXIMAMENTE')));const msg=decodeURIComponent(walk(c).find(x=>x.className==='cta whatsapp-cta').href.split('?text=')[1]);assert.ok(msg.includes('RD$ '+new Intl.NumberFormat(lang==='en'?'en-US':'es-DO').format(p.price)));assert.ok(msg.endsWith((lang==='en'?'/en/shop':'/tienda')+'?id='+p.id));assert.doesNotMatch(msg,/temu|libfile|607620177963838|601099552527585|606814368306217/);}
 });
}

for(const lang of ['es','en']){ test(lang+' sandals 0030–0032: grouped color and size variants and individual galleries',async()=>{const rows=products.filter(p=>p.model==='M0013');assert.deepEqual(rows.map(p=>[p.id,p.color.en,p.size,p.price]),[['0030','Silver','US 8',1300],['0031','Gold','US 8',1300],['0032','Gold','US 9',1300]]);assert.equal(rows[1].photos[0],'/assets/sandalias-M0013-dorado.webp');assert.deepEqual(rows[1].photos,rows[2].photos);assert.notDeepEqual(rows[0].photos,rows[1].photos);assert.ok(fs.statSync('.'+rows[1].photos[0]).size>0);const list=await render(lang,products,'?category=clothing');assert.equal(list.catalog.children.filter(c=>['product-0030','product-0031','product-0032'].includes(c.id)).length,1);const c=list.catalog.children.find(x=>x.id==='product-0030');const option=s=>walk(c).find(x=>x.className.startsWith('variant-option')&&x.textContent===s);option(lang==='en'?'Gold':'Dorado').fire('click');assert.equal(c.id,'product-0031');assert.equal(walk(c).find(x=>x.className==='photo-open').children[0].src,rows[1].photos[0]);option('US 9').fire('click');assert.equal(c.id,'product-0032');for(const p of rows){const page=await render(lang,products,'?id='+p.id);const c=page.catalog.children[0];assert.equal(c.id,'product-'+p.id);const msg=decodeURIComponent(walk(c).find(x=>x.className==='cta whatsapp-cta').href.split('?text=')[1]);assert.ok(msg.endsWith((lang==='en'?'/en/shop':'/tienda')+'?id='+p.id));assert.doesNotMatch(msg,/684|temu|libfile/);}});}

for(const lang of ['es','en']){ test(lang+' black bob 0033: ordered preview, three photos and price',async()=>{const p=products.find(x=>x.id==='0033');assert.equal(p.model,'M0014');assert.equal(p.price,1100);assert.equal(p.status,'ordered');assert.equal(p.preview,true);assert.equal(p.photos.length,3);assert.equal(p.color.en,'Black');assert.ok(p.photos.every(x=>fs.statSync('.'+x).size>0));assert.ok(Object.keys(p).every(k=>['id','model','name','description','price','status','preview','photos','category','condition','color'].includes(k)));const page=await render(lang,products,'?id=0033');const c=page.catalog.children[0];assert.equal(c.id,'product-0033');assert.ok(walk(c).some(x=>x.textContent===(lang==='en'?'COMING SOON':'PRÓXIMAMENTE')));const main=walk(c).find(x=>x.className==='photo-open');assert.equal(main.children[0].src,p.photos[0]);for(const photo of p.photos.slice(1)){walk(c).find(x=>x.className==='photo-next').fire('click');assert.equal(main.children[0].src,photo);}const msg=decodeURIComponent(walk(c).find(x=>x.className==='cta whatsapp-cta').href.split('?text=')[1]);assert.ok(msg.endsWith((lang==='en'?'/en/shop':'/tienda')+'?id=0033'));assert.doesNotMatch(msg,/525|temu|libfile/);});}

for(const lang of ['es','en']){ test(lang+' side-part bob 0034: ordered preview, three photos and price',async()=>{const p=products.find(x=>x.id==='0034');assert.equal(p.model,'M0015');assert.equal(p.price,1350);assert.equal(p.status,'ordered');assert.equal(p.preview,true);assert.equal(p.photos.length,3);assert.equal(p.color.en,'Black');assert.ok(p.photos.every(x=>fs.statSync('.'+x).size>0));assert.ok(Object.keys(p).every(k=>['id','model','name','description','price','status','preview','photos','category','condition','color'].includes(k)));const page=await render(lang,products,'?id=0034');const c=page.catalog.children[0];assert.equal(c.id,'product-0034');assert.ok(walk(c).some(x=>x.textContent===(lang==='en'?'COMING SOON':'PRÓXIMAMENTE')));const main=walk(c).find(x=>x.className==='photo-open');assert.equal(main.children[0].src,p.photos[0]);for(const photo of p.photos.slice(1)){walk(c).find(x=>x.className==='photo-next').fire('click');assert.equal(main.children[0].src,photo);}const msg=decodeURIComponent(walk(c).find(x=>x.className==='cta whatsapp-cta').href.split('?text=')[1]);assert.ok(msg.endsWith((lang==='en'?'/en/shop':'/tienda')+'?id=0034'));assert.doesNotMatch(msg,/696|temu|libfile/);});}

for(const lang of ['es','en']){ test(lang+' long highlighted wig 0035: ordered preview, five photos and price',async()=>{const p=products.find(x=>x.id==='0035');assert.equal(p.model,'M0016');assert.equal(p.price,2600);assert.equal(p.status,'ordered');assert.equal(p.preview,true);assert.equal(p.photos.length,5);assert.equal(p.color.en,'Brown with golden blonde highlights');assert.ok(p.photos.every(x=>fs.statSync('.'+x).size>0));assert.ok(Object.keys(p).every(k=>['id','model','name','description','price','status','preview','photos','category','condition','color'].includes(k)));const page=await render(lang,products,'?id=0035');const c=page.catalog.children[0];assert.equal(c.id,'product-0035');assert.ok(walk(c).some(x=>x.textContent===(lang==='en'?'COMING SOON':'PRÓXIMAMENTE')));const main=walk(c).find(x=>x.className==='photo-open');assert.equal(main.children[0].src,p.photos[0]);for(const photo of p.photos.slice(1)){walk(c).find(x=>x.className==='photo-next').fire('click');assert.equal(main.children[0].src,photo);}const msg=decodeURIComponent(walk(c).find(x=>x.className==='cta whatsapp-cta').href.split('?text=')[1]);assert.ok(msg.endsWith((lang==='en'?'/en/shop':'/tienda')+'?id=0035'));assert.doesNotMatch(msg,/1379|temu|libfile/);});}

for(const lang of ['es','en']){ test(lang+' long brown wig 0036: ordered preview, four photos and price',async()=>{const p=products.find(x=>x.id==='0036');assert.equal(p.model,'M0017');assert.equal(p.price,1500);assert.equal(p.status,'ordered');assert.equal(p.preview,true);assert.equal(p.photos.length,4);assert.equal(p.color.en,'Brown');assert.ok(p.photos.every(x=>fs.statSync('.'+x).size>0));assert.ok(Object.keys(p).every(k=>['id','model','name','description','price','status','preview','photos','category','condition','color'].includes(k)));const page=await render(lang,products,'?id=0036');const c=page.catalog.children[0];assert.equal(c.id,'product-0036');assert.ok(walk(c).some(x=>x.textContent===(lang==='en'?'COMING SOON':'PRÓXIMAMENTE')));const main=walk(c).find(x=>x.className==='photo-open');assert.equal(main.children[0].src,p.photos[0]);for(const photo of p.photos.slice(1)){walk(c).find(x=>x.className==='photo-next').fire('click');assert.equal(main.children[0].src,photo);}const msg=decodeURIComponent(walk(c).find(x=>x.className==='cta whatsapp-cta').href.split('?text=')[1]);assert.ok(msg.endsWith((lang==='en'?'/en/shop':'/tienda')+'?id=0036'));assert.doesNotMatch(msg,/798|temu|libfile/);});}

for(const lang of ['es','en']){test(lang+' tops 0037–0040: grouped XS color variants and individual galleries',async()=>{const rows=products.filter(p=>p.model==='M0018');assert.deepEqual(rows.map(p=>[p.id,p.color.en,p.size,p.price]),[['0037','Red','XS',550],['0038','Burgundy','XS',550],['0039','White','XS',550],['0040','Black','XS',550]]);const list=await render(lang,products,'?category=clothing');assert.equal(list.catalog.children.filter(c=>rows.some(p=>c.id==='product-'+p.id)).length,1);const c=list.catalog.children.find(x=>x.id==='product-0037');for(const p of rows){assert.equal(p.photos.length,3);assert.ok(p.photos.every(x=>fs.statSync('.'+x).size>0));assert.equal(p.status,'ordered');assert.equal(p.preview,true);const opt=walk(c).find(x=>x.className.startsWith('variant-option')&&x.textContent===p.color[lang]);opt.fire('click');assert.equal(c.id,'product-'+p.id);assert.equal(walk(c).find(x=>x.className==='photo-open').children[0].src,p.photos[0]);const page=await render(lang,products,'?id='+p.id);const card=page.catalog.children[0];assert.equal(card.id,'product-'+p.id);assert.ok(walk(card).some(x=>x.textContent===(lang==='en'?'COMING SOON':'PRÓXIMAMENTE')));const msg=decodeURIComponent(walk(card).find(x=>x.className==='cta whatsapp-cta').href.split('?text=')[1]);assert.ok(msg.endsWith((lang==='en'?'/en/shop':'/tienda')+'?id='+p.id));assert.doesNotMatch(msg,/219|878|temu|libfile/);}});}

for(const lang of ['es','en']){test(lang+' one-shoulder tops 0041–0046: three colors, two sizes, individual price',async()=>{const rows=products.filter(p=>p.model==='M0019');assert.deepEqual(rows.map(p=>[p.id,p.color.en,p.size,p.price]),[['0041','Orange','S',550],['0042','White','S',550],['0043','Cream with orange flowers','S',550],['0044','Orange','M',550],['0045','White','M',550],['0046','Cream with orange flowers','M',550]]);const list=await render(lang,products,'?category=clothing');assert.equal(list.catalog.children.filter(c=>rows.some(p=>c.id==='product-'+p.id)).length,1);const c=list.catalog.children.find(x=>x.id==='product-0041');for(const p of rows){assert.equal(p.photos.length,4);assert.ok(p.photos.every(x=>fs.statSync('.'+x).size>0));assert.equal(p.status,'ordered');assert.equal(p.preview,true);const opt=s=>walk(c).find(x=>x.className.startsWith('variant-option')&&x.textContent===s);opt(p.size).fire('click');opt(p.color[lang]).fire('click');assert.equal(c.id,'product-'+p.id);const page=await render(lang,products,'?id='+p.id);const card=page.catalog.children[0];assert.equal(card.id,'product-'+p.id);assert.ok(walk(card).some(x=>x.textContent===(lang==='en'?'COMING SOON':'PRÓXIMAMENTE')));const msg=decodeURIComponent(walk(card).find(x=>x.className==='cta whatsapp-cta').href.split('?text=')[1]);assert.ok(msg.endsWith((lang==='en'?'/en/shop':'/tienda')+'?id='+p.id));assert.doesNotMatch(msg,/242|727|temu|libfile/);}});}

for(const lang of ['es','en']){test(lang+' wine dress 0052/0053/0084/0085 disclaimer and variants',async()=>{const rows=products.filter(p=>p.model==='M0020');assert.deepEqual(rows.map(p=>[p.id,p.size,p.price,p.status]),[['0052','S',1100,'ordered'],['0053','M',1100,'ordered'],['0084','S',1100,'ordered'],['0085','M',1100,'ordered']]);const m=await render(lang,products,'?id=0052');let c=m.catalog.children[0];assert.equal(c.id,'product-0052');let nodes=walk(c);assert.equal(nodes.filter(x=>x.tagName==='button'&&x.className.startsWith('variant-option')).length,2);for(const p of rows){const direct=await render(lang,products,'?id='+p.id);assert.equal(direct.catalog.children[0].id,'product-'+p.id);}let note=nodes.find(x=>x.className==='dress-photo-note');assert.equal(note.hidden,false);assert.equal(note.textContent,lang==='en'?'Dress only · Shoes and handbag not included.':'Solo el vestido · No incluye zapatos ni bolso.');nodes.find(x=>x.className==='photo-next').fire('click');assert.equal(note.hidden,true);nodes.find(x=>x.className==='photo-prev').fire('click');assert.equal(note.hidden,false);nodes.find(x=>x.className.startsWith('variant-option')&&x.textContent==='M').fire('click');assert.equal(c.id,'product-0053');const link=walk(c).find(x=>x.className==='cta whatsapp-cta');assert.ok(decodeURIComponent(link.href).includes('0053'));assert.ok(rows.every(p=>p.photos.length===3&&p.photos.every(x=>fs.statSync('.'+x).size>0)));});}

for(const lang of ['es','en']) test(lang+' new dress previews 0086–0091: prices, size selection, arrival only and galleries',async()=>{const rows=products.filter(p=>['M0021','M0022','M0023'].includes(p.model));assert.equal(rows.length,6);assert.deepEqual(rows.map(p=>[p.id,p.size,p.price,p.status]),[['0086','S',950,'ordered'],['0087','M',950,'ordered'],['0088','S',950,'ordered'],['0089','M',950,'ordered'],['0090','S',950,'ordered'],['0091','M',950,'ordered']]);const list=await render(lang,rows,'?category=clothing');assert.equal(list.catalog.children.length,3);for(const [i,p] of rows.entries()){assert.equal(p.preview,true);assert.ok(p.photos.every(x=>fs.statSync('.'+x).size>0));assert.equal(p.photos.length,[3,3,2,2,3,3][i]);const page=await render(lang,products,'?id='+p.id);const c=page.catalog.children[0];assert.equal(c.id,'product-'+p.id);const nodes=walk(c);assert.ok(nodes.some(x=>x.textContent===(lang==='en'?'COMING SOON':'PRÓXIMAMENTE')));assert.ok(nodes.some(x=>x.textContent==='RD$ 950'));const wa=nodes.find(x=>x.className==='cta whatsapp-cta');assert.match(decodeURIComponent(wa.href),lang==='en'?/when it arrives/:/cuando llegue/);if(p.size==='S'){nodes.find(x=>x.className.startsWith('variant-option')&&x.textContent==='M').fire('click');assert.equal(c.id,'product-'+String(Number(p.id)+1).padStart(4,'0'));}}});

for(const lang of ['es','en']) test(lang+' Dec 31 confirmed stock: exactly seven released units and unchanged sibling availability',async()=>{const ids=['0004','0005','0022','0023','0024','0025','0031'];const expected=[700,700,1500,1500,1700,1700,1300];for(const [i,id] of ids.entries()){const p=products.find(x=>x.id===id);assert.equal(p.status,'available');assert.equal(p.preview,undefined);assert.equal(p.price,expected[i]);const page=await render(lang,products,'?id='+id);const nodes=walk(page.catalog.children[0]);assert.equal(page.catalog.children[0].id,'product-'+id);assert.ok(nodes.some(x=>x.textContent===(lang==='en'?'Available':'Disponible')));assert.ok(nodes.some(x=>x.textContent===(lang==='en'?'1 unit available':'1 unidad disponible')));assert.match(decodeURIComponent(nodes.find(x=>x.className==='cta whatsapp-cta').href),lang==='en'?/Is it available\?/:/¿Está disponible\?/);assert.ok(!nodes.some(x=>x.textContent===(lang==='en'?'COMING SOON':'PRÓXIMAMENTE')));}for(const id of ['0006','0007','0030','0032','0086','0087','0088','0089','0090','0091','0001','0002','0026','0027','0033','0034','0035','0036'])assert.equal(products.find(p=>p.id===id).status,'ordered');assert.equal(products.find(p=>p.id==='0020').status,'reserved');});

for(const lang of ['es','en']) test(lang+' sold-only collections use a collapsed disclosure, filters and deep links remain usable',async()=>{
 const active=variant('0900','S','black',700),sold=variant('0901','M','white',700,'sold');
 const m=await render(lang,[active,sold],'?category=clothing');
 assert.equal(m.catalog.children[0].id,'product-0900');
 const details=m.catalog.children[1];assert.equal(details.tagName,'details');assert.equal(details.className,'sold-out-section');assert.equal(details.open,false);
 assert.ok(walk(details).some(x=>x.id==='product-0901'));
 assert.ok(details.children[0].textContent.includes(lang==='en'?'Sold out':'Agotados'));
 const status=walk(m.filters).find(x=>x.id==='filter-status');status.value='sold';status.fire('change');
 assert.equal(m.catalog.children.length,1);assert.equal(m.catalog.children[0].open,true);
 const deep=await render(lang,[active,sold],'?id=0901');assert.equal(deep.catalog.children[0].id,'product-0901');assert.ok(!walk(deep.catalog).some(x=>x.className==='sold-out-section'));
 const only=await render(lang,[sold]);assert.equal(only.catalog.children.length,1);assert.equal(only.catalog.children[0].className,'sold-out-section');assert.equal(only.catalog.children[0].open,false);
 const mixed={...sold,model:active.model,category:active.category};const combination=await render(lang,[active,mixed]);assert.equal(combination.catalog.children.length,2);assert.equal(combination.catalog.children[0].id,'product-0900');assert.ok(walk(combination.catalog.children[1]).some(x=>x.id==='product-0901'));
});
