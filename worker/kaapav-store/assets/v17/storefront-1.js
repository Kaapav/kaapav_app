
/* KAAPAV storefront prototype. Actual live catalogue snapshot, not an inventory/order API.
   Production migration: supply the existing Cloudflare product schema, cart/session logic,
   stock validation, checkout, authentication and consent-aware Pixel/CAPI bindings. */
'use strict';
const CAT=JSON.parse(document.getElementById('catalogue-data').textContent);
const products=new Map(CAT.map(p=>[p.sku,p]));
const v17OriginalPhotos=new Map(CAT.map(p=>[p.sku,[...p.photos]]));
let v9LiveStatus=false;
const CATEGORIES=['Earrings','Necklaces','Bracelets','Rings','Pendants','Sets'];
const categoryFeature={'Earrings':'501019','Necklaces':'302017','Bracelets':'202003','Rings':'701011','Pendants':'602001','Sets':'801016'};
const LOOKS=[
 {name:'Effortless elegance',label:'Everyday',copy:'A subtle finish for your everyday wardrobe.',items:['501002','301013','202022']},
 {name:'The after-hours edit',label:'Evening',copy:'Crystal accents, a refined pendant and a striking finish.',items:['501010','602001','701012']},
 {name:'A little celebration',label:'Celebration',copy:'A matching pendant set, butterfly bracelet and sparkling ring.',items:['802008','202003','701011']},
 {name:'Modern essentials',label:'Modern',copy:'Clean shapes and layered details for a contemporary look.',items:['501025','301021','201007']},
 {name:'Butterfly garden',label:'Butterfly',copy:'Butterfly accents across a coordinated three-piece edit.',items:['501021','802009','201040']},
 {name:'Pearl and grace',label:'Pearl',copy:'Pearl-inspired details paired with soft floral accents.',items:['501018','601020','202025']},
 {name:'Colour in bloom',label:'Colour',copy:'Blue, aqua and green tones brighten this curated edit.',items:['501016','601013','701038']},
 {name:'Close to the heart',label:'Romantic',copy:'Heart motifs connect this playful three-piece edit.',items:['501013','601003','201038']}
];
const STORIES=[
 {title:'Flutter & shine',sku:'302017',copy:'A cascading butterfly design that adds a playful finish.'},
 {title:'A touch of pearl',sku:'501019',copy:'Pearl-inspired details for a graceful everyday look.'},
 {title:'A hint of green',sku:'602001',copy:'Emerald-colour sparkle, finished with a crystal halo.'},
 {title:'The ring edit',sku:'701011',copy:'A champagne-colour centre stone with marquise accents.'}
];
const BUILDER=[
 {label:'Earrings',allowed:['Earrings']},
 {label:'Necklace or pendant',allowed:['Necklaces','Pendants','Sets']},
 {label:'Bracelet or ring',allowed:['Bracelets','Rings']}
];
const INITIAL_FEATURED=['302017','501019','202003','701011','602001','802008','501025','301013','201033','701036','601008','801016','501021','802009','701041','303024','201040','601020','203032','801014'];
const state={category:'All',sort:'featured',look:0,selectedLook:0,builder:['','',''],drawer:null,cart:{},wishlist:[],story:0};
function load(key,defaultValue){try{return JSON.parse(localStorage.getItem(key))??defaultValue}catch{return defaultValue}}
// Existing commerce key and object schema. Never overwrite unknown legacy SKUs from a stale snapshot.
const legacyCartKey='kpv_store_cart_v1', legacyWishKey='kpv_wishlist_items';
const legacyCartRaw=load(legacyCartKey,{}),legacyWishRaw=load(legacyWishKey,{});
let pendingCart={},pendingWish={};
for(const [sku,row] of Object.entries(legacyCartRaw||{})){const qty=Number(row?.qty);if(!Number.isInteger(qty)||qty<=0)continue;if(products.has(sku))state.cart[sku]=qty;else pendingCart[sku]=row;}
for(const [sku,row] of Object.entries(legacyWishRaw||{})){if(products.has(sku))state.wishlist.push(sku);else pendingWish[sku]=row;}
function save(){
 try{
  const items={...pendingCart};
  for(const [sku,qty] of Object.entries(state.cart)){const p=products.get(sku);if(p&&qty>0)items[sku]={sku,name:p.name,category:p.category,price:p.price,compare_price:p.mrp,image:p.photos[0]||p.source,image_url:p.photos[0]||p.source,qty};}
  const saved={...pendingWish};
  for(const sku of state.wishlist){const p=products.get(sku);if(p)saved[sku]={sku,name:p.name,price:p.price,image:p.photos[0]||p.source,category:p.category,addedAt:legacyWishRaw[sku]?.addedAt||Date.now()};}
  localStorage.setItem(legacyCartKey,JSON.stringify(items));
  localStorage.setItem(legacyWishKey,JSON.stringify(saved));localStorage.setItem('kp_wl',JSON.stringify(Object.keys(saved)));
 }catch{}
}
const $=id=>document.getElementById(id);
const money=n=>'₹'+Number(n).toLocaleString('en-IN');
const esc=s=>String(s).replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[m]);
const title=p=>p.name.replace(/\s*[–-]\s*Artificial\s+(Yellow|Rose|White) Gold\s*$/i,'');
const finish=p=>(p.name.match(/Artificial\s+(Yellow|Rose|White) Gold/i)?.[1]||'Fashion')+' gold tone';
const productURL=p=>p.website;
const imageHTML=(p,cls='',lazy=true)=>'<img class="'+cls+'" src="'+p.img+'" alt="'+esc(p.name)+'" loading="'+(lazy?'lazy':'eager')+'" decoding="async">';
const icons={search:'<circle cx="10.8" cy="10.8" r="6.3"/><path d="m15.5 15.5 5 5"/>',heart:'<path d="M20.8 6.7c-2.3-2.5-5.8-2.1-8.8.9-3-3-6.5-3.4-8.8-.9-3.1 3.3-1.6 7.3 8.8 14 10.4-6.7 11.9-10.7 8.8-14z"/>',bag:'<path d="M4.5 8.3h15l1.2 12.2H3.3L4.5 8.3z"/><path d="M8 9V6a4 4 0 0 1 8 0v3"/>',menu:'<path d="M3 6h18M3 12h14M3 18h18"/>',close:'<path d="m5 5 14 14M19 5 5 19"/>',user:'<circle cx="12" cy="7.5" r="3.8"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/>',sparkle:'<path d="M12 2 14.5 9.5 22 12 14.5 14.5 12 22 9.5 14.5 2 12 9.5 9.5 12 2z"/>',truck:'<path d="M2 5h12v12H2zM14 10h5l3 4v3h-8z"/><circle cx="6" cy="18" r="2.5"/><circle cx="18" cy="18" r="2.5"/>',refresh:'<path d="M4 10a8 8 0 1 1 2 8M4 4v6h6"/>',shield:'<path d="M12 2 4 5v6c0 5 3 9 8 11 5-2 8-6 8-11V5z"/><path d="m8.5 12 2.4 2.4 4.6-5"/>',chat:'<path d="M21 11.5a9 9 0 0 1-13.5 7.8L3 21l1.5-4.6A9 9 0 1 1 21 11.5z"/><path d="M8 8.2c0 4.3 2.5 6.6 6.9 7.5l1.1-2-2.8-1-1.2 1c-1.6-.7-2.5-1.7-3-3.4l1-1.2-1.1-2.2z"/>',play:'<path d="m9 5 10 7-10 7z"/>',pause:'<path d="M9 5v14M15 5v14"/>'};
function icon(n){return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(icons[n]||'')+'</svg>'}
document.querySelectorAll('[data-icon]').forEach(e=>e.innerHTML=icon(e.dataset.icon));
let toastTimer;function toast(text){const node=$('toast');node.textContent=text;node.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>node.classList.remove('show'),2200)}
function updateCounts(){const count=Object.values(state.cart).reduce((a,b)=>a+b,0);$('bag-count').textContent=count;$('wish-count').textContent=state.wishlist.length;$('wish-count').hidden=!state.wishlist.length;save()}
function changeBag(sku,delta=1,quiet=false){const p=products.get(sku);if(!p)return false;const old=state.cart[sku]||0,n=Math.max(0,Math.min(p.stock,old+delta));if(n===old){if(!quiet)toast(delta>0?'Available stock limit reached':'Bag unchanged');return false}if(n)state.cart[sku]=n;else delete state.cart[sku];updateCounts();if(n>old)window.kaapavReleaseTrack?.('AddToCart',p,n-old);if(!quiet)toast(delta>0?'Added to your bag':'Bag updated');if(state.drawer==='bag'&&$('drawer').open)renderDrawer('bag');return true}
function addMany(skus){const valid=skus.filter(s=>products.has(s));if(!valid.length)return;let added=0;valid.forEach(s=>{if(changeBag(s,1,true))added++});toast(added?added+' of '+valid.length+' pieces added to your bag':'Available stock limit reached');openDrawer('bag')}
function toggleWish(sku){if(!products.has(sku))return;const is=state.wishlist.includes(sku);state.wishlist=is?state.wishlist.filter(s=>s!==sku):[...state.wishlist,sku];updateCounts();window.kaapavReleaseWish?.(sku,!is);if(!is)window.kaapavReleaseTrack?.('AddToWishlist',products.get(sku),1);document.querySelectorAll('.wish[data-sku]').forEach(b=>{let active=state.wishlist.includes(b.dataset.sku);b.classList.toggle('active',active);b.setAttribute('aria-pressed',active)});if(state.drawer==='wishlist'&&$('drawer').open)renderDrawer('wishlist');toast(is?'Removed from wishlist':'Saved to your wishlist')}
function stockLine(p){return '<span class="stock-line '+(p.stock===0?'out':p.stock<=2?'low':'')+'">'+(p.stock===0?'Sold out':p.stock===1?'Only 1 left':p.stock===2?'Only 2 left':'In stock')+'</span>'}
function priceHTML(p){return money(p.price)+(p.mrp>p.price?' <s>'+money(p.mrp)+'</s>':'')}
function wishButton(p){let active=state.wishlist.includes(p.sku);return '<button class="wish '+(active?'active':'')+'" data-wish="'+p.sku+'" data-sku="'+p.sku+'" aria-label="Save '+esc(title(p))+'" aria-pressed="'+active+'">'+icon('heart')+'</button>'}
function cardPhotoControls(p){return p.photos.length>1?'<div class="v6-card-photo-controls" aria-label="Product photo navigation"><button data-card-photo="-1" aria-label="Previous photo">‹</button><span class="v6-card-photo-count" aria-live="polite">1 / '+p.photos.length+'</span><button data-card-photo="1" aria-label="Next photo">›</button></div>':'<span class="v6-card-single">1 photo</span>'}
function productCard(p){const discount=p.mrp>p.price?Math.round((1-p.price/p.mrp)*100):0;return '<article class="product"><div class="product-media" data-gallery-sku="'+p.sku+'" data-gallery-index="0"><button class="product-open" data-quick="'+p.sku+'" aria-label="View '+esc(title(p))+'">'+imageHTML(p)+'</button>'+(discount?'<span class="product-tag">'+discount+'% OFF</span>':'')+wishButton(p)+cardPhotoControls(p)+'</div><div class="product-info"><span class="product-category">'+esc(p.category)+' · '+esc(finish(p))+'</span><button class="product-name" data-quick="'+p.sku+'">'+esc(title(p))+'</button><div class="price">'+priceHTML(p)+'</div>'+stockLine(p)+'<div class="product-actions"><button class="btn btn-primary" data-add="'+p.sku+'" '+(p.stock?'':'disabled')+'>Add to bag +</button><button class="btn btn-outline" data-quick="'+p.sku+'">Details</button></div></div></article>'}
function renderCategories(){$('category-grid').innerHTML=CATEGORIES.map(k=>{let p=products.get(categoryFeature[k]);return '<button class="category" data-filter="'+k+'"><div class="category-img">'+imageHTML(p)+'</div><div class="category-name"><span>'+k+'</span><span>→</span></div><div class="cat-count">'+CAT.filter(x=>x.category===k).length+' designs</div></button>'}).join('')}
function renderCatalogue(){let list=CAT.filter(p=>state.category==='All'||(state.category==='₹499 and below'?p.price<=499:p.category===state.category));if(state.sort==='low')list.sort((a,b)=>a.price-b.price);else if(state.sort==='high')list.sort((a,b)=>b.price-a.price);else if(state.sort==='name')list.sort((a,b)=>a.name.localeCompare(b.name));else list.sort((a,b)=>{const rank=x=>{const i=INITIAL_FEATURED.indexOf(x.sku);return i===-1?100:i};return rank(a)-rank(b)});$('catalog-tabs').innerHTML=['All',...CATEGORIES,'₹499 and below'].map(k=>'<button class="chip" data-category="'+esc(k)+'" aria-pressed="'+(k===state.category)+'">'+esc(k)+'</button>').join('');$('catalog-count').textContent=list.length+' designs';$('product-rail').innerHTML=list.length?list.slice(0,18).map(productCard).join(''):'<p class="empty">No pieces in this selection.</p>';$('product-rail').scrollLeft=0;$('catalogue-link').textContent='Shop all '+list.length+' designs →';requestAnimationFrame(updateArrows)}
function updateArrows(){let r=$('product-rail');$('rail-prev').disabled=r.scrollLeft<2;$('rail-next').disabled=r.scrollLeft+r.clientWidth>=r.scrollWidth-3;let max=Math.max(0,r.scrollWidth-r.clientWidth);$('rail-status').textContent=max?'Swipe or use the arrows to browse':'All matching products are visible'}
function scrollRail(d){const r=$('product-rail');const card=r.querySelector('.product');r.scrollBy({left:d*(card?card.offsetWidth+15:300)*Math.max(1,Math.floor(r.clientWidth/(card?.offsetWidth||300))-1),behavior:'smooth'})}
function setCategory(c,go=false){state.category=c;renderCatalogue();if(go)$('showroom').scrollIntoView({behavior:'smooth'})}
function renderLook(){const look=LOOKS[state.look];$('look-tabs').innerHTML=LOOKS.map((l,i)=>'<button class="chip" data-look="'+i+'" aria-pressed="'+(i===state.look)+'">'+esc(l.label)+'</button>').join('');$('look-title').textContent=look.name;$('look-desc').textContent=look.copy;$('look-board').innerHTML=look.items.map((sku,i)=>{let p=products.get(sku);return '<button class="look-tile '+(i===state.selectedLook?'active':'')+'" data-look-item="'+i+'" aria-label="Select '+esc(title(p))+'">'+imageHTML(p,'',false)+'<span class="hotspot">'+(i===state.selectedLook?'✓':'+')+'</span></button>'}).join('');$('look-products').innerHTML=look.items.map((sku,i)=>{const p=products.get(sku);return '<div class="look-product '+(i===state.selectedLook?'active':'')+'"><button class="product-open" style="border-radius:5px" data-quick="'+sku+'" aria-label="View '+esc(title(p))+'">'+imageHTML(p)+'</button><div><small>'+p.category+'</small><h4><button style="padding:0;background:none;border:0;color:inherit;text-align:left" data-quick="'+sku+'">'+esc(title(p))+'</button></h4><div class="price">'+money(p.price)+'</div></div><button class="plus-btn" data-add="'+sku+'" aria-label="Add '+esc(title(p))+' to bag">+</button></div>'}).join('');$('look-total').textContent=money(look.items.reduce((n,s)=>n+products.get(s).price,0))}
function chooseLook(i,scroll=false){if(!LOOKS[i])return;state.look=i;state.selectedLook=0;renderLook();if(scroll)$('look').scrollIntoView({behavior:'smooth'})}
function renderMoods(){$('mood-strip').innerHTML=LOOKS.slice(1).map((l,i)=>'<button class="mood-card" data-mood="'+(i+1)+'">'+imageHTML(products.get(l.items[1]))+'<div class="mood-card-copy"><small>Shop the edit</small><h3>'+esc(l.name)+'</h3><span class="arrow">→</span></div></button>').join('')}
function renderStories(){$('story-grid').innerHTML=STORIES.map((s,i)=>{const p=products.get(s.sku);return '<button class="story-card" data-story="'+i+'" aria-label="Open '+esc(s.title)+' photo story">'+imageHTML(p)+'<span class="story-time"></span><span class="story-play">'+icon('play')+'</span><div class="story-caption"><small>KAAPAV photo story</small><h3>'+esc(s.title)+'</h3><span class="story-price">'+money(p.price)+' · Shop now →</span></div></button>'}).join('')}
function renderBuilder(){$('builder-fields').innerHTML=BUILDER.map((b,i)=>'<div class="builder-field" style="margin-bottom:11px"><label for="build-'+i+'">'+esc(b.label)+'</label><select id="build-'+i+'" class="builder-select" data-build="'+i+'"><option value="">Choose '+esc(b.label.toLowerCase())+'</option>'+CAT.filter(p=>b.allowed.includes(p.category)).map(p=>'<option value="'+p.sku+'" '+(p.sku===state.builder[i]?'selected':'')+'>'+esc(title(p))+' · '+money(p.price)+'</option>').join('')+'</select></div>').join('');$('builder-stage').innerHTML=BUILDER.map((b,i)=>{const p=products.get(state.builder[i]);return '<div class="slot"><span class="slot-label">'+esc(b.label)+'</span><div class="slot-picture">'+(p?imageHTML(p,'',false):'<span>+</span>')+'</div>'+(p?'<button class="slot-remove" data-remove-slot="'+i+'" aria-label="Remove '+esc(b.label)+'">×</button>':'')+'<p>'+(p?esc(title(p)):'Choose a piece')+'</p></div>'}).join('');const chosen=state.builder.filter(s=>products.has(s));$('builder-total').textContent=money(chosen.reduce((n,s)=>n+products.get(s).price,0));$('builder-count').textContent=chosen.length?chosen.length+' of 3 pieces selected':'Select your favourites';$('builder-add').disabled=!chosen.length}
const dialogIDs=['drawer','quick-dialog','story-dialog'];function closeDialog(id){let d=$(id);if(d.open)d.close()}
function closeOthers(keep){for(const id of dialogIDs)if(id!==keep)closeDialog(id)}
function showDialog(id){closeOthers(id);let d=$(id);if(!d.open)d.showModal();document.body.classList.add('no-scroll')}
dialogIDs.forEach(id=>{$(id).addEventListener('close',()=>{if(id==='story-dialog')stopStory();if(id==='drawer'&&!$('drawer').open)state.drawer=null;if(!dialogIDs.some(k=>$(k).open))document.body.classList.remove('no-scroll')});$(id).addEventListener('click',e=>{if(e.target===$(id))closeDialog(id)})});
function openDrawer(mode){showDialog('drawer');state.drawer=mode;renderDrawer(mode);if(mode==='search')setTimeout(()=>$('search-input')?.focus(),30)}
function renderDrawer(mode){$('drawer-title').textContent={bag:'Shopping bag',wishlist:'Your wishlist',search:'Find jewellery',menu:'Explore KAAPAV'}[mode];const body=$('drawer-body'),footer=$('drawer-footer');footer.hidden=true;footer.innerHTML='';
 if(mode==='bag'){let entries=Object.entries(state.cart);body.innerHTML=entries.length?entries.map(([sku,qty])=>{const p=products.get(sku);return '<div class="bag-line"><button class="product-open" data-quick="'+sku+'">'+imageHTML(p)+'</button><div><span class="sku">SKU '+sku+'</span><h4>'+esc(title(p))+'</h4><span class="price">'+money(p.price)+'</span><div class="qty"><button data-qty="'+sku+':-1" aria-label="Decrease quantity">−</button><span>'+qty+'</span><button data-qty="'+sku+':1" aria-label="Increase quantity">+</button></div><button class="remove" data-remove="'+sku+'">Remove</button></div><strong class="price">'+money(p.price*qty)+'</strong></div>'}).join(''):'<p class="empty">Your bag is empty.<br>Find a piece you love in the catalogue.</p><button class="btn btn-primary" data-browse="true" style="width:100%">Explore jewellery</button>';
 if(entries.length){let total=entries.reduce((n,[s,q])=>n+products.get(s).price*q,0);footer.hidden=false;const msg='Hi KAAPAV! I am interested in these jewellery pieces. Please confirm current availability and price:\n\n'+entries.map(([s,q])=>{const p=products.get(s);return '• '+p.name+' (SKU '+s+') × '+q}).join('\n')+'\n\nCatalogue subtotal: '+money(total);footer.innerHTML='<div class="drawer-total"><span>Subtotal</span><strong>'+money(total)+'</strong></div><a class="btn btn-primary" target="_blank" rel="noopener" href="https://wa.me/919148330016?text='+encodeURIComponent(msg)+'">Enquire on WhatsApp →</a><a href="https://www.kaapav.com/shop/" target="_blank" rel="noopener" class="btn btn-outline">Visit live shop</a><p>Your bag is saved on this device. Current stock, final price and shipping are confirmed at secure checkout.</p>'}}
 else if(mode==='wishlist'){body.innerHTML=state.wishlist.length?state.wishlist.map(s=>{const p=products.get(s);return '<div class="bag-line"><button class="product-open" data-quick="'+s+'">'+imageHTML(p)+'</button><div><h4>'+esc(title(p))+'</h4><span class="price">'+money(p.price)+'</span><br><button class="remove" data-wish="'+s+'">Remove</button></div><button class="plus-btn" data-add="'+s+'" aria-label="Add to bag">+</button></div>'}).join(''):'<p class="empty">Save pieces you love by tapping the heart.</p><button class="btn btn-primary" data-browse="true" style="width:100%">Explore jewellery</button>'}
 else if(mode==='search'){body.innerHTML='<div class="search-box">'+icon('search')+'<input id="search-input" type="search" placeholder="Search product, style or SKU…" aria-label="Search catalogue"></div><div id="search-results" class="search-list"></div>';renderSearch('');$('search-input').addEventListener('input',e=>renderSearch(e.target.value))}
 else{body.innerHTML='<div class="menu-links"><a href="#categories" data-close="drawer">Collections</a><a href="#look" data-close="drawer">Style Studio</a><a href="#showroom" data-close="drawer">Showroom</a><a href="#catalogue" data-close="drawer">Shop all jewellery</a><a href="#stories" data-close="drawer">Stories</a><a href="#builder" data-close="drawer">Build a Look</a><a href="https://www.kaapav.com/my-account/" target="_blank" rel="noopener">My Account →</a><a href="https://www.kaapav.com/shop/" target="_blank" rel="noopener">Shop all jewellery →</a></div>'}}
