const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const release=JSON.parse(fs.readFileSync('app-version.json','utf8')).release;
const dictionary=fs.readFileSync('i18n.js','utf8');
test('delivery is visible on the homepage and both shop routes, with a local, qualified offer and WhatsApp inquiry',()=>{
 for(const [file,lang] of [['index.html','es'],['tienda.html','es'],['en/shop.html','en']]){
  const page=fs.readFileSync(file,'utf8');
  const banner=page.match(/<section class="delivery-banner[\s\S]*?<\/section>/)?.[0];
  assert.ok(banner,file);
  assert.ok(page.includes('href="/delivery.css?v='+release+'"'));
  assert.ok(page.includes('data-release="'+release+'"'));
  assert.match(banner,/Higüey/);
  assert.match(banner,lang==='es'?/según disponibilidad y por un pequeño costo adicional/:/subject to availability and for a small additional fee/);
  assert.match(banner,/<svg[^>]*aria-hidden="true"/);
  const href=banner.match(/class="delivery-cta" href="([^"]+)"/)[1];
  const url=new URL(href);
  assert.equal(url.origin+url.pathname,'https://wa.me/18293249535');
  assert.match(url.searchParams.get('text'),lang==='es'?/disponibilidad y el costo de una entrega a domicilio en Higüey/:/availability and the cost of home delivery in Higüey/);
  assert.match(banner,/target="_blank" rel="noopener noreferrer"/);
  assert.doesNotMatch(banner,/RD\$|\d+\s*(?:minutos|minutes|hours|horas)/);
  assert.match(page,/<meta name="description" content="[^"]*(?:domicilio dentro de Higüey|delivery within Higüey)/);
  if(file==='index.html'){assert.ok(page.indexOf(banner)<page.indexOf('id="inicio"'));assert.match(banner,/data-delivery-inquiry/);assert.match(banner,/shop-link" href="\/tienda"/);}
  else assert.ok(page.indexOf(banner)<page.indexOf('id="shop-categories"'));
 }
});
test('homepage delivery translations and dedicated inquiry do not overwrite makeup links',()=>{
 new vm.Script(dictionary);
 for(const phrase of ['Home delivery in Higüey','From our shop to your doorstep!','Ask about delivery on WhatsApp','subject to availability and for a small additional fee','Browse the shop'])assert.ok(dictionary.includes(phrase),phrase);
 assert.ok(dictionary.includes("querySelectorAll('[data-delivery-inquiry]')"));
 assert.ok(dictionary.includes("querySelectorAll('[data-whatsapp]')"));
});
