/* Only used if the normal storefront gallery controller failed to initialise. */
(function () {
  'use strict';
  const gallery = document.getElementById('film');
  if (!gallery || gallery.dataset.filmReady === 'true') return;
  const shots = Array.from(gallery.querySelectorAll('#film-shots .shot'));
  const title = document.getElementById('film-title');
  const shop = document.getElementById('film-shop');
  const next = document.getElementById('film-next');
  const toggle = document.getElementById('film-toggle');
  if (shots.length !== 5 || !title || !shop || !next || !toggle) return;
  const items = [
    ['802003','Butterflies in bloom',799], ['501019','A graceful detail',299],
    ['602001','A touch of green',549], ['701011','A little radiance',299],
    ['202003','Flutter and shine',549]
  ];
  let index = Math.max(0,shots.findIndex(s => s.classList.contains('active')));
  let timer = null;
  function show(i) {
    index = (i + items.length) % items.length;
    shots.forEach((s,j) => s.classList.toggle('active',j === index));
    title.textContent = items[index][1];
    shop.textContent = 'Shop this piece · ₹' + items[index][2];
  }
  function setPlaying(on) {
    clearInterval(timer); timer = null;
    gallery.classList.toggle('film-paused', !on);
    toggle.textContent = on ? 'Ⅱ' : '▶';
    toggle.setAttribute('aria-label', on ? 'Pause photo film' : 'Play photo film');
    if (on) timer = setInterval(() => { if (!document.hidden) show(index+1); },4900);
  }
  function addControl(element, action) {
    element.addEventListener('click',event => {
      if (gallery.dataset.filmReady === 'true') { clearInterval(timer); return; }
      event.preventDefault(); event.stopImmediatePropagation(); action();
    },true);
  }
  addControl(next,() => show(index+1));
  addControl(toggle,() => setPlaying(!timer));
  addControl(shop,() => { location.href = '/product/?sku=' + items[index][0]; });
  const frame = document.getElementById('film-shots');
  if (frame) {
    let touch = null;
    frame.addEventListener('pointerdown', e => {
      if (e.isPrimary && e.button === 0) touch = {id:e.pointerId,x:e.clientX,y:e.clientY};
    }, {passive:true});
    frame.addEventListener('pointercancel', e => { if(touch?.id===e.pointerId) touch=null; }, {passive:true});
    frame.addEventListener('pointerup', e => {
      if(touch?.id!==e.pointerId) return;
      const dx=e.clientX-touch.x,dy=e.clientY-touch.y;touch=null;
      if(gallery.dataset.filmReady!=='true'&&Math.abs(dx)>32&&Math.abs(dx)>Math.abs(dy)*1.25)show(index+(dx<0?1:-1));
    }, {passive:true});
  }
  show(index); setPlaying(false);
  gallery.dataset.filmFallback = 'true';
}());


(function(){
 const root=document.documentElement,header=document.querySelector('.header'),dock=document.getElementById('v5-mobile-dock');
 if(!header||!dock)return;
 const mq=matchMedia('(max-width:780px)');
 let lastY=Math.max(0,window.scrollY||0), delta=0, frame=false,lastWidth=window.innerWidth;
 const show=()=>{root.classList.remove('kpv-nav-retracted');delta=0};
 function updateSpace(){
  if(!mq.matches){show();root.style.removeProperty('--kpv-header-space');root.style.removeProperty('--kpv-dock-space');return}
  // Measure sizes rather than animated rectangles, so hiding never moves the page.
  const top=parseFloat(getComputedStyle(header).top)||0,bottom=parseFloat(getComputedStyle(dock).bottom)||0;
  root.style.setProperty('--kpv-header-space',Math.ceil(header.offsetHeight+top+5)+'px');
  root.style.setProperty('--kpv-dock-space',Math.ceil(dock.offsetHeight+bottom+5)+'px');
 }
 function readScroll(){
  frame=false;
  const y=Math.max(0,window.scrollY||0),change=y-lastY;lastY=y;
  if(!mq.matches){show();return}
  const nearBottom=y+window.innerHeight>=document.documentElement.scrollHeight-12;
  if(y<24||nearBottom||document.querySelector('dialog[open]')||header.contains(document.activeElement)||dock.contains(document.activeElement)){
   // Do not keep a bar visible simply because a touched button retained focus.
   const keyboardFocus=document.activeElement?.matches?.(':focus-visible');
   if(y<24||nearBottom||document.querySelector('dialog[open]')||keyboardFocus){show();return}
  }
  if(Math.abs(change)<1)return;
  if((delta>0&&change<0)||(delta<0&&change>0))delta=0;
  delta+=change;
  if(delta>=32){root.classList.add('kpv-nav-retracted');delta=0}
  else if(delta<=-12)show();
 }
 function onScroll(){if(!frame){frame=true;requestAnimationFrame(readScroll)}}
 window.addEventListener('scroll',onScroll,{passive:true});
 window.addEventListener('resize',()=>{updateSpace();if(window.innerWidth!==lastWidth){lastWidth=window.innerWidth;lastY=Math.max(0,scrollY);show()}},{passive:true});
 window.addEventListener('hashchange',()=>{lastY=Math.max(0,scrollY);show()});
 document.addEventListener('focusin',e=>{if((header.contains(e.target)||dock.contains(e.target))&&e.target.matches(':focus-visible'))show()});
 document.addEventListener('close',show,true);
 if('ResizeObserver'in window){const ro=new ResizeObserver(updateSpace);ro.observe(header);ro.observe(dock)}
 mq.addEventListener?.('change',updateSpace);if(document.fonts?.ready)document.fonts.ready.then(updateSpace);
 updateSpace();
})();