function renderSearch(q){const term=q.trim().toLowerCase();const matches=term?CAT.filter(p=>term.split(/\s+/).every(t=>(p.name+' '+p.category+' '+p.sku+' '+p.description).toLowerCase().includes(t))):CAT.filter(p=>INITIAL_FEATURED.includes(p.sku)).slice(0,8);$('search-results').innerHTML=matches.length?'<p style="font-size:.75rem;color:var(--muted);margin-bottom:5px">'+matches.length+' designs'+(matches.length>24?' · first 24 shown':'')+'</p>'+matches.slice(0,24).map(p=>'<button data-quick="'+p.sku+'" class="search-result">'+imageHTML(p)+'<div><p>'+esc(title(p))+'</p><small>'+p.category+' · '+p.sku+'</small></div><strong class="price">'+money(p.price)+'</strong></button>').join('')+(matches.length>24?'<button class="btn btn-primary" data-use-full-search>See all results →</button>':''):'<p class="empty">No jewellery matched your search.</p>'}
function quickView(sku){const p=products.get(sku);if(!p)return;showDialog('quick-dialog');$('quick-content').innerHTML='<button class="icon-btn quick-close" data-close="quick-dialog" aria-label="Close product details">'+icon('close')+'</button><div class="quick-gallery"><div class="quick-image" id="quick-image-stage" tabindex="0" aria-label="Product photo gallery, use left and right arrows to browse"><img id="quick-photo" src="'+p.img+'" alt="'+esc(p.name)+'"><span class="v6-gallery-count" id="v6-gallery-count" aria-hidden="true">1 / '+p.photos.length+'</span><button class="v6-photo-arrow" id="photo-prev" aria-label="Previous product photo">‹</button><button class="v6-photo-arrow" id="photo-next" aria-label="Next product photo">›</button><button class="photo-zoom" id="photo-zoom" aria-pressed="false" aria-label="Zoom product photograph">Zoom +</button></div><div class="quick-thumbs" aria-label="Product photo thumbnails">'+p.photos.map((url,i)=>'<button class="quick-thumb" data-photo="'+i+'" aria-label="Photo '+(i+1)+'" aria-pressed="'+(i===0)+'"><img src="'+v6Preview(p,i)+'" alt="'+esc(p.name)+' – photo '+(i+1)+'" decoding="async"></button>').join('')+'</div><div class="quick-photo-label" id="quick-photo-label" aria-live="polite"></div></div><div class="quick-info"><div class="eyebrow">'+esc(p.category)+' · KAAPAV fashion jewellery</div><h2>'+esc(title(p))+'</h2><div class="price">'+priceHTML(p)+'</div>'+stockLine(p)+'<p class="desc">'+esc(p.description||p.name)+'</p><div class="quick-meta"><span>SKU: '+esc(p.sku)+'</span><span>Finish: '+esc(finish(p))+' · fashion jewellery</span><span>'+(v9LiveStatus?'Live feed':'Last available catalogue')+' · '+p.stock+' available</span></div><div class="product-actions-large"><button class="btn btn-primary" data-add="'+p.sku+'" data-quick-bag="true">Add to bag +</button>'+wishButton(p)+'</div><a href="'+esc(productURL(p))+'" class="btn btn-outline" target="_blank" rel="noopener">View live product →</a></div>'}
let storyTimer=null,elapsed=0,lastTick=0,storyPaused=false;function stopStory(){if(storyTimer!==null)cancelAnimationFrame(storyTimer);storyTimer=null}
function storyTick(now){if(!$('story-dialog').open)return;if(!storyPaused){if(lastTick)elapsed+=now-lastTick;const bar=$('active-story-bar');if(bar)bar.style.width=Math.min(100,elapsed/6000*100)+'%';if(elapsed>=6000){nextStory(1);return}}lastTick=now;storyTimer=requestAnimationFrame(storyTick)}
function showStory(i){stopStory();state.story=(i+STORIES.length)%STORIES.length;const s=STORIES[state.story],p=products.get(s.sku);showDialog('story-dialog');storyPaused=matchMedia('(prefers-reduced-motion: reduce)').matches;elapsed=0;lastTick=0;$('story-view').className='story-view'+(storyPaused?' paused':'');$('story-view').innerHTML=imageHTML(p,'',false)+'<div class="story-ui"><div><div class="story-bars">'+STORIES.map((_,j)=>'<span class="'+(j<state.story?'done':'')+'"><b '+(j===state.story?'id="active-story-bar"':'')+'></b></span>').join('')+'</div><div class="story-top"><strong>KAAPAV · STYLE STORIES</strong><div><button class="icon-btn" id="story-pause" aria-label="'+(storyPaused?'Play':'Pause')+' story">'+icon(storyPaused?'play':'pause')+'</button><button class="icon-btn" data-close="story-dialog" aria-label="Close story">'+icon('close')+'</button></div></div></div><div class="story-navigation"><button data-story-step="-1" aria-label="Previous story">‹</button><button data-story-step="1" aria-label="Next story">›</button></div><div class="story-bottom"><div class="eyebrow">'+esc(s.title)+'</div><h2>'+esc(title(p))+'</h2><p>'+esc(s.copy)+'</p><strong>'+money(p.price)+'</strong><button class="btn btn-gold" data-add="'+p.sku+'" data-quick-bag="true">Add to bag +</button><a href="'+productURL(p)+'" target="_blank" rel="noopener" class="btn btn-ghost">View live product</a></div></div>';storyTimer=requestAnimationFrame(storyTick)}
function nextStory(delta){showStory(state.story+delta)}
document.addEventListener('click',e=>{const b=e.target.closest('button,a');if(!b)return;const d=b.dataset;if(d.close){closeDialog(d.close);return}if(d.open){openDrawer(d.open);return}if(d.filter){setCategory(d.filter,true);return}if(d.category){setCategory(d.category);return}if(d.look!==undefined){chooseLook(Number(d.look));return}if(d.mood!==undefined){chooseLook(Number(d.mood),true);return}if(d.lookItem!==undefined){state.selectedLook=Number(d.lookItem);renderLook();return}if(d.quick){quickView(d.quick);return}if(d.wish){toggleWish(d.wish);return}if(d.add){changeBag(d.add);if(d.quickBag)openDrawer('bag');return}if(d.qty){let [s,n]=d.qty.split(':');changeBag(s,Number(n));return}if(d.remove){delete state.cart[d.remove];updateCounts();renderDrawer('bag');toast('Removed from bag');return}if(d.browse){closeDialog('drawer');$('catalogue').scrollIntoView({behavior:'smooth'});return}if(d.story!==undefined){showStory(Number(d.story));return}if(d.storyStep!==undefined){nextStory(Number(d.storyStep));return}if(d.removeSlot!==undefined){state.builder[Number(d.removeSlot)]='';renderBuilder();return}if(b.id==='story-pause'){storyPaused=!storyPaused;$('story-view').classList.toggle('paused',storyPaused);b.innerHTML=icon(storyPaused?'play':'pause');b.setAttribute('aria-label',(storyPaused?'Play':'Pause')+' story')}});
$('sort').addEventListener('change',e=>{state.sort=e.target.value;renderCatalogue()});
$('builder-fields').addEventListener('change',e=>{if(e.target.matches('[data-build]')){state.builder[Number(e.target.dataset.build)]=e.target.value;renderBuilder()}});
$('look-add').addEventListener('click',()=>addMany(LOOKS[state.look].items));
$('builder-add').addEventListener('click',()=>addMany(state.builder.filter(Boolean)));
$('builder-reset').addEventListener('click',()=>{state.builder=['','',''];renderBuilder()});
$('rail-prev').addEventListener('click',()=>scrollRail(-1));$('rail-next').addEventListener('click',()=>scrollRail(1));$('product-rail').addEventListener('scroll',updateArrows,{passive:true});window.addEventListener('resize',updateArrows);
document.addEventListener('keydown',e=>{if($('story-dialog').open&&['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();nextStory(e.key==='ArrowRight'?1:-1)}});
/* Motion and shopping enhancements; no external libraries or image sources. */
const reduceMotion=matchMedia('(prefers-reduced-motion: reduce)');
const modulo=(n,m)=>(n%m+m)%m;
class MotionDeck {
 constructor(el, cards, cfg={}){
  this.el=el;this.cards=cards;this.cfg=cfg;this.index=cfg.start||0;this.progress=0;this.startX=0;this.drag=false;this.moved=false;this.suppress=false;
  el.innerHTML=cards.join('');this.nodes=[...el.querySelectorAll('.deck-card')];
  this.nodes.forEach((n,i)=>{n.dataset.deckIndex=i;n.setAttribute('aria-label',n.getAttribute('aria-label')||'Select item '+(i+1));});
  el.tabIndex=0;el.setAttribute('aria-roledescription','carousel');
  // Keep a touch pointer's implicit capture on the original card. Moving it to
  // the deck triggers lostpointercapture on the child and used to end the drag.
  let axis=null;
  el.addEventListener('pointerdown',e=>{
   if(!e.isPrimary||e.button!==0||this.drag||this.nodes.length<2||e.target.closest('[data-quick],[data-add]'))return;
   this.suppress=false;this.drag=true;this.moved=false;axis=null;
   this.startX=e.clientX;this.startY=e.clientY;this.progress=0;this.id=e.pointerId;
   this.lastX=e.clientX;this.lastT=performance.now();this.velocity=0;
  });
  el.addEventListener('pointermove',e=>{
   if(!this.drag||e.pointerId!==this.id)return;
   const dx=e.clientX-this.startX,dy=e.clientY-this.startY,ax=Math.abs(dx),ay=Math.abs(dy);
   if(!axis){
    if(ay>8&&ay>ax*1.15){axis='y';this.drag=false;return}
    if(ax<7||ax<ay*1.12)return;
    axis='x';this.moved=true;el.classList.add('dragging');
    // Mouse has no implicit pointer capture; only capture it when dragging.
    if(e.pointerType==='mouse'){try{el.setPointerCapture(e.pointerId)}catch{}}
   }
   if(axis!=='x')return;
   const now=performance.now(),dt=now-this.lastT;
   if(dt>0){this.velocity=.65*this.velocity+.35*(this.lastX-e.clientX)/dt;this.lastX=e.clientX;this.lastT=now}
   this.progress=Math.max(-2,Math.min(2,-dx/this.stepWidth()));
   if(!this.raf)this.raf=requestAnimationFrame(()=>{this.raf=0;this.layout()});
  });
  const end=(e,cancelled=false)=>{
   if(!this.drag||e.pointerId!==this.id)return;
   const moved=this.moved,dx=e.clientX-this.startX,dy=e.clientY-this.startY;
   this.drag=false;axis=null;
   if(this.raf){cancelAnimationFrame(this.raf);this.raf=0}
   if(moved){
    if(!cancelled){this.progress=Math.max(-2,Math.min(2,-dx/this.stepWidth()));this.layout()}
    // Commit the final finger position before re-enabling snap animation.
    void el.offsetWidth;el.classList.remove('dragging');
    this.suppress=true;
    const flick=performance.now()-this.lastT<110?this.velocity:0;
    const projected=this.progress+Math.max(-.55,Math.min(.55,flick*.34));
    const enough=Math.abs(dx)>=Math.min(34,this.stepWidth()*.2)||Math.abs(projected)>.38;
    const delta=!cancelled&&enough?Math.sign(projected||-dx)*Math.min(2,Math.max(1,Math.round(Math.abs(projected)))):0;
    this.go(this.index+delta);
   }else{
    el.classList.remove('dragging');
    // A very fast swipe can finish before a pointermove is delivered.
    if(!cancelled&&Math.abs(dx)>35&&Math.abs(dx)>Math.abs(dy)*1.3){this.suppress=true;this.go(this.index+(dx<0?1:-1))}
    else{this.progress=0;this.layout()}
   }
  };
  el.addEventListener('pointerup',e=>end(e));
  el.addEventListener('pointercancel',e=>end(e,true));
  el.addEventListener('lostpointercapture',e=>{if(e.target===el)end(e,true)});
  window.addEventListener('pointerup',e=>end(e));
  el.addEventListener('click',e=>{if(this.suppress&&e.detail!==0){this.suppress=false;e.preventDefault();e.stopImmediatePropagation();return}const n=e.target.closest('.deck-card');if(!n)return;let i=Number(n.dataset.deckIndex);if(i!==this.index){e.preventDefault();e.stopImmediatePropagation();this.go(i)}else if(this.cfg.activate){e.preventDefault();e.stopImmediatePropagation();this.cfg.activate(i)}},true);
  el.addEventListener('keydown',e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();this.go(this.index+(e.key==='ArrowRight'?1:-1))}});
  el.addEventListener('dragstart',e=>e.preventDefault());
  if(cfg.prev)$(cfg.prev).addEventListener('click',()=>this.go(this.index-1));
  if(cfg.next)$(cfg.next).addEventListener('click',()=>this.go(this.index+1));
  this.ro=new ResizeObserver(()=>this.layout());this.ro.observe(el);
  this.layout();this.notify();
 }
 stepWidth(){return this.nodes[0]?.offsetWidth*(innerWidth<781?.66:this.cfg.spacing||.82)||140}
 distance(i){let n=this.nodes.length;let d=i-this.index-this.progress;while(d>n/2)d-=n;while(d< -n/2)d+=n;return d}
 layout(){let step=this.stepWidth(),mobile=innerWidth<781;
  this.nodes.forEach((n,i)=>{let d=this.distance(i),a=Math.abs(d),arc=this.cfg.arc||0, s=Math.max(.52,1-a*(this.cfg.scale||.13)),v=mobile?1.95:Math.min(this.cfg.visible||3.15,(this.nodes.length/2)-.12);
    const old=Number(n.dataset.motionDistance);if(Number.isFinite(old)&&Math.abs(old-d)>this.nodes.length/2){n.classList.add('deck-wrap');requestAnimationFrame(()=>requestAnimationFrame(()=>n.classList.remove('deck-wrap')))}n.dataset.motionDistance=d;
    const x=d*step*(1-Math.min(a,4)*.025),y=a*a*arc;
    n.style.setProperty('--x',x+'px');n.style.setProperty('--y',y+'px');n.style.setProperty('--rz',(d*(this.cfg.rotate||0))+'deg');n.style.setProperty('--ry',(-d*(this.cfg.yaw||0))+'deg');n.style.setProperty('--scale',s);n.style.setProperty('--z',String(50-Math.round(a*5)));n.style.setProperty('--opacity',a>v+.18?0:Math.max(this.cfg.minOpacity||.36,1-a*(this.cfg.fade||.13))*Math.max(0,Math.min(1,(v+.18-a)/.52)));n.style.setProperty('--blur',(a<.12?0:Math.min(3,a*(this.cfg.blur||0)))+'px');n.classList.toggle('is-centre',i===this.index);n.style.pointerEvents=a>v?'none':'auto';n.tabIndex=i===this.index?0:-1;if(i===this.index)n.setAttribute('aria-current','true');else n.removeAttribute('aria-current')
  });
 }
 notify(){if(this.cfg.status){const status=$(this.cfg.status);status.innerHTML=String(this.index+1).padStart(2,'0')+' / '+String(this.nodes.length).padStart(2,'0')+'<span class="deck-meter" aria-hidden="true"><i></i></span>';status.style.setProperty('--deck-progress',((this.index+1)/this.nodes.length*100)+'%')}this.cfg.change?.(this.index)}
 go(i){this.nodes.forEach(n=>{n.classList.remove('tilting');n.style.setProperty('--tiltx','0deg');n.style.setProperty('--tilty','0deg')});this.index=modulo(i,this.nodes.length);this.progress=0;this.layout();this.notify()}
}
function deckControl(id){return '<div class="deck-controls"><button class="arrow-btn" id="'+id+'-prev" aria-label="Previous item">←</button><span class="deck-status" id="'+id+'-status" aria-live="polite"></span><button class="arrow-btn" id="'+id+'-next" aria-label="Next item">→</button></div>'}
function cfg(id,extra={}){return {prev:id+'-prev',next:id+'-next',status:id+'-status',...extra}}
const productShot=sku=>imageHTML(products.get(sku),'',false);
const selectBtn=(id,txt)=>'<button class="btn btn-primary" id="'+id+'">'+txt+'</button>';
// Actual photo hero montage. It never pretends to be a recorded video.
const V9_SCENES=[{"name":"The Signature Edit","tagline":"Jewels for every occasion","sku":"","bg":"#ead8bc","desktop":"/assets/v17/b759fa841fb688add77d2e2d.webp","mobile":"/assets/v17/41e45321dcef66e991573ce6.webp"},{"name":"Details That Define You","tagline":"Effortless. Every day.","sku":"0202001","bg":"#29292d","desktop":"/assets/v17/7cbc30950c55ffb54c926b71.webp","mobile":"/assets/v17/e3114fd62ea0040f11177bab.webp"},{"name":"The Light Within","tagline":"Let your style shine.","sku":"801005","bg":"#510e19","desktop":"/assets/v17/33488dc8419924b71985b9be.webp","mobile":"/assets/v17/be115e5d4fdeafbbf82d6e17.webp"},{"name":"Colour Takes Flight","tagline":"Be beautifully unexpected.","sku":"802009","bg":"#0d2455","desktop":"/assets/v17/7a31c925c7ea18f207dbe7b8.webp","mobile":"/assets/v17/f81214ff347363f9ab42d5a6.webp"}];
const heroScenes=V9_SCENES;
const heroArt=$('hero-scenes');
heroArt.innerHTML=heroScenes.map((scene,i)=>'<div class="hero-scene'+(i===0?' is-active':'')+'" aria-hidden="'+(i!==0)+'" style="background:'+scene.bg+'"><picture><source media="(max-width:599px)"><img alt="'+esc(scene.name+' — KAAPAV fashion jewellery campaign')+'" decoding="async" '+(i===0?'fetchpriority="high"':'loading="lazy"')+'></picture></div>').join('');
function v9LoadScene(i){
 const n=heroArt.children[i];if(!n||n.classList.contains('is-loaded'))return;
 const s=heroScenes[i];n.querySelector('source').srcset=s.desktop;n.querySelector('img').src=s.desktop;n.style.setProperty('--v9-mobile-bg','url("'+s.mobile+'" )');n.style.setProperty('--kpv-original-campaign','url("'+s.desktop+'")');n.classList.add('is-loaded')
}
$('hero-dots').innerHTML=heroScenes.map((s,i)=>'<button aria-label="View '+esc(s.name)+'" data-hero-scene="'+i+'" class="'+(i===0?'active':'')+'"></button>').join('');
const v171SaveData=!!(navigator.connection?.saveData||/^(slow-2g|2g)$/.test(navigator.connection?.effectiveType||''));
let heroIndex=0,heroRunning=!reduceMotion.matches&&!v171SaveData,heroTimer,v9Preload;
function heroGo(i){
 heroIndex=modulo(i,heroScenes.length);v9LoadScene(heroIndex);
 document.querySelectorAll('.hero-scene').forEach((n,j)=>{n.classList.toggle('is-active',j===heroIndex);n.setAttribute('aria-hidden',j!==heroIndex)});
 document.querySelectorAll('[data-hero-scene]').forEach((n,j)=>{n.classList.toggle('active',j===heroIndex);n.setAttribute('aria-pressed',String(j===heroIndex))});
 const scene=heroScenes[heroIndex];$('hero-scene-title').textContent=scene.name;$('v9-hero-tagline').textContent=scene.tagline;
 const btn=$('v9-campaign-shop');btn.textContent=scene.sku?'Shop this design →':'Shop jewellery →';
 clearTimeout(v9Preload);if(heroRunning&&!v171SaveData)v9Preload=setTimeout(()=>{if(!document.hidden&&!$('main').hidden&&!document.querySelector('.hero').classList.contains('v4-offscreen'))v9LoadScene(modulo(heroIndex+1,heroScenes.length))},1800)
}
function heroSchedule(){
 clearInterval(heroTimer);
 if(heroRunning)heroTimer=setInterval(()=>{if(!document.hidden&&!document.querySelector('.hero').classList.contains('v4-offscreen')&&!document.querySelector('.hero').matches(':focus-within'))heroGo(heroIndex+1)},7000);
 $('motion-toggle').innerHTML=icon(heroRunning?'pause':'play');$('motion-toggle').setAttribute('aria-label',heroRunning?'Pause campaign animation':'Play campaign animation');document.querySelector('.hero').classList.toggle('paused',!heroRunning);
}
$('hero-dots').addEventListener('click',e=>{const b=e.target.closest('[data-hero-scene]');if(b){heroGo(Number(b.dataset.heroScene));heroSchedule()}});
$('motion-toggle').addEventListener('click',()=>{heroRunning=!heroRunning;heroSchedule()});
$('v9-hero-prev').addEventListener('click',()=>{heroGo(heroIndex-1);heroSchedule()});
$('v9-hero-next').addEventListener('click',()=>{heroGo(heroIndex+1);heroSchedule()});
$('v9-campaign-shop').addEventListener('click',()=>{
 const sku=heroScenes[heroIndex].sku;
 if(sku&&products.get(sku)?.stock>0)quickView(sku);
 else {resetCatalogue();$('catalogue').scrollIntoView({behavior:reduceMotion.matches?'auto':'smooth',block:'start'})}
});
document.querySelector('.v9-banner').addEventListener('keydown',e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();heroGo(heroIndex+(e.key==='ArrowRight'?1:-1));heroSchedule()}});
heroGo(0);heroSchedule();

