(()=>{'use strict';
const en=document.documentElement.lang==='en', lang=en?'en':'es', path=en?'/en/shop':'/tienda';
const t=(es,english)=>en?english:es;
const promoApi=window.ShopPromotions;
let approvedCampaigns=[],shownCampaign=null;
const moneyText=n=>'RD$ '+new Intl.NumberFormat(en?'en-US':'es-DO',{maximumFractionDigits:2}).format(n);
const campaignUntil=c=>new Intl.DateTimeFormat(en?'en-US':'es-DO',{timeZone:'America/Santo_Domingo',dateStyle:'medium',timeStyle:'short'}).format(new Date(Date.parse(c)));
async function getCampaigns(data){
 if(!promoApi)return [];
 try{const response=await fetch('/shop-promotions.json',{cache:'no-store'});return response.ok?await promoApi.approve(await response.json(),data):[]}catch(_){return []}
}
function showCampaignBanner(){
 const banner=document.querySelector('#shop-promotion');if(!banner)return;
 banner.hidden=!shownCampaign;if(!shownCampaign)return;
 const rate=new Intl.NumberFormat(en?'en-US':'es-DO',{maximumFractionDigits:2}).format(shownCampaign.discountBps/100);
 banner.replaceChildren(el('strong',t('¡Oferta especial! ','Special offer! ')+rate+'% '+t('de descuento en artículos seleccionados','off selected items')),el('p',t('Hasta ','Until ')+campaignUntil(shownCampaign.end)+t(' · Hora dominicana',' · Dominican time')));
}
function scheduleCampaignCheck(){
 if(!approvedCampaigns.length)return;
 const check=()=>{if((promoApi.active(approvedCampaigns)?.id||null)!==(shownCampaign?.id||null)){location.reload();return true}return false};
 const timer=()=>{const next=approvedCampaigns.flatMap(c=>[Date.parse(c.start),Date.parse(c.end)]).filter(x=>x>Date.now()).sort((a,b)=>a-b)[0];
 if(next!==undefined)setTimeout(()=>{if(!check())timer()},Math.min(2147483647,next-Date.now()+10));};
 timer();document.addEventListener('visibilitychange',check);window.addEventListener('focus',check);
}
async function checkPromotionLink(e,p,wa){
 if(!p.promotionId)return;
 e.preventDefault();
 try{
  const fresh=await fetch('/shop-products.json?v=20261228-03',{cache:'no-store'});
  if(!fresh.ok)throw Error('catalog');
  const data=await fresh.json(),campaigns=await getCampaigns(data),now=promoApi.active(campaigns);
  const updated=promoApi.apply(data,now).find(x=>x.id===p.id);
  if(!updated||updated.promotionId!==p.promotionId||updated.promotionEnd!==p.promotionEnd||updated.price!==p.price||updated.status!==p.status)throw Error('offer changed');
  location.assign(wa.href);
 }catch(_){location.reload()}
}

const catalog=document.querySelector('#shop-catalog'), empty=document.querySelector('#shop-empty'), notice=document.querySelector('#shop-notice');
const params=new URLSearchParams(location.search), id=params.get('id'), requestedCategory=document.documentElement.dataset?.shopCategory||params.get('category'), favoritesPage=!id&&params.get('favorites')==='1';
const switcher=document.querySelector('[data-language]');
if(id&&/^\d{4}$/.test(id))switcher.href+=( '?id='+id );
else if(favoritesPage)switcher.href+='?favorites=1';
else if(['wigs','clothing','accessories','beauty'].includes(requestedCategory))switcher.href+='?category='+requestedCategory;
switcher.addEventListener('click',()=>{try{localStorage.setItem('by-maria-language',switcher.dataset.language)}catch(_){}});
const el=(tag,txt,cls)=>{const e=document.createElement(tag);if(txt!==undefined)e.textContent=txt;if(cls)e.className=cls;return e};
const label=(v)=>v[lang];
const favoriteKey='by-maria-product-favorites-v1', consentKey='by-maria-shop-analytics-v1';
// Enable only after owner verifies Hobby plan or a zero-overage budget. No new service or paid plan.
const demandAnalyticsEnabled=false;
const validId=x=>typeof x==='string'&&/^\d{4}$/.test(x)&&x!=='0000';
function saved(){try{const data=JSON.parse(localStorage.getItem(favoriteKey)||'[]');return new Set(Array.isArray(data)?data.filter(validId).slice(0,9999):[])}catch(_){return new Set()}}
let favorites=saved(), storageWarning=false;
const favoriteNav=document.querySelector('#shop-favorites-link'),favoriteNotice=document.querySelector('#favorite-notice');
function updateFavoriteNav(){favoriteNav.textContent=t('♡ Mis favoritos','♡ My favorites')+' ('+favorites.size+')';favoriteNav.href=path+'?favorites=1'}
updateFavoriteNav();
function demandEvent(name,product){
 if(!demandAnalyticsEnabled||!validId(product)||!['shop-favorite-add','shop-favorite-remove','shop-product-view','shop-restock-interest'].includes(name))return;
 try{if(localStorage.getItem(consentKey)!=='yes'||navigator.doNotTrack==='1'||navigator.globalPrivacyControl===true)return;
 const result=window.umami?.track(name,{product});if(result&&typeof result.catch==='function')result.catch(()=>{});
 }catch(_){}
}
const consent=document.querySelector('#shop-demand-consent'),consentInput=document.querySelector('#shop-demand-opt-in');
if(demandAnalyticsEnabled){consent.hidden=false;try{consentInput.checked=localStorage.getItem(consentKey)==='yes'}catch(_){}consentInput.addEventListener('change',()=>{try{localStorage.setItem(consentKey,consentInput.checked?'yes':'no')}catch(_){consentInput.checked=false}})}
const unitIds=p=>p.unitIds||[p.id];
const isFavorite=p=>unitIds(p).some(x=>favorites.has(x));
function favoriteButton(p,onChange){
 const b=el('button',undefined,'product-favorite');b.type='button';
 function sync(){const selected=isFavorite(p);b.textContent=selected?'♥':'♡';b.setAttribute('aria-pressed',String(selected));b.setAttribute('aria-label',(selected?t('Quitar de favoritos: ','Remove from favorites: '):t('Guardar en favoritos: ','Save to favorites: '))+label(p.name));b.title=selected?t('Quitar de favoritos','Remove from favorites'):t('Guardar en favoritos','Save to favorites')}
 sync();
 b.addEventListener('click',()=>{const was=isFavorite(p);if(was){for(const x of unitIds(p))favorites.delete(x)}else favorites.add(p.id);
 try{localStorage.setItem(favoriteKey,JSON.stringify([...favorites]))}catch(_){storageWarning=true;favoriteNotice.hidden=false;favoriteNotice.textContent=t('Los favoritos solo se conservarán durante esta visita.','Favorites will only be kept for this visit.')}
 sync();updateFavoriteNav();demandEvent(was?'shop-favorite-remove':'shop-favorite-add',p.id);if(onChange)onChange();
 });return b
}
function whatsappIcon(){const img=el('img');img.className='whatsapp-icon';img.src='/assets/whatsapp-icon.svg';img.alt='';img.width=24;img.height=24;return img}

const localized=v=>v&&typeof v.es==='string'&&v.es.trim()&&typeof v.en==='string'&&v.en.trim();
const categories={wigs:t('Pelucas','Wigs'),clothing:t('Ropa','Clothing'),accessories:t('Accesorios','Accessories'),beauty:t('Maquillaje y belleza','Makeup & Beauty')};
const category=p=>p.category||'wigs';
const hairMaterials={human_hair:t('Cabello humano','Human hair'),synthetic:t('Fibra sintética','Synthetic fiber'),heat_resistant_synthetic:t('Fibra sintética resistente al calor','Heat-resistant synthetic fiber'),human_hair_blend:t('Mezcla con cabello humano','Human hair blend'),unknown:t('Material no confirmado','Material not confirmed')};
const hairMaterial=p=>category(p)==='wigs'&&Object.hasOwn(hairMaterials,p.hairMaterial)?p.hairMaterial:'unknown';
const matchesHair=(p,choice)=>!choice||(category(p)==='wigs'&&(hairMaterial(p)===choice||(choice==='synthetic'&&hairMaterial(p)==='heat_resistant_synthetic')));
const hairMaterialText=p=>hairMaterial(p)==='unknown'?hairMaterials.unknown:hairMaterials[hairMaterial(p)]+t(' (según proveedor)',' (supplier claim)');
const conditions={new:t('Nuevo','New'),like_new:t('Como nuevo','Like new'),used:t('Usado','Used')};
const condition=p=>p.condition||'new';
const statusLabel={available:t('Disponible','Available'),reserved:t('Reservado','Reserved'),ordered:t('Próximamente','Coming soon'),sold:t('Agotado','Sold out')};
const photoOK=s=>typeof s==='string'&&/^\/assets\/[a-zA-Z0-9_./-]+\.(?:webp|jpg|jpeg|png)$/i.test(s)&&!s.includes('..');
function valid(p){return p&&typeof p.id==='string'&&/^\d{4}$/.test(p.id)&&p.id!=='0000'&&(p.model===undefined||(typeof p.model==='string'&&/^[a-zA-Z0-9_-]{1,80}$/.test(p.model)))&&(p.category===undefined||Object.hasOwn(categories,p.category))&&(p.size===undefined||(typeof p.size==='string'&&p.size.trim().length>0&&p.size.length<=40))&&(p.color===undefined||localized(p.color))&&(p.condition===undefined||Object.hasOwn(conditions,p.condition))&&(p.negotiable===undefined||typeof p.negotiable==='boolean')&&localized(p.name)&&localized(p.description)&&['available','reserved','sold','ordered'].includes(p.status)&&((p.status==='ordered'&&p.price===null)||(Number.isFinite(p.price)&&p.price>0))&&(p.status==='ordered'?p.preview===true:p.preview!==true)&&Array.isArray(p.photos)&&p.photos.length>0&&p.photos.every(photoOK);}
function link(href,label,cls){const a=el('a',label,cls);a.href=href;return a}
const crumbs=document.querySelector('#shop-breadcrumbs'),shopNav=document.querySelector('#shop-home-link');
const backToShop=()=>link(path,t('← Volver a la tienda','← Back to shop'),'shop-back');
function breadcrumbs(section,target){
 const parts=[link(path,t('Tienda','Shop'))];
 const separator=()=>{const s=el('span','›','crumb-separator');s.setAttribute('aria-hidden','true');return s};
 if(target){const cat=category(target);parts.push(separator(),link(path+'?category='+cat,categories[cat]))}
 const current=el('span',section,'crumb-current');current.setAttribute('aria-current','page');parts.push(separator(),current);
 crumbs.replaceChildren(...parts);crumbs.hidden=false;
}
if(!id&&!favoritesPage&&!Object.hasOwn(categories,requestedCategory))shopNav.setAttribute('aria-current','page');
function group(items){const groups=new Map();for(const p of items){const key=p.model?'model:'+JSON.stringify([p.model,category(p),condition(p),hairMaterial(p),p.size||'',p.color?.es||'',p.color?.en||'']):'item:'+p.id;const a=groups.get(key)||[];a.push(p);groups.set(key,a)}return [...groups.values()].map(units=>{const available=units.filter(p=>p.status==='available'),reserved=units.filter(p=>p.status==='reserved');const ordered=units.filter(p=>p.status==='ordered');const candidates=available.length?available:reserved.length?reserved:ordered.length?ordered:units;const representative=candidates.slice().sort((a,b)=>a.price-b.price||a.id.localeCompare(b.id))[0];const p=candidates.find(u=>u.id===id&&u.price===representative.price)||representative;return {...p,count:available.length,unitIds:units.map(u=>u.id),maxPrice:Math.max(...candidates.map(u=>u.price??0)),status:available.length?'available':reserved.length?'reserved':ordered.length?'ordered':'sold'}})}
// Group physical units by exact variant, then variants by editorial model.
const modelKey=p=>p.model?'model:'+JSON.stringify([p.model,category(p),condition(p),hairMaterial(p)]):'item:'+p.id;
const colorKey=p=>JSON.stringify([p.color?.es||'',p.color?.en||'']);
const compareVariants=(a,b)=>rank.indexOf(a.status)-rank.indexOf(b.status)||(a.price??Infinity)-(b.price??Infinity)||a.id.localeCompare(b.id);
function modelGroups(items){
 const map=new Map();
 for(const p of group(items)){const key=modelKey(p);if(!map.has(key))map.set(key,[]);map.get(key).push(p)}
 return [...map.entries()].map(([key,variants])=>{variants.sort(compareVariants);return {key,variants,status:variants[0].status,price:variants[0].price,photos:variants[0].photos}});
}
const shaverAdvertisement='/assets/afeitadora-M0008-anuncio.webp';
function gallery(p,onChange){
 const root=el('div',undefined,'photos'), stage=el('div',undefined,'photo-stage');
 const urls=p.photos, total=urls.length; let index=0, start=null, swiped=false, zoomed=false;
 const adNote=t('Imagen publicitaria con foto real y referencia. Variante exacta, autonomía, resistencia al agua y origen sin verificar; no usar con agua basándose en esta imagen.','Advertising graphic with an actual photo and reference image. Exact variant, battery life, water resistance and origin unverified; do not rely on this image for use with water.');
 const button=(text,name,cls)=>{const b=el('button',text,cls);b.type='button';b.setAttribute('aria-label',name);return b};
 const imageButton=button('',t('Ampliar foto','Enlarge photo'),'photo-open');
 const image=el('img');image.loading='lazy';imageButton.append(image);stage.append(imageButton);root.append(stage);
 const dialog=el('dialog',undefined,'photo-dialog');dialog.setAttribute('aria-label',t('Galería de fotos','Photo gallery'));
 const bar=el('div',undefined,'photo-toolbar'), close=button('×',t('Cerrar','Close')), zoom=button(t('Ampliar','Zoom in'),t('Ampliar foto','Zoom in'));
 const full=el('img'), viewport=el('div',undefined,'photo-viewport'), fullCount=el('span');fullCount.setAttribute('aria-live','polite');viewport.append(full);bar.append(close,zoom,fullCount);dialog.append(bar,viewport);root.append(dialog);
 if(urls.includes(shaverAdvertisement)){root.append(el('p',adNote,'preview-note'));dialog.append(el('p',adNote,'preview-note'));}
 const dressCover='/assets/vestido-M0020-frente.webp';
 const dressNoteText=t('Solo el vestido · No incluye zapatos ni bolso.','Dress only · Shoes and handbag not included.');
 const dressNote=urls.includes(dressCover)?el('span',dressNoteText,'dress-photo-note'):null;
 const dressDialogNote=dressNote?el('p',dressNoteText,'dress-dialog-note'):null;
 if(dressNote){stage.append(dressNote);dialog.replaceChildren(bar,dressDialogNote,viewport);}
 const count=el('span',undefined,'photo-count'), thumbs=el('div',undefined,'photo-thumbs');count.setAttribute('aria-live','polite');
 const resetZoom=()=>{zoomed=false;viewport.classList.remove('zoomed');zoom.textContent=t('Ampliar','Zoom in');zoom.setAttribute('aria-label',t('Ampliar foto','Zoom in'))};
 function update(n){index=(n+total)%total;const alt=label(p.name)+' – '+(index+1)+' / '+total;image.src=urls[index];image.alt=alt;if(dressNote){dressNote.hidden=dressDialogNote.hidden=urls[index]!==dressCover;}if(dialog.open){full.src=urls[index];full.alt=alt}count.textContent=fullCount.textContent=(index+1)+' / '+total;[...thumbs.children].forEach((b,i)=>b.setAttribute('aria-pressed',String(i===index)));resetZoom()}
 function arrows(parent){const prev=button('‹',t('Foto anterior','Previous photo'),'photo-prev'),next=button('›',t('Foto siguiente','Next photo'),'photo-next');prev.addEventListener('click',()=>update(index-1));next.addEventListener('click',()=>update(index+1));parent.append(prev,next)}
 if(total>1){arrows(stage);stage.append(count);arrows(dialog);urls.forEach((url,i)=>{const b=button('',t('Ver foto ','View photo ')+(i+1));const thumb=el('img');thumb.src=url;thumb.alt='';thumb.loading='lazy';b.append(thumb);b.addEventListener('click',()=>update(i));thumbs.append(b)});root.append(thumbs)}
 imageButton.addEventListener('click',()=>{if(swiped){swiped=false;return}dialog.showModal();update(index);close.focus()});
 close.addEventListener('click',()=>dialog.close());dialog.addEventListener('close',()=>{resetZoom();imageButton.focus()});
 zoom.addEventListener('click',()=>{zoomed=!zoomed;viewport.classList.toggle('zoomed',zoomed);zoom.textContent=zoomed?t('Reducir','Zoom out'):t('Ampliar','Zoom in');zoom.setAttribute('aria-label',zoom.textContent)});
 for(const target of [stage,dialog]){target.addEventListener('keydown',e=>{if(total>1&&['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();update(index+(e.key==='ArrowRight'?1:-1))}});target.addEventListener('touchstart',e=>{start=e.touches.length===1?{x:e.touches[0].clientX,y:e.touches[0].clientY}:null;swiped=false},{passive:true});target.addEventListener('touchend',e=>{if(!start||zoomed||total<2){start=null;return}const dx=e.changedTouches[0].clientX-start.x,dy=e.changedTouches[0].clientY-start.y;start=null;if(Math.abs(dx)>45&&Math.abs(dx)>Math.abs(dy)*1.5){swiped=true;update(index+(dx<0?1:-1))}},{passive:true});target.addEventListener('touchcancel',()=>{start=null;swiped=false})}
 if(p.status!=='available')stage.append(el('span',p.status==='sold'?t('AGOTADO','SOLD OUT'):p.status==='ordered'?t('PRÓXIMAMENTE','COMING SOON'):t('RESERVADA','RESERVED'),'photo-status '+p.status));
 stage.append(favoriteButton(p,onChange));
 update(0);return root
}
// The link always refers to the selected public article ID, never a release or supplier URL.
function productInquiry(p,msg){
 const lines=[msg];
 if(p.size)lines.push(t('Talla: ','Size: ')+p.size);
 if(p.color)lines.push(t('Color: ','Color: ')+label(p.color));
 if(p.status!=='sold'&&Number.isFinite(p.price)&&p.price>0){
  const money=new Intl.NumberFormat(en?'en-US':'es-DO',{maximumFractionDigits:2}).format(p.price);
  lines.push((p.promotionId?t('Precio de oferta: RD$ ','Offer price: RD$ '):t('Precio anunciado: RD$ ','Listed price: RD$ '))+money+(p.negotiable&&!p.promotionId?t(' (negociable)',' (negotiable)'):''));
  if(p.promotionId)lines.push(t('Oferta válida hasta ','Offer valid until ')+campaignUntil(p.promotionEnd)+t(' (hora dominicana; confirmar disponibilidad y precio)',' (Dominican time; confirm availability and price)'));
 }
 lines.push('https://by-maria-beauty-store.pages.dev'+path+'?id='+p.id);
 return lines.join('\n');
}
function card(p,onChange){const a=el('article',undefined,'product');a.id='product-'+p.id;const photos=gallery(p,onChange);a.append(photos,el('p',t('Artículo #','Item #')+p.id,'status'),el('h2',label(p.name)),el('p',label(p.description)),el('p',t('Estado: ','Condition: ')+conditions[condition(p)],'product-condition'),el('p',p.status==='ordered'?t('Imágenes ilustrativas; las fotos reales se publicarán al recibir el producto.','Illustrative images; actual photos will be posted upon receipt.'):undefined,'preview-note'),el('p',p.status==='ordered'&&p.price===null?t('Precio por confirmar','Price to be confirmed'):p.status==='sold'?t('Consultar precio y disponibilidad','Ask about price and availability'):('RD$ '+new Intl.NumberFormat(en?'en-US':'es-DO',{maximumFractionDigits:2}).format(p.price)+(p.maxPrice>p.price?' – RD$ '+new Intl.NumberFormat(en?'en-US':'es-DO',{maximumFractionDigits:2}).format(p.maxPrice):'')+(p.negotiable&&!p.promotionId?t(' · Negociable',' · Negotiable'):'')),'price'),el('p',({available:t('Disponible','Available'),reserved:t('Ya en Higüey · Reservado','In Higüey · Reserved'),sold:t('Agotado','Sold out'),ordered:t('Disponible muy pronto','Available soon')})[p.status],'status'));
if(p.promotionId){const old=el('p',moneyText(p.normalPrice),'promotion-old-price');const priceNode=a.children[a.children.length-2];priceNode.className+=' promotion-price';a.insertBefore(old,priceNode);a.append(el('p',t('Precio de oferta','Offer price')+' · '+(p.discountBps/100)+'%','promotion-label'));}
if(p.status!=='ordered'&&p.count!==undefined)a.append(el('p',p.count+' '+t(p.count===1?'unidad disponible':'unidades disponibles',p.count===1?'unit available':'units available'),'status'));
 const details=[categories[category(p)],p.size?t('Talla: ','Size: ')+p.size:'',p.color?t('Color: ','Color: ')+label(p.color):'',category(p)==='wigs'?t('Material: ','Material: ')+hairMaterialText(p):''].filter(Boolean);a.append(el('p',details.join(' · '),'product-details'));
 a.append(link(path+'?id='+p.id,t('Ver artículo / compartir','View item / share')));
{const msg=p.status==='sold'?t('¡Hola, María! Me interesa el artículo '+p.id+' ('+label(p.name)+'). He visto que ya está vendido. ¿Volverá a estar disponible y cuál sería el precio?','Hello María! I am interested in item '+p.id+' ('+label(p.name)+'). I see it is sold. Will it be available again, and what would the price be?'):p.status==='ordered'?t('¡Hola, María! Me interesa el próximo artículo '+p.id+' ('+label(p.name)+'). ¿Podrías informarme cuando llegue?','Hello María! I am interested in upcoming item '+p.id+' ('+label(p.name)+'). Could you let me know when it arrives?'):p.status==='reserved'?t('¡Hola, María! Me interesa el artículo '+p.id+' ('+label(p.name)+'). ¿Podrías avisarme si vuelve a estar disponible?','Hello María! I am interested in item '+p.id+' ('+label(p.name)+'). Could you let me know if it becomes available again?'):t('¡Hola, María! Me interesa el artículo '+p.id+' ('+label(p.name)+'). ¿Está disponible?','Hello María! I am interested in item '+p.id+' ('+label(p.name)+'). Is it available?');const wa=link('https://wa.me/18293249535?text='+encodeURIComponent(productInquiry(p,msg)),(p.status==='available'?t('Consultar por WhatsApp','Ask on WhatsApp'):p.status==='sold'?t('Consultar reposición por WhatsApp','Ask about restocking on WhatsApp'):p.status==='ordered'?t('Consultar próxima llegada por WhatsApp','Ask about upcoming arrival on WhatsApp'):t('Consultar disponibilidad por WhatsApp','Ask about availability on WhatsApp')),'cta whatsapp-cta');wa.target='_blank';wa.rel='noopener noreferrer';wa.dataset.umamiEvent='shop-product-whatsapp';wa.dataset.umamiEventProduct=p.id;wa.prepend(whatsappIcon());if(p.status==='sold')wa.addEventListener('click',()=>demandEvent('shop-restock-interest',p.id));if(p.promotionId)wa.addEventListener('click',e=>void checkPromotionLink(e,p,wa));a.append(wa)}return a}
const filters=document.querySelector('#shop-filters'),results=document.querySelector('#shop-results');
const rank=['available','reserved','ordered','sold'];
const overview=document.querySelector('#shop-categories'),categoryGrid=document.querySelector('#category-grid'),allLink=document.querySelector('#category-all');
// Fixed editorial cover: never replace it when product photos or stock change.
const pinnedCategoryArt={wigs:'/assets/category-pelucas.webp'};
const categoryArt={wigs:'/assets/category-wigs.svg',clothing:'/assets/category-clothing.svg',accessories:'/assets/category-accessories.svg',beauty:'/assets/category-beauty.svg'};
function renderCategories(items){
 if(id||favoritesPage||Object.hasOwn(categories,requestedCategory))return;
 const active='';
 allLink.href=path+'#shop-items';allLink.setAttribute('aria-current',active?'false':'true');
 for(const [key,name] of Object.entries(categories)){
  const collection=modelGroups(items.filter(p=>category(p)===key)).sort((a,b)=>rank.indexOf(a.status)-rank.indexOf(b.status));
  const tile=el(collection.length?'a':'div',undefined,'category-tile'+(collection.length?'':' upcoming')+(active===key?' selected':''));
  if(collection.length){tile.href=!en&&({wigs:'/pelucas',beauty:'/productos-de-belleza',clothing:'/ropa-de-mujer'})[key]||path+'?category='+key;if(active===key)tile.setAttribute('aria-current','true')}
  const wornClothingPhoto=key==='clothing'?collection[0]?.photos.find(photo=>photo.endsWith('-modelo-frente.webp')):undefined;
  const beautyCover=key==='beauty'?collection.find(model=>model.variants.some(variant=>variant.model==='M0005'))?.photos[0]:undefined;
  const picture=el('img');picture.src=pinnedCategoryArt[key]||wornClothingPhoto||beautyCover||collection[0]?.photos[0]||categoryArt[key];picture.alt='';picture.width=640;picture.height=400;picture.loading='lazy';picture.decoding='async';
  const activeCount=collection.filter(m=>m.variants.some(v=>v.status!=='sold')).length,soldCount=collection.reduce((n,m)=>n+m.variants.filter(v=>v.status==='sold').length,0);
  const countText=soldCount?(activeCount?activeCount+' '+t(activeCount===1?'producto':'productos',activeCount===1?'product':'products')+' · ':'')+soldCount+' '+t(soldCount===1?'variante agotada':'variantes agotadas',soldCount===1?'sold-out variant':'sold-out variants'):(collection.length?(collection.length===1?t('1 producto','1 product'):collection.length+' '+t('productos','products')):t('Próximamente','Coming soon'));
  const info=el('div',undefined,'category-info');info.append(el('h3',name),el('p',countText));
  if(collection.length)info.append(el('span',t('Ver colección ›','View collection ›'),'category-action'));
  tile.append(picture,info);
  if(!collection.length){const ribbon=el('span',t('PRÓXIMAMENTE','COMING SOON'),'category-ribbon');ribbon.setAttribute('aria-hidden','true');tile.append(ribbon)}
  categoryGrid.append(tile);
 }
 overview.hidden=false;
}

function modelCard(model,preferred,onChange){
 const variants=model.variants;
 let selected=variants.find(p=>unitIds(p).includes(preferred))||variants[0];
 const host=el('article',undefined,'model-card'); 
 function render(focusKey){
  host.id='product-'+selected.id;
  if(id){switcher.href=(en?'/tienda':'/en/shop')+'?id='+selected.id;breadcrumbs(label(selected.name),selected)}
  const inner=card(selected,onChange);
  // Keep the main article wrapper and put controls directly below the gallery.
  const children=[...inner.children];
  const photo=children.shift();
  const options=el('div',undefined,'variant-controls');
  function choose(key,title,values,current,handler){
   if(values.length<2)return;
   const field=el('div',undefined,'variant-field');
   const heading=el('p',title,'variant-label');field.append(heading);
   const row=el('div',undefined,'variant-options');row.setAttribute('role','group');row.setAttribute('aria-label',title);
   for(const v of values){
    const button=el('button',v.label,'variant-option'+(v.sold?' variant-sold':''));
    button.type='button';button.setAttribute('aria-pressed',String(v.key===current));
    button.setAttribute('aria-label',v.label+(v.sold?' – '+statusLabel.sold:''));
    if(v.photo){const img=el('img');img.src=v.photo;img.alt='';img.loading='lazy';button.prepend(img)}
    button.addEventListener('click',()=>{selected=handler(v.key);render(key+':'+v.key)});
    row.append(button);if(focusKey===key+':'+v.key)button.focusAfterMount=true;
   }
   field.append(row);options.append(field);
  }
  const colors=[...new Set(variants.map(colorKey))].map(key=>{
   const matches=variants.filter(p=>colorKey(p)===key).sort(compareVariants);
   return {key,label:matches[0].color?label(matches[0].color):t('Sin color especificado','Color not specified'),photo:matches[0].photos[0],sold:matches.every(p=>p.status==='sold')};
  });
  choose('color',t('Color','Color'),colors,colorKey(selected),key=>{
   const choices=variants.filter(p=>colorKey(p)===key).sort(compareVariants);
   return choices.find(p=>p.size===selected.size&&p.status!=='sold')||choices[0];
  });
  const sizes=variants.filter(p=>colorKey(p)===colorKey(selected)).sort((a,b)=>(a.size||'').localeCompare(b.size||'',lang,{numeric:true}));
  choose('size',t('Talla','Size'),sizes.map(p=>({key:p.id,label:p.size||t('Sin talla especificada','Size not specified'),sold:p.status==='sold'})),selected.id,key=>sizes.find(p=>p.id===key));
  // Non-variant products keep exactly the previous card markup.
  host.className='product';
  host.replaceChildren(photo,options,...children);
  if(options.children.length===0)options.hidden=true;
  else options.hidden=false;
  for(const field of options.children)for(const child of field.children)for(const b of child.children)if(b.focusAfterMount)b.focus();
 }
 render();return host;
}
function renderShop(items){
 const controls=[],state={};let materialBox=null,materialInput=null,materialSummary=null,soldDetails=null;
 function select(key,title,choices,parent=filters,force=false){
  if(!force&&choices.length<2&&!(key==='category'&&state.category))return;
  const wrap=el('label',undefined,'filter-field'),input=el('select');input.id='filter-'+key;
  wrap.append(el('span',title));const all=el('option',t('Todos','All'));all.value='';input.append(all);
  for(const [value,name] of choices){const option=el('option',name);option.value=value;input.append(option)}
  input.value=state[key]||'';state[key]=input.value;input.addEventListener('change',()=>{state[key]=input.value;syncMaterial();draw()});wrap.append(input);parent.append(wrap);controls.push(input);return input;
 }
 function syncMaterial(){
  if(!materialBox)return;
  materialBox.hidden=!!state.category&&state.category!=='wigs';
  if(materialBox.hidden){state.hair='';materialInput.value=''}
  materialSummary.textContent=t('Material del cabello','Hair material')+(state.hair?' · '+hairMaterials[state.hair]:'');
 }
 function distinct(values){return [...new Set(values.filter(Boolean))].sort((a,b)=>a.localeCompare(b,lang)).map(v=>[v,v])}
 if(!id){
  select('category',t('Categoría','Category'),Object.entries(categories).filter(([key])=>items.some(p=>category(p)===key)));
  if(items.some(p=>category(p)==='wigs')){
   materialBox=el('details',undefined,'material-filter');
   const compactMaterial=window.matchMedia?.('(max-width: 600px)');
   const updateMaterialLayout=()=>{materialBox.open=!(compactMaterial?.matches);};
   updateMaterialLayout();
   if(compactMaterial?.addEventListener)compactMaterial.addEventListener('change',updateMaterialLayout);
   else compactMaterial?.addListener?.(updateMaterialLayout);
   materialSummary=el('summary',t('Material del cabello','Hair material'));materialBox.append(materialSummary);
   const options=Object.entries(hairMaterials).map(([k,v])=>[k,k==='synthetic'?v+t(' (todas)',' (all types)'):v]);
   materialInput=select('hair',t('Material (según proveedor)','Material (supplier claim)'),options,materialBox,true);
   materialBox.append(el('p',t('La composición indicada por el proveedor no está verificada.','Supplier claims about composition are not verified.'),'material-filter-note'));
   filters.append(materialBox);syncMaterial();
  }
  select('size',t('Talla','Size'),distinct(items.map(p=>p.size)));
  select('color',t('Color','Color'),distinct(items.map(p=>p.color&&label(p.color))));
  select('condition',t('Estado','Condition'),Object.entries(conditions).filter(([s])=>items.some(p=>condition(p)===s)));
  select('status',t('Disponibilidad','Availability'),Object.entries(statusLabel).filter(([s])=>items.some(p=>p.status===s)));
  if(new Set(items.filter(p=>p.status!=='sold'&&p.price!==null).map(p=>p.price)).size>1){
   const wrap=el('label',undefined,'filter-field'),input=el('select');input.id='filter-price';wrap.append(el('span',t('Precio','Price')));
   for(const [value,name] of [['',t('Sin ordenar','Default order')],['asc',t('Menor a mayor','Low to high')],['desc',t('Mayor a menor','High to low')]]){const option=el('option',name);option.value=value;input.append(option)}
   input.value='';state.price='';input.addEventListener('change',()=>{state.price=input.value;draw()});wrap.append(input);filters.append(wrap);controls.push(input);
  }
  if(controls.length){const reset=el('button',t('Limpiar filtros','Clear filters'),'filter-reset');reset.type='button';reset.addEventListener('click',()=>{for(const key of Object.keys(state))state[key]='';for(const c of controls)c.value='';syncMaterial();draw()});filters.append(reset);filters.hidden=false}
 }
 function draw(){
  const matching=items.filter(p=>(!state.category||category(p)===state.category)&&matchesHair(p,state.hair)&&(!state.size||p.size===state.size)&&(!state.color||(p.color&&label(p.color)===state.color))&&(!state.condition||condition(p)===state.condition)&&(!state.status||p.status===state.status));
  const shown=modelGroups(matching).map(m=>({...m,variants:favoritesPage?m.variants.filter(isFavorite):m.variants})).filter(m=>m.variants.length).map(m=>({...m,status:m.variants[0].status,price:m.variants[0].price})).sort((a,b)=>rank.indexOf(a.status)-rank.indexOf(b.status));
  if(state.price)shown.sort((a,b)=>{if((a.status==='sold')!==(b.status==='sold'))return a.status==='sold'?1:-1;const ap=a.status==='sold'||a.price===null?null:a.price,bp=b.status==='sold'||b.price===null?null:b.price;return ap===null?(bp===null?0:1):bp===null?-1:state.price==='asc'?ap-bp:bp-ap});
  // Preserve direct links and saved favorites; only collection browsing
  // separates unavailable variants after identical physical units aggregate.
  const partition=outOfStock=>shown.map(m=>({...m,variants:m.variants.filter(v=>(v.status==='sold')===outOfStock)})).filter(m=>m.variants.length).map(m=>({...m,status:m.variants[0].status,price:m.variants[0].price}));
  const browse=!id&&!favoritesPage;
  const sold=browse?partition(true):[];
  const current=browse?partition(false):shown;
  const soldCount=sold.reduce((n,m)=>n+m.variants.length,0);
  const wasOpen=!!soldDetails?.open;
  soldDetails=null;
  catalog.replaceChildren(...current.map(m=>modelCard(m,id,favoritesPage?draw:null)));
  if(sold.length){
   soldDetails=el('details',undefined,'sold-out-section');
   soldDetails.open=state.status==='sold'||wasOpen;
   const summary=el('summary',t('Agotados – consulta reposición','Sold out – ask about restocking')+' ('+soldCount+')','sold-out-summary');
   const description=el('p',t('Estos productos no están disponibles actualmente. Puedes preguntar si volverán a estar disponibles.','These products are not currently available. You can ask whether they will be restocked.'),'sold-out-note');
   const grid=el('div',undefined,'catalog sold-out-grid');
   grid.append(...sold.map(m=>modelCard(m,id,null)));
   soldDetails.append(summary,description,grid);catalog.append(soldDetails);
  }
  catalog.hidden=!shown.length;empty.hidden=true;
  results.hidden=false;results.textContent=sold.length?(current.length?current.length+' '+t(current.length===1?'producto':'productos',current.length===1?'product':'products')+' · ':'')+soldCount+' '+t(soldCount===1?'variante agotada':'variantes agotadas',soldCount===1?'sold-out variant':'sold-out variants'):shown.length===1?t('1 producto','1 product'):shown.length?t(shown.length+' productos',shown.length+' products'):favoritesPage?t('No hay favoritos que mostrar.','No favorites to display.'):t('No hay productos con estos filtros.','No products match these filters.');
 }
 draw();
}
fetch('/shop-products.json?v=20261228-03',{cache:'no-store'}).then(r=>{if(!r.ok)throw Error('catalog');return r.json()}).then(async data=>{
 if(!Array.isArray(data)||data.some(p=>!valid(p))||new Set(data.map(p=>p.id)).size!==data.length)throw Error('invalid catalog');
 if(promoApi){
  approvedCampaigns=await getCampaigns(data);shownCampaign=promoApi.active(approvedCampaigns);
  data=promoApi.apply(data,shownCampaign);showCampaignBanner();scheduleCampaignCheck();
 }
 const visible=data.filter(p=>p.hidden!==true).map(p=>{if(!p.photos.includes(shaverAdvertisement)||(p.id==='0021'&&p.status==='available'&&p.price===5000&&p.negotiable===true))return p;const photos=p.photos.filter(photo=>photo!==shaverAdvertisement);return {...p,photos}}).filter(p=>p.photos.length),target=visible.find(p=>p.id===id);
 const sameModel=(a,b)=>modelKey(a)===modelKey(b);
 const selectedCategory=!id&&!favoritesPage&&Object.hasOwn(categories,requestedCategory)?requestedCategory:null;
 const items=id?(target?visible.filter(p=>p.id===id||sameModel(p,target)):[]):selectedCategory?visible.filter(p=>category(p)===selectedCategory):visible;
 if(favoritesPage){
  document.querySelector('.intro h1').textContent=t('Mis favoritos','My favorites');notice.hidden=false;notice.replaceChildren(backToShop());breadcrumbs(t('Mis favoritos','My favorites'));empty.hidden=true;
  if(!items.length){results.hidden=false;results.textContent=t('No hay favoritos que mostrar.','No favorites to display.')}
 }
 if(selectedCategory){
  const heading=document.querySelector('.intro h1');
  if(!document.documentElement.dataset?.shopCategory)heading.textContent=categories[selectedCategory];
  notice.hidden=false;notice.replaceChildren(backToShop());breadcrumbs(categories[selectedCategory]);
  if(!items.length){empty.hidden=true;results.hidden=false;results.textContent=t('Próximamente','Coming soon')}
 }
 if(id){if(target){const name=label(target.name),detail=label(target.description),url=location.origin+path+'?id='+target.id;document.title=name+t(' en Higüey | By María Beauty & Store',' in Higüey | By María Beauty & Store');document.querySelector('meta[name="description"]').content=detail.slice(0,200);document.querySelector('link[rel="canonical"]').href=url;document.querySelectorAll('link[rel="alternate"][hreflang]').forEach(a=>{const l=a.hreflang;a.href=location.origin+(l==='en'?'/en/shop':'/tienda')+'?id='+target.id});document.querySelector('.intro h1').textContent=name;}notice.hidden=false;notice.replaceChildren(backToShop());breadcrumbs(target?label(target.name):t('Artículo','Item'),target);if(!items.length){notice.prepend(document.createTextNode(t('Artículo no encontrado. ','Item not found. ')));empty.hidden=true}}
 renderCategories(visible);
 if(items.length)renderShop(items);
 if(id&&target)demandEvent('shop-product-view',target.id);
}).catch(()=>{empty.hidden=true;notice.hidden=false;notice.textContent=t('No se pudo cargar el catálogo. Inténtalo más tarde.','The catalog could not be loaded. Please try again later.')});
})();
