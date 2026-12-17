// The page is a static document. These controls progressively enhance the links.
(() => {
'use strict';
const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));
const ru = document.documentElement.lang === 'ru';
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const bar = $('#topbar'), rail = $('.tour-rail'), chapters = $$('.chapter'), menu = $('#small-nav');
const toggle = $('.hamburger'), topLinks = $$('[data-section]'), choices = $$('.rail-icons a');
const pressed = (el,state)=>el.setAttribute('aria-pressed',String(state));
const externalClick = e=>e.defaultPrevented||e.button>0||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey;
const overview = $('#home'), directory = $('#tools'), installation = $('#install');
const hrefAt = i => i<0?'#tools':i>=chapters.length?'#install':'#'+chapters[i].id;
const switchLanguage = $('.locale');
let active = '', section = '', step = -1, tick = 0;
const railList = $('.rail-icons'), prev = $('.rail-prev'), next = $('.rail-forward');
rail.hidden=false;
toggle.hidden=false;

function toggleMenu(open){
  toggle.setAttribute('aria-expanded',String(open));
  menu.hidden=!open;
}
toggle.addEventListener('click',()=>toggleMenu(menu.hidden));
document.addEventListener('pointerdown',e=>{if(!menu.hidden&&!bar.contains(e.target)) toggleMenu(false)});
document.addEventListener('focusin',e=>{if(!menu.hidden&&!bar.contains(e.target)) toggleMenu(false)});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!menu.hidden){toggleMenu(false);toggle.focus()}});
switchLanguage.addEventListener('click',()=>{
  try{localStorage.setItem('mighty-locale',switchLanguage.dataset.lang)}catch{}
});
if(ru)try{localStorage.setItem('mighty-locale','ru')}catch{}

function inspectScroll(){
  tick=0;
  const y=scrollY, height=innerHeight, barHeight=bar.offsetHeight, railHeight=rail.offsetHeight;
  const marker=Math.max(barHeight+railHeight+36,Math.min(height*.39,390));
  const group=installation.getBoundingClientRect().top<=marker?'install':
    chapters[0].getBoundingClientRect().top<=marker?'dashboard':directory.getBoundingClientRect().top<=marker?'tools':'home';
  let index=-1;
  if(group==='dashboard'){
    index=0;
    for(let i=1;i<chapters.length && chapters[i].getBoundingClientRect().top<=marker;i++)index=i;
  }
  const id=index===-1?group:chapters[index].id;
  const fragment=group==='install' && $('#faq').getBoundingClientRect().top<=marker?'faq':id;
  const scrollRange=Math.max(1,document.documentElement.scrollHeight-height);
  const expanded=bar.classList.contains('lift');
  if((y>8)!==expanded)bar.classList.toggle('lift',y>8);
  bar.style.setProperty('--progress', Math.max(0,Math.min(1,y/scrollRange)));
  if(section!==group){
    section=group;
    topLinks.forEach(a=>a.setAttribute('aria-current',String(a.dataset.section===section)));
  }
  if(active!==fragment){
    active=fragment;
    switchLanguage.hash=fragment==='home'?'':'#'+fragment;
  }
  if(index!==step || (index>=0 && railList.clientWidth!==railList.lastWidth)){
    step=index;
    if(step>=0){
      const a=choices[step], panel=chapters[step], rowWidth=railList.clientWidth;
      railList.lastWidth=rowWidth;
      choices.forEach((link,i)=>link.setAttribute('aria-current',String(i===step)));
      rail.style.setProperty('--active',panel.style.getPropertyValue('--accent'));
      prev.href=hrefAt(step-1);
      next.href=hrefAt(step+1);
      $('.rail-counter strong').textContent=String(step+1).padStart(2,'0');
      if(railList.scrollWidth>rowWidth){
        const offset=a.getBoundingClientRect().left-railList.getBoundingClientRect().left;
        railList.scrollTo({left:railList.scrollLeft+offset-rowWidth/2+a.offsetWidth/2,behavior:reduce.matches?'auto':'smooth'});
      }
    }
  }
}
function scheduleCheck(){if(!tick)tick=requestAnimationFrame(inspectScroll)}
addEventListener('scroll',scheduleCheck,{passive:true});
addEventListener('resize',()=>{if(innerWidth>960)toggleMenu(false);scheduleCheck()},{passive:true});
addEventListener('pageshow',scheduleCheck);
inspectScroll();