// Style studio: drag selectable actual-product look collages, synchronized live product panel.
let lookDeck;
function fillLookPanel(){
 const l=LOOKS[state.look];$('look-title').textContent=l.name;$('look-desc').textContent=l.copy;
 $('look-tabs').innerHTML=LOOKS.map((x,i)=>'<button class="chip" data-look="'+i+'" aria-pressed="'+(state.look===i)+'">'+esc(x.label)+'</button>').join('');
 $('look-products').innerHTML=l.items.map(s=>{const p=products.get(s), active=state.wishlist.includes(s);return '<div class="look-product"><button class="product-open" data-quick="'+s+'" aria-label="View '+esc(title(p))+'">'+imageHTML(p)+'</button><div><small>'+p.category+'</small><h4><button style="background:none;border:0;color:inherit;padding:0;text-align:left" data-quick="'+s+'">'+esc(title(p))+'</button></h4><div class="price">'+money(p.price)+'</div></div><button class="plus-btn" data-add="'+s+'" aria-label="Add '+esc(title(p))+'">+</button></div>'}).join('');
 $('look-total').textContent=money(l.items.reduce((sum,s)=>sum+products.get(s).price,0))
}
function buildLookDeck(){lookDeck=new MotionDeck($('look-board'),LOOKS.map(l=>'<button class="deck-card look-frame" aria-label="'+esc(l.name)+'"><div class="look-photos">'+l.items.map(productShot).join('')+'</div><span class="look-card-name">'+esc(l.name)+'</span><span class="look-focus">3-piece edit</span></button>'),cfg('look-deck',{start:0,spacing:.82,scale:.15,fade:.23,blur:1.4,yaw:13,arc:8,change:i=>{state.look=i;state.selectedLook=0;fillLookPanel()}}))}
function chooseLookV2(i,go=false){if(!LOOKS[i])return;lookDeck.go(i);if(go)$('look').scrollIntoView({behavior:reduceMotion.matches?'auto':'smooth'})}
// Curved category gallery, original KAAPAV colours.
const tones=['#713746','#a47b48','#575b47','#705364','#6b746e','#926347'];
let collectionDeck=new MotionDeck($('collection-deck'),CATEGORIES.map((k,i)=>{const p=products.get(categoryFeature[k]);return '<button class="deck-card collection-card" style="--tone:'+tones[i]+'" aria-label="'+k+'"><span class="card-label">'+k+'</span>'+imageHTML(p)+'<span class="card-foot">Explore '+k.toLowerCase()+' <b>→</b></span></button>'}),cfg('collection',{start:1,spacing:.88,rotate:6,yaw:8,arc:5,scale:.075,fade:.07,change:i=>{$('collection-action').textContent='Shop '+CATEGORIES[i].toLowerCase()+' →'},activate:i=>setCategory(CATEGORIES[i],true)}));
$('collection-action').addEventListener('click',()=>setCategory(CATEGORIES[collectionDeck.index],true));
// Product rail: mouse grab (native touch scrolling), staggered entry and product pickup.
let railBusy=false,railIndex=0,quickList=[];
const originalCatalogue=renderCatalogue;
renderCatalogue=function(){originalCatalogue();quickList=[...$('product-rail').querySelectorAll('.product [data-quick]')].filter((x,i,a)=>a.findIndex(y=>y.dataset.quick===x.dataset.quick)===i).map(x=>x.dataset.quick);$('product-rail').querySelectorAll('.product').forEach((n,i)=>{n.classList.add('show-enter');n.style.setProperty('--delay',Math.min(i,7)*45+'ms');n.addEventListener('animationend',()=>n.classList.remove('show-enter'),{once:true});if(reduceMotion.matches)n.classList.remove('show-enter')})}
const rail=$('product-rail');let railDown=false,railX=0,railStart=0,railMoved=false,railSuppress=false;
rail.addEventListener('pointerdown',e=>{if(e.pointerType!=='mouse'||e.button!==0||e.target.closest('.wish,[data-add],[data-card-photo]'))return;railDown=true;railX=e.clientX;railStart=rail.scrollLeft;railMoved=false});
rail.addEventListener('pointermove',e=>{if(!railDown)return;if(Math.abs(e.clientX-railX)>8){railMoved=true;rail.classList.add('dragging');try{rail.setPointerCapture(e.pointerId)}catch{};rail.scrollLeft=railStart-(e.clientX-railX)}});
function releaseRail(){if(!railDown)return;railDown=false;rail.classList.remove('dragging');if(railMoved){railSuppress=true;setTimeout(()=>railSuppress=false,300)}}
rail.addEventListener('pointerup',releaseRail);rail.addEventListener('pointercancel',releaseRail);rail.addEventListener('lostpointercapture',releaseRail);window.addEventListener('pointerup',releaseRail);rail.addEventListener('dragstart',e=>e.preventDefault());rail.addEventListener('click',e=>{if(railSuppress){e.stopImmediatePropagation();e.preventDefault()}},true);
const originalQuick=quickView;let viewingSku='';
quickView=function(sku){if(!products.has(sku))return;viewingSku=sku;originalQuick(sku);const list=typeof fullFiltered!=='undefined'&&fullFiltered.some(x=>x.sku===sku)?fullFiltered.map(x=>x.sku):quickList.includes(sku)?quickList:CAT.map(x=>x.sku);let i=list.indexOf(sku);const nav=document.createElement('div');nav.className='quick-nav';nav.innerHTML='<button class="arrow-btn" id="quick-prev" aria-label="Previous jewellery">←</button><span>'+ (i+1)+' of '+list.length+'</span><button class="arrow-btn" id="quick-next" aria-label="Next jewellery">→</button>';$('quick-content').querySelector('.quick-info').append(nav);$('quick-prev').addEventListener('click',()=>quickView(list[modulo(i-1,list.length)]));$('quick-next').addEventListener('click',()=>quickView(list[modulo(i+1,list.length)]));}
// The occasions carousel: shop cohesive product edits without inventing model imagery.
let occasionDeck=new MotionDeck($('editorial-deck'),LOOKS.map(l=>'<button class="deck-card editorial-card" aria-label="'+esc(l.name)+'">'+productShot(l.items[1])+'<span>'+esc(l.name)+'</span></button>'),cfg('editorial',{start:2,spacing:.89,rotate:5.8,yaw:6,arc:6,scale:.10,fade:.13,change:i=>{$('editorial-name').textContent=LOOKS[i].name;$('editorial-amount').textContent=money(LOOKS[i].items.reduce((a,s)=>a+products.get(s).price,0))+' · '+LOOKS[i].items.length+' pieces'},activate:i=>chooseLookV2(i,true)}));
$('editorial-action').addEventListener('click',()=>chooseLookV2(occasionDeck.index,true));
// Silent photo film, with opposing strips and direct product access.
const filmShots=[{sku:'802003',name:'Butterflies in bloom'},{sku:'501019',name:'A graceful detail'},{sku:'602001',name:'A touch of green'},{sku:'701011',name:'A little radiance'},{sku:'202003',name:'Flutter and shine'}];
$('film-shots').innerHTML=filmShots.map((s,i)=>'<div class="shot '+(i===0?'active':'')+'">'+productShot(s.sku)+'</div>').join('');
const leftFilm=['501002','302018','801016','701036'],rightFilm=['201033','802010','501025','601013'];
$('film-left').innerHTML=[...leftFilm,...leftFilm].map(productShot).join('');$('film-right').innerHTML=[...rightFilm,...rightFilm].map(productShot).join('');
let filmIndex=0,filmPlaying=!reduceMotion.matches,filmTimer,filmVisible=false;
function filmGo(i){filmIndex=modulo(i,filmShots.length);$('film-shots').querySelectorAll('.shot').forEach((n,j)=>n.classList.toggle('active',j===filmIndex));$('film-title').textContent=filmShots[filmIndex].name;$('film-shop').textContent='Shop this piece · '+money(products.get(filmShots[filmIndex].sku).price)}
function syncFilm(){clearInterval(filmTimer);$('film').classList.toggle('film-paused',!filmPlaying||!filmVisible);$('film-toggle').innerHTML=icon(filmPlaying?'pause':'play');$('film-toggle').setAttribute('aria-label',filmPlaying?'Pause photo film':'Play photo film');if(filmPlaying&&filmVisible)filmTimer=setInterval(()=>{if(!document.hidden)filmGo(filmIndex+1)},4900)}
$('film-toggle').addEventListener('click',()=>{filmPlaying=!filmPlaying;syncFilm()});$('film-shop').addEventListener('click',()=>quickView(filmShots[filmIndex].sku));$('film-next').addEventListener('click',()=>{filmGo(filmIndex+1);syncFilm()});filmGo(0);
// A horizontal drag over the film preview advances the photo; vertical scroll remains native.
{const frame=$('film-shots');let gesture=null;
 frame.addEventListener('pointerdown',e=>{if(e.isPrimary&&e.button===0)gesture={id:e.pointerId,x:e.clientX,y:e.clientY}},{passive:true});
 frame.addEventListener('pointercancel',e=>{if(gesture?.id===e.pointerId)gesture=null},{passive:true});
 frame.addEventListener('pointerup',e=>{if(gesture?.id!==e.pointerId)return;const dx=e.clientX-gesture.x,dy=e.clientY-gesture.y;gesture=null;if(Math.abs(dx)>32&&Math.abs(dx)>Math.abs(dy)*1.25){filmGo(filmIndex+(dx<0?1:-1));syncFilm()}},{passive:true});
}
$('film').dataset.filmReady='true';
if('IntersectionObserver' in window){new IntersectionObserver(entries=>{filmVisible=entries[0].isIntersecting;syncFilm()},{threshold:.15}).observe($('film'));}else{filmVisible=true;syncFilm();}
// Coverflow with playable fullscreen photo stories (not video).
STORIES.push({title:'Modern layers',sku:'301021',copy:'Layered star charms with an artificial yellow-gold finish.'},{title:'The butterfly edit',sku:'802003',copy:'Colourful enamel butterfly charms with crystal accents.'},{title:'Petals and pearls',sku:'501021',copy:'Butterfly floral pearl earrings.'},{title:'Colour in motion',sku:'802009',copy:'Blue butterfly bloom pendant set.'});
let storyDeck=new MotionDeck($('story-grid'),STORIES.map((s,i)=>{const p=products.get(s.sku);return '<button class="deck-card story-card" aria-label="Open '+esc(s.title)+' photo story">'+imageHTML(p)+'<span class="story-time"></span><span class="story-play">'+icon('play')+'</span><div class="story-caption"><small>KAAPAV photo story</small><h3>'+esc(s.title)+'</h3><span class="story-price">'+money(p.price)+' · Explore →</span></div></button>'}),cfg('stories',{start:1,spacing:.82,yaw:19,rotate:1.5,arc:3,scale:.15,fade:.13,activate:i=>showStory(i)}));
$('play-story').addEventListener('click',()=>showStory(storyDeck.index));
// Fan of genuine KAAPAV necklace and pendant sets.
const premiumProducts=CAT.filter(p=>p.category==='Sets');
let premiumDeck=new MotionDeck($('premium-deck'),premiumProducts.map(p=>'<button class="deck-card premium-card" aria-label="'+esc(title(p))+'">'+imageHTML(p)+'</button>'),cfg('premium',{start:2,spacing:.85,rotate:9,yaw:10,arc:10,scale:.13,fade:.17,blur:.24,change:i=>{const p=premiumProducts[i];$('premium-title').textContent=title(p);$('premium-price').textContent=money(p.price);$('premium-add').dataset.add=p.sku;$('premium-view').dataset.quick=p.sku},activate:i=>quickView(premiumProducts[i].sku)}));
// Visual builder: actual SKU images as swatches; selected pieces animate into the display.
let activeSlot=0,lastBuilder=['','',''],builderQuery='';
function renderBuilderV2(){
 $('builder-fields').innerHTML='<div class="swatch-tabs">'+BUILDER.map((b,i)=>'<button class="chip" data-slot="'+i+'" aria-pressed="'+(activeSlot===i)+'">'+esc(b.label)+'</button>').join('')+'</div><input class="builder-search" id="builder-search" type="search" aria-label="Search pieces for this slot" placeholder="Search pieces…" value="'+esc(builderQuery)+'"><div class="builder-filter-note" id="builder-filter-note"></div><div class="swatches">'+CAT.filter(p=>BUILDER[activeSlot].allowed.includes(p.category)).map(p=>'<button class="swatch" data-swatch="'+p.sku+'" aria-pressed="'+(state.builder[activeSlot]===p.sku)+'" aria-label="'+esc(title(p))+' · '+money(p.price)+'" title="'+esc(title(p))+' · '+money(p.price)+'">'+imageHTML(p)+'</button>').join('')+'</div><p class="swatch-desc">'+(products.has(state.builder[activeSlot])?esc(title(products.get(state.builder[activeSlot])))+' · '+money(products.get(state.builder[activeSlot]).price):'Choose '+esc(BUILDER[activeSlot].label.toLowerCase())+' to start your edit.')+'</p>';
 if(!$('builder-stage').children.length){$('builder-stage').innerHTML=BUILDER.map((b,i)=>'<div class="slot" data-slot-stage="'+i+'"><span class="slot-label">'+esc(b.label)+'</span><button type="button" class="slot-picture" disabled aria-label="No jewellery selected"><span>+</span></button><p>Choose a piece</p></div>').join('')}
 BUILDER.forEach((b,i)=>{const n=$('builder-stage').querySelector('[data-slot-stage="'+i+'"]'),p=products.get(state.builder[i]);if(lastBuilder[i]!==state.builder[i]||!n.dataset.ready){n.dataset.ready='1';n.classList.toggle('chosen',Boolean(p));const picture=n.querySelector('.slot-picture');picture.innerHTML=p?imageHTML(p):'<span>+</span>';picture.disabled=!p;if(p){picture.dataset.quick=p.sku;picture.setAttribute('aria-label','Preview '+title(p));picture.title='View product details';}else{delete picture.dataset.quick;picture.setAttribute('aria-label','No jewellery selected');picture.removeAttribute('title');}n.querySelector('p').textContent=p?title(p):'Choose a piece';n.querySelector('.slot-remove')?.remove();if(p){const r=document.createElement('button');r.className='slot-remove';r.dataset.removeSlot=i;r.setAttribute('aria-label','Remove '+b.label);r.textContent='×';n.append(r)}}});
 lastBuilder=[...state.builder];applySwatchFilter();const picked=state.builder.filter(s=>products.has(s));$('builder-total').textContent=money(picked.reduce((a,s)=>a+products.get(s).price,0));$('builder-count').textContent=picked.length+' of 3 pieces selected';$('builder-add').disabled=!picked.length;
}
$('builder-fields').addEventListener('click',e=>{let b=e.target.closest('button');if(!b)return;if(b.dataset.slot!==undefined){activeSlot=Number(b.dataset.slot);builderQuery='';renderBuilderV2()}else if(b.dataset.swatch){const sku=b.dataset.swatch;if(!products.has(sku))return;state.builder[activeSlot]=sku;renderBuilderV2();const next=Array.from($('builder-fields').querySelectorAll('[data-swatch]')).find(n=>n.dataset.swatch===sku);next?.focus({preventScroll:true});quickView(sku)}});
function applySwatchFilter(){let n=0;const v=builderQuery.trim().toLowerCase();document.querySelectorAll('#builder-fields [data-swatch]').forEach(b=>{const p=products.get(b.dataset.swatch);let visible=!v||(p.name+' '+p.sku).toLowerCase().includes(v);b.hidden=!visible;if(visible)n++});const label=$('builder-filter-note');if(label)label.textContent=n+' matching designs';}
$('builder-fields').addEventListener('input',e=>{if(e.target.id==='builder-search'){builderQuery=e.target.value;applySwatchFilter()}});
renderBuilder=renderBuilderV2;chooseLook=chooseLookV2;renderLook=fillLookPanel;
// Scroll reveal and floating header motion; both degrade gracefully for reduced motion.
const revealNodes=[...document.querySelectorAll('.section-head,.category-grid,.look-layout,.shelf,.film-layout,.builder-layout,.premium-meta')].filter(node=>!node.closest('#film'));
if(!reduceMotion.matches&&'IntersectionObserver' in window){const io=new IntersectionObserver(entries=>{for(const en of entries)if(en.isIntersecting){en.target.classList.add('in-view');io.unobserve(en.target)}},{threshold:.07,rootMargin:'0px 0px 22px 0px'});revealNodes.forEach(n=>{n.classList.add('motion-reveal');io.observe(n)})}
window.addEventListener('scroll',()=>document.querySelector('.header').classList.toggle('scrolled',scrollY>60),{passive:true});
setTimeout(()=>document.querySelector('.intro')?.remove(),1250);
buildLookDeck();renderCategories();renderCatalogue();renderBuilder();updateCounts();
// Add a little shopping feedback without altering cart transaction semantics.
const bagCount=$('bag-count');new MutationObserver(()=>{if(!reduceMotion.matches)bagCount.animate([{transform:'scale(1)'},{transform:'scale(1.4)'},{transform:'scale(1)'}],{duration:380})}).observe(bagCount,{childList:true});
$('collection-deck').addEventListener('pointermove',e=>{if(reduceMotion.matches||e.pointerType!=='mouse'||collectionDeck.drag)return;const n=e.target.closest('.collection-card.is-centre');if(!n)return;const r=n.getBoundingClientRect();n.classList.add('tilting');n.style.setProperty('--tiltx',((.5-(e.clientY-r.top)/r.height)*12)+'deg');n.style.setProperty('--tilty',(((e.clientX-r.left)/r.width-.5)*15)+'deg')});
$('collection-deck').addEventListener('pointerleave',()=>{document.querySelectorAll('.collection-card').forEach(n=>{n.classList.remove('tilting');n.style.setProperty('--tiltx','0deg');n.style.setProperty('--tilty','0deg')})});


