/* KAAPAV V17 production storefront adapter; no order, payment or shipping writes here. */
(()=>{
'use strict';
const allowedHost=['www.kaapav.com','kaapav.com','kaapav-store-8io.pages.dev'].includes(location.hostname);
const initialParams=new URLSearchParams(location.search);
const qa=initialParams.get('kpv_qa')==='1';
const trackEnabled=allowedHost&&!qa;
window.kaapavV17CommerceHost=allowedHost;
window.kaapavV17LastRoute=null;
window.kaapavReleaseRoute=(name,id)=>{window.kaapavV17LastRoute={name,id};window.dispatchEvent(new CustomEvent('kaapav:v17-route',{detail:{name,id}}))};
let ready=false, pending=[], lastRoute='', lastProduct='', pixelId='1788777195431410';
const safeGet=(key,store=localStorage)=>{try{return store.getItem(key)||''}catch{return ''}};
const safeSet=(key,value,store=localStorage)=>{try{store.setItem(key,value)}catch{}};
const sessionId=safeGet('kpv_sid',sessionStorage)||'kpv_'+Date.now()+'_'+Math.random().toString(36).slice(2,10);
safeSet('kpv_sid',sessionId,sessionStorage);
const cookies=name=>{try{return document.cookie.split('; ').find(x=>x.startsWith(name+'='))?.slice(name.length+1)||''}catch{return ''}};
function post(path,data){fetch('https://wa.kaapav.com'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data),keepalive:true}).catch(()=>{});}
function send(type,p,qty=1,extra={}){
 if(!trackEnabled)return;
 if(!ready){pending.push([type,p,qty,extra]);return;}
 const id=sessionId+'_'+type+'_'+Date.now()+'_'+Math.random().toString(36).slice(2,9);
 const attrib=window.kaapavAttribution||{};
 const utm={source:attrib.utm_source||'',medium:attrib.utm_medium||'',campaign:attrib.utm_campaign||'',creative:attrib.creative||'',adset:attrib.adset||'',ad:attrib.ad||'',content:attrib.utm_content||'',fbclid:attrib.fbclid||''};
 const phone=safeGet('customerPhone'),customerId=safeGet('customer_id');
 const price=p?Number(p.price)||0:0;
 const product=p?{content_ids:[String(p.sku)],content_type:'product',content_name:p.name,content_category:p.category,value:price*qty,currency:'INR',num_items:qty,product_id:String(p.sku),product_name:p.name,product_price:price,product_category:p.category}:{};
 const meta={...product,...extra};
 try{if(typeof fbq==='function')fbq(['PageView','ViewContent','AddToCart','AddToWishlist','Search','Contact'].includes(type)?'track':'trackCustom',type,meta,{eventID:id})}catch{}
 try{window.dataLayer=window.dataLayer||[];window.dataLayer.push({event:type,event_id:id,...meta})}catch{}
 post('/api/pixel-events',{event:type,path:location.pathname,url:location.href,utm,device:/Mobi|Android/i.test(navigator.userAgent)?'mobile':'desktop',session_id:sessionId,customer_id:customerId,customer_phone:phone,referrer:document.referrer,timestamp:new Date().toISOString(),pixel_id:pixelId,_fbp:cookies('_fbp'),_fbc:cookies('_fbc')||(utm.fbclid?'fb.1.'+Date.now()+'.'+utm.fbclid:''),fbclid:utm.fbclid,source_site:'kaapav',event_source_url:location.href,event_id:id,...(p?{sku:String(p.sku),product_id:String(p.sku),product:p.name,product_name:p.name,price,category:p.category,image:p.photos?.[0]||p.source,quantity:qty,value:price*qty,currency:'INR',content_ids:[String(p.sku)]}:{}),...extra});
 if(p&&phone&&customerId&&['ViewContent','AddToWishlist','AddToCart'].includes(type)){post('/api/catalogue/events',{customer_id:customerId,phone,source:'website',event:type,sku:String(p.sku),product_name:p.name,category:p.category,price,cart_total:type==='AddToCart'?price*qty:0,checkout_items:'[]',quantity:qty,page_url:location.pathname});}
}
window.kaapavReleaseTrack=send;
function route(detail){
 if(!detail)return;
 const key=detail.name+':'+(detail.id||'');
 if(key!==lastRoute){lastRoute=key;lastProduct='';if(detail.name!=='checkout'&&detail.name!=='account'){send('PageView');if(['shop','category'].includes(detail.name))send('ShopBrowse',null,1,{category:detail.id||'All'})}}
 if(detail.name==='product'&&detail.id!==lastProduct){
   let p=null;try{p=products.get(detail.id)}catch{}
   if(p&&v9LiveStatus){lastProduct=detail.id;send('ViewContent',p,1)}
 }
}
window.addEventListener('kaapav:v17-route',e=>route(e.detail));
window.addEventListener('kaapav:v10-feed',()=>route(window.kaapavV17LastRoute));
function copyScript(node,container){
 const s=document.createElement('script');for(const a of node.attributes)s.setAttribute(a.name,a.value);s.textContent=node.textContent;container.appendChild(s);
}
// Preserve the current admin-managed tracking configuration. Skip old Odoo selectors and decorative overlays
// on the V17 UI only; native checkout/account/admin still load their original code.
function applyConfig(data){
 let hasGtm=false,hasPixel=false;
 for(const area of ['custom_head_code','custom_body_code']){
   const doc=new DOMParser().parseFromString(data[area]||'','text/html');
   for(const s of doc.querySelectorAll('script')){
     const body=s.textContent||'',src=s.getAttribute('src')||'';
     if(body.includes('getProductData')&&body.includes('/api/pixel-events'))continue;
     if(body.includes('HAS_WORKER_ADS_BRIDGE')||body.includes('window.kaapavWebsiteTrack'))continue;
     if(s.type==='application/ld+json')continue; // V17 builds per-route product/organization metadata.
     if(body.includes('googletagmanager.com/gtm.js')||src.includes('googletagmanager.com/gtm.js')){if(hasGtm)continue;hasGtm=true;}
     if(body.includes("fbq('init'")||body.includes('fbq("init"')){const m=body.match(/fbq\(['"]init['"],\s*['"](\d+)['"]/);if(m)pixelId=m[1];if(hasPixel)continue;hasPixel=true;}
     copyScript(s,area==='custom_head_code'?document.head:document.body);
   }
   if(area==='custom_head_code')for(const m of doc.querySelectorAll('meta[name]'))if(/^(google-site-verification|facebook-domain-verification|msvalidate\.01)$/i.test(m.name)&&!document.querySelector('meta[name="'+m.name+'"]'))document.head.appendChild(m.cloneNode(true));
 }
 if(!hasGtm){const s=document.createElement('script');s.async=true;s.src='https://www.googletagmanager.com/gtm.js?id=GTM-KQWNT6FF';window.dataLayer=window.dataLayer||[];window.dataLayer.push({'gtm.start':Date.now(),event:'gtm.js'});document.head.append(s)}
 if(!hasPixel&&typeof window.fbq!=='function'){
  const f=function(){f.callMethod?f.callMethod.apply(f,arguments):f.queue.push(arguments)};f.queue=[];f.push=f;f.loaded=true;f.version='2.0';window.fbq=window._fbq=f;
  const s=document.createElement('script');s.async=true;s.src='https://connect.facebook.net/en_US/fbevents.js';document.head.append(s);f('init',pixelId);
 }
}
async function setup(){
 if(!trackEnabled){ready=true;pending=[];return;}
 // Keep the original GA consent defaults; only marketing/optional consent event changes them.
 window.dataLayer=window.dataLayer||[];
 window.gtag=window.gtag||function(){window.dataLayer.push(arguments)};
 window.gtag('consent','default',{ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied',analytics_storage:'denied'});
 window.gtag('js',new Date());window.gtag('config','G-RVXC5SZ79R',{send_page_view:false});
 const ga=document.createElement('script');ga.async=true;ga.src='https://www.googletagmanager.com/gtag/js?id=G-RVXC5SZ79R';document.head.append(ga);
 document.addEventListener('optionalCookiesAccepted',()=>window.gtag('consent','update',{ad_storage:'granted',ad_user_data:'granted',ad_personalization:'granted',analytics_storage:'granted'}),{once:true});
 let data={};
 try{
  const cached=JSON.parse(safeGet('kpv_v17_seo_config',sessionStorage)||'null');
  if(cached&&Date.now()-cached.ts<600000)data=cached.data;
  else {const r=await fetch('https://wa.kaapav.com/api/seo-scripts',{signal:AbortSignal.timeout(4500),credentials:'omit'});if(r.ok){const j=await r.json();if(j.success){data=j;safeSet('kpv_v17_seo_config',JSON.stringify({ts:Date.now(),data}),sessionStorage)}}}
 }catch{}
 try{applyConfig(data)}catch{}
 ready=true;const queued=pending;pending=[];queued.forEach(args=>send(...args));
}
document.addEventListener('DOMContentLoaded',setup,{once:true});
})();
