/* V14 APPROVAL PREVIEW. No checkout, order, customer or analytics writes. */
(function(){
'use strict';
const page=$('v10-page'),home=$('main'),mobileBuy=$('v10-mobile-buy'),policyData=JSON.parse($('v10-policy-data').textContent);
icons.check='<path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11z"/><path d="m8.5 12 2.2 2.2 4.8-5"/>';
icons.mail='<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>';
const defaults={category:'All',q:'',sort:'featured',price:'all',stock:'all',finish:'all',edit:'all',saved:'all',limit:24};
let shop={...defaults},photoToken=0,current={name:'home',id:''},productIndex=0,productQty=1,checkoutDraft={},checkoutReviewed=false,renderScheduled=false;
const defaultSKU='802009', categories=['All',...CATEGORIES,'Bestsellers','New Arrivals'];
/* V16 — catalogue-driven shopping edits and coordinated selections. */
const v16Edits=[
 ['all','All occasions'],
 ['everyday','Everyday'],
 ['evening','Evening'],
 ['celebration','Celebration']
];
const v16OccasionPatterns={
 everyday:/\b(stud|studs|minimal|minimalist|delicate|dainty|simple|subtle|everyday|daily|office|lightweight|chain|classic)\b/i,
 evening:/\b(statement|cocktail|glamour|glamorous|dazzling|sparkling|crystal|drop|dangling|party|evening|bold|tennis|halo|zirconia)\b/i,
 celebration:/\b(festive|celebration|celebrations|occasion|occasions|wedding|bridal|floral|flower|butterfly|pearl|set|gift|gifting)\b/i
};
const v16EditName=k=>v16Edits.find(x=>x[0]===k)?.[1]||'All occasions';
function v16Matches(p,k){return k==='all'||Boolean(v16OccasionPatterns[k]?.test(title(p)+' '+(p.description||'')+' '+p.category))}
let v16Pending=null;
function v16GoToShop(opts={}){
 v16Pending={...opts};
 if(location.hash==='#/shop')showRoute();else location.hash='#/shop';
}
function v16FilterBar(){
 return '<div class="v16-discovery-filter" aria-label="Refine by styling edit"><span class="v16-filter-lead">Shop the occasion</span><div class="v16-chip-track">'+v16Edits.map(([k,n])=>'<button type="button" class="v16-chip" data-v16-edit="'+k+'" aria-pressed="'+(shop.edit===k)+'">'+(k==='all'?'All':n)+'</button>').join('')+'<button type="button" class="v16-chip" data-v16-gift aria-pressed="'+(shop.price==='under499')+'">₹499 &amp; under</button></div><button type="button" class="v16-chip v16-saved-toggle" data-v16-saved aria-pressed="'+(shop.saved==='yes')+'">'+icon('heart')+'<span>Saved <span id="v16-saved-count">('+state.wishlist.length+')</span></span></button></div>';
}
function v16SyncFilterBar(){
 page.querySelectorAll('[data-v16-edit]').forEach(b=>b.setAttribute('aria-pressed',String(shop.edit===b.dataset.v16Edit)));
 page.querySelector('[data-v16-gift]')?.setAttribute('aria-pressed',String(shop.price==='under499'));
 page.querySelector('[data-v16-saved]')?.setAttribute('aria-pressed',String(shop.saved==='yes'));
 if($('v16-saved-count'))$('v16-saved-count').textContent='('+state.wishlist.length+')';
 if($('v10-edit'))$('v10-edit').value=shop.edit;
 if($('v10-saved'))$('v10-saved').value=shop.saved;
}
function v16PairCandidates(p){
 const motifs=Object.keys(themes).filter(k=>themes[k].test(p.name));
 const preferred={Earrings:['Pendants','Bracelets','Necklaces','Rings'],Pendants:['Earrings','Bracelets','Rings'],Necklaces:['Earrings','Bracelets','Rings'],Bracelets:['Earrings','Pendants','Rings','Necklaces'],Rings:['Earrings','Pendants','Bracelets','Necklaces'],Sets:['Bracelets','Rings']}[p.category]||CATEGORIES;
 const score=q=>(finish(p)===finish(q)?12:0)+motifs.filter(k=>themes[k].test(q.name)).length*10+(preferred.length-preferred.indexOf(q.category))*1.5+(q.isFeatured?2:0);
 const candidates=CAT.filter(q=>q.sku!==p.sku&&q.category!==p.category&&preferred.includes(q.category)&&q.stock>0&&Number(state.cart[q.sku]||0)<q.stock).sort((a,b)=>score(b)-score(a)||a.price-b.price||a.sku.localeCompare(b.sku));
 const found=[],seen=new Set();
 for(const q of candidates){if(seen.has(q.category))continue;found.push(q);seen.add(q.category);if(found.length>=2)break}
 return found;
}
function v16SetCard(p,index,check=true){
 const ok=p.stock>Number(state.cart[p.sku]||0);
 return '<article class="v16-set-card"><a class="v16-set-image" href="'+href('product',p.sku)+'"><img src="'+esc(v12HeroPhoto(p,0))+'" alt="'+esc(p.name)+'" loading="lazy" decoding="async"></a><div class="v16-set-info"><span class="v16-set-kind">'+(index===0?'Your piece':esc(p.category))+'</span><a class="v16-set-name" href="'+href('product',p.sku)+'">'+esc(title(p))+'</a><strong>'+money(p.price)+'</strong></div><label class="v16-set-select"><input type="checkbox" data-v16-pair-sku="'+esc(p.sku)+'" '+(ok&&check?'checked':'')+' '+(ok?'':'disabled')+'><span>'+(ok?'Include':'No extra stock')+'</span></label></article>';
}
function v16PairSection(p,complement){
 if(p.stock<1||!complement.length)return '';
 const items=[p,...complement];
 return '<section class="v16-pair" aria-labelledby="v16-pair-title"><div class="v16-pair-intro"><div><p class="v16-kicker">The styling edit</p><h2 id="v16-pair-title">Complete your <em>look.</em></h2><p>Pieces selected to complement this design. Mix, match and choose the ones you love.</p></div><a href="#/shop">Explore all jewellery →</a></div><div class="v16-pair-grid">'+items.map((q,i)=>v16SetCard(q,i)).join('')+'</div><div class="v16-pair-footer"><div><small id="v16-pair-count" aria-live="polite"></small><strong id="v16-pair-total">₹0</strong><span id="v16-pair-message" role="status"></span></div><button class="btn btn-primary" type="button" data-v16-add-pair>Add selected pieces</button></div></section>';
}
function v16PairSync(){
 const section=page.querySelector('.v16-pair');if(!section)return;
 let total=0,count=0;
 section.querySelectorAll('[data-v16-pair-sku]').forEach(input=>{
  const p=products.get(input.dataset.v16PairSku),avail=Boolean(p&&p.stock>Number(state.cart[p.sku]||0));
  input.disabled=!avail;
  if(!avail)input.checked=false;
  input.nextElementSibling.textContent=avail?'Include':'No extra stock';
  if(input.checked&&avail){total+=Number(p.price);count++}
 });
 $('v16-pair-count').textContent=count+' '+(count===1?'piece':'pieces')+' selected';
 $('v16-pair-total').textContent=money(total);
 section.querySelector('[data-v16-add-pair]').disabled=count===0;
}
function v16AddPair(){
 const chosen=[...page.querySelectorAll('[data-v16-pair-sku]:checked:not(:disabled)')].map(x=>products.get(x.dataset.v16PairSku));
 if(!chosen.length)return;
 if(chosen.some(p=>!p||p.stock<=Number(state.cart[p.sku]||0))){$('v16-pair-message').textContent='Availability has changed. Please select again.';v16PairSync();return}
 let added=0;
 for(const p of chosen)if(changeBag(p.sku,1,true))added++;
 page.querySelectorAll('[data-v16-pair-sku]').forEach(x=>x.checked=false);
 refreshCartUI();v16PairSync();$('v16-pair-message').textContent=added+' '+(added===1?'piece':'pieces')+' added.';
 toast(added+' '+(added===1?'piece':'pieces')+' added to your bag');
}
function v16OccasionHome(){
 const spot=$('v16-occasion-pieces');if(!spot)return;
 const look=LOOKS[occasionDeck.index];if(!look)return;
 const choices=look.items.map(s=>products.get(s)).filter(p=>p&&CAT.some(q=>q.sku===p.sku));
 const tabs=$('v16-occasion-tabs');if(!tabs.children.length)tabs.innerHTML=LOOKS.map((l,i)=>'<button class="v16-chip" type="button" data-v16-home-look="'+i+'" aria-pressed="'+(occasionDeck.index===i)+'">'+esc(l.label)+'</button>').join('');
 tabs.querySelectorAll('[data-v16-home-look]').forEach(btn=>btn.setAttribute('aria-pressed',String(Number(btn.dataset.v16HomeLook)===occasionDeck.index)));
 spot.innerHTML=choices.map(p=>'<a class="v16-occasion-piece" href="'+href('product',p.sku)+'"><img src="'+esc(v12HeroPhoto(p,0))+'" alt="'+esc(p.name)+'" loading="lazy" decoding="async"><span><small>'+esc(p.category)+'</small><b>'+esc(title(p))+'</b><strong>'+money(p.price)+'</strong></span><span class="v16-piece-arrow" aria-hidden="true"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M7 17 17 7M7 7h10v10"/></svg></span></a>').join('');
}
function v16Journey(){
 if(!['cart','checkout','order-review'].includes(current.name))return '';
 const steps=[['cart','Bag'],['checkout','Delivery'],['order-review','Review & pay']];
 const index=steps.findIndex(x=>x[0]===current.name);
 return '<nav class="v16-purchase-steps" aria-label="Checkout progress">'+steps.map(([r,label],i)=>{
  let inner='<span class="v16-step-number">'+(i<index?'✓':i+1)+'</span><span>'+label+'</span>';
  return i<index?'<a href="'+href(r)+'" class="done">'+inner+'</a>':'<span class="'+(i===index?'current':'next')+'" '+(i===index?'aria-current="step"':'')+'>'+inner+'</span>';
 }).join('')+'</nav>';
}

const cSlug=c=>c.toLowerCase().replaceAll(' ','-');
const cleanSku=s=>encodeURIComponent(String(s));
const href=(r,id='')=>'#/'+r+(id?'/'+cleanSku(id):'');
const categoryLink=c=>c==='All'?href('shop'):href('category',cSlug(c));
const getCat=s=>categories.find(x=>cSlug(x)===s)||'All';
const routeTo=(name,id='')=>{let hash=href(name,id);if(location.hash===hash)showRoute();else location.hash=hash;};
const orderEntries=()=>Object.entries(state.cart).filter(([sku,q])=>products.has(sku)&&q>0).map(([sku,q])=>({p:products.get(sku),qty:q}));
const orderTotals=()=>{const entries=orderEntries();const subtotal=entries.reduce((n,e)=>n+e.qty*Number(e.p.price),0);const shipping=subtotal&&subtotal<498?50:0;return {entries,subtotal,shipping,total:subtotal+shipping,count:entries.reduce((n,e)=>n+e.qty,0)}};
const live=()=>v9LiveStatus;
const productImg=(p,i=0)=>v6Preview(p,i)||p.img||p.source||'';
const v12HQ={"701041":"/assets/v17/0953d304e130fa9bbdbfc7c2.webp","501025":"/assets/v17/b94b8121d852bf0caf2b8340.webp","602001":"/assets/v17/df99f3c553d36cbf889741d0.webp","301013":"/assets/v17/9b8f3e64f9526bafcc0f8395.webp","601008":"/assets/v17/8bcc11f55acabb26e9a0b48c.webp","303024":"/assets/v17/ca6c6a057b8c0414164990fc.webp","802009":"/assets/v17/57e5900921f96ea01aeca852.webp","701036":"/assets/v17/5d259fd294c0ada6fa67f65f.webp","302017":"/assets/v17/5ad8cf7ce9c5c85a886f23b6.webp","701011":"/assets/v17/e11cad5dab295f89eec9c6d3.webp","802008":"/assets/v17/da03dc9d2c42118fec827d82.webp","801016":"/assets/v17/6176e284be65d2b391f7e783.webp","202003":"/assets/v17/60e490ad47c2900adc62f5f5.webp","501019":"/assets/v17/edbf361562caa50cc1a65196.webp","501021":"/assets/v17/62661e740eef8e27eabcd969.webp","201033":"/assets/v17/be2a0c8cc661f0ceaa35b95c.webp","201040":"/assets/v17/652c7f2702dd9610d6383549.webp","601020":"/assets/v17/485f5eec849e308067612de1.webp"};
const v17SamePhoto=(p,i)=>{try{return decodeURIComponent(v17OriginalPhotos.get(p.sku)?.[i]||'')===decodeURIComponent(p.photos[i]||'')}catch{return false}};
const v12HeroPhoto=(p,i)=>i===0&&v12HQ[p.sku]&&v17SamePhoto(p,i)?v12HQ[p.sku]:productImg(p,i);
const v14AltCache={"802009":"/assets/v17/ea217ff44ebbde0960c47803.webp","501019":"/assets/v17/44cfb44ee5895389360a333b.webp","302017":"/assets/v17/04d5d5e83918c67d15297ce4.webp","202003":"/assets/v17/1baa43193a7cc62d193869f7.webp","701011":"/assets/v17/7d915c9f53a489a07df85c09.webp","602001":"/assets/v17/b096a53733b7e1f250aaa5f3.webp","802008":"/assets/v17/d58b3e0de718bb8211d0aeef.webp"};
const v14Photo=(p,i)=>i===1&&v14AltCache[p.sku]&&v17SamePhoto(p,i)?v14AltCache[p.sku]:v12HeroPhoto(p,i);

let v12CardObserver=null;
function loadCardHQ(cardEl,i=Number(cardEl.dataset.index)){
 const p=products.get(cardEl.dataset.v10Card),url=p?.photos?.[i],target=cardEl.querySelector('img');
 if(!p||!target||!/^https:\/\//.test(url||'')||(!i&&v12HQ[p.sku]&&v17SamePhoto(p,i))||innerWidth<900||navigator.connection?.saveData)return;
 const image=new Image();image.decoding='async';image.onload=()=>{if(cardEl.isConnected&&Number(cardEl.dataset.index)===i&&cardEl.querySelector('img')===target)target.src=url};image.src=url;
}
function attachCardHQ(){
 if(v12CardObserver)v12CardObserver.disconnect();
 if(innerWidth<900||navigator.connection?.saveData||!('IntersectionObserver' in window))return;
 v12CardObserver=new IntersectionObserver(entries=>{for(const e of entries)if(e.isIntersecting){v12CardObserver.unobserve(e.target);loadCardHQ(e.target)}},{rootMargin:'80px 0px'});
 page.querySelectorAll('.v12-shell [data-v10-card]').forEach(c=>v12CardObserver.observe(c));
}

const stockText=p=>p.stock<=0?'Sold out':p.stock===1?'Only 1 available':p.stock<=3?'Only '+p.stock+' available':'In stock';
const isWish=s=>state.wishlist.includes(s);
const safeDesc=p=>esc(p.description?.trim()||p.name);

const v13Paths={
 expand:'<path d="M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5"/>',
 close:'<path d="m6 6 12 12M18 6 6 18"/>',
 search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 4.5 4.5"/>',
 filter:'<path d="M4 7h16M4 17h16M8 4v6m8 4v6"/>',
 tiles:'<rect x="3.5" y="4" width="7" height="16" rx=".6"/><rect x="13.5" y="4" width="7" height="16" rx=".6"/>',
 grid:'<rect x="4" y="4" width="6.4" height="6.4" rx=".4"/><rect x="13.6" y="4" width="6.4" height="6.4" rx=".4"/><rect x="4" y="13.6" width="6.4" height="6.4" rx=".4"/><rect x="13.6" y="13.6" width="6.4" height="6.4" rx=".4"/>',
 share:'<path d="M12 15V3m-4 4 4-4 4 4M5 12v8h14v-8"/>',
 message:'<path d="M20 11.5a8 8 0 0 1-8 8H5l1.2-3.7A8 8 0 1 1 20 11.5Z"/><path d="M8.5 11.5h7"/>'
};
function v13Icon(n){return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(v13Paths[n]||'')+'</svg>'}
let v13Density=innerWidth<=780?'compact':'editorial',v13LastCollection=null,v13QuickSKU='',v13QuickIndex=0,v13LightIndex=0,v13LightZoom=false;
try{if(localStorage.getItem('kaapav-v13-density')==='compact')v13Density='compact'}catch{}
function v13OpenDialog(el,trigger){if(!el||el.open)return;el._trigger=trigger||document.activeElement;el.showModal();el.addEventListener('close',()=>{if(el.id==='v13-filter-dialog')page.querySelector('[data-v10-filter-toggle]')?.setAttribute('aria-expanded','false');if(el._trigger?.isConnected)el._trigger.focus({preventScroll:true});el._trigger=null},{once:true});}
function v13CloseDialog(el){if(el?.open)el.close()}
function v13CloseAll(){page.querySelectorAll('dialog[open]').forEach(v13CloseDialog)}
function v13UpdateFilters(n){
 const chips=$('v13-chips');if(!chips)return;
 const active=[];
 if(shop.price!=='all')active.push(['price',({under499:'₹499 and below','499to999':'₹500 – ₹999',above999:'Above ₹999'})[shop.price]||shop.price]);
 if(shop.finish!=='all')active.push(['finish',({Rose:'Rose gold tone',Yellow:'Yellow gold tone',White:'White gold tone'})[shop.finish]||shop.finish]);
 if(shop.stock!=='all')active.push(['stock','In stock']);
 if(shop.q)active.push(['q','“'+shop.q+'”']);
 if(shop.edit!=='all')active.push(['edit',v16EditName(shop.edit)]);
 if(shop.saved==='yes')active.push(['saved','Saved designs']);
 v16SyncFilterBar();
 chips.innerHTML=active.map(([key,label])=>'<button data-v13-chip="'+key+'" aria-label="Remove '+esc(label)+' filter">'+esc(label)+' <span>×</span></button>').join('')+(active.length?'<button class="v13-clear" data-v10-reset>Clear all</button>':'');
 const count=$('v13-filter-count');if(count){const n=active.filter(x=>x[0]!=='q').length;count.hidden=!n;count.textContent=n}
 if($('v13-filter-apply'))$('v13-filter-apply').textContent='View '+n+' '+(n===1?'design':'designs');
}
function v13ResetField(key){
 const ids={price:'v10-price',finish:'v10-finish',stock:'v10-stock-filter',q:'v10-search',sort:'v10-sort',edit:'v10-edit',saved:'v10-saved'};
 shop[key]=key==='sort'?(shop.category==='New Arrivals'?'new':'featured'):defaults[key];const el=$(ids[key]);if(el)el.value=shop[key];shop.limit=24;
}

let v14DeckIndex=0,v14DeckProducts=[],v14DeckTouch=null,v14DeckSwipeUntil=0,v14DeckToken=0;
function v14SyncViews(p){
 const l=$('v14-main-label');if(l)l.textContent='View '+String(productIndex+1).padStart(2,'0');const img=$('v14-next-image');if(!img||p.photos.length<2)return;
 const n=(productIndex+1)%p.photos.length,sku=p.sku,token=++v14DeckToken;img.src=v14Photo(p,n);img.alt=p.name+' — photo '+(n+1);
 $('v14-next-label').textContent='View '+String(n+1).padStart(2,'0');const b=page.querySelector('[data-v14-next-photo]');if(b)b.setAttribute('aria-label','Show photo '+(n+1));
 if(innerWidth>780)v13UpgradeModalPhoto(p,n,'v14-next-image',()=>current.name==='product'&&current.id===sku&&v14DeckToken===token);
}
function v14RenderDeck(list){
 const stage=$('v14-collection-stage');if(!stage)return;
 const pool=list.filter(p=>p.stock>0),items=(pool.length?pool:list).slice(0,8);
 const narrow=Boolean(shop.q||shop.price!=='all'||shop.stock!=='all'||shop.finish!=='all'||shop.edit!=='all'||shop.saved==='yes');
 stage.classList.toggle('is-compact',narrow||items.length===0);v14DeckProducts=items;
 if(!items.length||narrow){$('v14-deck').innerHTML='';$('v14-feature-caption').innerHTML='';return}
 v14DeckIndex=Math.min(v14DeckIndex,items.length-1);v14PaintDeck();
}
function v14PaintDeck(direction=0){
 const items=v14DeckProducts,deck=$('v14-deck'),cap=$('v14-feature-caption');if(!deck||!cap||!items.length)return;
 const n=items.length,i=v14DeckIndex=(v14DeckIndex+n)%n,p=items[i],prev=(i+n-1)%n,next=(i+1)%n;
 const render=(q,k,cls)=>'<button class="v14-spot '+cls+'" data-v14-select="'+k+'" aria-label="Preview '+esc(title(q))+'"><img src="'+esc(v12HeroPhoto(q,0))+'" alt="'+esc(q.name)+'" loading="lazy" decoding="async"></button>';
 deck.classList.toggle('is-single',n===1);deck.classList.toggle('is-double',n===2);
 deck.innerHTML=(n>2?render(items[prev],prev,'prev'):'')+'<a class="v14-spot active" href="'+href('product',p.sku)+'" aria-label="View '+esc(title(p))+'"><img id="v14-deck-active-img" src="'+esc(v12HeroPhoto(p,0))+'" alt="'+esc(p.name)+'" decoding="async" fetchpriority="high"><span class="v14-spot-link">View piece ↗</span></a>'+(n>1?render(items[next],next,'next'):'');
 cap.innerHTML='<a class="v14-feature-name" href="'+href('product',p.sku)+'">'+esc(title(p))+'</a><div class="v14-feature-price"><strong>'+money(p.price)+'</strong>'+(p.mrp>p.price?' <s>'+money(p.mrp)+'</s>':'')+'</div>';
 $('v14-deck-count').textContent=String(i+1).padStart(2,'0')+' / '+String(n).padStart(2,'0');
 page.querySelectorAll('[data-v14-deck-step]').forEach(b=>b.disabled=n<2);
 if(innerWidth>780&&!v12HQ[p.sku])v13UpgradeModalPhoto(p,0,'v14-deck-active-img',()=>v14DeckProducts[v14DeckIndex]?.sku===p.sku&&Boolean($('v14-deck-active-img')));
 if(direction&&!reduceMotion.matches){const a=deck.querySelector('.active');a.animate([{opacity:.45,transform:'translateX('+(direction*15)+'px) scale(.96)'},{opacity:1,transform:'translateX(0) scale(1)'}],{duration:350,easing:'cubic-bezier(.2,.75,.22,1)'})}
}
function v14StepDeck(delta){if(v14DeckProducts.length<2)return;v14DeckIndex=(v14DeckIndex+delta+v14DeckProducts.length)%v14DeckProducts.length;v14PaintDeck(Math.sign(delta))}

function v13ResetFilters(){for(const key of ['price','finish','stock','q','sort','edit','saved'])v13ResetField(key);renderShopResults()}
function v13Quick(sku,trigger){
 const p=products.get(sku),el=$('v13-quick-dialog');if(!p||!el)return;v13QuickSKU=sku;v13QuickIndex=0;
 const d=discount(p),sold=p.stock<1,has=Number(state.cart[sku]||0)>=p.stock;
 el.innerHTML='<button data-v13-close class="v13-icon-button v13-modal-close" aria-label="Close quick view">'+v13Icon('close')+'</button><div class="v13-quick-photo"><img id="v13-quick-image" src="'+esc(v12HeroPhoto(p,0))+'" alt="'+esc(p.name)+'">'+(p.photos.length>1?'<div class="v13-quick-nav"><button data-v13-qstep="-1" aria-label="Previous image">‹</button><span id="v13-quick-index">1 / '+p.photos.length+'</span><button data-v13-qstep="1" aria-label="Next image">›</button></div>':'')+'</div><div class="v13-quick-info"><p class="v13-quick-category">'+esc(p.category)+'</p><h2 id="v13-quick-title">'+esc(title(p))+'</h2><p class="v13-quick-finish">'+esc(finish(p))+' · Fashion jewellery</p><div class="v10-price-line"><strong>'+money(p.price)+'</strong>'+(d?'<s>'+money(p.mrp)+'</s>':'')+'</div><p class="v10-stock '+(sold?'out':'')+'">'+stockText(p)+'</p><button class="btn btn-primary v13-quick-add" data-v10-add="'+esc(sku)+'" '+(sold||has?'disabled':'')+'>'+(sold?'Sold out':has?'In bag':state.cart[sku]?'Add another':'Add to bag')+'</button><p id="v13-quick-cart-state" aria-live="polite">'+(state.cart[sku]?state.cart[sku]+' in your bag':'')+'</p><a class="v13-quick-link" href="'+href('product',sku)+'">View full details →</a></div>';
 v13OpenDialog(el,trigger);v13UpgradeModalPhoto(p,v13QuickIndex,'v13-quick-image',()=>v13QuickSKU===sku&&v13QuickIndex===0&&el.open);
}
function v13UpgradeModalPhoto(p,i,id,valid){
 const url=p.photos[i];if(!/^https:\/\//.test(url||'')||navigator.connection?.saveData)return;const img=new Image();img.decoding='async';img.onload=()=>{if(valid()&&$(id))$(id).src=url};img.src=url;
}
function v13QuickStep(delta){
 const p=products.get(v13QuickSKU);if(!p||p.photos.length<2)return;v13QuickIndex=(v13QuickIndex+delta+p.photos.length)%p.photos.length;const i=v13QuickIndex,sku=p.sku;const img=$('v13-quick-image');if(!img)return;img.src=v14Photo(p,i);img.alt=p.name+' — photo '+(i+1);$('v13-quick-index').textContent=(i+1)+' / '+p.photos.length;photoMotion(img,delta);v13UpgradeModalPhoto(p,i,'v13-quick-image',()=>v13QuickSKU===sku&&v13QuickIndex===i&&$('v13-quick-dialog')?.open);
}
function v13Lightbox(trigger){
 const p=products.get(current.id),el=$('v13-gallery-dialog');if(!p||!el)return;v13LightIndex=productIndex;v13LightZoom=false;
 el.innerHTML='<header class="v13-lightbox-top"><h2 id="v13-lightbox-title">'+esc(title(p))+'</h2><button class="v13-icon-button" data-v13-close aria-label="Close expanded gallery">'+v13Icon('close')+'</button></header><div class="v13-lightbox-stage"><img id="v13-lightbox-image" src="'+esc(v12HeroPhoto(p,v13LightIndex))+'" alt="'+esc(p.name)+'">'+(p.photos.length>1?'<button class="v13-light-prev" data-v13-lstep="-1" aria-label="Previous photo">‹</button><button class="v13-light-next" data-v13-lstep="1" aria-label="Next photo">›</button>':'')+'</div><div class="v13-lightbox-footer"><div class="v13-light-thumbs">'+p.photos.map((x,i)=>'<button data-v13-lphoto="'+i+'" aria-label="Photo '+(i+1)+'" aria-pressed="'+(i===v13LightIndex)+'"><img src="'+esc(productImg(p,i))+'" alt=""></button>').join('')+'</div><span id="v13-light-index">'+(v13LightIndex+1)+' / '+p.photos.length+'</span><button class="v13-text-btn" data-v13-lzoom aria-pressed="false">Zoom</button></div>';
 v13OpenDialog(el,trigger);v13LightUpdate(v13LightIndex);
}
function v13LightUpdate(i){
 const p=products.get(current.id),el=$('v13-gallery-dialog');if(!p||!el?.open)return;v13LightIndex=(i+p.photos.length)%p.photos.length;const k=v13LightIndex,sku=p.sku,img=$('v13-lightbox-image');v13LightZoom=false;img.classList.remove('zoomed');img.src=v14Photo(p,k);img.alt=p.name+' — photo '+(k+1);$('v13-light-index').textContent=(k+1)+' / '+p.photos.length;el.querySelectorAll('[data-v13-lphoto]').forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.v13Lphoto)===k)));const z=el.querySelector('[data-v13-lzoom]');z.setAttribute('aria-pressed','false');z.textContent='Zoom';setProductPhoto(k);v13UpgradeModalPhoto(p,k,'v13-lightbox-image',()=>current.id===sku&&v13LightIndex===k&&el.open);
}