// Full-catalogue discovery engine. All data below comes from the read-only D1 snapshot.
const DESIGN_TAG_KEYWORDS = {
      'elegant': ['solitaire', 'halo', 'pearl', 'clover', 'classic', 'grace', 'crystal', 'elegant'],
      'colourful': ['emerald', 'sapphire', 'ruby', 'rose', 'aqua', 'black', 'pastel', 'green', 'colourful', 'pink', 'color'],
      'contemporary': ['geometric', 'openwork', 'bangle', 'bolo', 'cluster', 'contemporary', 'charm', 'bar'],
      'subtle': ['stud', 'minimal', 'delicate', 'dainty', 'subtle', 'simple', 'chain', 'small'],
      'fashion': ['statement', 'evil eye', 'butterfly', 'hoop', 'drop', 'set', 'station', 'fashion', 'trend'],
      'modern': ['prism', 'asymmetrical', 'square', 'lariat', 'modern', 'magnetic', 'sleek', 'trend']
    };
const catalogueState={category:'All',finish:'All',price:'All',sort:'curated',theme:'All',style:'all',q:'',limit:20};
const themes={Butterfly:/butterfl/i,Pearl:/pearl|mother of pearl|\bmop\b/i,Crystal:/crystal|zirconia|sparkling|solitaire/i,Colour:/turquoise|blue|pink|green|emerald|red|ruby|aqua|lavender|pastel|malachite|mint|blush|peach/i,Floral:/flor|flower|blossom|daisy|sunflower|clover/i};
const themeNames=['All',...Object.keys(themes)];
const searchable=p=>[p.name,p.category,p.sku,p.description].join(' ').toLowerCase();
const rankCurated=p=>{let i=INITIAL_FEATURED.indexOf(p.sku);return i<0?999:i};
let fullFiltered=CAT.slice();
let recent=load('kaapav-stage-recent-v17',[]);if(!Array.isArray(recent))recent=[];recent=[...new Set(recent.filter(s=>products.has(s)))].slice(0,10);
function getFullFiltered(){
 let list=CAT.filter(p=>(catalogueState.category==='All'||p.category===catalogueState.category)&&(catalogueState.finish==='All'||finish(p).toLowerCase().startsWith(catalogueState.finish.toLowerCase()))&&(catalogueState.price==='All'||p.price<=Number(catalogueState.price))&&(catalogueState.theme==='All'||themes[catalogueState.theme]?.test(p.name))&&(catalogueState.style==='all'||DESIGN_TAG_KEYWORDS[catalogueState.style]?.some(k=>(p.name+' '+(p.description||'')+' '+finish(p)+' '+p.category).toLowerCase().includes(k)))&&(!catalogueState.q||catalogueState.q.toLowerCase().trim().split(/\s+/).every(t=>searchable(p).includes(t))));
 if(catalogueState.sort==='low')list.sort((a,b)=>a.price-b.price||a.name.localeCompare(b.name));else if(catalogueState.sort==='high')list.sort((a,b)=>b.price-a.price||a.name.localeCompare(b.name));else if(catalogueState.sort==='name')list.sort((a,b)=>a.name.localeCompare(b.name));else if(catalogueState.sort==='new')list.sort((a,b)=>(b.arrival||0)-(a.arrival||0)||a.name.localeCompare(b.name));else if(catalogueState.sort==='stock')list.sort((a,b)=>b.stock-a.stock||a.name.localeCompare(b.name));else list.sort((a,b)=>rankCurated(a)-rankCurated(b)||(b.arrival||0)-(a.arrival||0)||a.name.localeCompare(b.name));
 return list;
}
function drawFullFilters(){
 $('full-categories').innerHTML=['All',...new Set([...CATEGORIES,...CAT.map(p=>p.category)])].map(c=>'<button class="chip" data-full-category="'+esc(c)+'" aria-pressed="'+(catalogueState.category===c)+'">'+esc(c)+'<span class="cat-n">'+(c==='All'?CAT.length:CAT.filter(p=>p.category===c).length)+'</span></button>').join('');
 $('full-themes').innerHTML='<span>Shop by motif</span>'+themeNames.map(t=>'<button class="chip" data-theme="'+esc(t)+'" aria-pressed="'+(t===catalogueState.theme)+'">'+esc(t)+'</button>').join('');
}
function renderFullCatalogue(reset=true){
 if(reset)catalogueState.limit=20;fullFiltered=getFullFiltered();
 const showing=Math.min(fullFiltered.length,catalogueState.limit);
 $('full-grid').innerHTML=fullFiltered.length?fullFiltered.slice(0,showing).map(productCard).join(''):'<div class="catalogue-empty"><h3>No jewellery found</h3><p>Try a different search or clear your filters.</p><button class="btn btn-outline" data-reset-catalogue>Clear filters</button></div>';
 $('full-results').textContent=fullFiltered.length+' designs'+(catalogueState.category!=='All'?' · '+catalogueState.category:'')+(catalogueState.style!=='all'?' · '+catalogueState.style[0].toUpperCase()+catalogueState.style.slice(1):'');
 $('full-showing').textContent='Showing '+showing+' of '+fullFiltered.length+' designs';
 $('full-progress').max=Math.max(1,fullFiltered.length);$('full-progress').value=showing;$('full-more').hidden=showing>=fullFiltered.length;
 $('full-more').textContent='Show '+Math.min(20,Math.max(0,fullFiltered.length-showing))+' more designs ↓';
 $('full-progress').hidden=!fullFiltered.length;$('full-showing').hidden=!fullFiltered.length;drawFullFilters();
}
function resetCatalogue(){
 Object.assign(catalogueState,{category:'All',finish:'All',price:'All',sort:'curated',theme:'All',style:'all',q:'',limit:20});
 $('full-search').value='';$('full-finish').value='All';$('full-price').value='All';$('full-sort').value='curated';renderFullCatalogue();
}
function syncCatalogueCategory(c){if(c==='₹499 and below'){catalogueState.category='All';catalogueState.price='499';$('full-price').value='499'}else{catalogueState.category=c;catalogueState.price='All';$('full-price').value='All'}catalogueState.theme='All';catalogueState.style='all';catalogueState.q='';catalogueState.finish='All';$('full-search').value='';$('full-finish').value='All';renderFullCatalogue()}
$('full-categories').addEventListener('click',e=>{const b=e.target.closest('[data-full-category]');if(b){catalogueState.category=b.dataset.fullCategory;renderFullCatalogue()}});
$('full-themes').addEventListener('click',e=>{const b=e.target.closest('[data-theme]');if(b){catalogueState.theme=b.dataset.theme;renderFullCatalogue()}});
$('full-search').addEventListener('input',e=>{catalogueState.q=e.target.value;renderFullCatalogue()});
$('full-finish').addEventListener('change',e=>{catalogueState.finish=e.target.value;renderFullCatalogue()});
$('full-price').addEventListener('change',e=>{catalogueState.price=e.target.value;renderFullCatalogue()});
$('full-sort').addEventListener('change',e=>{catalogueState.sort=e.target.value;renderFullCatalogue()});
$('full-more').addEventListener('click',()=>{const old=Number($('full-grid').children.length);catalogueState.limit+=20;const list=getFullFiltered();$('full-grid').insertAdjacentHTML('beforeend',list.slice(old,catalogueState.limit).map(productCard).join(''));const n=Math.min(list.length,catalogueState.limit);$('full-showing').textContent='Showing '+n+' of '+list.length+' designs';$('full-progress').value=n;$('full-more').hidden=n>=list.length;$('full-more').textContent='Show '+Math.min(20,Math.max(0,list.length-n))+' more designs ↓'});
document.addEventListener('click',e=>{if(e.target.closest('[data-reset-catalogue]'))resetCatalogue()});
$('catalogue-link').addEventListener('click',()=>{syncCatalogueCategory(state.category);$('catalogue').scrollIntoView({behavior:reduceMotion.matches?'auto':'smooth'})});
function renderRecent(){
 $('recent-strip').hidden=!recent.length;
 $('recent-list').innerHTML=recent.map(s=>{let p=products.get(s);return '<button class="recent-item" data-quick="'+s+'">'+imageHTML(p)+'<div><h4>'+esc(title(p))+'</h4><b>'+money(p.price)+'</b></div></button>'}).join('');
}
function recordRecent(s){recent=[s,...recent.filter(i=>i!==s)].slice(0,10);try{localStorage.setItem('kaapav-stage-recent-v17',JSON.stringify(recent))}catch{}renderRecent()}
function relatedProducts(p){
 let key=Object.entries(themes).filter(([k,re])=>re.test(p.name)).map(([k])=>k);
 return CAT.filter(q=>q.sku!==p.sku&&q.stock>0).sort((a,b)=>{
  let score=q=>(q.category===p.category?6:0)+(finish(q)===finish(p)?3:0)+key.filter(k=>themes[k].test(q.name)).length*2;
  return score(b)-score(a)||b.stock-a.stock||a.name.localeCompare(b.name)
 }).slice(0,4)
}
/* Primary and alternate photos are from the same actual SKU. Embedded low-weight preview
   photos make the standalone file viewable offline; full original images load only in details. */
