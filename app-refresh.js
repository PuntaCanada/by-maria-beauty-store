(()=>{
'use strict';
const local=document.currentScript?.dataset.release;
const standalone=()=>navigator.standalone===true||window.matchMedia('(display-mode: standalone)').matches;
if(!local||!standalone())return;
let busy=false,last=-Infinity,hiddenAt=null,refreshOnResume=false;
const valid=v=>typeof v==='string'&&/^[a-zA-Z0-9._-]{1,64}$/.test(v);
function editing(){
 if(document.querySelector('dialog[open]'))return true;
 if(document.activeElement?.matches('input,textarea,select,[contenteditable="true"]'))return true;
 return [...document.querySelectorAll('form input,form textarea,form select')].some(e=>{
  if(e.type==='checkbox'||e.type==='radio')return e.checked!==e.defaultChecked;
  if(e.tagName==='SELECT')return [...e.options].some(o=>o.selected!==o.defaultSelected)&&e.selectedIndex!==([...e.options].findIndex(o=>o.defaultSelected)<0?0:[...e.options].findIndex(o=>o.defaultSelected));
  return e.value!==e.defaultValue;
 });
}
async function check(){
 if(!standalone()||document.visibilityState==='hidden'||busy||navigator.onLine===false||Date.now()-last<20000)return;
 if(editing())return;
 busy=true;last=Date.now();
 try{
  const controller=new AbortController();
  const timeout=setTimeout(()=>controller.abort(),8000);
  let remote;
  try{
   const response=await fetch('/app-version.json?t='+Date.now(),{cache:'no-store',credentials:'same-origin',signal:controller.signal});
   if(!response.ok)return;
   remote=(await response.json()).release;
  }finally{clearTimeout(timeout)}
  if(!valid(remote)||document.visibilityState==='hidden'||editing())return;
  const url=new URL(location.href);
  const mismatch=remote!==local;
  if(mismatch&&url.searchParams.get('_apprev')!==remote){
   url.searchParams.set('_apprev',remote);
  }else if(!mismatch&&refreshOnResume){
   url.searchParams.set('_apprev',remote+'-'+Date.now());
  }else return;
  refreshOnResume=false;
  location.replace(url.href);
 }catch(_){/* Offline or transient network failures must not break the current page. */}
 finally{busy=false}
}
document.addEventListener('visibilitychange',()=>{
 if(document.visibilityState==='hidden'){hiddenAt=Date.now();return}
 if(hiddenAt!==null&&Date.now()-hiddenAt>=300000)refreshOnResume=true;
 hiddenAt=null;void check();
});
window.addEventListener('pageshow',()=>void check());
window.addEventListener('focus',()=>void check());
window.addEventListener('online',()=>void check());
void check();
})();
