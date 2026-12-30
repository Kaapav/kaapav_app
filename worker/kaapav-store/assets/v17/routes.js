/* Canonical entry compatibility for V17. Route fragments remain internal navigation state.
 * Every supported old URL can be opened directly with the same SKU/category.
 */
(() => {
 const aliases={'all-jewellery-earrings-21':'earrings','all-jewellery-necklace-19':'necklaces','all-jewellery-bracelets-13':'bracelets','all-jewellery-rings-20':'rings','all-jewellery-pendant-22':'pendants','all-jewellery-pendants-18':'pendants','all-jewellery-sets-23':'sets','all-jewellery-earring-pendant-sets-23':'sets','all-jewellery-12':'bestsellers'};
 const cats=new Set(['earrings','necklaces','bracelets','rings','pendants','sets','bestsellers','new-arrivals']);
 const support={'about':'about','about-us':'about','aboutus':'about','contact':'contact','contact-us':'contact','contactus':'contact','faq':'faq','help':'faq','shipping':'shipping-policy','delivery':'shipping-policy','shipping-policy':'shipping-policy','return-policy':'return-policy','returns':'return-policy','privacy':'privacy-policy','privacy-policy':'privacy-policy','terms':'terms-of-service','terms-of-service':'terms-of-service'};
 const path=location.pathname.replace(/\/index\.html$/i,'').replace(/\.html$/i,'').replace(/^\/|\/$/g,'');
 const p=path.split('/'), query=new URLSearchParams(location.search), safe=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,64}$/.test(x);
 const attribKeys=/^(utm_[a-z_]+|fbclid|gclid|gbraid|wbraid|creative|adset|ad|msclkid)$/i;
 let attribution={};try{attribution=JSON.parse(sessionStorage.getItem('kpv_v17_attribution')||'{}')||{}}catch{}
 for(const [key,value] of query)if(attribKeys.test(key)&&value.length<=600)attribution[key]=value;
 try{sessionStorage.setItem('kpv_v17_attribution',JSON.stringify(attribution))}catch{}
 window.kaapavAttribution=attribution;
 window.kaapavWithAttribution=(target)=>{const u=new URL(target,location.origin);for(const [key,value] of Object.entries(attribution))if(!u.searchParams.has(key))u.searchParams.set(key,value);return u.pathname+u.search+u.hash;};
 let hash='#main';
 if(path==='shop')hash='#/shop';
 else if(path==='cart'||path==='wishlist')hash='#/'+path;
 else if(cats.has(path))hash='#/category/'+path;
 else if(p[0]==='category'&&cats.has(p[1]))hash='#/category/'+p[1];
 else if(p[0]==='shop'&&p[1]==='category'){let c=aliases[p[2]]||p[2];hash=cats.has(c)?'#/category/'+c:'#/shop'}
 else if(p[0]==='product'||p[0]==='shop'&&p.length>1){let sku=query.get('sku')||p.at(-1);hash=safe(sku)&&sku!=='product'?'#/product/'+encodeURIComponent(sku):'#/shop'}
 else if(support[path])hash='#/'+support[path];
 if(!location.hash)history.replaceState(history.state,'',location.pathname+location.search+hash);
 const supportPaths={about:'/about-us/',contact:'/contact-us/',faq:'/faq/','shipping-policy':'/shipping-policy/','return-policy':'/return-policy/','privacy-policy':'/privacy-policy/','terms-of-service':'/terms-of-service/'};
 window.kaapavSetCanonicalRoute=(name,id,h)=>{
  if(['checkout','account','order-review'].includes(name))return;
  let url=name==='home'?'/':name==='shop'?'/shop/':name==='cart'?'/cart/':name==='wishlist'?'/wishlist/':name==='category'&&cats.has(id)?'/category/'+id+'/':name==='product'&&safe(id)?'/product/?sku='+encodeURIComponent(id):supportPaths[name];
  if(!url)return;
  const canonical=document.getElementById('v17-canonical');
  if(canonical)canonical.href='https://www.kaapav.com'+url;
  const robots=document.getElementById('v17-robots');if(robots)robots.content=['cart','wishlist'].includes(name)?'noindex, follow':'index, follow, max-image-preview:large';
  const og=document.getElementById('v17-og-url');if(og)og.content='https://www.kaapav.com'+url;
  const attributed=window.kaapavWithAttribution(url);if(location.pathname+location.search!==attributed)history.replaceState(history.state,'',attributed+(h||''));
 };
})();