let v6PhotoToken=0,v6GalleryIndex=0,v6GallerySku='',v6Pending=null;
function v6Preview(p,i){return (i===0?p.img:p.previewPhotos[i-1])||p.photos[i]}
function showQuickPhoto(sku,index){
 const p=products.get(sku),img=$('quick-photo');if(!p||!img)return;
 index=modulo(index,p.photos.length);v6GalleryIndex=index;v6GallerySku=sku;
 const token=++v6PhotoToken,stage=$('quick-image-stage'),zoom=$('photo-zoom'),note=$('quick-photo-label');
 stage.classList.remove('zoomed');zoom.textContent='Zoom +';zoom.setAttribute('aria-pressed','false');
 document.querySelectorAll('.quick-thumb').forEach((b,i)=>b.setAttribute('aria-pressed',String(i===index)));
 $('photo-prev').disabled=p.photos.length<2;$('photo-next').disabled=p.photos.length<2;
 const status='Photo '+(index+1)+' of '+p.photos.length;
 $('v6-gallery-count').textContent=(index+1)+' / '+p.photos.length;
 img.alt=p.name+' — photo '+(index+1);img.src=v6Preview(p,index);
 note.textContent=status+' · Loading photo…';stage.setAttribute('aria-busy','true');
 if(img.animate&&!reduceMotion.matches)img.animate([{opacity:.65},{opacity:1}],{duration:240,easing:'ease-out'});
 const original=new Image();original.decoding='async';let timedOut=false;
 const timeout=setTimeout(()=>{if(v6PhotoToken===token&&img.isConnected){timedOut=true;stage.setAttribute('aria-busy','false');note.textContent=status}},4500);
 original.onload=()=>{clearTimeout(timeout);if(v6PhotoToken!==token||!img.isConnected)return;img.src=original.src;if(img.animate&&!reduceMotion.matches)img.animate([{opacity:.8},{opacity:1}],{duration:180,easing:'ease-out'});stage.setAttribute('aria-busy','false');note.textContent=status+' · Original KAAPAV photo'};
 original.onerror=()=>{clearTimeout(timeout);if(v6PhotoToken!==token||!img.isConnected)return;stage.setAttribute('aria-busy','false');note.textContent=status};
 original.src=p.photos[index];
}
function v6SetCardPhoto(media,index){
 const p=products.get(media.dataset.gallerySku);if(!p)return;
 index=modulo(index,p.photos.length);media.dataset.galleryIndex=index;
 const i=media.querySelector('.product-open img');i.src=v6Preview(p,index);i.alt=p.name+' — photo '+(index+1);
 const n=media.querySelector('.v6-card-photo-count');if(n)n.textContent=(index+1)+' / '+p.photos.length;
 if(i.animate&&!reduceMotion.matches)i.animate([{opacity:.55},{opacity:1}],{duration:230,easing:'ease-out'});
}
function v6GalleryEvents(sku){
 const stage=$('quick-image-stage'),p=products.get(sku);
 $('photo-prev').addEventListener('click',()=>showQuickPhoto(sku,v6GalleryIndex-1));
 $('photo-next').addEventListener('click',()=>showQuickPhoto(sku,v6GalleryIndex+1));
 stage.addEventListener('keydown',e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();e.stopPropagation();showQuickPhoto(sku,v6GalleryIndex+(e.key==='ArrowRight'?1:-1))}});
 let start=null;stage.addEventListener('pointerdown',e=>{if(e.target.closest('button')||stage.classList.contains('zoomed')||p.photos.length<2)return;start={x:e.clientX,y:e.clientY,id:e.pointerId};});
 stage.addEventListener('pointerup',e=>{if(!start||start.id!==e.pointerId)return;const dx=e.clientX-start.x,dy=e.clientY-start.y;start=null;if(Math.abs(dx)>35&&Math.abs(dx)>Math.abs(dy)*1.3)showQuickPhoto(sku,v6GalleryIndex+(dx<0?1:-1))});
 stage.addEventListener('pointercancel',()=>start=null);
 stage.addEventListener('dragstart',e=>e.preventDefault());
}
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-card-photo]');if(b){e.preventDefault();e.stopPropagation();let m=b.closest('.product-media');v6SetCardPhoto(m,Number(m.dataset.galleryIndex||0)+Number(b.dataset.cardPhoto));return;}
 const q=e.target.closest('.product-media .product-open[data-quick]');
 if(q){const m=q.closest('.product-media');v6Pending={sku:q.dataset.quick,index:Number(m.dataset.galleryIndex||0)};}
},true);
$('quick-dialog').addEventListener('close',()=>{v6PhotoToken++;v6GallerySku='';v6Pending=null});

