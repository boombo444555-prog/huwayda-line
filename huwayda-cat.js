/* Huwayda Line — photoreal tabby companion. Original 16-pose atlas; lightweight motion controller. */
(() => {
  'use strict';
  const scriptURL=document.currentScript?.src||location.href;
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
  if(!ctx)return;
  canvas.id='huwayda-cute-cat';canvas.setAttribute('aria-hidden','true');
  Object.assign(canvas.style,{position:'fixed',inset:'0 auto auto 0',zIndex:'125',display:'none',pointerEvents:'none',userSelect:'none',willChange:'transform',contain:'strict',opacity:'0'});
  document.body.appendChild(canvas);
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),mix=(a,b,t)=>a+(b-a)*t,smooth=t=>t*t*(3-2*t),dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  let atlas,frames=[],ready=false,loading=false,failed=false,raf=0,mode='sit',phaseStart=0,phaseDuration=0,restUntil=0;
  let x=0,y=0,face=1,from=null,target=null,current=null,points=[],dirty=true,lastGeometry=0,lastScroll=0,lastMode='',lastDraw=0,lastPose=-1,hoverAt=0,lastInteract=0,started=false;
  let width=160,height=132,dpr=1,scale=.52,poseBounds={w:116,h:86},fadeStart=0,idleCount=0,routeIndex=0;
  function active(){return !document.hidden&&!reduce.matches&&document.body.classList.contains('cute-theme')&&!shown(document.getElementById('admin-panel-view'))&&!shown(document.getElementById('product-image-zoom'))&&!shown(document.getElementById('admin-pin-modal'))&&!shown(document.getElementById('owner-admin-auth-modal'));}
  function shown(el){return !!el&&!el.classList.contains('hidden')&&(el.offsetWidth>0||el.offsetHeight>0);}
  function resize(){
    const mobile=innerWidth<768;scale=mobile?.43:.56;width=Math.round(300*scale);height=Math.round(260*scale);dpr=Math.min(2,devicePixelRatio||1);
    canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);canvas.style.width=width+'px';canvas.style.height=height+'px';
    ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';lastPose=-1;dirty=true;
  }
  function makeFrames(img){
    // Extract opaque subject bounds from each equal-size cell; keep a common physical scale.
    const work=document.createElement('canvas'),s=work.getContext('2d',{willReadFrequently:true});
    work.width=img.naturalWidth;work.height=img.naturalHeight;s.drawImage(img,0,0);
    const cw=work.width/4,ch=work.height/4,result=[];
    for(let i=0;i<16;i++){
      const left=Math.round((i%4)*cw),top=Math.round(Math.floor(i/4)*ch),right=Math.round((i%4+1)*cw),bottom=Math.round((Math.floor(i/4)+1)*ch);
      const w=right-left,h=bottom-top,rgba=s.getImageData(left,top,w,h).data;
      let x0=w,y0=h,x1=0,y1=0,opaque=0;
      for(let j=0;j<h;j++)for(let k=0;k<w;k++){if(rgba[(j*w+k)*4+3]>96){opaque++;x0=Math.min(x0,k);y0=Math.min(y0,j);x1=Math.max(x1,k);y1=Math.max(y1,j);}}
      if(opaque<100)throw Error('Empty companion animation cell '+i);
      x0=Math.max(0,x0-3);y0=Math.max(0,y0-3);x1=Math.min(w-1,x1+3);y1=Math.min(h-1,y1+3);
      result.push({sx:left+x0,sy:top+y0,sw:x1-x0+1,sh:y1-y0+1,cw});
    }
    return result;
  }
  async function load(){
    if(loading||ready||failed)return;loading=true;
    try{
      await new Promise((resolve,reject)=>{const asset=document.createElement('script');asset.src=new URL('huwayda-cat-sprite.js?v=3',scriptURL).href;asset.async=true;asset.onload=()=>{asset.remove();resolve()};asset.onerror=()=>{asset.remove();reject(Error('Companion asset unavailable'))};document.head.appendChild(asset)});
      const src=window.HUWAYDA_CAT_ATLAS;delete window.HUWAYDA_CAT_ATLAS;
      if(typeof src!=='string')throw Error('Missing companion atlas');
      atlas=new Image();atlas.src=src;await atlas.decode();frames=makeFrames(atlas);ready=true;resize();wake();
    }catch(e){failed=true;console.warn('[Huwayda Cat]',e.message)}finally{loading=false}
  }
  function scene(){if(shown(document.getElementById('product-modal')))return 'product';if(shown(document.getElementById('reel-modal')))return 'reel';return 'store'}
  function groundLimit(){const nav=document.querySelector('.mobile-store-nav');return shown(nav)?Math.min(innerHeight-12,nav.getBoundingClientRect().top-4):innerHeight-20;}
  function getPoints(){
    const out=[],W=innerWidth,H=innerHeight,margin=Math.round(width*.46),maxY=groundLimit(),minY=Math.min(maxY-12,Math.round(height*.83)+8);
    const add=(id,px,py,el=null,kind='rail')=>{if(!Number.isFinite(px)||!Number.isFinite(py)||py<minY||py>maxY+4)return;const q={id,x:clamp(px,margin,Math.max(margin,W-margin)),y:clamp(py,minY,maxY),el,kind};if(!out.some(p=>dist(p,q)<28))out.push(q)};
    const rail=(el,id,edge='top',kind='rail')=>{if(!shown(el))return;const r=el.getBoundingClientRect();if(r.width<40||r.height<5||r.right<0||r.left>W)return;const py=(edge==='bottom'?r.bottom:r.top)-2,left=Math.max(margin,r.left+margin*.75),right=Math.min(W-margin,r.right-margin*.75);if(right>=left){add(id+'-l',left,py,el,kind);if(right-left>margin)add(id+'-r',right,py,el,kind);if(right-left>220)add(id+'-m',(left+right)/2,py,el,kind)}};
    const where=scene();
    if(where==='product'){
      rail(document.getElementById('modal-main-img'),'photo','top','photo');
      rail(document.getElementById('product-modal-content'),'product','bottom','photo');
      add('product-floor-l',margin+5,maxY,null,'photo');add('product-floor-r',W-margin-5,maxY,null,'photo');
    }else if(where==='reel'){
      rail(document.getElementById('reel-modal-body'),'reel-video','bottom','reel');
      add('reel-floor-l',margin+6,maxY,null,'reel');add('reel-floor-r',W-margin-6,maxY,null,'reel');
    }else{
      rail(document.getElementById('desktop-nav'),'desktop-tabs','bottom');
      rail(document.getElementById('category-tabs'),'categories','top');
      rail(document.getElementById('audience-filter-tabs'),'audience','top');
      rail(document.getElementById('shoppable-reels-grid'),'reels','top','reel');
      rail(document.getElementById('feedback-reels-grid'),'reviews','top','reel');
      const reels=document.querySelectorAll('#shoppable-reels-grid > *, #feedback-reels-grid > *');
      let seen=0;for(const el of reels){if(seen>=6)break;const r=el.getBoundingClientRect();if(r.right>0&&r.left<W&&r.bottom>0&&r.top<H){rail(el,'reel-card-'+seen,'top','reel');seen++;}}
      const sections=document.querySelectorAll('.store-category-section');let n=0;for(const el of sections){if(n>=4)break;const r=el.getBoundingClientRect();if(r.top>0&&r.top<H){rail(el,'section-'+n,'top');n++;}}
      add('floor-left',margin+9,maxY,null,'floor');add('floor-right',W-margin-9,maxY,null,'floor');
    }
    if(!out.length)add('safe-middle',W/2,maxY,null,'floor');
    return out;
  }
  function nearest(list,p){return list.reduce((best,a)=>!best||dist(a,p)<dist(best,p)?a:best,null)}
  function enter(m,t,d=0){mode=m;phaseStart=t;phaseDuration=d;lastPose=-1;}
  function setRest(t,kind='sit'){
    enter(kind,t);
    idleCount++;
    restUntil=t+(kind==='play'?1350:kind==='stretch'?900:1900+Math.random()*2000);
    current=target||current;target=null;from=null;
  }
  function geometry(t){
    const changed=scene()!==lastMode;
    if(!changed&&!dirty&&t-lastGeometry<850)return;
    if(!changed&&t-lastGeometry<120)return;
    dirty=false;lastGeometry=t;lastMode=scene();const fresh=getPoints();points=fresh;
    if(!fresh.length)return;
    if(!started||changed){
      const at=changed?nearest(fresh,{x,y}):fresh.find(p=>p.kind==='reel'||p.kind==='photo')||fresh[0];
      x=at.x;y=at.y;current=at;target=null;started=true;fadeStart=t;setRest(t,changed?'sit':'stand');return;
    }
    const same=current&&fresh.find(p=>p.id===current.id);
    if(same&&mode!=='walk'&&mode!=='prepare'&&mode!=='jump'&&mode!=='land'){x=same.x;y=same.y;current=same;}
    else if(target){const q=fresh.find(p=>p.id===target.id);if(q&&Math.abs(q.y-target.y)<55){target=q;}else if(t-lastScroll<160){target=null;current=nearest(fresh,{x,y});x=current.x;y=current.y;setRest(t);fadeStart=t;}}
    if(!same&&!target&&(x<width*.3||x>innerWidth-width*.3||y>groundLimit()+8||y<height*.6)){current=nearest(fresh,{x,y});x=current.x;y=current.y;fadeStart=t;setRest(t);}
  }
  function nextTarget(t){
    if(points.length<2){setRest(t,'sit');return;}
    const viable=points.filter(p=>dist(p,{x,y})>35);
    if(!viable.length){setRest(t,'sit');return;}
    // Prefer walking on the same ledge, then leaping to a nearby ledge; avoid giant cross-screen leaps.
    const nearby=viable.filter(p=>Math.abs(p.y-y)<22&&Math.abs(p.x-x)<340);
    const hops=viable.filter(p=>Math.abs(p.y-y)>28&&Math.abs(p.y-y)<265&&Math.abs(p.x-x)<350);
    const pool=routeIndex++%3===2&&hops.length?hops:nearby.length?nearby:hops.length?hops:viable;
    target=pool[routeIndex%pool.length];from={x,y};if(Math.abs(target.x-x)>7)face=target.x>x?1:-1;
    if(Math.abs(target.y-y)<24){enter('walk',t,clamp(dist(from,target)/(innerWidth<768?.052:.072),450,9000));}
    else{enter('prepare',t,150);}
  }
  function update(t){
    const p=phaseDuration?clamp((t-phaseStart)/phaseDuration,0,1):0;
    switch(mode){
      case 'walk':
        if(!target){setRest(t);break;}
        // Constant-speed stride with a short smooth acceleration/deceleration.
        {const q=p<.1?p*p/.18:p>.9?1-(1-p)*(1-p)/.18:(p-.05)/.9; x=mix(from.x,target.x,q);y=mix(from.y,target.y,q);}
        if(p>=1){x=target.x;y=target.y;setRest(t,target.kind==='photo'?'sit':'stand');}
        break;
      case 'prepare':
        if(!target){setRest(t);break;}if(p>=1){from={x,y};enter('jump',t,clamp(470+Math.abs(target.y-y)*1.15+Math.abs(target.x-x)*.55,500,1050));}
        break;
      case 'jump':
        if(!target){setRest(t);break;}
        {const lift=clamp(34+Math.abs(target.x-from.x)*.07+Math.abs(target.y-from.y)*.13,35,85);x=mix(from.x,target.x,smooth(p));y=mix(from.y,target.y,p)-4*lift*p*(1-p);}
        if(p>=1){x=target.x;y=target.y;enter('land',t,170);}
        break;
      case 'land':
        if(p>=1)setRest(t,target?.kind==='photo'?'sit':'stand');break;
      default:
        if(t>=restUntil&&t-lastScroll>280){
          if(mode==='stand'){setRest(t,'sit');}
          else if(mode==='sit'&&idleCount%4===0){setRest(t,'stretch');}
          else if(mode==='sit'&&idleCount%5===0){setRest(t,'play');}
          else if(scene()==='product'&&idleCount%3!==0){setRest(t,idleCount%2?'play':'sit');}
          else nextTarget(t);
        }
    }
  }
  function pose(t){
    const elapsed=t-phaseStart;
    if(mode==='walk')return Math.floor(elapsed/(innerWidth<768?80:69))%8;
    if(mode==='prepare')return 9;
    if(mode==='jump')return 10;
    if(mode==='land')return 11;
    if(mode==='stretch')return 15;
    if(mode==='play')return Math.floor(elapsed/220)%3===1?14:Math.floor(elapsed/220)%3===2?13:12;
    if(mode==='stand')return 8;
    return elapsed%4200>3860?13:12;
  }
  function paint(t,i){
    const f=frames[i];if(!f)return;
    ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,width,height);
    const ratio=scale*(240/f.cw),sw=f.sw*ratio,sh=f.sh*ratio;
    const breathing=(mode==='sit'||mode==='stand'||mode==='play')?1+Math.sin((t-phaseStart)/950)*.008:1;
    const foot=height-10;const baseW=sw,baseH=sh*breathing;
    const arc=mode==='jump'?Math.sin(Math.PI*clamp((t-phaseStart)/phaseDuration,0,1)):0;
    const angle=mode==='jump'?(-.15+.25*clamp((t-phaseStart)/phaseDuration,0,1))*face:0;
    // Minor contact shadow beneath paws, not an icon background.
    ctx.save();ctx.translate(width/2,foot+1);ctx.scale(1,.16);const g=ctx.createRadialGradient(0,0,0,0,0,Math.max(20,baseW*.42));g.addColorStop(0,'rgba(30,18,14,'+(.2*(1-arc*.9))+')');g.addColorStop(1,'rgba(30,18,14,0)');ctx.fillStyle=g;ctx.beginPath();ctx.arc(0,0,Math.max(20,baseW*.42),0,Math.PI*2);ctx.fill();ctx.restore();
    ctx.save();ctx.translate(width/2,foot);ctx.rotate(angle);ctx.scale(face,1);ctx.drawImage(atlas,f.sx,f.sy,f.sw,f.sh,-baseW/2,-baseH,baseW,baseH);ctx.restore();poseBounds={w:baseW,h:baseH};
    lastDraw=t;lastPose=i;
  }
  function hide(){if(raf)cancelAnimationFrame(raf);raf=0;canvas.style.display='none';canvas.style.opacity='0';started=false;}
  function tick(t){
    raf=0;if(!active()||!ready){hide();return;}
    canvas.style.display='block';geometry(t);if(!started){raf=requestAnimationFrame(tick);return;}
    update(t);const i=pose(t);
    // Only redraw the small atlas canvas when posture changes or at low-frequency breathing/rotation updates.
    if(i!==lastPose||t-lastDraw>(mode==='jump'?30:mode==='walk'?85:120))paint(t,i);
    canvas.style.transform='translate3d('+(x-width/2).toFixed(1)+'px,'+(y-height+10).toFixed(1)+'px,0)';
    canvas.style.opacity=String(clamp((t-fadeStart)/220,0,1));raf=requestAnimationFrame(tick);
  }
  function wake(){if(!active()){hide();return;}if(!ready){load();return;}if(!raf)raf=requestAnimationFrame(tick);}
  function interact(e,click){
    if(!started||!active()||mode==='jump'||mode==='prepare'||mode==='land')return;
    const t=performance.now(),near=Math.abs(e.clientX-x)<poseBounds.w*.55+12&&e.clientY>y-poseBounds.h-8&&e.clientY<y+14;
    if(!near){hoverAt=0;return;}
    if(!hoverAt)hoverAt=t;
    if(t-lastInteract<1600||(!click&&t-hoverAt<260))return;
    lastInteract=t;face=e.clientX>x?1:-1;target=null;from=null;{const p=nearest(points,{x,y});current=p&&dist(p,{x,y})<18?p:null;}setRest(t,'play');restUntil=t+1800;
  }
  window.addEventListener('resize',()=>{resize();wake()},{passive:true});
  window.addEventListener('scroll',()=>{dirty=true;lastScroll=performance.now()},{passive:true,capture:true});
  document.addEventListener('pointermove',e=>interact(e,false),{passive:true});
  document.addEventListener('pointerdown',e=>interact(e,true),{passive:true,capture:true});
  document.addEventListener('visibilitychange',wake);reduce.addEventListener?.('change',wake);
  // Watch only scene/visibility elements; never observe the entire animated catalog subtree.
  const observer=new MutationObserver(()=>{dirty=true;wake()});
  for(const el of [document.body,document.getElementById('admin-panel-view'),document.getElementById('product-modal'),document.getElementById('reel-modal'),document.getElementById('product-image-zoom'),document.getElementById('admin-pin-modal'),document.getElementById('owner-admin-auth-modal')])if(el)observer.observe(el,{attributes:true,attributeFilter:['class','style','aria-hidden']});
  wake();
})();