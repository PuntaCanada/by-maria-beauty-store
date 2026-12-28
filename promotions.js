/* Approved public campaign data only. No acquisition costs, margin or private access. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.ShopPromotions=api})(typeof window==='object'?window:globalThis,function(){
'use strict';
const money=n=>Number.isSafeInteger(n)&&n>0;
const minor=n=>Number.isFinite(n)&&Math.abs(n*100-Math.round(n*100))<1e-6?Math.round(n*100):NaN;
const discounted=(price,bps)=>Number((BigInt(price)*BigInt(10000-bps)+9999n)/10000n);
const eligible=p=>p.hidden!==true&&['available','ordered'].includes(p.status)&&money(minor(p.price));
const groupKey=p=>p.model||p.id;
const validTime=s=>typeof s==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.000Z$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString()===s;
const only=(o,keys)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).sort().join(',')===keys.slice().sort().join(',');
async function digest(catalog,cryptoApi=globalThis.crypto){
 const bytes=await cryptoApi.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(catalog)));
 return Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');
}
async function approve(config,catalog,cryptoApi){
 if(!config||config.enabled!==true)return [];
 if(!only(config,['schemaVersion','enabled','catalogSha256','campaigns'])||config.schemaVersion!==1||!Array.isArray(config.campaigns)||config.campaigns.length>52||!/^[a-f0-9]{64}$/.test(config.catalogSha256)||config.catalogSha256!==await digest(catalog,cryptoApi))return [];
 const campaigns=config.campaigns.slice();const ids=new Set();
 const byId=new Map(catalog.map(p=>[p.id,p]));
 for(const c of campaigns){
  if(!only(c,['id','start','end','discountBps','unitIds','offerMinor'])||typeof c.id!=='string'||!/^[a-zA-Z0-9_-]{1,60}$/.test(c.id)||ids.has(c.id)||!validTime(c.start)||!validTime(c.end)||c.end<=c.start||!Number.isInteger(c.discountBps)||c.discountBps<1||c.discountBps>=10000||!Array.isArray(c.unitIds)||!c.unitIds.length||new Set(c.unitIds).size!==c.unitIds.length)return [];
  if(!only(c.offerMinor,c.unitIds))return [];
  ids.add(c.id);const approved=new Set(c.unitIds);
  for(const key of approved){const p=byId.get(key);if(!p||!eligible(p)||discounted(minor(p.price),c.discountBps)>=minor(p.price)||c.offerMinor[key]!==discounted(minor(p.price),c.discountBps))return [];
   if(catalog.some(q=>groupKey(q)===groupKey(p)&&eligible(q)&&!approved.has(q.id)))return [];
  }
 }
 campaigns.sort((a,b)=>a.start.localeCompare(b.start));if(campaigns.some((c,i)=>i>0&&campaigns[i-1].end>c.start))return [];
 return campaigns;
}
function active(campaigns,now=Date.now()){return campaigns.find(c=>Date.parse(c.start)<=now&&now<Date.parse(c.end))||null}
function apply(catalog,campaign){
 if(!campaign)return catalog;
 const ids=new Set(campaign.unitIds);
 return catalog.map(p=>ids.has(p.id)&&eligible(p)?{...p,normalPrice:p.price,price:discounted(minor(p.price),campaign.discountBps)/100,promotionId:campaign.id,promotionEnd:campaign.end,discountBps:campaign.discountBps}:p);
}
return {eligible,groupKey,minor,discounted,digest,approve,active,apply,validTime};
});
