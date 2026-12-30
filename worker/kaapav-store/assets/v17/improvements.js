/* KAAPAV V17.1 — transparent first-purchase confidence. No payment or shipping writes. */
(()=>{
'use strict';
const policyEstimate=Object.freeze({metro:'2–4 business days',regional:'4–6 business days'});
const metroNames=/\b(bengaluru|bangalore|mumbai|bombay|delhi|new delhi|hyderabad|chennai|kolkata|calcutta)\b/i;
let sequence=0, last=null, controller;
const infoFor=(data,pin)=>{
 const first=Array.isArray(data)?data[0]:null;
 if(first?.Status!=='Success'||!Array.isArray(first.PostOffice)||!first.PostOffice.length)return null;
 const offices=first.PostOffice;
 const eligible=offices.filter(o=>String(o.Pincode||pin)===pin);
 if(!eligible.length)return null;
 const o=eligible[0],district=String(o.District||'').trim(),state=String(o.State||'').trim();
 if(!district||!state)return null;
 return {pin,district,state,estimate:metroNames.test(district)||metroNames.test(String(o.Block||''))?policyEstimate.metro:policyEstimate.regional};
};
function showResult(form,r){
 const msg=form.querySelector('[data-v171-result]');
 if(!msg)return;
 if(r){msg.textContent=r.district+', '+r.state+' · Typical delivery '+r.estimate+'. Based on our shipping policy, not a live courier promise.';msg.dataset.state='ok'}
 else {msg.textContent='Enter a valid 6-digit Indian PIN code. Delivery times vary by location.';msg.dataset.state='error'}
}
document.addEventListener('submit',async e=>{
 const form=e.target.closest('form[data-v171-delivery]');if(!form)return;
 e.preventDefault();
 const input=form.querySelector('input'),pin=input.value.trim(),btn=form.querySelector('button'),msg=form.querySelector('[data-v171-result]');
 if(!/^[1-9]\d{5}$/.test(pin)){input.setAttribute('aria-invalid','true');showResult(form,null);input.focus();return}
 input.removeAttribute('aria-invalid');
 if(last?.pin===pin){showResult(form,last);return}
 const ticket=++sequence;controller?.abort();controller=new AbortController();
 let timer=setTimeout(()=>controller.abort(),6500);
 btn.disabled=true;btn.textContent='Checking…';msg.dataset.state='';msg.textContent='Checking the postal area…';
 try{
  // Existing native checkout uses this postal lookup for city/state autofill.
  const response=await fetch('https://api.postalpincode.in/pincode/'+encodeURIComponent(pin),{signal:controller.signal,credentials:'omit',cache:'no-store'});
  if(!response.ok)throw Error('lookup unavailable');
  const data=await response.json(),result=infoFor(data,pin);
  if(ticket!==sequence||!form.isConnected||input.value.trim()!==pin)return;
  if(result){last=result;showResult(form,result)}
  else if(Array.isArray(data)&&data[0]?.Status==='Error'){input.setAttribute('aria-invalid','true');showResult(form,null)}
  else throw Error('lookup unavailable');
 }catch{
  if(ticket===sequence&&form.isConnected&&input.value.trim()===pin){msg.dataset.state='';msg.textContent='Postal lookup unavailable. Our policy estimates 2–4 business days for metros and 4–6 for other locations. Ask our team to confirm.'}
 }finally{
  clearTimeout(timer);
  if(form.isConnected){btn.disabled=false;btn.textContent='Check'}
 }
});
document.addEventListener('input',e=>{if(e.target.matches('[data-v171-pin]')){e.target.removeAttribute('aria-invalid');const form=e.target.closest('form');if(form){const msg=form.querySelector('[data-v171-result]');msg.textContent='';msg.dataset.state=''}}});
function canonical(h){
 const m=h.match(/^#\/(product|category)\/([A-Za-z0-9_-]{1,64})$/);
 if(m)return m[1]==='product'?'/product/?sku='+encodeURIComponent(m[2]):'/category/'+m[2]+'/';
 const pages={'#/shop':'/shop/','#/about':'/about-us/','#/contact':'/contact-us/','#/faq':'/faq/','#/shipping-policy':'/shipping-policy/','#/return-policy':'/return-policy/','#/privacy-policy':'/privacy-policy/','#/terms-of-service':'/terms-of-service/'};
 return pages[h]||null;
}
function publishLinks(root=document){if(root.nodeType!==1&&root.nodeType!==9)return;const links=[...(root.matches?.('a[href]')?[root]:[]),...root.querySelectorAll('a[href^="#/"]')];for(const a of links){if(a.hasAttribute('data-v10-live'))continue;const path=canonical(a.getAttribute('href')||'');if(path)a.setAttribute('href',path)}}
function improve(){publishLinks();const form=document.querySelector('form[data-v171-delivery]');if(form&&!form.dataset.v171Initialized){form.dataset.v171Initialized='true';const input=form.querySelector('input');if(last&&!input.value){input.value=last.pin;showResult(form,last)}}}
let queued=false;
new MutationObserver(records=>{if(records.some(r=>r.addedNodes.length)&&!queued){queued=true;queueMicrotask(()=>{queued=false;improve()})}}).observe(document.body,{childList:true,subtree:true});
window.addEventListener('kaapav:v17-route',()=>queueMicrotask(improve));
improve();
// Lower power is a user/device preference, not forced on every mobile visitor.
const conn=navigator.connection;const lite=!!(conn?.saveData||/^(slow-2g|2g)$/.test(conn?.effectiveType||''));
if(lite)document.documentElement.classList.add('v171-lite');
})();
