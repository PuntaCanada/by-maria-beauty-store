(()=>{'use strict';
const en=document.documentElement.lang==='en', lang=en?'en':'es', path=en?'/en/shop':'/tienda';
const t=(es,english)=>en?english:es;
const catalog=document.querySelector('#shop-catalog'), empty=document.querySelector('#shop-empty'), notice=document.querySelector('#shop-notice');
const params=new URLSearchParams(location.search), id=params.get('id');
const switcher=document.querySelector('[data-language]');
if(id&&/^\d{4}$/.test(id))switcher.href+=( '?id='+id );
switcher.addEventListener('click',()=>{try{localStorage.setItem('by-maria-language',switcher.dataset.language)}catch(_){}});
const el=(tag,txt,cls)=>{const e=document.createElement(tag);if(txt!==undefined)e.textContent=txt;if(cls)e.className=cls;return e};
const label=(v)=>v[lang];
const localized=v=>v&&typeof v.es==='string'&&v.es.trim()&&typeof v.en==='string'&&v.en.trim();
const photoOK=s=>typeof s==='string'&&/^\/assets\/[a-zA-Z0-9_./-]+\.(?:webp|jpg|jpeg|png)$/i.test(s)&&!s.includes('..');
function valid(p){return p&&typeof p.id==='string'&&/^\d{4}$/.test(p.id)&&p.id!=='0000'&&localized(p.name)&&localized(p.description)&&Number.isFinite(p.price)&&p.price>0&&['available','reserved','sold'].includes(p.status)&&Array.isArray(p.photos)&&p.photos.length>0&&p.photos.every(photoOK);}
function link(href,label,cls){const a=el('a',label,cls);a.href=href;return a}
function card(p){const a=el('article',undefined,'product');a.id='product-'+p.id;const photos=el('div',undefined,'photos');p.photos.forEach((url,i)=>{const img=el('img');img.src=url;img.alt=label(p.name)+' – '+(i+1);img.loading='lazy';photos.append(img)});a.append(photos,el('p',t('Artículo #','Item #')+p.id,'status'),el('h2',label(p.name)),el('p',label(p.description)),el('p',t('Nuevo','New')),el('p','RD$ '+new Intl.NumberFormat(en?'en-US':'es-DO',{maximumFractionDigits:2}).format(p.price),'price'),el('p',({available:t('Disponible','Available'),reserved:t('Reservado','Reserved'),sold:t('Vendido','Sold')})[p.status],'status'));
a.append(link(path+'?id='+p.id,t('Ver artículo / compartir','View item / share')));
if(p.status==='available'){const msg=t('¡Hola, María! Me interesa el artículo '+p.id+' ('+label(p.name)+'). ¿Está disponible?','Hello María! I am interested in item '+p.id+' ('+label(p.name)+'). Is it available?');const wa=link('https://wa.me/18293249535?text='+encodeURIComponent(msg),t('Consultar por WhatsApp','Ask on WhatsApp'),'cta');wa.target='_blank';wa.rel='noopener noreferrer';wa.dataset.umamiEvent='shop-product-whatsapp';wa.dataset.umamiEventProduct=p.id;a.append(wa)}return a}
fetch('/shop-products.json',{cache:'no-cache'}).then(r=>{if(!r.ok)throw Error('catalog');return r.json()}).then(data=>{if(!Array.isArray(data)||data.some(p=>!valid(p))||new Set(data.map(p=>p.id)).size!==data.length)throw Error('invalid catalog');const items=id?data.filter(p=>p.id===id):data;if(id){notice.hidden=false;notice.replaceChildren(link(path,t('Ver toda la tienda','View all products')));if(!items.length)notice.prepend(document.createTextNode(t('Artículo no encontrado. ','Item not found. ')))}if(items.length){empty.hidden=true;catalog.hidden=false;items.forEach(p=>catalog.append(card(p)))}}).catch(()=>{empty.hidden=true;notice.hidden=false;notice.textContent=t('No se pudo cargar el catálogo. Inténtalo más tarde.','The catalog could not be loaded. Please try again later.')});
})();