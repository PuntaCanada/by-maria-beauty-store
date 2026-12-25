const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const html=fs.readFileSync('index.html','utf8');
const i18n=fs.readFileSync('i18n.js','utf8');
test('Both language buttons show real vector flags',()=>{
 assert.match(html,/data-lang="es"/);
 assert.match(html,/data-lang="en"/);
 assert.equal((html.match(/class="lang-flag"/g)||[]).length,2);
 assert.ok(html.includes('src="/i18n.js?v='+JSON.parse(fs.readFileSync('app-version.json','utf8')).release+'"'));
 assert.match(html,/data-whatsapp/);
 assert.match(html,/cloud\.umami\.is\/script\.js/);
 new vm.Script(i18n);
});
test('Automatic browser locale, manual preference and WhatsApp language',()=>{
 function check(locale,stored,expected){
  const button=lang=>({lang,events:{},getAttribute(){return lang},setAttribute(k,v){this[k]=v},classList:{toggle(){}},addEventListener(ev,fn){this.events[ev]=fn}});
  const buttons=[button('es'),button('en')];
  const words=['Servicios de maquillaje','¿Lista para brillar?'].map(nodeValue=>({nodeValue,parentElement:{tagName:'H2',closest(){return null}}}));
  const links=[{attrs:{},hasAttribute(){return false},setAttribute(k,v){this.attrs[k]=v},href:''}];
  const title={textContent:''};
  const doc={
   readyState:'complete',body:{},documentElement:{lang:'es'},
   querySelector(q){return q==='title'?title:null},
   querySelectorAll(q){return q==='[data-lang]'?buttons:q==='[data-whatsapp]'?links:[]},
   createTreeWalker(){let at=-1;return {currentNode:null,nextNode(){this.currentNode=words[++at];return !!this.currentNode}}}
  };
  const storage={stored,getItem(){return this.stored},setItem(k,v){this.stored=v}};
  class MutationObserver {observe(){}}
  const ctx={document:doc,navigator:{languages:locale?[locale]:[],language:locale||''},localStorage:storage,MutationObserver,NodeFilter:{SHOW_TEXT:4},queueMicrotask:fn=>fn(),encodeURIComponent};
  vm.runInNewContext(i18n,ctx);
  assert.equal(doc.documentElement.lang,expected);
  assert.equal(words[0].nodeValue,expected==='en'?'Makeup services':'Servicios de maquillaje');
  assert.ok(links[0].href.includes(expected==='en'?'Hello%20Mar%C3%ADa':'Hola%2C%20Mar%C3%ADa'));
  buttons[1].events.click();
  assert.equal(storage.stored,'en');
  assert.equal(words[1].nodeValue,'Ready to shine?');
  buttons[0].events.click();
  assert.equal(storage.stored,'es');
  assert.equal(words[1].nodeValue,'¿Lista para brillar?');
 }
 check('es-DO',null,'es');
 check('en-US',null,'en');
 check('de-DE',null,'en');
 check('pt-BR',null,'es');
 check('es-DO','en','en');
 check('en-US','es','es');
});

test('Back-to-top: both pages, exact threshold, language, focus, reduced motion and WhatsApp clearance',()=>{
 const source=fs.readFileSync('back-to-top.js','utf8');
 const css=fs.readFileSync('back-to-top.css','utf8');
 for(const path of ['index.html','trenzas.html']){
  const page=fs.readFileSync(path,'utf8');
  assert.match(page,/src="\/back-to-top\.js"/);
  assert.match(page,/href="\/back-to-top\.css"/);
  assert.match(page,/\.floating-whatsapp\{[^}]*width:56px/);
 }
 assert.match(css,/bottom:calc\(86px \+ env/);
 assert.match(css,/\.back-to-top\[hidden\]\{display:none\}/);
 const events={},attrs={},calls=[];let observer,button,focused=false,reduced=true;
 const heading={hasAttribute:()=>false,setAttribute(k,v){assert.equal(k,'tabindex');assert.equal(v,'-1')},focus(o){assert.equal(o.preventScroll,true);focused=true}};
 const doc={documentElement:{lang:'es'},body:{append(b){button=b}},createElement(){return {setAttribute(k,v){attrs[k]=v},addEventListener(k,v){events[k]=v}}},querySelector(){return heading}};
 const win={scrollY:0,addEventListener(k,v){events[k]=v},matchMedia(){return {matches:reduced}},scrollTo(o){calls.push(o);this.scrollY=o.top;events.scroll()}};
 vm.runInNewContext(source,{document:doc,window:win,MutationObserver:class{constructor(fn){observer=fn}observe(){}}});
 assert.equal(button.hidden,true);assert.equal(attrs['aria-label'],'Volver arriba');
 win.scrollY=399;events.scroll();assert.equal(button.hidden,true);
 win.scrollY=400;events.scroll();assert.equal(button.hidden,false);
 doc.documentElement.lang='en';observer();assert.equal(attrs['aria-label'],'Back to top');
 events.click();assert.equal(calls[0].behavior,'instant');assert.equal(button.hidden,true);assert.equal(focused,true);
 reduced=false;win.scrollY=500;events.pageshow();assert.equal(button.hidden,false);events.click();assert.equal(calls[1].behavior,'smooth');
});