if('IntersectionObserver' in window && !reduce.matches){
  const seen=new IntersectionObserver(entries=>{
    for(const {target,isIntersecting} of entries)if(isIntersecting){
      target.classList.add('visited');
      seen.unobserve(target);
    }
  },{threshold:0,rootMargin:'50px 0px'});
  chapters.forEach(el=>seen.observe(el));
}
document.addEventListener('click',event=>{
  const a=event.target.closest('a[href^="#"]');
  if(!a||externalClick(event))return;
  const destination=document.getElementById(a.hash.slice(1));
  if(!destination)return;
  event.preventDefault();
  toggleMenu(false);
  if(location.hash!==a.hash)history.pushState(null,'',a.hash);
  // Avoid sweeping past a dozen screens on a jump from the directory.
  const distance=Math.abs(destination.getBoundingClientRect().top-bar.offsetHeight);
  const smooth=!reduce.matches&&distance<innerHeight*1.65;
  destination.scrollIntoView({block:'start',behavior:smooth?'smooth':'auto'});
  if(event.detail===0||a.closest('#small-nav')){
    destination.setAttribute('tabindex','-1');
    destination.focus({preventScroll:true});
    destination.addEventListener('blur',()=>destination.removeAttribute('tabindex'),{once:true});
  }
  scheduleCheck();
});
const filterBar=$('.filters'), tiles=$$('.tile');
filterBar.hidden=false;
filterBar.addEventListener('click', e=>{
  const b=e.target.closest('button[data-filter]');
  if(!b)return;
  const group=b.dataset.filter;
  $$('button',filterBar).forEach(btn=>pressed(btn,btn===b));
  tiles.forEach(tile=>{ tile.hidden=group!=='0'&&tile.dataset.group!==group });
  scheduleCheck();
});

// Only local, pre-rendered pictures are used here. The full-resolution viewer
// keeps keyboard focus and its place in the story when the visitor returns.
const dialog=$('#viewer'), large=$('.viewer-img img'),pane=$('.viewer-img');
const zoom=$('.magnify'), dialogTitle=$('#viewer-title'),dialogSubtitle=$('#viewer-sub');
const galleries=$$('.gallery');
let opened=null,currentView=0,requestNumber=0,lastPointer=null;
function setView(gallery,index){
  const links=$$('.choices a',gallery), chosen=links[index];
  const img=$('.preview img',gallery), origin=chosen.getAttribute('href');
  gallery.dataset.active=String(index);
  links.forEach(a=>a.setAttribute('aria-current',String(a===chosen)));
  const set=()=>{
    if(gallery.dataset.active!==String(index))return;
    img.alt=chosen.dataset.alt;
    img.src=origin;
    [img.width,img.height]=chosen.dataset.size.split(' ').map(Number);
    $('.preview',gallery).href=origin;
    $('.expand',gallery).href=origin;
    if(!reduce.matches)img.animate?.([{opacity:.52},{opacity:1}],{duration:260,easing:'ease-out'});
  };
  const pre=new Image();
  pre.onload=set;
  pre.onerror=()=>{
    const old=links.find(a=>a.getAttribute('href')===img.getAttribute('src'));
    gallery.dataset.active=String(Math.max(links.indexOf(old),0));
    links.forEach(a=>a.setAttribute('aria-current',String(a===old)));
  };
  pre.src=origin;
}
function setZoom(enabled,x=.5,y=.5){
  pressed(zoom,enabled);
  pane.classList.toggle('zoomed',enabled);
  pane.scrollLeft=x*pane.scrollWidth-pane.clientWidth/2;
  pane.scrollTop=y*pane.scrollHeight-pane.clientHeight/2;
}
function loadView(index){
  const links=$$('.choices a',opened);
  currentView=(index+links.length)%links.length;
  const a=links[currentView];
  dialogTitle.textContent=$('.byline span',opened.closest('.chapter')).textContent.split('/').slice(1).join('/').trim();
  dialogSubtitle.textContent=a.textContent+' · '+(currentView+1)+' / '+links.length;
  large.alt=a.dataset.alt;
  setZoom(false);
  const ticket=++requestNumber;
  large.onload=()=>{if(ticket===requestNumber)pane.scrollTo(0,0)};
  large.src=a.href;
}
galleries.forEach(g=>{
  g.addEventListener('click',event=>{
    const link=event.target.closest('a');
    if(!link||externalClick(event))return;
    if(link.matches('.choices a')){
      event.preventDefault();
      setView(g,$$('.choices a',g).indexOf(link));
    }else if(dialog.showModal){
      event.preventDefault();opened=g;
      loadView(Number(g.dataset.active)||0);
      dialog.showModal();
    }
  });
});
$('.back',dialog).onclick=()=>loadView(currentView-1);
$('.forward',dialog).onclick=()=>loadView(currentView+1);
$('.close',dialog).onclick=()=>dialog.close();
zoom.onclick=()=>setZoom(!pane.classList.contains('zoomed'));
large.onclick=event=>{
  const b=large.getBoundingClientRect();
  setZoom(!pane.classList.contains('zoomed'),(event.clientX-b.left)/b.width,(event.clientY-b.top)/b.height);
};
dialog.addEventListener('keydown',e=>{
  if(pane.classList.contains('zoomed'))return;
  if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
    e.preventDefault();
    loadView(currentView+(e.key==='ArrowRight'?1:-1));
  }
});
dialog.addEventListener('close',()=>{
  if(opened&&Number(opened.dataset.active||0)!==currentView)setView(opened,currentView);
  opened=null;large.removeAttribute('src');setZoom(false);
});
pane.addEventListener('click',e=>{if(e.target===pane)dialog.close()});
pane.addEventListener('touchstart',e=>{lastPointer=e.touches.length===1?e.touches[0]:null},{passive:true});
pane.addEventListener('touchend',e=>{
  if(!lastPointer||pane.classList.contains('zoomed'))return;
  const dx=e.changedTouches[0].clientX-lastPointer.clientX, dy=e.changedTouches[0].clientY-lastPointer.clientY;
  if(Math.abs(dx)>54&&Math.abs(dx)>Math.abs(dy)*1.5)loadView(currentView+(dx<0?1:-1));
  lastPointer=null;
},{passive:true});