function routeA(label,r,id='',cls=''){return '<a class="'+cls+'" href="'+href(r,id)+'">'+esc(label)+'</a>'}
function crumbs(items){return '<nav class="v10-breadcrumb" aria-label="Breadcrumb"><a href="#main">Home</a>'+items.map(([txt,url])=>'<span aria-hidden="true">›</span>'+(url?'<a href="'+url+'">'+esc(txt)+'</a>':'<span>'+esc(txt)+'</span>')).join('')+'</nav>'}
function shell(content,cls=''){page.innerHTML='<div class="v10-wrap '+cls+'">'+v16Journey()+content+'</div>';page.classList.remove('v10-route-open');if(!reduceMotion.matches){void page.offsetWidth;page.classList.add('v10-route-open')}}
function sectionTitle(label,heading,url=''){return '<div class="v10-section-title"><div><span class="eyebrow">'+esc(label)+'</span><h2>'+esc(heading)+'</h2></div>'+(url?'<a href="'+url+'">Explore more →</a>':'')+'</div>'}
function discount(p){return p.mrp>p.price&&p.mrp>0?Math.round((1-p.price/p.mrp)*100):0}
function heart(p){return '<button class="v10-heart" data-v10-wish="'+esc(p.sku)+'" aria-label="'+(isWish(p.sku)?'Remove from wishlist':'Save to wishlist')+'" aria-pressed="'+isWish(p.sku)+'">'+icon('heart')+'</button>'}
function baseCard(p){const d=discount(p),photo=productImg(p);return '<article class="v10-card v11-kind-'+esc(cSlug(p.category))+'" data-v10-card="'+esc(p.sku)+'" data-index="0"><div class="v10-card-media"><a href="'+href('product',p.sku)+'" aria-label="View '+esc(title(p))+'"><img src="'+esc(photo)+'" alt="'+esc(p.name)+'" loading="lazy" decoding="async"></a>'+(d?'<span class="v10-card-tag">−'+d+'%</span>':'')+heart(p)+(p.photos.length>1?'<div class="v10-card-photos"><button data-v10-card-step="-1" aria-label="Previous photo">‹</button><span>1 / '+p.photos.length+'</span><button data-v10-card-step="1" aria-label="Next photo">›</button></div>':'')+'</div><div class="v10-card-text"><span class="v10-card-category">'+esc(p.category)+' · '+esc(finish(p))+'</span><a class="v10-card-name" href="'+href('product',p.sku)+'">'+esc(title(p))+'</a><div class="v10-card-price">'+money(p.price)+(p.mrp>p.price?' <s>'+money(p.mrp)+'</s>':'')+'</div><span class="v10-card-stock">'+stockText(p)+'</span><button class="btn btn-primary v10-card-btn" data-v10-add="'+esc(p.sku)+'" '+(p.stock<1||Number(state.cart[p.sku]||0)>=p.stock?'disabled':'')+'>'+(p.stock<1?'Sold out':Number(state.cart[p.sku]||0)>=p.stock?'In bag':'Add to bag +')+'</button></div></article>'}
function card(p){if(!["shop","category","product","wishlist"].includes(current.name))return baseCard(p);const d=discount(p),photo=v12HeroPhoto(p,0),sold=p.stock<1,full=Number(state.cart[p.sku]||0)>=p.stock;
return '<article class="v10-card v11-kind-'+esc(cSlug(p.category))+'" data-v10-card="'+esc(p.sku)+'" data-index="0"><div class="v10-card-media"><a href="'+href('product',p.sku)+'" aria-label="View '+esc(title(p))+'"><img src="'+esc(photo)+'" alt="'+esc(p.name)+'" loading="lazy" decoding="async"></a>'+heart(p)+(p.photos.length>1?'<div class="v10-card-photos"><button data-v10-card-step="-1" aria-label="Previous photo">‹</button><span>1 / '+p.photos.length+'</span><button data-v10-card-step="1" aria-label="Next photo">›</button></div>':'')+'</div><div class="v10-card-text"><a class="v10-card-name" href="'+href('product',p.sku)+'">'+esc(title(p))+'</a><span class="v10-card-category">'+esc(finish(p))+'</span><div class="v10-card-price">'+money(p.price)+(d?' <s>'+money(p.mrp)+'</s>':'')+'</div><div class="v13-card-meta"><span class="v10-card-stock">'+(sold?'Sold out':p.stock<=3?esc(stockText(p)):'')+'</span></div><div class="v12-card-bottom"><button class="v13-quick-btn" data-v13-quick="'+esc(p.sku)+'" aria-label="Quick view '+esc(title(p))+'">Quick view</button><button class="btn btn-primary v10-card-btn" data-v10-add="'+esc(p.sku)+'" aria-label="Add '+esc(title(p))+' to bag" '+(sold||full?'disabled':'')+'>'+(sold?'Sold out':full?'In bag':'Add +')+'</button></div></div></article>'}
function grid(list){return '<div class="v10-product-grid">'+list.map(card).join('')+'</div>'}
function discoveryRail(list){return '<div class="v11-discovery"><div class="v11-rail-controls"><button data-v11-rail="-1" aria-label="Previous recommendations">‹</button><button data-v11-rail="1" aria-label="Next recommendations">›</button></div><div class="v11-discovery-track" tabindex="0" aria-label="Related products; scroll to explore">'+list.map(card).join('')+'</div></div>'}
function photoMotion(el,direction=1){if(reduceMotion.matches||!el||!el.animate)return;el.getAnimations().filter(a=>a.id==='v11-photo-swap').forEach(a=>a.cancel());const a=el.animate([{opacity:.55,translate:(direction*5)+'px 0'},{opacity:1,translate:'0 0'}],{duration:300,easing:'cubic-bezier(.2,.7,.2,1)'});a.id='v11-photo-swap'}
function stepCard(cardEl,amount){const p=products.get(cardEl?.dataset.v10Card);if(!p||p.photos.length<2)return;const i=(Number(cardEl.dataset.index)+amount+p.photos.length)%p.photos.length;cardEl.dataset.index=i;const img=cardEl.querySelector('img');img.src=v14Photo(p,i);if(cardEl.closest('.v12-shell'))loadCardHQ(cardEl,i);img.alt=p.name+' — photo '+(i+1);cardEl.querySelector('.v10-card-photos span').textContent=(i+1)+' / '+p.photos.length;photoMotion(img,amount<0?-1:1)}
function empty(msg,ico='bag'){return '<div class="v10-empty">'+icon(ico)+'<h2>'+esc(msg)+'</h2><a class="btn btn-primary" href="#/shop">Explore jewellery</a></div>'}
function gallery(p){
 const n=p.photos.length;productIndex=Math.max(0,Math.min(productIndex,n-1));const next=(productIndex+1)%n;
 return '<div class="v11-gallery v12-gallery v14-gallery"><div class="v10-photo-layout"><div class="v14-image-spread '+(n>1?'has-second':'')+'"><div class="v10-hero-photo" id="v10-photo-stage" tabindex="0" aria-label="Product photo gallery; use left and right arrow keys"><img id="v10-main-photo" src="'+esc(v14Photo(p,productIndex))+'" alt="'+esc(p.name)+' — photo '+(productIndex+1)+'" fetchpriority="high" decoding="async"><span class="v14-view-label" id="v14-main-label">View '+String(productIndex+1).padStart(2,'0')+'</span><button class="v13-expand" data-v13-expand aria-label="Open expanded gallery">'+v13Icon('expand')+'</button>'+(n>1?'<div class="v10-gallery-nav"><button data-v10-photo-step="-1" aria-label="Previous product image">‹</button><button data-v10-photo-step="1" aria-label="Next product image">›</button></div>':'')+'</div>'+(n>1?'<button class="v14-secondary-view" data-v14-next-photo aria-label="Show photo '+(next+1)+'"><img id="v14-next-image" src="'+esc(v14Photo(p,next))+'" alt="'+esc(p.name)+' — photo '+(next+1)+'" decoding="async" loading="lazy"><span class="v14-view-label" id="v14-next-label">View '+String(next+1).padStart(2,'0')+'</span><span class="v14-secondary-action">Switch view →</span></button>':'')+'</div><div class="v12-gallery-bar"><div class="v10-thumbs" aria-label="Product gallery thumbnails">'+p.photos.map((_,i)=>'<button class="v10-thumb" data-v10-photo="'+i+'" aria-label="View product photo '+(i+1)+'" aria-pressed="'+(i===productIndex)+'"><img src="'+esc(productImg(p,i))+'" alt="" loading="lazy" decoding="async"></button>').join('')+'</div><div class="v10-photo-ui"><span class="v10-photo-index" id="v10-photo-index">'+(productIndex+1)+' / '+n+'</span><div class="v11-photo-controls"><button class="v11-full-photo" data-v11-full aria-pressed="false" aria-label="Show entire product photograph">Full image</button><button data-v10-zoom aria-pressed="false" aria-label="Zoom photo">'+icon('search')+'</button></div></div></div></div></div><dialog id="v13-gallery-dialog" class="v13-modal v13-lightbox" aria-labelledby="v13-lightbox-title"></dialog>';
}
function upgradePhoto(p,i){
 const token=++photoToken,url=p.photos[i];if(!url||url===productImg(p,i)||!/^https:\/\//.test(url))return;
 const img=new Image();img.decoding='async';img.onload=()=>{if(token===photoToken&&current.name==='product'&&current.id===p.sku&&productIndex===i&&$('v10-main-photo'))$('v10-main-photo').src=url};img.src=url;
}
function setProductPhoto(i){const p=products.get(current.id);if(!p||current.name!=='product')return;const previous=productIndex;productIndex=(i+p.photos.length)%p.photos.length;let img=$('v10-main-photo');if(!img)return;const stage=$('v10-photo-stage');stage.classList.remove('is-zoom');page.querySelector('[data-v10-zoom]').setAttribute('aria-pressed','false');img.src=v14Photo(p,productIndex);img.alt=p.name+' — photo '+(productIndex+1);$('v10-photo-index').textContent=(productIndex+1)+' / '+p.photos.length;page.querySelectorAll('[data-v10-photo]').forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.v10Photo)===productIndex)));photoMotion(img,i<previous?-1:1);upgradePhoto(p,productIndex);v14SyncViews(p)}
function qtyStep(n,attrs=''){return '<div class="v10-stepper" aria-label="Quantity"><button '+attrs+'="-1" aria-label="Decrease quantity">−</button><output id="v10-qty">'+n+'</output><button '+attrs+'="1" aria-label="Increase quantity">+</button></div>'}
function updatePdpButtons(){if(current.name!=='product')return;let p=products.get(current.id);if(!p)return;const remaining=Math.max(0,p.stock-(state.cart[p.sku]||0));productQty=remaining?Math.max(1,Math.min(productQty,remaining)):1;const q=$('v10-qty');if(q)q.textContent=productQty;const plus=page.querySelector('[data-v10-qty="1"]'),minus=page.querySelector('[data-v10-qty="-1"]');if(plus)plus.disabled=remaining<=productQty;if(minus)minus.disabled=productQty<=1;page.querySelectorAll('[data-v10-pdp-add],[data-v10-buy]').forEach(b=>{b.disabled=!remaining;b.textContent=b.hasAttribute('data-v10-buy')?(remaining?'Buy now':p.stock?'All available stock in bag':'Sold out'):(remaining?'Add to bag':p.stock?'In your bag':'Sold out')});mobileBuy.innerHTML='<div><strong>'+money(p.price)+'</strong><span>'+stockText(p)+'</span></div><button class="btn btn-primary" data-v10-pdp-add="'+esc(p.sku)+'" '+(!remaining?'disabled':'')+'>'+(remaining?'Add to bag':p.stock?'In your bag':'Sold out')+'</button>';}
function v171Delivery(p){return '<form class="v171-delivery" data-v171-delivery novalidate><label for="v171-pin">Delivery to your PIN code</label><div class="v171-postal-row"><input id="v171-pin" data-v171-pin inputmode="numeric" type="text" maxlength="6" pattern="[1-9][0-9]{5}" autocomplete="postal-code" placeholder="6-digit PIN code" aria-describedby="v171-delivery-note v171-delivery-result"><button type="submit">Check</button></div><p class="v171-summary" id="v171-delivery-note">Typically 2–4 business days in metros, 4–6 elsewhere. Dispatch in 24–36 hours. <a href="#/shipping-policy">Shipping policy</a>.</p><p id="v171-delivery-result" data-v171-result role="status" aria-live="polite"></p></form>'}
function v171Fit(p){return '<p class="v171-fit">Want to check the exact size, fit or weight? <a href="https://wa.me/919148330016?text='+encodeURIComponent('Hi KAAPAV, can you confirm the measurements and fit of '+p.name+' (SKU '+p.sku+')?')+'" target="_blank" rel="noopener">Ask our jewellery team ↗</a></p>'}
function renderProduct(sku){
 const p=products.get(sku);if(!p||!CAT.some(q=>q.sku===sku)){shell(crumbs([['Product not found']])+empty('This design is no longer available.'));mobileBuy.hidden=true;return}
 const d=discount(p),related=CAT.filter(q=>q.sku!==p.sku&&q.category===p.category&&q.stock>0).slice(0,8),complement=v16PairCandidates(p);
 const back='<a class="v12-back" href="'+categoryLink(p.category)+'">← '+esc(p.category)+'</a>';
 const price='<div class="v10-price-line"><strong>'+money(p.price)+'</strong>'+(d?'<s>'+money(p.mrp)+'</s><span class="v10-saving">Save '+money(p.mrp-p.price)+'</span>':'')+'</div>';
 shell('<div class="v14-pdp-layout v10-pdp-info"><div class="v12-product-top">'+back+'<span class="v12-sku">No. '+esc(p.sku)+'</span></div><div class="v17-product-grid"><div class="v14-intro"><div class="v14-product-title-row"><div class="v14-product-heading"><h1 class="v10-pdp-title">'+esc(title(p))+'</h1><div class="v10-meta">'+esc(finish(p))+' · Fashion jewellery</div></div><div class="v14-title-price">'+price+heart(p)+'</div></div></div>'+gallery(p)+'<div class="v14-purchase-bar" id="v14-purchase"><div class="v11-purchase-meta"><div class="v10-stock '+(p.stock===0?'out':p.stock<=3?'low':'')+'">'+stockText(p)+'</div><div class="v10-qty-row"><span>Quantity</span>'+qtyStep(productQty,'data-v10-qty')+'</div></div><div class="v10-buy-actions"><button class="btn btn-primary" data-v10-pdp-add="'+esc(p.sku)+'">Add to bag</button><button class="btn btn-outline v10-buy-now" data-v10-buy="'+esc(p.sku)+'">Buy now</button></div><div class="v14-service"><div class="v13-service-row"><div class="v12-delivery">'+icon('truck')+'<span>Free shipping ₹498+</span></div><a href="#/return-policy">'+icon('refresh')+'<span>Returns policy</span></a></div><div class="v10-secondary"><button data-v10-share="'+esc(p.sku)+'">'+v13Icon('share')+' Share</button><a href="https://wa.me/919148330016?text='+encodeURIComponent('Hi KAAPAV, I have a question about '+p.name+' (SKU '+p.sku+').')+'" target="_blank" rel="noopener">'+v13Icon('message')+' WhatsApp enquiry</a></div></div>'+v171Delivery(p)+'</div></div><section class="v14-product-detail"><div class="v14-description"><h2>About the piece</h2><p>'+safeDesc(p)+'</p><dl class="v12-specification"><dt>Finish</dt><dd>'+esc(finish(p))+'</dd><dt>Item code</dt><dd>'+esc(p.sku)+'</dd><dt>Type</dt><dd>Fashion jewellery</dd></dl>'+v171Fit(p)+'</div><div class="v10-accordions"><details open><summary>Delivery & returns</summary><p>Free shipping across India on orders ₹498 and above. Standard shipping ₹50 below ₹498. Return requests within 7 days are subject to policy conditions. <a href="#/shipping-policy">Shipping details</a> · <a href="#/return-policy">Return policy</a></p></details><details><summary>Jewellery care</summary><p>Keep your jewellery dry, avoid perfume and direct contact with chemicals, and store each piece separately in a soft pouch. Wipe gently after use.</p></details></div></section></div>'+
 v16PairSection(p,complement)+(related.length?'<section class="v10-section v12-related"><div class="v10-section-title"><h2>More '+esc(p.category.toLowerCase())+'</h2><a href="'+categoryLink(p.category)+'">View collection →</a></div>'+discoveryRail(related)+'</section>':'')+'<dialog id="v13-quick-dialog" class="v13-modal v13-quick" aria-labelledby="v13-quick-title"></dialog>','v10-pdp-route v11-pdp v12-pdp v12-shell v13-shell v13-pdp v14-shell v14-pdp v11-kind-'+esc(cSlug(p.category)));
 updatePdpButtons();mobileBuy.hidden=false;upgradePhoto(p,productIndex);v14SyncViews(p);recordRecent(sku);updateStickyVisibility();attachCardHQ();v16PairSync();
}
function shopList(){let list=CAT.filter(p=>{const search=(p.name+' '+p.sku+' '+p.category+' '+p.description).toLowerCase();return (shop.category==='All'||shop.category==='Bestsellers'||shop.category==='New Arrivals'||p.category===shop.category)&&(!shop.q||shop.q.toLowerCase().trim().split(/\s+/).every(k=>search.includes(k)))&&(shop.stock!=='in'||p.stock>0)&&(shop.price==='all'||(shop.price==='under499'?p.price<=499:shop.price==='499to999'?p.price>499&&p.price<=999:p.price>999))&&(shop.finish==='all'||finish(p).toLowerCase().includes(shop.finish.toLowerCase()))&&v16Matches(p,shop.edit)&&(shop.saved!=='yes'||isWish(p.sku))});
 const rank=p=>{let i=INITIAL_FEATURED.indexOf(p.sku);return i<0?999:i};if(shop.sort==='low')list.sort((a,b)=>a.price-b.price);else if(shop.sort==='high')list.sort((a,b)=>b.price-a.price);else if(shop.category==='New Arrivals'||shop.sort==='new')list.sort((a,b)=>(b.arrival||0)-(a.arrival||0));else if(shop.sort==='name')list.sort((a,b)=>a.name.localeCompare(b.name));else list.sort((a,b)=>Number(b.isFeatured||false)-Number(a.isFeatured||false)||rank(a)-rank(b));if(shop.category==='Bestsellers'){const curated=list.filter(p=>INITIAL_FEATURED.includes(p.sku)||p.isFeatured);list=curated.length?curated:list}return list}
