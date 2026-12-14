(function(){
'use strict';
const dialog=document.getElementById('cert-lightbox');
if(!dialog||typeof dialog.showModal!=='function')return;
const full=document.getElementById('cert-large'), caption=document.getElementById('cert-caption');
const close=dialog.querySelector('.cert-close');
let opener;
document.querySelectorAll('[data-cert-zoom]').forEach(link=>{
 link.addEventListener('click',event=>{
  if(event.button!==0||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
  event.preventDefault();
  const img=link.querySelector('img');
  opener=link;
  full.src=link.href;
  full.alt=img.alt;
  caption.textContent=img.alt;
  dialog.showModal();
  close.focus();
 });
});
close.addEventListener('click',()=>dialog.close());
dialog.addEventListener('click',event=>{if(event.target===dialog)dialog.close()});
dialog.addEventListener('close',()=>{full.removeAttribute('src');full.alt='';caption.textContent='';if(opener)opener.focus()});
})();