const copy=$('[data-copy]');
if(navigator.clipboard?.writeText){
  copy.hidden=false;
  copy.addEventListener('click',async()=>{
    try{
      await navigator.clipboard.writeText(copy.dataset.copy);
      copy.classList.add('copied');
      copy.setAttribute('aria-label',ru?'Скопировано':'Copied');
      setTimeout(()=>{
        copy.classList.remove('copied');
        copy.setAttribute('aria-label',ru?'Скопировать SHA-256':'Copy SHA-256');
      },1900);
    }catch{
      const selection=getSelection(),range=document.createRange();
      range.selectNodeContents($('.checksum code'));
      selection.removeAllRanges();selection.addRange(range);
    }
  });
}
if(location.hash.startsWith('#answer-')){
  const question=document.getElementById(location.hash.slice(1));if(question)question.open=true;
}

// The five pre-rendered views remain available without hardware acceleration.
const stage=$('.stage'), dock=$('.view-controls'), stats=$('.stats'), poster=$('#poster');
const slot=$('#stage-slot'), reset=$('.reset'), outline=$('.line-mode');
const buttons=$$('[data-pose]',dock);
let view=null, visible=false, pose='home', live=false, blocked=false, timer;
function fallback(){
  clearTimeout(timer);
  if(view)view.close();
  view=null;live=false;blocked=true;
  stage.classList.remove('live');
  reset.hidden=outline.hidden=true;
  showPoster();
}
function showPoster(){
  const button=buttons.find(b=>b.dataset.pose===pose);
  poster.src='assets/model-'+pose+'.webp';
  poster.alt=(ru?'Модель MacBook — ':'MacBook illustration — ')+button.title;
}
function updateVisibility(){
  const sleep=!visible||document.hidden;
  if(view){view.pause(sleep);return}
  if(sleep||blocked||navigator.connection?.saveData||!window.createMightyView)return;
  try{
    const current=window.createMightyView(slot,{ru,failed:fallback,changed:()=>{reset.hidden=false}});
    if(!current){fallback();return}
    view=current;
    current.select(pose,true);
    timer=setTimeout(fallback,7000);
    current.style(false).then(()=>{
      if(view!==current)return;
      clearTimeout(timer);live=true;
      stage.classList.add('live');
      reset.hidden=pose==='home';
      outline.hidden=false;
    }).catch(fallback);
  }catch{fallback()}
}
function choosePose(id){
  if(!buttons.some(b=>b.dataset.pose===id))return;
  pose=id;stage.dataset.view=pose;
  buttons.forEach(button=>pressed(button,button.dataset.pose===pose));
  stats.hidden=pose!=='home';
  reset.hidden=!live||pose==='home';
  if(!live)showPoster();
  view?.select(pose);
}
dock.hidden=stats.hidden=false;
stage.addEventListener('click',e=>{
  const button=e.target.closest('[data-pose]');
  if(!button)return;
  if(button.closest('.stats'))buttons.find(b=>b.dataset.pose===button.dataset.pose).focus({preventScroll:true});
  choosePose(button.dataset.pose);
});
reset.onclick=()=>{
  choosePose('home');
  buttons[0].focus({preventScroll:true});
};
outline.onclick=async()=>{
  if(!view)return;
  const next=outline.getAttribute('aria-pressed')!=='true';
  outline.disabled=true;
  try{
    await view.style(next);
    pressed(outline,next);
    outline.title=next?(ru?'В цвете':'Full color'):outline.getAttribute('aria-label');
  }catch{
    outline.hidden=true;
    buttons.find(b=>b.dataset.pose===pose).focus({preventScroll:true});
  }finally{outline.disabled=false}
};
if('IntersectionObserver' in window){
  new IntersectionObserver(items=>{
    visible=items[items.length-1].isIntersecting;
    updateVisibility();
  },{threshold:0}).observe(stage);
}else{visible=true;updateVisibility()}
document.addEventListener('visibilitychange',updateVisibility);
})();