const descriptions={All:'Discover fashion jewellery to make every day yours.',Earrings:'Frame every moment with considered details and a touch of sparkle.',Necklaces:'Delicate layers, timeless accents and signature statement pieces.',Bracelets:'Jewellery that moves beautifully with every gesture.',Rings:'Individual details with a style all your own.',Pendants:'Small statements, beautifully made to be worn every day.',Sets:'Perfectly paired details for an effortlessly coordinated look.',Bestsellers:'Explore our featured favourites from the KAAPAV catalogue.','New Arrivals':'Discover the newest designs.'};
function opts(values,selected){return values.map(([v,label])=>'<option value="'+esc(v)+'" '+(selected===v?'selected':'')+'>'+esc(label)+'</option>').join('')}
function renderShop(){
 const c=shop.category,label=c==='All'?'All jewellery':c,listed=shopList().length;
 const nav=categories.map(x=>'<a href="'+categoryLink(x)+'" '+(x===c?'class="active" aria-current="page"':'')+'>'+esc(x)+'</a>').join('');
 const sort=opts([['featured','Featured'],['new','New arrivals'],['low','Price: low to high'],['high','Price: high to low'],['name','Name A–Z']],shop.sort);
 const filters='<dialog class="v13-modal v13-filter-dialog" id="v13-filter-dialog" aria-labelledby="v13-filter-heading"><header class="v13-modal-title"><h2 id="v13-filter-heading">Refine selection</h2><button class="v13-icon-button" data-v13-close aria-label="Close filters">'+v13Icon('close')+'</button></header><div class="v13-filter-content"><div class="v10-field"><label for="v10-price">Price</label><select id="v10-price" data-v10-filter="price">'+opts([['all','All prices'],['under499','₹499 and below'],['499to999','₹500 – ₹999'],['above999','Above ₹999']],shop.price)+'</select></div><div class="v10-field"><label for="v10-finish">Finish</label><select id="v10-finish" data-v10-filter="finish">'+opts([['all','All finishes'],['Rose','Rose gold tone'],['Yellow','Yellow gold tone'],['White','White gold tone']],shop.finish)+'</select></div><div class="v10-field"><label for="v10-stock-filter">Availability</label><select id="v10-stock-filter" data-v10-filter="stock">'+opts([['all','All designs'],['in','In stock']],shop.stock)+'</select></div><div class="v10-field"><label for="v10-edit">Styling edit</label><select id="v10-edit" data-v10-filter="edit">'+opts(v16Edits,shop.edit)+'</select><p class="v16-filter-note">Suggested from product descriptions and designs.</p></div><div class="v10-field"><label for="v10-saved">Saved pieces</label><select id="v10-saved" data-v10-filter="saved">'+opts([['all','All jewellery'],['yes','My saved pieces']],shop.saved)+'</select></div></div><div class="v13-filter-footer"><button class="v13-text-btn" data-v10-reset>Reset filters</button><button class="btn btn-primary" data-v13-close id="v13-filter-apply">View '+listed+' designs</button></div></dialog>';
 v14DeckIndex=0; shell('<div class="v14-collection-head"><div class="v14-collection-stage" id="v14-collection-stage"><div class="v14-stage-copy"><a href="#main" class="v12-back">← Home</a><div class="v14-deck-title"><h1>'+esc(label)+'</h1><span id="v12-count" aria-live="polite">'+listed+' designs</span></div><div id="v14-feature-caption"></div></div><div class="v14-deck-area" id="v14-deck-area"><div id="v14-deck" class="v14-deck" tabindex="0" aria-label="Explore featured jewellery. Use the arrow keys or swipe."></div></div><div class="v14-stage-foot"><div class="v14-deck-controls"><button data-v14-deck-step="-1" aria-label="Previous featured piece">‹</button><span id="v14-deck-count" aria-live="polite"></span><button data-v14-deck-step="1" aria-label="Next featured piece">›</button></div><button class="v14-browse-all" data-v14-browse>Browse collection <span>↓</span></button></div></div><nav class="v10-category-strip" aria-label="Shop categories">'+nav+'</nav></div>'+v16FilterBar()+'<div class="v13-shop-toolbar"><label class="v13-search-box" aria-label="Search designs">'+v13Icon('search')+'<input type="search" id="v10-search" placeholder="Search jewellery" value="'+esc(shop.q)+'"></label><div class="v13-toolbar-actions"><button class="v13-filter-button" data-v10-filter-toggle aria-haspopup="dialog" aria-expanded="false">'+v13Icon('filter')+'<span>Filter</span><span id="v13-filter-count" hidden></span></button><label class="v13-sort-box"><span>Sort:</span><select id="v10-sort" data-v10-filter="sort" aria-label="Sort products">'+sort+'</select></label><div class="v13-density" role="group" aria-label="Grid layout"><button data-v13-density="editorial" aria-pressed="'+(v13Density==='editorial')+'" aria-label="Larger product tiles">'+v13Icon('tiles')+'</button><button data-v13-density="compact" aria-pressed="'+(v13Density==='compact')+'" aria-label="Compact product tiles">'+v13Icon('grid')+'</button></div></div></div><div class="v13-active-row"><div id="v13-chips" aria-live="polite"></div><span id="v10-shop-count" aria-live="polite"></span></div><div id="v10-shop-results" data-density="'+v13Density+'"></div>'+filters+'<dialog id="v13-quick-dialog" class="v13-modal v13-quick" aria-labelledby="v13-quick-title"></dialog>','v11-collection v12-collection v12-shell v13-shell v13-collection v14-shell v14-collection');
 renderShopResults();
 requestAnimationFrame(()=>{const active=page.querySelector('.v10-category-strip a.active');if(active&&innerWidth<=780){const strip=active.parentElement;strip.scrollLeft=Math.max(0,active.offsetLeft-strip.offsetLeft-(strip.clientWidth-active.offsetWidth)/2)}})
}
function renderShopResults(){const list=shopList(),result=$('v10-shop-results');if(!result)return;if($('v12-count'))$('v12-count').textContent=list.length+' designs';$('v10-shop-count').textContent=(live()?'Availability updated':'Availability not confirmed');result.innerHTML=list.length?grid(list.slice(0,shop.limit))+(list.length>shop.limit?'<div class="v10-load-more"><button class="btn btn-outline" data-v10-more>Load more designs ('+Math.min(shop.limit,list.length)+' of '+list.length+')</button></div>':''):'<div class="v10-empty">'+icon('search')+'<h2>No matching designs.</h2><p>Try another occasion or clear your filters.</p><button class="btn btn-primary" data-v10-reset>Clear filters</button></div>';attachCardHQ();v13UpdateFilters(list.length);v14RenderDeck(list)}
function header(titleTxt,label,side=''){return '<div class="v10-title-row"><div><span class="eyebrow">'+esc(label)+'</span><h1>'+esc(titleTxt)+'</h1></div>'+side+'</div>'}
function shippingProgress(t){return '<div class="v10-ship-progress">'+(t.subtotal>=498?'✓ You qualify for complimentary shipping':money(Math.max(0,498-t.subtotal))+' away from free shipping')+'<progress value="'+Math.min(t.subtotal,498)+'" max="498"></progress></div>'}
function orderSummary(t,checkout=false){return '<aside class="v10-order-card" aria-label="Order summary"><h2>Order summary</h2>'+shippingProgress(t)+(checkout?t.entries.map(({p,qty})=>'<div class="v10-cart-mini"><img src="'+esc(productImg(p))+'" alt=""><div>'+esc(title(p))+'<br><small>Qty '+qty+'</small></div><b>'+money(qty*p.price)+'</b></div>').join(''):'')+'<div class="v10-order-row"><span>Subtotal ('+t.count+' '+(t.count===1?'item':'items')+')</span><strong>'+money(t.subtotal)+'</strong></div><div class="v10-order-row"><span>Shipping</span><strong>'+(t.shipping?money(t.shipping):'Free')+'</strong></div><div class="v10-order-row total"><span>Total</span><span>'+money(t.total)+'</span></div>'+(checkout?'<p class="note">Calculated using the current catalogue and existing ₹498 free-shipping rule. Coupons and final payment are validated only in the live store.</p>':'<a class="btn btn-primary" href="#/checkout">Proceed to checkout →</a><a class="btn btn-outline" href="#/shop">Continue shopping</a><p class="note">Secure Razorpay checkout · Shiprocket delivery</p>')+'</aside>'}
function renderCart(){const t=orderTotals();shell(crumbs([['Shopping bag']])+header('Your shopping bag','KAAPAV', '<p>'+t.count+' '+(t.count===1?'item':'items')+' selected</p>')+(t.count?'<div class="v10-commerce"><div class="v10-cart-table"><div class="v10-cart-head"><span>Product</span><span>Quantity</span><span style="text-align:right">Amount</span></div>'+t.entries.map(({p,qty})=>'<div class="v10-cart-line"><div class="v10-cart-item"><a href="'+href('product',p.sku)+'"><img src="'+esc(productImg(p))+'" alt="'+esc(p.name)+'"></a><div><a href="'+href('product',p.sku)+'">'+esc(title(p))+'</a><small>'+esc(finish(p))+' · '+money(p.price)+'</small><button data-v10-remove="'+esc(p.sku)+'">Remove</button></div></div><div class="v10-stepper"><button data-v10-cart-step="'+esc(p.sku)+':-1" aria-label="Decrease '+esc(title(p))+' quantity">−</button><span>'+qty+'</span><button data-v10-cart-step="'+esc(p.sku)+':1" aria-label="Increase '+esc(title(p))+' quantity" '+(qty>=p.stock?'disabled':'')+'>+</button></div><strong>'+money(p.price*qty)+'</strong></div>').join('')+'</div>'+orderSummary(t)+'</div>':empty('Your bag is waiting for something beautiful.')))}
function checkoutField(key,label,type='text',placeholder='',extra='',span=false){return '<div class="v10-field '+(span?'span2':'')+'"><label for="v10-co-'+key+'">'+esc(label)+'</label><input id="v10-co-'+key+'" name="'+key+'" type="'+type+'" placeholder="'+esc(placeholder)+'" value="'+esc(checkoutDraft[key]||'')+'" '+extra+' required></div>'}
let v17CheckoutBusy=false;
async function v17CheckoutHandoff(){
 if(v17CheckoutBusy)return;const before=orderEntries().map(({p,qty})=>({sku:p.sku,price:Number(p.price),qty}));
 if(!before.length){routeTo('cart');return;}
 v17CheckoutBusy=true;
 shell(crumbs([['Shopping bag',href('cart')],['Secure checkout']])+header('Checking your bag','Secure checkout')+'<div class="v10-empty"><p id="v17-checkout-status" role="status">Verifying current stock and prices before checkout…</p><a href="#/cart" class="btn btn-outline">Return to bag</a></div>');
 const status=$('v17-checkout-status');
 try{
  const res=await fetch('https://wa.kaapav.com/api/catalogue',{method:'GET',mode:'cors',credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(10000)});
  if(!res.ok)throw Error('Catalogue unavailable');
  const data=await res.json();if(data?.success!==true||!Array.isArray(data.products)||!data.products.length)throw Error('Catalogue unavailable');
  const latest=new Map(data.products.map(p=>[String(p.sku),p]));
  const changed=before.some(x=>{const p=latest.get(x.sku);return !p||!Number.isFinite(Number(p.stock))||Number(p.stock)<x.qty||Number(p.price)!==x.price});
  if(changed){await window.kaapavRefreshCatalogue();if(current.name==='checkout'){routeTo('cart');toast('Stock or prices changed. Please review your bag.')}return;}
  if(current.name!=='checkout')return;
  save();
  const persisted=JSON.parse(localStorage.getItem(legacyCartKey)||'{}');
  if(before.some(x=>Number(persisted[x.sku]?.qty)!==x.qty||Number(persisted[x.sku]?.price)!==x.price))throw Error('Bag could not be saved');
  if(!window.kaapavV17CommerceHost){status.textContent='Live prices and stock verified. Checkout is disabled on this preview.';return;}
  location.assign(window.kaapavWithAttribution('/checkout/'));
 }catch(e){if(status?.isConnected)status.textContent='Unable to verify current stock and prices. Return to your bag and try again. No order has been created.';}
 finally{v17CheckoutBusy=false}
}
function renderCheckout(){v17CheckoutHandoff()}
function renderReview(){const t=orderTotals();shell(crumbs([['Shopping bag',href('cart')],['Checkout',href('checkout')],['Order review']])+header('Review your order','Final review')+'<div class="v10-preview-warning">This is a visual preview. No real order has been created, and no payment has been taken.</div><div class="v10-commerce"><div><div class="v10-form-panel"><h2>Delivery details</h2><p>'+esc(checkoutDraft.name||'Sample customer')+'<br>'+esc(checkoutDraft.address||'Sample address')+'<br>'+esc(checkoutDraft.city||'')+', '+esc(checkoutDraft.state||'')+' '+esc(checkoutDraft.pincode||'')+'</p><a class="link" href="#/checkout">Edit details</a></div><div class="v10-form-panel"><h2>Payment preview</h2><p>Razorpay will securely handle the payment in the production version.</p><button class="btn btn-primary" data-v10-payment style="width:100%">Preview pay '+money(t.total)+'</button><p id="v10-payment-note" class="note" aria-live="polite"></p></div></div>'+orderSummary(t,true)+'</div>')}
function renderWishlist(){const list=state.wishlist.map(s=>products.get(s)).filter(p=>p&&CAT.some(q=>q.sku===p.sku));shell(crumbs([['Wishlist']])+header('Saved for later','Your wishlist','<p>'+list.length+' saved '+(list.length===1?'design':'designs')+'</p>')+(list.length?grid(list):empty('Keep your favourite pieces close.','heart'))+'<dialog id="v13-quick-dialog" class="v13-modal v13-quick" aria-labelledby="v13-quick-title"></dialog>','v16-wishlist v13-shell v14-shell');attachCardHQ()}
function renderAccount(){shell(crumbs([['My account']])+header('My account','Welcome to KAAPAV')+'<div class="v10-account"><div class="v10-login"><span class="eyebrow">Customer account</span><h2 style="margin-top:11px!important">Your jewellery journey.</h2><p>Sign in to view your website orders, manage your wishlist and request returns.</p><div class="v10-preview-warning">Account design preview. The existing secure sign-in remains on the live site.</div><div class="v10-field"><label for="v10-signin">Email address</label><input id="v10-signin" type="email" placeholder="you@example.com" autocomplete="off"></div><button class="btn btn-primary" data-v10-signin>Preview sign-in</button><a class="btn btn-outline" href="https://www.kaapav.com/my-account/" target="_blank" rel="noopener" data-v10-live>Open live account ↗</a><p id="v10-login-note" class="note" aria-live="polite"></p></div><div class="v10-account-cards"><div class="v10-account-tile">'+icon('bag')+'<div><h3>My orders</h3><p>Track orders placed through our website and view order history.</p></div><a href="https://www.kaapav.com/my-account/" target="_blank" data-v10-live rel="noopener">Live account ↗</a></div><div class="v10-account-tile">'+icon('heart')+'<div><h3>Wishlist</h3><p>'+state.wishlist.length+' designs saved in this browser.</p></div><a href="#/wishlist">View saved →</a></div><div class="v10-account-tile">'+icon('refresh')+'<div><h3>Returns & exchanges</h3><p>Review return eligibility and request support.</p></div><a href="#/return-policy">Read policy →</a></div><div class="v10-account-tile">'+icon('chat')+'<div><h3>Need help?</h3><p>Connect with the KAAPAV care team.</p></div><a href="#/contact">Contact →</a></div></div></div>')}
const supportLinks=[['about','About KAAPAV'],['contact','Contact us'],['faq','FAQs'],['shipping-policy','Shipping & delivery'],['return-policy','Returns & refunds'],['privacy-policy','Privacy policy'],['terms-of-service','Terms of service']];
function helpNav(){return '<nav class="v10-policy-nav" aria-label="Customer care pages">'+supportLinks.map(([r,t])=>'<a class="'+(current.name===r?'active':'')+'" href="'+href(r)+'">'+esc(t)+'</a>').join('')+'</nav>'}
function supportHero(titleTxt,sub,eyebrow='CUSTOMER CARE'){return '<div class="v10-support-hero"><span class="eyebrow">'+esc(eyebrow)+'</span><h1>'+esc(titleTxt)+'</h1>'+(sub?'<p>'+esc(sub)+'</p>':'')+'</div>'}
function renderPolicy(name){const info=policyData[name];shell(crumbs([[info.title]])+supportHero(info.title,'','KAAPAV · CUSTOMER CARE')+'<div class="v10-policy-layout">'+helpNav()+'<article class="v10-policy-body">'+info.html+'</article></div>')}
function renderAbout(){shell(crumbs([['About KAAPAV']])+supportHero('Luxury, made for every woman.','Thoughtful design. Everyday elegance. Jewellery that feels like you.','OUR STORY')+'<div class="v10-policy-layout">'+helpNav()+'<div class="v10-about"><div class="v10-policy-body">'+policyData.about.html+'<a class="btn btn-primary" href="#/shop">Explore jewellery</a></div></div></div>')}
function renderContact(){shell(crumbs([['Contact us']])+supportHero('Here for you.','We are always here to assist with order tracking, styling advice or custom enquiries.')+'<div class="v10-policy-layout">'+helpNav()+'<div><div class="v10-contact-grid"><section class="v10-contact-card">'+icon('chat')+'<h2>WhatsApp</h2><p>10:00 AM – 7:00 PM IST<br>+91 91483 30016 (WhatsApp only)</p><a class="btn btn-primary" href="https://wa.me/919148330016?text=Hi" target="_blank" rel="noopener">Start a conversation →</a></section><section class="v10-contact-card">'+icon('mail')+'<h2>Email care</h2><p>Share your order ID and any questions.</p><a class="btn btn-outline" href="mailto:care.kaapav@gmail.com">care.kaapav@gmail.com</a></section></div><section class="v10-section">'+sectionTitle('Customer care','Quick assistance')+'<div class="v10-help-list"><details><summary>Where is my order?</summary><p>Use the tracking link sent after dispatch, or message our team with your order ID.</p></details><details><summary>How do I request a return?</summary><p>Review the <a href="#/return-policy">return policy</a> and contact our care team.</p></details><details><summary>Need help with a payment?</summary><p>Contact our customer care team with your order ID. Never share your payment PIN or OTP.</p></details></div></section></div></div>')}
function renderFaq(){shell(crumbs([['FAQs']])+supportHero('Frequently asked questions','Explore delivery, returns, jewellery care and order assistance.')+'<div class="v10-policy-layout">'+helpNav()+'<div class="v10-help-list">'+policyData.faq.map(([q,a])=>'<details><summary>'+esc(q)+'</summary><p>'+esc(a)+'</p></details>').join('')+'<details><summary>What is the return window?</summary><p>Return requests can be initiated within 7 days of delivery, subject to the conditions in the <a href="#/return-policy">return policy</a>.</p></details><details><summary>How should I care for my fashion jewellery?</summary><p>Keep each piece dry, avoid direct perfume exposure and store separately in a soft pouch.</p></details><details><summary>How can I get assistance?</summary><p>Find the KAAPAV team on our <a href="#/contact">contact page</a>.</p></details></div></div>')}
function updateStickyVisibility(){if(current.name!=='product'||innerWidth>780)return;const primary=page.querySelector('.v10-buy-actions');if(!primary)return;const r=primary.getBoundingClientRect();const dock=document.querySelector('#v5-mobile-dock'),header=document.querySelector('.header');const safeTop=header?Math.max(0,header.getBoundingClientRect().bottom):70,safeBottom=dock?dock.getBoundingClientRect().top:innerHeight-55;const group=page.querySelector('[data-v16-add-pair]')?.getBoundingClientRect();const groupVisible=group&&group.top<safeBottom&&group.bottom>safeTop;mobileBuy.hidden=Boolean(groupVisible)||(r.top>=safeTop&&r.bottom<=safeBottom-5);}
window.addEventListener('scroll',()=>{if(current.name!=='home')setDock(current.name);updateStickyVisibility()},{passive:true});window.addEventListener('resize',updateStickyVisibility);
function setDock(name){document.querySelectorAll('#v5-mobile-dock a[data-dock-target]').forEach(a=>{const active=name==='home'?a.dataset.dockTarget==='main':name==='shop'||name==='category'||name==='product'?a.dataset.dockTarget==='catalogue':false;a.classList.toggle('v5-dock-active',active);if(active)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')})}
function showRoute(){const h=location.hash,old=current;let restoreY=0;if(old.name==='category'||old.name==='shop')v13LastCollection={category:shop.category,shop:{...shop},y:scrollY};v13CloseAll();dialogIDs.forEach(closeDialog);document.querySelectorAll('.v5-nav-menu[open]').forEach(d=>d.open=false);mobileBuy.hidden=true;let [name,id]=h.startsWith('#/')?h.slice(2).split('/'):['home',''];try{id=decodeURIComponent(id||'')}catch{id=''};if(!name)name='home';current={name,id};window.kaapavSetCanonicalRoute(name,id,h);queueMicrotask(()=>window.kaapavReleaseRoute?.(name,id));if(name==='home'){page.hidden=true;home.hidden=false;document.title='KAAPAV Fashion Jewellery';setDock('home');if(h&&h!=='#main'){requestAnimationFrame(()=>document.getElementById(h.slice(1))?.scrollIntoView({block:'start',behavior:'auto'}))}else window.scrollTo(0,0);return}
home.hidden=true;page.hidden=false;document.title='KAAPAV · '+(name==='product'?title(products.get(id)||{name:'Product'}):name.replaceAll('-',' '))+' | KAAPAV Fashion Jewellery';
if(name==='product'){if(old.name!=='product'||old.id!==id){productIndex=0;productQty=1}renderProduct(id)}
else if(name==='category'||name==='shop'){const cat=name==='category'?getCat(id):'All';if(v16Pending){shop={...defaults,...v16Pending,category:cat};v16Pending=null;}else if(old.name==='product'&&v13LastCollection?.category===cat){shop={...v13LastCollection.shop};restoreY=v13LastCollection.y;}else if(shop.category!==cat||old.name!=='shop'&&old.name!=='category')shop={...defaults,category:cat,q:shop.pendingQuery||'',sort:cat==='New Arrivals'?'new':'featured'};renderShop()}
else if(name==='cart')renderCart();
else if(name==='checkout')renderCheckout();
else if(name==='order-review'){routeTo('checkout');return;}
else if(name==='wishlist')renderWishlist();
else if(name==='account'){location.assign(window.kaapavWithAttribution('/my-account/'));return;}
else if(name==='contact')renderContact();
else if(name==='about')renderAbout();
else if(name==='faq')renderFaq();
else if(policyData[name])renderPolicy(name);
else{shell(crumbs([['Page not found']])+empty('This page is unavailable.'));}setDock(name);window.scrollTo({top:restoreY,left:0,behavior:'instant'});requestAnimationFrame(()=>{if(restoreY)window.scrollTo(0,restoreY);page.querySelector('h1')?.setAttribute('tabindex','-1');updateStickyVisibility()})}
function routeForLiveLink(a){try{const raw=a.getAttribute('href')||'';if(raw.startsWith('#'))return '';const u=new URL(raw,location.href);if(!['www.kaapav.com','kaapav.com',location.hostname].includes(u.hostname))return '';let p=u.pathname.replace(/\/index\.html$/,'').replace(/\.html$/,'').replace(/^\/|\/$/g,'');if(!p||p==='index')return '#main';if(p==='product'&&u.searchParams.has('sku'))return href('product',u.searchParams.get('sku'));if(p==='shop')return href('shop');if(p.startsWith('category/'))return href('category',p.split('/')[1]);const map={'my-account':'account','about-us':'about','about':'about','contact-us':'contact','contact':'contact','contactus':'contact','help':'faq','faq':'faq','shipping-policy':'shipping-policy','return-policy':'return-policy','privacy-policy':'privacy-policy','terms-of-service':'terms-of-service','cart':'cart','checkout':'checkout'};return map[p]?href(map[p]):''}catch{return ''}}
function rewriteLinks(root=document){root.querySelectorAll('a[href]').forEach(a=>{if(a.hasAttribute('data-v10-live'))return;const h=routeForLiveLink(a);if(h){a.setAttribute('href',h);a.removeAttribute('target');a.removeAttribute('rel')}})}
rewriteLinks();
const nav=document.querySelector('.header .nav');if(nav){const a=document.createElement('a');a.href='#/shop';a.textContent='Shop all';nav.prepend(a)}
const dock=document.querySelector('#v5-mobile-dock a[data-dock-target="catalogue"]');if(dock)dock.href='#/shop';
const oldDrawer=renderDrawer;renderDrawer=function(mode){oldDrawer(mode);if(mode==='bag'&&!$('drawer-footer').hidden){const foot=$('drawer-footer'),checkout=document.createElement('a');checkout.href='#/checkout';checkout.className='btn btn-primary';checkout.textContent='Proceed to checkout →';foot.prepend(checkout);const cart=document.createElement('a');cart.href='#/cart';cart.className='btn btn-outline';cart.textContent='View shopping bag';checkout.after(cart)}
if(mode==='menu'){const d=$('drawer-body');const links=document.createElement('div');links.className='v5-menu-group';links.innerHTML='<p class="v5-menu-heading">Customer care</p><div class="v5-menu-grid"><a href="#/account">My account</a><a href="#/wishlist">Wishlist</a><a href="#/contact">Contact</a><a href="#/faq">FAQs</a><a href="#/shipping-policy">Delivery</a><a href="#/return-policy">Returns</a></div>';d.append(links)}
if(mode==='wishlist'){const d=$('drawer-body');d.insertAdjacentHTML('afterbegin','<a class="btn btn-outline" style="width:100%;margin-bottom:14px" href="#/wishlist">View full wishlist →</a>')}rewriteLinks($('drawer'))};
const oldQuick=quickView;quickView=function(sku){oldQuick(sku);const info=$('quick-content').querySelector('.quick-info');if(info){const a=document.createElement('a');a.className='btn btn-outline';a.style.cssText='display:flex;width:100%;margin-top:10px';a.href=href('product',sku);a.textContent='View full product page →';info.append(a)}rewriteLinks($('quick-dialog'))};
function updateWishUI(){document.querySelectorAll('[data-v10-wish]').forEach(b=>{let w=isWish(b.dataset.v10Wish);b.setAttribute('aria-pressed',String(w));b.setAttribute('aria-label',w?'Remove from wishlist':'Save to wishlist')})}
function refreshCartUI(){updatePdpButtons();page.querySelectorAll('[data-v10-add]').forEach(b=>{const p=products.get(b.dataset.v10Add);if(!p)return;const full=(state.cart[p.sku]||0)>=p.stock;b.disabled=full||p.stock<=0;b.textContent=p.stock<=0?'Sold out':full?'In bag':b.closest('.v13-quick')?((state.cart[p.sku]||0)>0?'Add another':'Add to bag'):b.closest('.v12-shell')?'Add +':'Add to bag +'});if($('v13-quick-cart-state'))$('v13-quick-cart-state').textContent=(state.cart[v13QuickSKU]||0)?(state.cart[v13QuickSKU]||0)+' in your bag':'';if(current.name==='cart')renderCart();if(current.name==='checkout'&&$('v10-summary'))$('v10-summary').innerHTML=orderSummary(orderTotals(),true);if(current.name==='wishlist'&&!$('v13-quick-dialog')?.open)renderWishlist();if(current.name==='product')v16PairSync()}
function addProducts(sku,n=1){const p=products.get(sku);if(!p)return false;const can=Math.min(n,Math.max(0,p.stock-(state.cart[sku]||0)));if(can<=0){toast('Available stock is already in your bag');return false}for(let q=0;q<can;q++)changeBag(sku,1,q<can-1);refreshCartUI();return true}
document.addEventListener('click',e=>{
 if(performance.now()<v14DeckSwipeUntil&&e.target.closest('#v14-deck')){e.preventDefault();e.stopImmediatePropagation();return}
 if(swipeCard&&performance.now()-swipeTime<450&&e.target.closest('[data-v10-card]')===swipeCard&&e.target.closest('.v10-card-media a')){e.preventDefault();e.stopImmediatePropagation();swipeCard=null;return}
 const a=e.target.closest('a[href]'),b=e.target.closest('button'),d=b?.dataset;
 const stop=()=>{e.preventDefault();e.stopImmediatePropagation()};
 if(a&&(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||e.button!==0))return;
 if(a&&!a.hasAttribute('data-v10-live')){const link=a.getAttribute('href'),r=routeForLiveLink(a);if(r){stop();location.hash=r;return}if(link?.startsWith('#/')){stop();dialogIDs.forEach(closeDialog);if(location.hash===link)showRoute();else location.hash=link;return}if(link?.startsWith('#')&&!link.startsWith('#/')){if(!home.hidden){return}stop();location.hash=link;return}}
 const collectionCard=e.target.closest('#category-grid .category[data-filter]');if(collectionCard){stop();routeTo('category',cSlug(collectionCard.dataset.filter));return}
 const navCat=e.target.closest('[data-v5-category]');if(navCat&&(navCat.closest('.v5-drop')||navCat.closest('#drawer'))){stop();const c=navCat.dataset.v5Category;routeTo(c==='All'?'shop':'category',c==='All'?'':cSlug(c));return}
 const navStyle=e.target.closest('[data-v5-style]');if(navStyle&&home.hidden){stop();location.hash='#catalogue';setTimeout(()=>{catalogueState.style=navStyle.dataset.v5Style;renderFullCatalogue()},80);return}
 const homeCard=e.target.closest('#main .product .product-open[data-quick],#main .product .product-name[data-quick]');if(homeCard){stop();routeTo('product',homeCard.dataset.quick);return}
 const quickSearch=e.target.closest('#drawer .search-result[data-quick]');if(quickSearch){stop();routeTo('product',quickSearch.dataset.quick);return}
 const searchAll=e.target.closest('[data-use-full-search]');if(searchAll){stop();const q=$('search-input')?.value||'';v16GoToShop({q});return}
 if(!b||!d)return;
 if(d.v16HomeEdit!==undefined){stop();v16GoToShop({edit:d.v16HomeEdit});return}
 if(d.v16HomeGift!==undefined){stop();v16GoToShop({price:'under499'});return}
 if(d.v16HomeLook!==undefined){stop();occasionDeck.go(Number(d.v16HomeLook));return}
 if(d.v16Edit!==undefined){stop();shop.edit=d.v16Edit;shop.limit=24;renderShopResults();return}
 if(d.v16Gift!==undefined){stop();shop.price=shop.price==='under499'?'all':'under499';if($('v10-price'))$('v10-price').value=shop.price;shop.limit=24;renderShopResults();return}
 if(d.v16Saved!==undefined){stop();shop.saved=shop.saved==='yes'?'all':'yes';shop.limit=24;renderShopResults();return}
 if(d.v16AddPair!==undefined){stop();v16AddPair();return}
 if(d.v14NextPhoto!==undefined){stop();setProductPhoto(productIndex+1);return}
 if(d.v14DeckStep!==undefined){stop();v14StepDeck(Number(d.v14DeckStep));return}
 if(d.v14Select!==undefined){stop();if(performance.now()<v14DeckSwipeUntil)return;const n=Number(d.v14Select);v14DeckIndex=n;v14PaintDeck(1);return}
 if(d.v14Browse!==undefined){stop();const target=page.querySelector('.v13-shop-toolbar');if(target){const y=target.getBoundingClientRect().top+scrollY-80;scrollTo({top:Math.max(0,y),behavior:reduceMotion.matches?'instant':'smooth'})}return}
 if(d.v13Close!==undefined){stop();v13CloseDialog(b.closest('dialog'));return}
 if(d.v13Chip!==undefined){stop();v13ResetField(d.v13Chip);renderShopResults();return}
 if(d.v13Density!==undefined){stop();v13Density=d.v13Density;try{localStorage.setItem('kaapav-v13-density',v13Density)}catch{}$('v10-shop-results').dataset.density=v13Density;page.querySelectorAll('[data-v13-density]').forEach(x=>x.setAttribute('aria-pressed',String(x.dataset.v13Density===v13Density)));return}
 if(d.v13Quick!==undefined){stop();v13Quick(d.v13Quick,b);return}
 if(d.v13Qstep!==undefined){stop();v13QuickStep(Number(d.v13Qstep));return}
 if(d.v13Expand!==undefined){stop();v13Lightbox(b);return}
 if(d.v13Lstep!==undefined){stop();v13LightUpdate(v13LightIndex+Number(d.v13Lstep));return}
 if(d.v13Lphoto!==undefined){stop();v13LightUpdate(Number(d.v13Lphoto));return}
 if(d.v13Lzoom!==undefined){stop();v13LightZoom=!v13LightZoom;$('v13-lightbox-image').classList.toggle('zoomed',v13LightZoom);b.setAttribute('aria-pressed',String(v13LightZoom));b.textContent=v13LightZoom?'Fit image':'Zoom';return}
 if(d.v10Photo!==undefined){stop();setProductPhoto(Number(d.v10Photo));return}
 if(d.v10PhotoStep!==undefined){stop();setProductPhoto(productIndex+Number(d.v10PhotoStep));return}
 if(d.v11Full!==undefined){stop();const stage=$('v10-photo-stage');const full=stage.classList.toggle('is-full');stage.classList.remove('is-zoom');page.querySelector('[data-v10-zoom]').setAttribute('aria-pressed','false');b.setAttribute('aria-pressed',String(full));b.textContent=full?'Detail view':'Full image';b.setAttribute('aria-label',full?'Return to detail framing':'Show entire product photograph');return}
 if(d.v10Zoom!==undefined){stop();const stage=$('v10-photo-stage'),zoom=stage.classList.toggle('is-zoom');if(zoom){stage.classList.remove('is-full');const fit=page.querySelector('[data-v11-full]');fit.setAttribute('aria-pressed','false');fit.textContent='Full image';fit.setAttribute('aria-label','Show entire product photograph')}b.setAttribute('aria-pressed',String(zoom));return}
 if(d.v10Qty!==undefined){stop();const p=products.get(current.id);productQty=Math.max(1,Math.min(p.stock-(state.cart[p.sku]||0),productQty+Number(d.v10Qty)));updatePdpButtons();return}
 if(d.v10PdpAdd!==undefined){stop();addProducts(d.v10PdpAdd,productQty);return}
 if(d.v10Buy!==undefined){stop();if(addProducts(d.v10Buy,productQty))routeTo('checkout');return}
 if(d.v10Add!==undefined){stop();addProducts(d.v10Add);return}
 if(d.v10Wish!==undefined){stop();toggleWish(d.v10Wish);updateWishUI();if(current.name==='wishlist')renderWishlist();return}
 if(d.v10CardStep!==undefined){stop();stepCard(b.closest('[data-v10-card]'),Number(d.v10CardStep));return}
 if(d.v11Rail!==undefined){stop();const track=b.closest('.v11-discovery').querySelector('.v11-discovery-track');track.scrollBy({left:Number(d.v11Rail)*Math.max(1,track.clientWidth*.85),behavior:reduceMotion.matches?'auto':'smooth'});return}
 if(d.v10CartStep!==undefined){stop();let [s,n]=d.v10CartStep.split(':');changeBag(s,Number(n));refreshCartUI();return}
 if(d.v10Remove!==undefined){stop();delete state.cart[d.v10Remove];updateCounts();refreshCartUI();return}
 if(d.v10Share!==undefined){stop();const p=products.get(d.v10Share),url=productURL(p);if(navigator.share){navigator.share({title:p.name,url}).catch(()=>{})}else if(navigator.clipboard?.writeText){navigator.clipboard.writeText(url).then(()=>toast('Product link copied')).catch(()=>prompt('Copy product link',url))}else prompt('Copy product link',url);return}
 if(d.v10FilterToggle!==undefined){stop();b.setAttribute('aria-expanded','true');v13OpenDialog($('v13-filter-dialog'),b);return}
 if(d.v10Reset!==undefined){stop();v13ResetFilters();return}
 if(d.v10More!==undefined){stop();shop.limit+=24;renderShopResults();return}
 if(d.v10Coupon!==undefined){stop();$('v10-coupon-status').textContent='This preview does not validate coupons. Live checkout checks your code and applies any eligible discount.';return}
 if(d.v10Payment!==undefined){stop();$('v10-payment-note').textContent='Payment layout approved for review. No order or payment was submitted.';return}
 if(d.v10Signin!==undefined){stop();$('v10-login-note').textContent='Sign-in is disabled in this approval preview. Use the live account to authenticate securely.';return}
},true);
document.addEventListener('input',e=>{if(e.target.id==='v10-search'){shop.q=e.target.value;shop.limit=24;renderShopResults()}else if(e.target.closest('#v10-checkout-form')&&e.target.name)checkoutDraft[e.target.name]=e.target.value});
document.addEventListener('change',e=>{if(e.target.hasAttribute('data-v16-pair-sku')){if($('v16-pair-message'))$('v16-pair-message').textContent='';v16PairSync();return}if(e.target.dataset.v10Filter){shop[e.target.dataset.v10Filter]=e.target.value;shop.limit=24;renderShopResults()}});
document.addEventListener('submit',e=>{if(e.target.id==='v10-checkout-form'){e.preventDefault();if(!e.target.reportValidity())return;checkoutDraft={...checkoutDraft,...Object.fromEntries(new FormData(e.target))};checkoutReviewed=true;routeTo('order-review')}});
document.addEventListener('keydown',e=>{if($('v13-gallery-dialog')?.open&&['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();v13LightUpdate(v13LightIndex+(e.key==='ArrowLeft'?-1:1));return}if($('v13-quick-dialog')?.open&&['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();v13QuickStep(e.key==='ArrowLeft'?-1:1);return}if(e.target.id==='v10-photo-stage'&&['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();setProductPhoto(productIndex+(e.key==='ArrowLeft'?-1:1))}});
let touch=null,swipeCard=null,swipeTime=0,v13ModalTouch=null;
page.addEventListener('pointerdown',e=>{
 const deck=e.target.closest('#v14-deck');if(!deck||!e.isPrimary||e.button!==0||v14DeckProducts.length<2)return;
 v14DeckSwipeUntil=0;v14DeckTouch={x:e.clientX,y:e.clientY,id:e.pointerId,deck,axis:null};
},{passive:true});
page.addEventListener('pointermove',e=>{
 const t=v14DeckTouch;if(!t||t.id!==e.pointerId)return;
 const dx=e.clientX-t.x,dy=e.clientY-t.y;
 if(!t.axis){if(Math.abs(dy)>8&&Math.abs(dy)>Math.abs(dx)*1.15){v14DeckTouch=null;return}if(Math.abs(dx)<8||Math.abs(dx)<Math.abs(dy)*1.12)return;t.axis='x';if(e.pointerType==='mouse')try{t.deck.setPointerCapture(e.pointerId)}catch{}}
 t.deck.classList.add('kpv-swipe-drag');t.deck.style.setProperty('--kpv-drag-x',Math.max(-72,Math.min(72,dx*.55))+'px');
},{passive:true});
function v14EndSwipe(e,cancel=false){
 const t=v14DeckTouch;if(!t||t.id!==e.pointerId)return;v14DeckTouch=null;
 const dx=e.clientX-t.x,dy=e.clientY-t.y;
 t.deck.classList.remove('kpv-swipe-drag');t.deck.style.removeProperty('--kpv-drag-x');
 if(t.axis==='x'||(!cancel&&Math.abs(dx)>35&&Math.abs(dx)>Math.abs(dy)*1.25)){
  v14DeckSwipeUntil=performance.now()+420;
  if(!cancel&&Math.abs(dx)>30&&Math.abs(dx)>Math.abs(dy)*1.15)v14StepDeck(dx<0?1:-1);
 }
}
page.addEventListener('pointerup',e=>v14EndSwipe(e),{passive:true});
window.addEventListener('pointerup',e=>v14EndSwipe(e),{passive:true});
page.addEventListener('pointercancel',e=>v14EndSwipe(e,true),{passive:true});
page.addEventListener('lostpointercapture',e=>{if(e.target===v14DeckTouch?.deck)v14EndSwipe(e,true)},{passive:true});
page.addEventListener('dragstart',e=>{if(e.target.closest('#v14-deck'))e.preventDefault()});
page.addEventListener('keydown',e=>{if(e.target.closest('#v14-deck')&&['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();v14StepDeck(e.key==='ArrowLeft'?-1:1)}});
page.addEventListener('pointerdown',e=>{const t=e.target.closest('.v13-lightbox-stage,.v13-quick-photo');if(t&&!e.target.closest('button'))v13ModalTouch={x:e.clientX,y:e.clientY,id:e.pointerId,light:t.classList.contains('v13-lightbox-stage')}},{passive:true});
page.addEventListener('pointerup',e=>{if(!v13ModalTouch||v13ModalTouch.id!==e.pointerId)return;const t=v13ModalTouch;v13ModalTouch=null;const dx=e.clientX-t.x,dy=e.clientY-t.y;if(Math.abs(dx)>40&&Math.abs(dx)>Math.abs(dy)*1.3){if(t.light&&!v13LightZoom)v13LightUpdate(v13LightIndex+(dx<0?1:-1));else if(!t.light)v13QuickStep(dx<0?1:-1)}},{passive:true});
page.addEventListener('pointercancel',()=>{v13ModalTouch=null},{passive:true});
page.addEventListener('click',e=>{if(e.target.matches('dialog.v13-modal')){const r=e.target.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)v13CloseDialog(e.target)}});
page.addEventListener('pointerdown',e=>{if(e.target.closest('button,.v11-discovery-track'))return;const stage=e.target.closest('#v10-photo-stage'),cardEl=e.target.closest('.v11-collection .v10-card-media')?.closest('[data-v10-card]');if(stage||cardEl)touch={x:e.clientX,y:e.clientY,id:e.pointerId,cardEl,stage}},{passive:true});
page.addEventListener('pointerup',e=>{if(!touch||touch.id!==e.pointerId)return;const dx=e.clientX-touch.x,dy=e.clientY-touch.y,{cardEl,stage}=touch;touch=null;if(Math.abs(dx)>42&&Math.abs(dx)>Math.abs(dy)*1.3){if(stage)setProductPhoto(productIndex+(dx<0?1:-1));else if(cardEl){stepCard(cardEl,dx<0?1:-1);swipeCard=cardEl;swipeTime=performance.now()}}},{passive:true});
page.addEventListener('pointercancel',()=>{touch=null},{passive:true});


new MutationObserver(()=>{if(renderScheduled)return;renderScheduled=true;requestAnimationFrame(()=>{renderScheduled=false;refreshCartUI();updateWishUI()})}).observe($('bag-count'),{childList:true});
let v16WishSignature=state.wishlist.join('|');new MutationObserver(()=>{updateWishUI();const next=state.wishlist.join('|');if(next===v16WishSignature)return;v16WishSignature=next;if(['shop','category'].includes(current.name)){shop.saved==='yes'?renderShopResults():v16SyncFilterBar();}}).observe($('wish-count'),{childList:true});
window.addEventListener('kaapav:v10-feed',e=>{if(current.name==='shop'||current.name==='category'){if(e.detail?.changed)renderShopResults();else if($('v10-shop-count'))$('v10-shop-count').textContent=(live()?'Availability updated':'Availability not confirmed')}else if(!e.detail?.changed)return;else if(current.name==='product'){const oldScroll=scrollY;renderProduct(current.id);scrollTo(0,oldScroll)}else if(current.name==='cart')renderCart();else if(current.name==='checkout'&&$('v10-summary'))$('v10-summary').innerHTML=orderSummary(orderTotals(),true);else if(current.name==='wishlist')renderWishlist()});
new MutationObserver(v16OccasionHome).observe($('editorial-name'),{childList:true});
window.addEventListener('kaapav:v10-feed',e=>{if(e.detail?.changed)v16OccasionHome()});
v16OccasionHome();
window.addEventListener('hashchange',showRoute);
if(!location.hash)history.replaceState(null,'','#main');showRoute();
})();

