/* KAAPAV V17 production UI compatibility: metadata, wishlist account sync and existing PWA registration. */
(()=>{
'use strict';
const $=id=>document.getElementById(id);
function metadata(detail){
 if(!detail)return;
 let p=detail.name==='product'?products.get(detail.id):null;
 const categories={earrings:'Earrings',necklaces:'Necklaces',bracelets:'Bracelets',rings:'Rings',pendants:'Pendants',sets:'Jewellery sets',bestsellers:'Bestsellers','new-arrivals':'New arrivals'};
 const category=detail.name==='category'?categories[detail.id]:detail.name==='shop'?'All fashion jewellery':null;
 const pageTitle=detail.name==='home'?'KAAPAV Fashion Jewellery | Affordable Everyday Elegance':p?p.name+' | KAAPAV':category?category+' | KAAPAV Fashion Jewellery':document.title;
 const desc=p?(p.description||p.name+' · KAAPAV fashion jewellery.').replace(/\s+/g,' ').slice(0,250):category?'Shop '+category.toLowerCase()+' at KAAPAV. Explore fashion jewellery with actual product photos, live availability, secure checkout and free shipping on orders ₹498+.':'Discover KAAPAV fashion jewellery, thoughtfully styled for everyday elegance. Explore curated looks and shop online.';
 document.title=pageTitle;
 if($('v17-description'))$('v17-description').content=desc;
 if($('v17-og-title'))$('v17-og-title').content=pageTitle;
 if($('v17-og-description'))$('v17-og-description').content=desc;
 if($('v17-og-image'))$('v17-og-image').content=p?.photos?.[0]||'https://www.kaapav.com/assets/logo.png';
 let schema=$('v17-jsonld');if(!schema){schema=document.createElement('script');schema.type='application/ld+json';schema.id='v17-jsonld';document.head.appendChild(schema)}
 schema.textContent=JSON.stringify(p?{'@context':'https://schema.org','@type':'Product',name:p.name,sku:p.sku,image:p.photos,description:desc,brand:{'@type':'Brand',name:'KAAPAV'},...(v9LiveStatus?{offers:{'@type':'Offer',priceCurrency:'INR',price:p.price,availability:p.stock>0?'https://schema.org/InStock':'https://schema.org/OutOfStock',url:'https://www.kaapav.com/product/?sku='+encodeURIComponent(p.sku)}}:{})}:{'@context':'https://schema.org','@type':'Organization',name:'KAAPAV Fashion Jewellery',url:'https://www.kaapav.com/',logo:'https://www.kaapav.com/assets/logo.png'});
}
window.addEventListener('kaapav:v17-route',e=>metadata(e.detail));
window.addEventListener('kaapav:v10-feed',()=>metadata(window.kaapavV17LastRoute));
metadata(window.kaapavV17LastRoute);
function token(){
 try{
  const primary=localStorage.getItem('kaapav_customer_token');if(primary)return primary;
  const legacy=localStorage.getItem('kp_customer_token'),expires=Date.parse(localStorage.getItem('kp_customer_token_expires')||'');
  return legacy&&expires>Date.now()?legacy:'';
 }catch{return ''}
}
let editSeq=0,wishQueue=Promise.resolve(),syncedToken='';
function wishRequest(t,method,sku){return fetch('https://wa.kaapav.com/api/customer/wishlist'+(method==='DELETE'?'/'+encodeURIComponent(sku):''),{method,headers:{Authorization:'Bearer '+t,'Content-Type':'application/json'},...(method==='POST'?{body:JSON.stringify({sku})}:{}),signal:AbortSignal.timeout(6500)});}
window.kaapavReleaseWish=(sku,adding)=>{
 if(!window.kaapavV17CommerceHost)return;
 const t=token();if(!t)return;
 editSeq++;
 wishQueue=wishQueue.catch(()=>{}).then(async()=>{try{const r=await wishRequest(t,adding?'POST':'DELETE',sku);if(!r.ok)throw Error('Wishlist synchronization unavailable');}catch{toast('Saved on this device. Account wishlist could not sync.')}});
};
async function syncWish(force=false){
 if(!window.kaapavV17CommerceHost)return;
 const t=token();if(!t||(!force&&t===syncedToken))return;
 const seq=editSeq;syncedToken=t;
 try{
  await wishQueue;const r=await wishRequest(t,'GET');if(!r.ok)throw Error('Wishlist unavailable');const data=await r.json();if(!data.success||!Array.isArray(data.wishlist)||seq!==editSeq||token()!==t)return;
  const ids=data.wishlist.map(x=>String(x.sku||'')).filter(Boolean);
  // Preserve locally saved guest items. Explicit user changes are sent to the existing wishlist API.
  state.wishlist=[...new Set([...state.wishlist,...ids.filter(x=>products.has(x))])];updateCounts();
  if(window.kaapavV17LastRoute?.name==='wishlist')window.dispatchEvent(new HashChangeEvent('hashchange'));
 }catch{syncedToken=''}
}
window.addEventListener('kaapav:v10-feed',()=>syncWish());
window.addEventListener('pageshow',()=>syncWish(true));
window.addEventListener('storage',e=>{if(['kaapav_customer_token','kp_customer_token'].includes(e.key))syncWish(true)});
if(window.kaapavV17CommerceHost&&'serviceWorker'in navigator){window.addEventListener('load',()=>navigator.serviceWorker.register('/sw.js',{scope:'/'}).catch(()=>{}),{once:true});}
})();
