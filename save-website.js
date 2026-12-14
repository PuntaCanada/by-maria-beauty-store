(()=>{
'use strict';
const text={
 es:{button:'Guardar página',title:'Guarda mi página ♡',intro:'Ten mi página siempre a mano. El navegador te permite guardarla como favorito o añadirla a tu pantalla de inicio.',ios:'En Safari, toca Compartir → Añadir a pantalla de inicio. Si no aparece, abre la página en Safari.',android:'Abre el menú ⋮ del navegador y elige Añadir a pantalla de inicio o Instalar aplicación. También puedes usar la estrella de favoritos.',mac:'Pulsa ⌘ + D para guardar un marcador. En Safari también puedes usar Archivo → Añadir al Dock, si está disponible.',desktop:'Pulsa Ctrl + D para guardar un favorito, o usa la estrella del navegador.',other:'Usa el menú de tu navegador para guardar un favorito o añadir la página a tu pantalla de inicio.',installed:'Estás usando la página como una aplicación. También puedes copiar su enlace.',install:'Instalar aplicación',copy:'Copiar enlace',copied:'Enlace copiado.',manual:'Selecciona y copia el enlace.',close:'Cerrar',accepted:'Solicitud de instalación aceptada.',dismissed:'Instalación no confirmada. Puedes guardar la página desde el menú del navegador.',link:'Enlace de la página'},
 en:{button:'Save website',title:'Save my website ♡',intro:'Keep my website handy. Your browser lets you bookmark it or add it to your home screen.',ios:'In Safari, tap Share → Add to Home Screen. If unavailable, open this page in Safari.',android:'Open the browser menu ⋮ and choose Add to Home screen or Install app. You can also use the bookmark star.',mac:'Press ⌘ + D to bookmark. In Safari, you can also use File → Add to Dock if available.',desktop:'Press Ctrl + D to bookmark, or use the browser bookmark star.',other:'Use your browser menu to bookmark the website or add it to your home screen.',installed:'You are using the website as an app. You can also copy its link.',install:'Install app',copy:'Copy link',copied:'Link copied.',manual:'Select and copy the link.',close:'Close',accepted:'Installation request accepted.',dismissed:'Installation not confirmed. You can save the website from the browser menu.',link:'Website link'}
};
function platform(n){
 const ua=n.userAgent||'',p=n.userAgentData?.platform||n.platform||'';
 if(/iPhone|iPad|iPod/i.test(ua)||/iPhone|iPad|iPod/i.test(p)||(/Mac/i.test(p)&&(n.maxTouchPoints||0)>1))return 'ios';
 if(/Android/i.test(ua+' '+p))return 'android';
 if(/Mac/i.test(ua+' '+p))return 'mac';
 if(/Windows|Win32|Linux|X11|CrOS/i.test(ua+' '+p))return 'desktop';
 return 'other';
}
let pending=null,installed=false;
window.addEventListener('beforeinstallprompt',event=>{event.preventDefault();pending=event;render()});
window.addEventListener('appinstalled',()=>{installed=true;pending=null;setStatus('accepted');render()});
const root=document.createElement('div');root.setAttribute('data-save-website-ui','');
root.innerHTML='<button type="button" class="save-heart" data-umami-event="save-website-open" aria-haspopup="dialog"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20.8 8.5c0 4.1-5.8 8.4-8.8 11-3-2.6-8.8-6.9-8.8-11a4.8 4.8 0 0 1 8.8-2.6 4.8 4.8 0 0 1 8.8 2.6Z"/></svg></button><dialog class="save-dialog" aria-labelledby="save-title"><div class="save-inner"><button type="button" class="save-close"></button><h2 id="save-title"></h2><p class="save-intro"></p><p class="save-guide"></p><button type="button" class="save-install" data-umami-event="save-website-install" hidden></button><button type="button" class="save-copy" data-umami-event="save-website-copy"></button><input class="save-link" type="url" readonly hidden><p class="save-status" role="status" aria-live="polite"></p></div></dialog>';
document.body.append(root);
const q=s=>root.querySelector(s),heart=q('.save-heart'),dialog=q('.save-dialog'),close=q('.save-close'),install=q('.save-install'),copy=q('.save-copy'),link=q('.save-link'),status=q('.save-status');
const url=new URL('./',document.baseURI).href;
link.value=url;
let statusKey='';
const language=()=>document.documentElement.lang==='en'?'en':'es';
function standalone(){return installed||navigator.standalone===true||window.matchMedia('(display-mode: standalone)').matches}
function setStatus(key){statusKey=key;status.textContent=key?text[language()][key]:''}
function render(){
 const t=text[language()];
 heart.title=t.button;heart.setAttribute('aria-label',t.button);
 heart.setAttribute('aria-expanded',String(dialog.open));
 q('#save-title').textContent=t.title;q('.save-intro').textContent=t.intro;
 q('.save-guide').textContent=t[standalone()?'installed':platform(navigator)];
 close.textContent=t.close;install.textContent=t.install;copy.textContent=t.copy;
 link.setAttribute('aria-label',t.link);
 install.hidden=!pending||standalone();
 setStatus(statusKey);
}
function closeDialog(){if(typeof dialog.close==='function')dialog.close();else{dialog.removeAttribute('open');afterClose()}}
function afterClose(){link.hidden=true;setStatus('');render();heart.focus()}
heart.addEventListener('click',()=>{if(dialog.open)return;setStatus('');render();if(typeof dialog.showModal==='function')dialog.showModal();else dialog.setAttribute('open','');render();close.focus()});
close.addEventListener('click',closeDialog);
dialog.addEventListener('click',event=>{if(event.target===dialog)closeDialog()});
dialog.addEventListener('close',afterClose);
install.addEventListener('click',async()=>{
 if(!pending)return;
 const event=pending;pending=null;install.focus();
 try{
  await event.prompt();const choice=await event.userChoice;
  setStatus(choice?.outcome==='accepted'?'accepted':'dismissed');
 }catch(_){setStatus('dismissed')}
 copy.focus();render();
});
copy.addEventListener('click',async()=>{
 try{await navigator.clipboard.writeText(url);link.hidden=true;setStatus('copied')}
 catch(_){link.hidden=false;link.focus();link.select();setStatus('manual')}
});
let renderedLanguage=language();
new MutationObserver(()=>{const next=language();if(next===renderedLanguage)return;renderedLanguage=next;render()}).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
window.matchMedia('(display-mode: standalone)').addEventListener?.('change',render);
render();
})();