const showQuickV2=quickView;
quickView=function(sku){if(!products.has(sku))return;recordRecent(sku);showQuickV2(sku);const p=products.get(sku);const inner=$('quick-content');const strip=document.createElement('div');strip.className='related-strip';strip.innerHTML='<h3>Complete the collection</h3><div class="related-list">'+relatedProducts(p).map(q=>'<button class="related-card" data-quick="'+q.sku+'">'+imageHTML(q)+'<div><span>'+esc(title(q))+'</span><b>'+money(q.price)+'</b></div></button>').join('')+'</div>';inner.append(strip);const start=v6Pending?.sku===sku?v6Pending.index:0;v6Pending=null;showQuickPhoto(sku,start);v6GalleryEvents(sku);$('photo-zoom').addEventListener('click',e=>{const b=e.currentTarget;const active=b.parentElement.classList.toggle('zoomed');b.setAttribute('aria-pressed',String(active));b.textContent=active?'Zoom −':'Zoom +'});inner.querySelectorAll('.quick-thumb').forEach(b=>b.addEventListener('click',()=>showQuickPhoto(sku,Number(b.dataset.photo))))};
const oldSetCategory=setCategory;
setCategory=function(c,go=false){oldSetCategory(c,go);syncCatalogueCategory(c)};
const oldDrawer=renderDrawer;
renderDrawer=function(mode){oldDrawer(mode);if(mode==='bag'){document.querySelectorAll('#drawer-body [data-qty]').forEach(btn=>{let [sku,n]=btn.dataset.qty.split(':');if(Number(n)>0&&state.cart[sku]>=products.get(sku).stock)btn.disabled=true});const f=$('drawer-footer');if(!f.hidden){let note=document.createElement('p');note.className='stock-checkout-note';note.textContent='Current stock and final charges are verified at checkout.';f.prepend(note)}}};
renderFullCatalogue();renderRecent();

document.addEventListener('click',e=>{if(e.target.closest('[data-use-full-search]')){let v=$('search-input')?.value||'';closeDialog('drawer');resetCatalogue();catalogueState.q=v;$('full-search').value=v;renderFullCatalogue();$('catalogue').scrollIntoView({behavior:reduceMotion.matches?'auto':'smooth'})}});
/* Interaction polish: view-aware motion, staggered reveals, and active section navigation. */
(function(){
 const reduce=()=>reduceMotion.matches;
 function softEnter(node,delay=0,dist=10,duration=500){
   if(!node||reduce()||!node.animate)return;
   node.getAnimations().filter(a=>a.id==='v4-reveal').forEach(a=>a.cancel());
   const a=node.animate([{opacity:.44,translate:'0 '+dist+'px'},{opacity:1,translate:'0 0px'}],{duration,delay,easing:'cubic-bezier(.2,.72,.18,1)',fill:'backwards'});a.id='v4-reveal';
 }
 if('IntersectionObserver' in window){
   let cards=new IntersectionObserver(entries=>{let k=0;for(const e of entries){if(!e.isIntersecting)continue;cards.unobserve(e.target);softEnter(e.target,Math.min(k++,4)*48,12,490)}},{threshold:.09,rootMargin:'0px 0px -8px 0px'});
   const addCards=el=>{if(el.nodeType!==1)return;if(el.matches('.product,.category'))cards.observe(el);el.querySelectorAll('.product,.category').forEach(n=>cards.observe(n))};
   ['category-grid','full-grid'].forEach(id=>{const el=$(id);addCards(el);new MutationObserver(rs=>rs.forEach(r=>r.addedNodes.forEach(addCards))).observe(el,{childList:true})});
   const moving=new IntersectionObserver(entries=>entries.forEach(e=>e.target.classList.toggle('v4-offscreen',!e.isIntersecting)),{rootMargin:'60px 0px',threshold:0});
   document.querySelectorAll('.hero,.ticker,.story-section,.builder-section').forEach(n=>moving.observe(n));
 }
 const lookPanel=$('look-products'),lookTabs=$('look-tabs');
 const showSelectedTab=()=>{const a=lookTabs.querySelector('[aria-pressed=true]');if(a){const left=a.offsetLeft-lookTabs.offsetLeft-(lookTabs.clientWidth-a.offsetWidth)/2;lookTabs.scrollTo({left:Math.max(0,left),behavior:reduce()?'auto':'smooth'})}};
 new MutationObserver(()=>{[...lookPanel.children].forEach((n,i)=>softEnter(n,48*i,8,390));showSelectedTab()}).observe(lookPanel,{childList:true});
 const animateText=(node)=>new MutationObserver(()=>softEnter(node,0,5,360)).observe(node,{childList:true});
 ['hero-scene-title','look-title','film-title','editorial-name','premium-title','premium-price','builder-total'].forEach(id=>{const n=$(id);if(n)animateText(n)});
 // Product detail slides: fade actual image when a different photo is shown, no visual jump.
 new MutationObserver(()=>{const q=$('quick-content');if(!$('quick-dialog').open)return;const pic=$('quick-photo');if(pic)softEnter(pic,0,0,350);const info=q.querySelector('.quick-info');softEnter(info,40,8,400);const prev=$('quick-prev'),next=$('quick-next');if(q.querySelector('.quick-nav span')?.textContent.trim()==='1 of 1'){if(prev)prev.disabled=true;if(next)next.disabled=true}}).observe($('quick-content'),{childList:true});
 $('quick-content').addEventListener('click',e=>{if(e.target.closest('.quick-thumb'))softEnter($('quick-photo'),0,0,320)});
 // Navigation highlights the section actually being viewed. One passive scroll callback.
 const links=[...document.querySelectorAll('.nav a[href^="#"]')],targets=links.map(a=>document.querySelector(a.getAttribute('href'))).filter(Boolean);
 let queued=false;const updateNav=()=>{queued=false;let active=null;const line=Math.min(250,innerHeight*.35);for(const s of targets){let r=s.getBoundingClientRect();if(r.top<=line&&r.bottom>line)active=s.id}links.forEach(a=>{if(a.getAttribute('href')==='#'+active)a.setAttribute('aria-current','location');else a.removeAttribute('aria-current')})};
 addEventListener('scroll',()=>{if(!queued){queued=true;requestAnimationFrame(updateNav)}},{passive:true});addEventListener('resize',updateNav,{passive:true});updateNav();
 // Ensure live motion preferences are applied without rebuilding the store.
 reduceMotion.addEventListener?.('change',()=>{if(reduce()){heroRunning=false;filmPlaying=false;heroSchedule();syncFilm();document.querySelectorAll('.motion-reveal').forEach(n=>n.classList.add('in-view'))}});
 // A short bag confirmation pulse reinforces a completed local preview action.
 const bagButton=document.querySelector('[data-open="bag"]');if(bagButton)new MutationObserver(()=>{if(!reduce()&&bagButton.animate)bagButton.animate([{scale:'1'},{scale:'1.12'},{scale:'1'}],{duration:420,easing:'ease-out'})}).observe($('bag-count'),{childList:true});
})();

/* V5 preview: original shopping taxonomy and same local stock-aware commerce flow. */
(function(){
 const styles=Object.keys(DESIGN_TAG_KEYWORDS);
 const label=k=>k==='all'?'All styles':k[0].toUpperCase()+k.slice(1);
 const chip=(k,attr,extra='')=>'<button class="chip" '+attr+'="'+k+'" aria-pressed="'+(catalogueState.style===k)+'">'+label(k)+extra+'</button>';
 const entry=(c)=>'<button data-v5-category="'+esc(c)+'">'+esc(c==='All'?'All jewellery':c)+'<small>'+ (c==='All'?CAT.length:CAT.filter(p=>p.category===c).length)+'</small></button>';
 $('v5-category-menu').innerHTML=['All',...CATEGORIES].map(entry).join('')+'<a href="#featured-bestsellers">Featured Bestsellers <small>→</small></a>';
 $('v5-style-menu').innerHTML=styles.map(k=>'<button data-v5-style="'+k+'" aria-pressed="'+(catalogueState.style===k)+'">'+label(k)+'</button>').join('');
 $('v5-style-bar-chips').innerHTML=['all',...styles].map(k=>chip(k,'data-v5-style')).join('');
 // Original homepage showed these four items. They are a featured edit, not a verified sales ranking.
 const featured=['0202001','301013','501010','701011'].map(s=>products.get(s)).filter(Boolean);
 $('v5-best-grid').innerHTML=featured.map(productCard).join('');
 const previousDraw=drawFullFilters;
 drawFullFilters=function(){previousDraw();$('full-styles').innerHTML=['all',...styles].map(k=>chip(k,'data-style-filter')).join('');document.querySelectorAll('[data-v5-style]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.v5Style===catalogueState.style)))};
 drawFullFilters();
 const rawRenderDrawer=renderDrawer;
 renderDrawer=function(mode){rawRenderDrawer(mode);if(mode==='menu'){
   $('drawer-body').innerHTML='<div class="v5-drawer-menu"><div class="v5-menu-group"><p class="v5-menu-heading">Shop jewellery</p><div class="v5-menu-grid"><button class="v5-menu-wide" data-v5-category="All">All jewellery · '+CAT.length+' designs</button>'+CATEGORIES.map(c=>'<button data-v5-category="'+esc(c)+'">'+esc(c)+'</button>').join('')+'<a href="#featured-bestsellers" data-close="drawer">Featured Bestsellers</a><a href="#categories" data-close="drawer">Collections</a></div></div><div class="v5-menu-group"><p class="v5-menu-heading">Shop by style</p><div class="v5-menu-grid">'+styles.map(k=>'<button data-v5-style="'+k+'">'+label(k)+'</button>').join('')+'</div></div><div class="v5-menu-group"><p class="v5-menu-heading">KAAPAV experience</p><div class="v5-menu-grid"><a href="#look" data-close="drawer">Style Studio</a><a href="#showroom" data-close="drawer">Gallery</a><a href="#stories" data-close="drawer">Stories</a><a href="#builder" data-close="drawer">Build a Look</a></div></div><div class="v5-menu-group"><p class="v5-menu-heading">Your account</p><a href="https://www.kaapav.com/my-account/index.html" target="_blank" rel="noopener">Sign in to KAAPAV ↗</a><a href="https://www.kaapav.com/" target="_blank" rel="noopener" class="v5-app-link">'+icon('bag')+' Install KAAPAV app on the live site ↗</a></div></div>'
 }};
 function closeMenus(){document.querySelectorAll('.v5-nav-menu[open]').forEach(d=>d.open=false);if($('drawer').open&&state.drawer==='menu')closeDialog('drawer')}
 function scrollToCatalogue(){const c=$('catalogue');requestAnimationFrame(()=>c.scrollIntoView({behavior:reduceMotion.matches?'auto':'smooth',block:'start'}))}
 document.addEventListener('click',e=>{
   const b=e.target.closest('[data-v5-style],[data-v5-category],[data-style-filter]');
   if(b){
      if(b.hasAttribute('data-style-filter')){catalogueState.style=b.dataset.styleFilter;renderFullCatalogue();return}
      const v=b.dataset.v5Style,c=b.dataset.v5Category;
      // Navigation starts a fresh filtered browsing session; in-catalogue style chips compose with other filters.
      resetCatalogue();if(v)catalogueState.style=v;if(c)catalogueState.category=c;
      renderFullCatalogue();closeMenus();scrollToCatalogue();return;
   }
   if(!e.target.closest('.v5-nav-menu'))document.querySelectorAll('.v5-nav-menu[open]').forEach(d=>d.open=false);
   if(e.target.closest('.v5-drop a'))closeMenus()
 });
 document.querySelectorAll('.v5-nav-menu').forEach(d=>d.addEventListener('toggle',()=>{if(d.open)document.querySelectorAll('.v5-nav-menu').forEach(a=>{if(a!==d)a.open=false})}));
 document.addEventListener('keydown',e=>{if(e.key==='Escape'){const open=document.querySelector('.v5-nav-menu[open]');if(open){open.open=false;open.querySelector('summary').focus()}}});
 const dock=$('v5-mobile-dock');
 const updateDock=()=>{$('v5-dock-count').textContent=$('bag-count').textContent;};
 new MutationObserver(updateDock).observe($('bag-count'),{childList:true});updateDock();
 const dockLinks=[...dock.querySelectorAll('[data-dock-target]')];let navScheduled=false;
 function dockNav(){navScheduled=false;if(document.getElementById('v10-page')&&!document.getElementById('v10-page').hidden)return;let c=$('catalogue').getBoundingClientRect(),g=$('categories').getBoundingClientRect(),best=$('featured-bestsellers').getBoundingClientRect();let screen=Math.min(200,innerHeight*.3),active='main';if(c.top<=screen&&c.bottom>screen)active='catalogue';else if((g.top<=screen&&g.bottom>screen)||(best.top<=screen&&best.bottom>screen))active='categories';dockLinks.forEach(a=>{let on=a.dataset.dockTarget===active;a.classList.toggle('v5-dock-active',on);if(on)a.setAttribute('aria-current','location');else a.removeAttribute('aria-current')})}
 addEventListener('scroll',()=>{if(!navScheduled){navScheduled=true;requestAnimationFrame(dockNav)}},{passive:true});dockNav();
 // New sections enjoy the same short, accessible stagger used by the V4 catalogue.
 if(!reduceMotion.matches&&'IntersectionObserver' in window){
   const observer=new IntersectionObserver(entries=>{let i=0;for(const e of entries){if(e.isIntersecting){observer.unobserve(e.target);e.target.animate([{opacity:.5,translate:'0 12px'},{opacity:1,translate:'0 0px'}],{duration:530,delay:Math.min(i++,3)*60,easing:'cubic-bezier(.2,.72,.18,1)',fill:'backwards'})}}},{threshold:.12});
   document.querySelectorAll('.v5-best-grid .product,.v5-review-card').forEach(n=>observer.observe(n))
 }
})();


/* V7 conversion enhancements use only verified snapshot catalogue records and local preview cart. */
(function(){
 const FREE_SHIPPING=498;
 const budgetLabels={'All':'Any budget','299':'Up to ₹299','499':'Up to ₹499','549':'Up to ₹549','799':'Up to ₹799'};
 $('v7-budget-list').innerHTML=['All','299','499','549','799'].map(k=>'<button class="chip" data-v7-budget="'+k+'" aria-pressed="'+(catalogueState.price===k)+'">'+budgetLabels[k]+'</button>').join('');
 const previousFilterDraw=drawFullFilters;
 drawFullFilters=function(){previousFilterDraw();document.querySelectorAll('[data-v7-budget]').forEach(b=>b.setAttribute('aria-pressed',String(catalogueState.price===b.dataset.v7Budget)))};
 drawFullFilters();
 // Shipping threshold is the existing public KAAPAV shipping policy; final shipping is computed by the live store.
 const currentSubtotal=()=>Object.entries(state.cart).reduce((n,[sku,q])=>{const p=products.get(sku);return n+(p?p.price*q:0)},0);
 function shippingHTML(){
  const subtotal=currentSubtotal(),left=Math.max(0,FREE_SHIPPING-subtotal),ok=left===0;
  return '<section class="v7-shipping '+(ok?'is-reached':'')+'" aria-label="Free shipping progress"><div class="v7-shipping-head"><strong>'+ (ok?'Free shipping threshold reached!':money(left)+' away from free shipping')+'</strong>'+icon('truck')+'</div><progress aria-label="Progress toward free shipping" max="'+FREE_SHIPPING+'" value="'+Math.min(FREE_SHIPPING,subtotal)+'"></progress><small>Free shipping on orders '+money(FREE_SHIPPING)+' and above across India. Final charges confirmed by the live checkout.</small></section>'
 }
 const earlierDrawer=renderDrawer;
 renderDrawer=function(mode){
   earlierDrawer(mode);
   if(mode==='bag')$('drawer-body').insertAdjacentHTML('afterbegin',shippingHTML());
   if(mode==='search'){
     const q=$('search-input');const box=document.createElement('div');box.className='v7-search-suggest';
     box.innerHTML='<span>Quick searches</span><div class="v7-search-chips">'+['Butterfly','Pearl','Bracelets','Rings','Crystal'].map(t=>'<button data-v7-search="'+t+'">'+t+'</button>').join('')+'</div>';
     $('search-results').before(box)
   }
 };
 const categoriesFor=p=>{
   if(p.category==='Earrings')return [['Necklaces','Pendants'],['Bracelets','Rings']];
   if(['Necklaces','Pendants','Sets'].includes(p.category))return [['Earrings'],['Bracelets','Rings']];
   return [['Earrings'],['Necklaces','Pendants','Sets']];
 };
 function pairings(p){
   const theme=Object.entries(themes).filter(([k,re])=>re.test(p.name)).map(([k])=>k);
   const preference=q=> (finish(q)===finish(p)?10:0)+theme.filter(k=>themes[k].test(q.name)).length*3+Math.min(q.stock,5)*.1 - Math.abs(q.price-p.price)/1000;
   let used=new Set([p.sku]);return categoriesFor(p).map(cats=>{
     const list=CAT.filter(q=>!used.has(q.sku)&&cats.includes(q.category)&&q.stock>0).sort((a,b)=>preference(b)-preference(a)||a.name.localeCompare(b.name));let q=list[0];if(q)used.add(q.sku);return q
   }).filter(Boolean)
 }
 function pairStrip(p){
   const chosen=[p,...pairings(p)];if(chosen.length<2)return null;
   const el=document.createElement('section');el.className='v7-pair-strip';el.setAttribute('aria-label','Complete the look');
   const sum=chosen.reduce((n,q)=>n+q.price,0);
   el.innerHTML='<div class="v7-pair-head"><div><h3>Complete the look.</h3><p>Style pairing from the actual KAAPAV catalogue.</p></div></div><div class="v7-pair-grid">'+chosen.map((q,i)=>'<article class="v7-pair-card"><button class="product-open" data-quick="'+q.sku+'" aria-label="View '+esc(title(q))+'">'+imageHTML(q)+'</button><div class="v7-pair-copy"><small>'+(i===0?'Your selection':esc(q.category))+'</small><span class="v7-pair-title">'+esc(title(q))+'</span><span class="price">'+money(q.price)+'</span></div></article>').join('')+'</div><div class="v7-pair-actions"><div class="v7-pair-total">'+chosen.length+'-piece edit <strong>'+money(sum)+'</strong></div><button class="btn btn-primary" data-v7-pair="'+chosen.map(q=>q.sku).join(',')+'">Add complete look +</button></div>';
   return el
 }
 let activeSku='',addOrigin=null,wishOrigin=null,viewOrigin=null;
 const sticky=$('v7-sticky-buy');
 function updateSticky(){
  const p=products.get(activeSku);if(!p||!$('quick-dialog').open){sticky.hidden=true;return}
  sticky.hidden=false;const inBag=state.cart[p.sku]||0,limit=inBag>=p.stock;
  sticky.innerHTML='<div class="v7-sticky-price"><strong>'+money(p.price)+'</strong><span>'+ (limit?'Available stock in your bag':p.stock===1?'Only 1 left':'Available')+'</span></div>'+
    (limit?'<button class="btn btn-primary" data-open="bag">View bag →</button>':'<button class="btn btn-primary" data-add="'+p.sku+'" data-quick-bag="true">Add to bag +</button>')
 }
 function getOrigin(b,sku){
  const media=b.closest('.product,.related-card,.v7-pair-card,.look-product,.bag-line');
  const img=media?.querySelector('img')||($('quick-dialog').open?$('quick-photo'):null);
  const r=(img||b).getBoundingClientRect();
  return {sku,src:img?.src||products.get(sku)?.img,rect:{x:r.x,y:r.y,width:r.width,height:r.height},inDialog:$('quick-dialog').open||$('drawer').open}
 }
 function flyToBag(origin){
  if(!origin||origin.inDialog||reduceMotion.matches||!origin.src)return;
  const dst=innerWidth<=780?document.querySelector('#v5-mobile-dock [data-open="bag"]'):document.querySelector('.header [data-open="bag"]');
  if(!dst)return;let v=dst.getBoundingClientRect(),r=origin.rect;
  if(r.width<=0||r.height<=0)return;
  let x=r.x+r.width/2-24,y=r.y+r.height/2-24,dx=v.x+v.width/2-24-x,dy=v.y+v.height/2-24-y;
  const clone=document.createElement('img');clone.src=origin.src;clone.className='v7-fly';clone.alt='';clone.setAttribute('aria-hidden','true');clone.style.left=x+'px';clone.style.top=y+'px';document.body.append(clone);
  const a=clone.animate([{transform:'translate(0,0) scale(1)',opacity:.96},{transform:'translate('+(dx*.38)+'px,'+(dy*.26-20)+'px) scale(.82)',opacity:1,offset:.43},{transform:'translate('+dx+'px,'+dy+'px) scale(.27)',opacity:0}],{duration:560,easing:'cubic-bezier(.3,.66,.24,1)'});
  a.finished.catch(()=>{}).finally(()=>clone.remove());
 }
 const earlierBag=changeBag;
 changeBag=function(sku,delta=1,quiet=false){const origin=addOrigin?.sku===sku?addOrigin:null;addOrigin=null;let result=earlierBag(sku,delta,quiet);if(result&&delta>0&&!quiet)flyToBag(origin);updateSticky();return result};
 const earlierWish=toggleWish;
 toggleWish=function(sku){const origin=wishOrigin?.sku===sku?wishOrigin.button:null;wishOrigin=null;earlierWish(sku);const target=origin?.isConnected?origin:document.querySelector('[data-wish="'+CSS.escape(sku)+'"]');if(target&&!reduceMotion.matches&&target.animate)target.animate([{scale:'1'},{scale:'1.19'},{scale:'1'}],{duration:350,easing:'ease-out'})};
 const earlierQuick=quickView;
 quickView=function(sku){
  if(!products.has(sku))return;
  const previous=$('quick-dialog').open,source=viewOrigin?.sku===sku?viewOrigin:null;viewOrigin=null;
  earlierQuick(sku);activeSku=sku;const p=products.get(sku),info=$('quick-content').querySelector('.quick-info');
  const share='https://wa.me/?text='+encodeURIComponent('Take a look at '+p.name+' from KAAPAV: '+productURL(p));
  const support=document.createElement('div');support.innerHTML='<div class="v7-secondary-actions"><a href="'+esc(share)+'" target="_blank" rel="noopener" aria-label="Share this product on WhatsApp">'+icon('chat')+' Share</a><button data-v7-copy="'+esc(sku)+'" aria-label="Copy product link">Copy product link</button></div><details class="v7-product-support"><summary>Delivery &amp; jewellery care</summary><div class="v7-support-copy"><p>Free shipping on orders ₹498 and above across India. <a href="https://www.kaapav.com/shipping-policy/index.html" target="_blank" rel="noopener">Shipping policy</a> · <a href="https://www.kaapav.com/return-policy/index.html" target="_blank" rel="noopener">Returns</a></p><p>General care: keep fashion jewellery dry, avoid direct perfume contact, wipe gently after use and store separately.</p></div></details>';
  const nav=info.querySelector('.quick-nav');while(support.firstChild)info.insertBefore(support.firstChild,nav);
  const related=$('quick-content').querySelector('.related-strip');if(related){related.querySelector('h3').textContent='More like this';const pairing=pairStrip(p);if(pairing)related.before(pairing)}
  updateSticky();
  if(!previous&&source&&!reduceMotion.matches){const image=$('quick-photo');if(image?.animate){const size=image.getBoundingClientRect(),scale=Math.max(.65,Math.min(.94,source.rect.height/(size.height||1)));image.animate([{transform:'scale('+scale+')',opacity:.75},{transform:'scale(1)',opacity:1}],{duration:430,easing:'cubic-bezier(.22,.75,.28,1)'})}}
 };
 $('quick-dialog').addEventListener('close',()=>{if(!$('quick-dialog').open){activeSku='';sticky.hidden=true}});
 
 // Capture genuine action source before V6 delegated handlers run.
 document.addEventListener('click',e=>{const b=e.target.closest('button,a');if(!b)return;if(b.dataset.add)addOrigin=getOrigin(b,b.dataset.add);if(b.dataset.wish)wishOrigin={sku:b.dataset.wish,button:b};if(b.dataset.quick)viewOrigin=getOrigin(b,b.dataset.quick)},true);
 document.addEventListener('click',e=>{
   const b=e.target.closest('[data-v7-budget],[data-v7-search],[data-v7-copy],[data-v7-pair]');
   if(!b)return;
   if(b.dataset.v7Budget){resetCatalogue();catalogueState.price=b.dataset.v7Budget;$('full-price').value=b.dataset.v7Budget;renderFullCatalogue();$('catalogue').scrollIntoView({behavior:reduceMotion.matches?'auto':'smooth',block:'start'})}
   else if(b.dataset.v7Search){const q=$('search-input');if(q){q.value=b.dataset.v7Search;renderSearch(q.value);q.focus()}}
   else if(b.dataset.v7Copy){const p=products.get(b.dataset.v7Copy);if(!p)return;const u=productURL(p);if(navigator.clipboard?.writeText)navigator.clipboard.writeText(u).then(()=>toast('Product link copied')).catch(()=>prompt('Copy this product link',u));else prompt('Copy this product link',u)}
   else if(b.dataset.v7Pair){const ids=b.dataset.v7Pair.split(',').filter(s=>products.has(s));addMany(ids)}
 });
})();


/* Mobile-first filter, card swipe and modal chrome; all original data stays intact. */
(function(){
 const mobile=matchMedia('(max-width:780px)'),tools=document.querySelector('#catalogue .catalogue-tools'),filter=$('v8-filter-toggle');
 function filtersActive(){
  return Number(catalogueState.finish!=='All')+Number(catalogueState.price!=='All')+Number(catalogueState.sort!=='curated')+Number(catalogueState.theme!=='All')+Number(catalogueState.style!=='all');
 }
 function refreshFilter(){const n=filtersActive();filter.querySelector('span').textContent='Filters'+(n?' ('+n+')':'')+' & sort';filter.setAttribute('aria-expanded',String(tools.dataset.v8Expanded==='true'))}
 tools.dataset.v8Expanded='false';
 const priorFilters=drawFullFilters;
 drawFullFilters=function(){priorFilters();refreshFilter()};
 filter.addEventListener('click',()=>{tools.dataset.v8Expanded=String(tools.dataset.v8Expanded!=='true');refreshFilter()});
 refreshFilter();
 // Preserve the V7 exit controls, while keeping the mobile close button outside the scrolling photo/details region.
 const content=$('quick-content'),head=$('v8-mobile-quick-head'),prev=quickView;
 function placeClose(){const button=content.querySelector('.quick-close')||head.querySelector('.quick-close');if(!button)return;if(mobile.matches){head.querySelectorAll('.quick-close').forEach(b=>{if(b!==button)b.remove()});head.append(button)}else{head.querySelectorAll('.quick-close').forEach(b=>{if(b!==button)b.remove()});content.prepend(button)}}
 quickView=function(sku){if(!products.has(sku))return;prev(sku);placeClose();content.scrollTop=0;$('quick-dialog').scrollTop=0};
 mobile.addEventListener('change',placeClose);
 // On touchscreens, swipe a product photo without opening the item or blocking vertical browsing.
 let gesture=null,suppressed=null;
 document.addEventListener('pointerdown',e=>{
   suppressed=null;
   if(!['touch','pen'].includes(e.pointerType))return;
   const art=e.target.closest('.v8-editorial .hero-art');
   if(art&&!e.target.closest('.hero-control,.hero-dots')){gesture={hero:true,card:e.target.closest('.v8-hero-card')||art,id:e.pointerId,x:e.clientX,y:e.clientY};return}
   const card=e.target.closest('.product-media[data-gallery-sku] .product-open');
   if(!card||card.closest('#product-rail'))return;
   const media=card.closest('.product-media'),p=products.get(media.dataset.gallerySku);
   if(!p||p.photos.length<2)return;
   gesture={media,card,id:e.pointerId,x:e.clientX,y:e.clientY}
 },{passive:true});
 document.addEventListener('pointercancel',()=>{gesture=null},{passive:true});
 document.addEventListener('pointerup',e=>{
   if(!gesture||gesture.id!==e.pointerId)return;
   const g=gesture;gesture=null;const dx=e.clientX-g.x,dy=e.clientY-g.y;
   if(Math.abs(dx)>35&&Math.abs(dx)>Math.abs(dy)*1.4&&(g.hero||g.media.isConnected)){
    if(g.hero){heroGo(heroIndex+(dx<0?1:-1));heroSchedule()}else v6SetCardPhoto(g.media,Number(g.media.dataset.galleryIndex)+(dx<0?1:-1));suppressed={card:g.card,time:performance.now()};
   }
 },{passive:true});
 document.addEventListener('click',e=>{if(suppressed&&performance.now()-suppressed.time<600&&suppressed.card.contains(e.target)){e.preventDefault();e.stopImmediatePropagation();suppressed=null}},true);
 // The brand panel now also uses the actual matching jewellery photograph, not an illustrated campaign asset.
 const p=products.get('801005'),panel=document.querySelector('.brand-panel-img');
 if(p&&panel){panel.style.backgroundImage='url("'+v6Preview(p,1)+'")';panel.setAttribute('aria-label','Actual KAAPAV Concentric Circle Crystal Pendant and Earrings Set')}
})();


/* Read-only live catalogue sync. No administration, order or inventory writes. */
(function(){
 'use strict';
 const API='https://wa.kaapav.com/api/catalogue', INTERVAL=60000;
 let busy=false,lastAttempt=0,lastSuccess=0,validFeed=false;
 const firstSeen=new Map(CAT.map(p=>[p.sku,0]));
 const allowedPhotoHosts=new Set(['pub-e8a17aa027ff420f83623e808512141f.r2.dev','www.kaapav.com','kaapav.com','catalogue.kaapav.com']);
 const cleanPhoto=value=>{
   if(typeof value!=='string'||!value.trim())return '';
   try {const u=new URL(value);if(u.protocol!=='https:'||(!allowedPhotoHosts.has(u.hostname)&&!u.hostname.endsWith('.kaapav.com')))return '';return u.href.replace(/"/g,'%22').replace(/'/g,'%27').replace(/\(/g,'%28').replace(/\)/g,'%29')} catch{return ''}
 };
 const photosMatch=(a,b)=>{try{return decodeURIComponent(a)===decodeURIComponent(b)}catch{return a===b}};
 const jsonList=value=>{if(Array.isArray(value))return value;if(typeof value==='string'){try{const v=JSON.parse(value);return Array.isArray(v)?v:[]}catch{}}return []};
 const arrivalDate=r=>{
   for(const value of [r.created_at,r.createdAt,...jsonList(r.tags)]){
     if(typeof value==='string'&&/^\d{4}-\d{2}-\d{2}(?:[ T]|$)/.test(value)){const t=Date.parse(value.replace(' ','T'));if(Number.isFinite(t))return t}
   }return 0
 };
 function normalize(r,old){
   const sku=String(r.sku??'').trim(),name=String(r.name??'').trim(),cat=String(r.category??'').trim();
   if(!/^[A-Za-z0-9_-]{1,64}$/.test(sku)||!name||!cat||!/^[\p{L}\p{N} &()/-]{1,60}$/u.test(cat))throw Error('Invalid public product record');
   const primary=cleanPhoto(r.image_url),all=[primary,...jsonList(r.images).map(cleanPhoto)].filter(Boolean);
   const photos=all.filter((p,i,a)=>a.findIndex(x=>photosMatch(x,p))===i);
   if(!photos.length)throw Error('No safe product photo: '+sku);
   const price=Number(r.price),mrp=Number(r.compare_price??price),stock=Number(r.stock);
   if(!Number.isFinite(price)||price<0||!Number.isFinite(mrp)||mrp<0||!Number.isFinite(stock)||stock<0)throw Error('Invalid inventory numbers');
   const previews=photos.map(url=>{
    if(!old)return url;
    const i=old.photos.findIndex(p=>photosMatch(p,url));
    return i<0?url:(i===0?old.img:old.previewPhotos[i-1])||url
   });
   const seen=firstSeen.has(sku)?firstSeen.get(sku):Date.now();
   return {sku,name,category:cat,price,mrp:Math.max(price,mrp),stock:Math.floor(stock),source:photos[0],photos,website:'https://www.kaapav.com/product/?sku='+encodeURIComponent(sku),description:String(r.description??''),img:previews[0],previewPhotos:previews.slice(1),arrival:Math.max(seen,arrivalDate(r)),isFeatured:Boolean(Number(r.is_featured))};
 }
 const fingerprint=p=>JSON.stringify([p.sku,p.name,p.category,p.price,p.mrp,p.stock,p.description,p.photos.map(x=>{try{return decodeURIComponent(x)}catch{return x}})]);
 function status(ok,label){
   v9LiveStatus=ok;const el=$('v9-feed-status');if(el){el.dataset.live=String(ok);el.textContent=label}
   const count=$('v9-count');if(count)count.textContent=CAT.length+' designs';
   const cats=$('v9-cat-count');if(cats)cats.textContent=new Set(CAT.map(p=>p.category)).size+' collections';
 }
 function reconcile(data){
   if(data?.success!==true||!Array.isArray(data.products))throw Error('Invalid catalogue response');
   const incoming=new Map();
   for(const raw of data.products){const p=normalize(raw,products.get(String(raw.sku)));if(incoming.has(p.sku))throw Error('Duplicate SKU in feed');incoming.set(p.sku,p)}
   // Fail closed for suspiciously empty responses; keep the last known catalogue.
   if(!incoming.size)throw Error('Public catalogue is empty');
   const next=[...incoming.values()];
   const prior=new Map(CAT.map(p=>[p.sku,p]));
   const changed=next.length!==CAT.length||next.some(p=>!prior.has(p.sku)||fingerprint(p)!==fingerprint(prior.get(p.sku)));
   const newItems=next.filter(p=>!prior.has(p.sku));
   const changedSkus=new Set(next.filter(p=>!prior.has(p.sku)||fingerprint(p)!==fingerprint(prior.get(p.sku))).map(p=>p.sku));
   for(const [sku,p] of prior)if(!incoming.has(sku)){p.stock=0;changedSkus.add(sku)}
   // Preserve object references used in curated decks, but remove retired products from the full catalogue.
   const applied=next.map(p=>{
     firstSeen.set(p.sku,firstSeen.get(p.sku)||Date.now()*(prior.has(p.sku)?0:1));
     const old=products.get(p.sku);if(old){Object.assign(old,p);return old}products.set(p.sku,p);return p
   });
   CAT.splice(0,CAT.length,...applied);
   if(!changed)return {newItems,changed:false};
   for(const [sku,row] of Object.entries(pendingCart)){if(incoming.has(sku)&&Number(row.qty)>0)state.cart[sku]=Number(row.qty);delete pendingCart[sku]}
   for(const sku of Object.keys(pendingWish)){if(incoming.has(sku)&&!state.wishlist.includes(sku))state.wishlist.push(sku);delete pendingWish[sku]}
   for(const sku of Object.keys(state.cart)){const p=incoming.get(sku);if(!p||p.stock<=0)delete state.cart[sku];else state.cart[sku]=Math.min(state.cart[sku],p.stock)}
   state.wishlist=state.wishlist.filter(s=>incoming.has(s));recent=recent.filter(s=>incoming.has(s));
   state.builder=state.builder.map(s=>s&&incoming.has(s)&&incoming.get(s).stock>0?s:'');
   if(catalogueState.category!=='All'&&!CAT.some(p=>p.category===catalogueState.category))catalogueState.category='All';
   renderFullCatalogue(false);renderCatalogue();renderLook();renderBuilder();renderRecent();updateCounts();
   const featured=['0202001','301013','501010','701011'].map(s=>products.get(s)).filter(p=>p&&incoming.has(p.sku));
   $('v5-best-grid').innerHTML=featured.map(productCard).join('');
   // Refresh visible menu counts and live product detail, preserving the active gallery index.
   const counts=document.querySelectorAll('#v5-category-menu [data-v5-category]');
   counts.forEach(btn=>{let k=btn.dataset.v5Category,n=btn.querySelector('small');if(n)n.textContent=k==='All'?CAT.length:CAT.filter(p=>p.category===k).length});
   if($('drawer').open&&state.drawer){const q=$('search-input')?.value||'';renderDrawer(state.drawer);if(state.drawer==='search'&&$('search-input')){$('search-input').value=q;renderSearch(q)}}
   if($('quick-dialog').open&&viewingSku&&changedSkus.has(viewingSku)){
     if(!incoming.has(viewingSku)){closeDialog('quick-dialog');toast('This design is no longer available')}
     else{const i=v6GalleryIndex;quickView(viewingSku);showQuickPhoto(viewingSku,Math.min(i,products.get(viewingSku).photos.length-1))}
   }
   return {newItems,changed:true}
 }
 async function refresh(force=false){
   if(busy||(!force&&Date.now()-lastAttempt<15000))return;
   busy=true;lastAttempt=Date.now();
   const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),10000);
   try{
     const res=await fetch(API,{method:'GET',mode:'cors',credentials:'omit',cache:'no-store',signal:controller.signal});
     if(!res.ok)throw Error('HTTP '+res.status);
     const data=await res.json();
     const result=reconcile(data);lastSuccess=Date.now();validFeed=true;
     status(true,'Availability updated');window.dispatchEvent(new CustomEvent('kaapav:v10-feed',{detail:{changed:result.changed}}));
     if(result.newItems.length)toast(result.newItems.length+' new '+(result.newItems.length===1?'design':'designs')+' added');
   }catch(e){
     status(false,validFeed?'Checking availability…':'Availability not confirmed');window.dispatchEvent(new CustomEvent('kaapav:v10-feed',{detail:{changed:false}}));
     console.info('KAAPAV live feed not available; using last known catalogue',e.message);
   }finally{clearTimeout(timer);busy=false}
 }
 // The first visit uses the embedded copy instantly; live data does not block rendering.
 // A newly added product is discovered automatically on load and once per minute while visible.
 window.addEventListener('online',()=>refresh(true));
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()});
 window.addEventListener('focus',()=>refresh());
 setInterval(()=>{if(!document.hidden)refresh(true)},INTERVAL);
 setTimeout(()=>refresh(true),500);
 window.kaapavRefreshCatalogue=()=>refresh(true);
})();

