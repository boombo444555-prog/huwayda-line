/* Huwayda Line — two original realistic animal companions, one lightweight director. */
(()=>{
'use strict';
const here=document.currentScript?.src||location.href,reduce=matchMedia('(prefers-reduced-motion: reduce)');
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),mix=(a,b,t)=>a+(b-a)*t,ease=t=>t*t*(3-2*t),rnd=(a,b)=>a+Math.random()*(b-a),pick=a=>a[Math.floor(Math.random()*a.length)],distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const shown=e=>!!e&&!e.classList.contains('hidden')&&(e.offsetHeight>0||e.offsetWidth>0);
const id=x=>document.getElementById(x);
function active(){return !document.hidden&&!reduce.matches&&document.body.classList.contains('cute-theme')&&!['admin-panel-view','product-image-zoom','admin-pin-modal','owner-admin-auth-modal','staff-login-modal'].some(x=>shown(id(x)))}
function scene(){return shown(id('product-modal'))?'product':shown(id('reel-modal'))?'reel':'store'}
let raf=0,loading=false,loaded=false,failed=false,cats=[],points=[],tapPoints=[],dirty=true,lastScan=0,lastScene='',lastScroll=0,lastDirect=0,session=null,sessionUntil=0,settleUntil=0,firstVisible=0;
function createActor(name,asset,globalName,personality){
 const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
 canvas.id=name==='tabby'?'huwayda-cute-cat':'huwayda-cute-persian';canvas.setAttribute('aria-hidden','true');
 Object.assign(canvas.style,{position:'fixed',inset:'0 auto auto 0',zIndex:'125',display:'none',pointerEvents:'none',userSelect:'none',willChange:'transform',contain:'strict',opacity:'0'});
 document.body.appendChild(canvas);
 return {name,asset,globalName,personality,canvas,ctx,ready:false,frames:[],image:null,x:0,y:0,face:name==='tabby'?1:-1,mode:'sit',start:0,duration:0,until:0,from:null,target:null,anchor:null,rest:'sit',task:null,scale:1,w:160,h:132,dpr:1,bounds:{w:100,h:85},lastFrame:-1,lastPaint:0,fade:0,hover:0,lastTouch:0};
}
cats=[createActor('tabby','huwayda-cat-sprite.js?v=3','HUWAYDA_CAT_ATLAS',{size:1,speed:1.12,rest:[1400,3300],curiosity:.8}),createActor('persian','huwayda-cat-persian-sprite.js?v=1','HUWAYDA_PERSIAN_ATLAS',{size:.96,speed:.88,rest:[2200,4800],curiosity:.52})];
function resize(a){const mobile=innerWidth<768;a.scale=(mobile?.40:.54)*a.personality.size;a.w=Math.round(305*a.scale);a.h=Math.round(265*a.scale);a.dpr=Math.min(2,devicePixelRatio||1);a.canvas.width=Math.round(a.w*a.dpr);a.canvas.height=Math.round(a.h*a.dpr);a.canvas.style.width=a.w+'px';a.canvas.style.height=a.h+'px';a.ctx.imageSmoothingEnabled=true;a.ctx.imageSmoothingQuality='high';a.lastFrame=-1;dirty=true}
function extract(img){const c=document.createElement('canvas'),s=c.getContext('2d',{willReadFrequently:true});c.width=img.naturalWidth;c.height=img.naturalHeight;s.drawImage(img,0,0);const cw=c.width/4,ch=c.height/4,rs=[];for(let i=0;i<16;i++){const x=Math.round(i%4*cw),y=Math.round(Math.floor(i/4)*ch),w=Math.round((i%4+1)*cw)-x,h=Math.round((Math.floor(i/4)+1)*ch)-y,rgba=s.getImageData(x,y,w,h).data;let x0=w,y0=h,x1=0,y1=0,n=0;for(let j=0;j<h;j++)for(let k=0;k<w;k++)if(rgba[(j*w+k)*4+3]>96){n++;x0=Math.min(x0,k);y0=Math.min(y0,j);x1=Math.max(x1,k);y1=Math.max(y1,j)}if(n<100)throw Error('empty sprite '+i);x0=Math.max(0,x0-3);y0=Math.max(0,y0-3);x1=Math.min(w-1,x1+3);y1=Math.min(h-1,y1+3);rs.push({sx:x+x0,sy:y+y0,sw:x1-x0+1,sh:y1-y0+1,cw})}return rs}
async function loadActor(a){try{await new Promise((res,rej)=>{const s=document.createElement('script');s.src=new URL(a.asset,here).href;s.async=true;s.onload=()=>{s.remove();res()};s.onerror=()=>{s.remove();rej(Error('atlas unavailable'))};document.head.appendChild(s)});const src=window[a.globalName];delete window[a.globalName];if(!src)throw Error('atlas missing');a.image=new Image();a.image.src=src;await a.image.decode();a.frames=extract(a.image);a.ready=true;resize(a)}catch(e){console.warn('[Huwayda companions] '+a.name,e.message)}}
async function load(){if(loading||loaded||failed)return;loading=true;await Promise.all(cats.map(loadActor));loaded=cats.some(a=>a.ready);failed=!loaded;loading=false;wake()}
function floor(){const n=document.querySelector('.mobile-store-nav');return shown(n)?Math.min(innerHeight-15,n.getBoundingClientRect().top-4):innerHeight-22}
function bounds(){const margin=Math.min(innerWidth/3,Math.max(...cats.map(a=>a.w))*.44),top=Math.min(floor()-12,Math.max(...cats.map(a=>a.h))*.75+8);return {margin,top,bottom:floor()}}
function ground(p){const b=bounds();return {x:clamp(p.x,b.margin,Math.max(b.margin,innerWidth-b.margin)),y:clamp(p.y,b.top,b.bottom)}}
function scan(){
 const W=innerWidth,H=innerHeight,b=bounds(),where=scene(),next=[],taps=[];
 function add(key,x,y,kind='ledge',rail=key,el=null){if(!Number.isFinite(x)||!Number.isFinite(y)||y<b.top||y>b.bottom+3)return;const v={id:key,x:clamp(x,b.margin,Math.max(b.margin,W-b.margin)),y:clamp(y,b.top,b.bottom),kind,rail,el};if(!next.some(p=>distance(p,v)<24))next.push(v)}
 function edge(el,key,side='top',kind='ledge'){if(!shown(el))return;const r=el.getBoundingClientRect();if(r.width<45||r.height<5||r.right<0||r.left>W)return;const y=(side==='top'?r.top:r.bottom)-2,lo=Math.max(b.margin,r.left+b.margin*.79),hi=Math.min(W-b.margin,r.right-b.margin*.79);if(hi<lo)return;add(key+'-l',lo,y,kind,key,el);if(hi-lo>50)add(key+'-r',hi,y,kind,key,el);if(hi-lo>185)add(key+'-m',(lo+hi)/2,y,kind,key,el)}
 function tap(el,k){if(!shown(el)||el.disabled)return;const r=el.getBoundingClientRect();if(r.width<18||r.height<18||r.top<50||r.bottom>b.bottom-12||r.left<0||r.right>W)return;const face=r.left>80?1:-1,x=face===1?r.left-44:r.right+44,y=r.bottom+18;const p=ground({x,y});if(Math.abs(x-p.x)>15)return;taps.push({...p,id:'tap-'+k,kind:'tap',rail:'tap-'+k,face,el})}
 if(where==='product'){
   edge(id('modal-main-img'),'photo-top','top','photo');edge(id('modal-main-img'),'photo-bottom','bottom','photo');edge(id('product-modal-content'),'product','bottom','photo');
   let n=0;for(const el of document.querySelectorAll('#modal-size-options button, #modal-size-options label')){tap(el,n++);if(n>=14)break;}
 }else if(where==='reel'){
   edge(id('reel-modal-body'),'reel-video','top','reel');edge(id('reel-modal-body'),'reel-base','bottom','reel');
 }else{
   edge(id('desktop-nav'),'nav','bottom');edge(id('category-tabs'),'category','top');edge(id('audience-filter-tabs'),'audience','top');
   edge(id('shoppable-reels-grid'),'reels','top','reel');edge(id('feedback-reels-grid'),'reviews','top','reel');
   let n=0;for(const el of document.querySelectorAll('#shoppable-reels-grid > *, #feedback-reels-grid > *')){if(n>=7)break;const r=el.getBoundingClientRect();if(r.right>0&&r.left<W&&r.top>0&&r.top<H)edge(el,'reel-card-'+n++,'top','reel');}
   n=0;for(const el of document.querySelectorAll('.store-category-section, #products-grid article')){if(n>=5)break;const r=el.getBoundingClientRect();if(r.right>0&&r.left<W&&r.top>0&&r.top<H)edge(el,'product-card-'+n++,'top','photo');}
   n=0;for(const el of document.querySelectorAll('#category-tabs button, #audience-filter-tabs button, #products-grid button[onclick*="selectCardSize"]')){if(n>=18)break;tap(el,n++);}
 }
 add('floor-left',b.margin+4,b.bottom,'floor','floor');add('floor-right',W-b.margin-4,b.bottom,'floor','floor');if(W>430)add('floor-mid',W/2,b.bottom,'floor','floor');
 points=next;tapPoints=taps;
}
function nearest(arr,p){return arr.reduce((best,q)=>!best||distance(q,p)<distance(best,p)?q:best,null)}
function set(a,mode,t,d=0){a.mode=mode;a.start=t;a.duration=d;a.lastFrame=-1}
function busy(a){return ['walk','trot','prepare','jump','land'].includes(a.mode)}
function rest(a,t,mode='sit',duration=rnd(...a.personality.rest)){a.anchor=a.target||a.anchor;a.target=null;a.from=null;a.task=null;set(a,mode,t,duration);a.until=t+duration}
function poseRest(a,t,type,d){a.from=null;a.target=null;set(a,type,t,d);a.until=t+d}
function goto(a,p,t,task=null,run=false){
 const q={...p,...ground(p)};a.task=task;a.target=q;a.from={x:a.x,y:a.y};a.anchor=null;
 if(Math.abs(q.x-a.x)>5)a.face=q.x>a.x?1:-1;
 const dx=Math.abs(q.x-a.x),dy=Math.abs(q.y-a.y);
 if(dx<5&&dy<5){arrive(a,t);return}
 if(dy<22){const speed=(innerWidth<768?58:82)*a.personality.speed*(run?1.7:1)*rnd(.88,1.13);set(a,run?'trot':'walk',t,clamp(dx/speed*1000,230,7400))}
 else{set(a,'prepare',t,rnd(105,175))}
}
function arrive(a,t){
 const task=a.task,q=a.target;if(q){a.x=q.x;a.y=q.y;a.anchor={...q,baseY:q.y}}
 a.target=null;a.from=null;a.task=null;
 if(task==='tap'){if(q?.face)a.face=q.face;poseRest(a,t,'tap',rnd(1250,1800));return}
 if(task==='meet'){poseRest(a,t,'stand',800);return}
 if(task==='chase'){poseRest(a,t,Math.random()<.45?'stretch':'stand',rnd(700,1350));return}
 poseRest(a,t,Math.random()<.65?'stand':'sit',rnd(450,1050));
}
function updateActor(a,t){
 const p=a.duration?clamp((t-a.start)/a.duration,0,1):0;
 switch(a.mode){
 case 'walk':case 'trot':
  if(!a.target||!a.from){rest(a,t);break}
  {const q=p<.12?p*p/.2112:p>.88?1-(1-p)*(1-p)/.2112:(p-.06)/.88;a.x=mix(a.from.x,a.target.x,q);a.y=mix(a.from.y,a.target.y,q);}
  if(p>=1)arrive(a,t);break;
 case 'prepare':if(!a.target){rest(a,t);break}if(p>=1){a.from={x:a.x,y:a.y};const d=distance(a.from,a.target);set(a,'jump',t,clamp(410+d*.95,430,1050))}break;
 case 'jump':
  if(!a.target||!a.from){rest(a,t);break}
  {const lift=clamp(31+Math.abs(a.target.x-a.from.x)*.08+Math.abs(a.target.y-a.from.y)*.13,34,82);a.x=mix(a.from.x,a.target.x,ease(p));a.y=mix(a.from.y,a.target.y,p)-4*lift*p*(1-p)}
  if(p>=1){a.x=a.target.x;a.y=a.target.y;set(a,'land',t,150)}break;
 case 'land':if(p>=1)arrive(a,t);break;
 default:break;
 }
}
function canChoose(a,t){return !busy(a)&&t>=a.until&&t-lastScroll>260}
function nextLedge(a){
 const other=cats.find(q=>q!==a&&q.ready),list=points.filter(p=>distance(a,p)>32&&Math.abs(p.y-a.y)<260&&Math.abs(p.x-a.x)<420);
 const avoids=list.filter(p=>!other||distance(p,other)>a.w*.56);
 const pool=avoids.length?avoids:list;
 if(!pool.length)return null;
 const same=pool.filter(p=>Math.abs(p.y-a.y)<22&&Math.abs(p.x-a.x)<290),hops=pool.filter(p=>Math.abs(p.y-a.y)>30);
 return Math.random()<.57&&same.length?pick(same):hops.length?pick(hops):pick(pool)
}
function independent(a,t){
 if(!canChoose(a,t))return;
 if(a.mode==='stand'){poseRest(a,t,'sit',rnd(...a.personality.rest));return}
 const r=Math.random();
 if(tapPoints.length&&r<.25*a.personality.curiosity){const nearby=tapPoints.filter(p=>distance(a,p)<310);if(nearby.length){goto(a,pick(nearby),t,'tap');return}}
 if(r<.37){poseRest(a,t,Math.random()<.5?'stretch':'sit',rnd(850,2500));return}
 const p=nextLedge(a);if(p){goto(a,p,t,null,Math.random()<.16);return}
 poseRest(a,t,'sit',rnd(1400,3600))
}
function meetPoints(a,b){
 const margin=Math.max(a.w,b.w)*.48,gap=Math.min(130,Math.max(82,innerWidth*.24)),sample=[...points].sort((p,q)=>Math.min(distance(p,a),distance(p,b))-Math.min(distance(q,a),distance(q,b)));
 const ledge=sample.find(p=>Math.abs(p.y-a.y)<190&&Math.abs(p.y-b.y)<190&&Math.abs(p.x-a.x)<400&&Math.abs(p.x-b.x)<400);if(!ledge)return null;
 const mid=clamp(ledge.x,margin+gap/2,innerWidth-margin-gap/2);
 return [{...ledge,id:ledge.id+'-meet-l',baseId:ledge.id,x:mid-gap/2},{...ledge,id:ledge.id+'-meet-r',baseId:ledge.id,x:mid+gap/2}]
}
function beginSocial(t){
 const [a,b]=cats.filter(x=>x.ready);if(!a||!b||t<settleUntil||busy(a)||busy(b))return false;
 if(Math.random()<.38&&Math.abs(a.y-b.y)<24){
   const leader=Math.random()<.72?a:b,follower=leader===a?b:a;
   const options=points.filter(p=>Math.abs(p.y-leader.y)<22&&Math.abs(p.x-leader.x)>100&&Math.abs(p.x-leader.x)<370);
   if(options.length){const q=pick(options),direction=Math.sign(q.x-leader.x),trail=ground({x:q.x-direction*Math.min(112,innerWidth*.26),y:q.y});session={kind:'chase',leader,follower,dest:{...q,...trail,id:q.id+'-chase-trail',baseId:q.id},lag:t+rnd(250,440),followed:false,until:t+5500};goto(leader,q,t,'chase',true);poseRest(follower,t,'crouch',500);return true}
 }
 const ps=meetPoints(a,b);if(!ps)return false;
 session={kind:'meet',a,b,stage:'approach',until:t+7000,direction:a.x<=b.x?1:-1};const left=a.x<=b.x?a:b,right=left===a?b:a;
 goto(left,ps[0],t,'meet');goto(right,ps[1],t,'meet');return true
}
function director(t){
 const ready=cats.filter(a=>a.ready);if(ready.length<2){ready.forEach(a=>independent(a,t));return}
 if(session){
   if(t>=session.until){session=null;settleUntil=t+rnd(3500,7400);}
   else if(session.kind==='chase'){
     if(!session.followed&&t>=session.lag){session.followed=true;goto(session.follower,session.dest,t,'chase',true)}
     if(session.followed&&!busy(session.leader)&&!busy(session.follower)){poseRest(session.leader,t,'sit',rnd(1600,2800));poseRest(session.follower,t,'stretch',rnd(900,1300));session=null;settleUntil=t+rnd(3600,7000)}
     return;
   }else if(session.kind==='meet'){
     const {a,b}=session;
     if(session.stage==='approach'&&!busy(a)&&!busy(b)){
       if(distance(a,b)<Math.max(a.w,b.w)*1.7){a.face=a.x<b.x?1:-1;b.face=-a.face;session.stage='play';session.phase=0;session.until=t+rnd(2600,3900);session.next=t+250;poseRest(a,t,'crouch',1000);poseRest(b,t,'sit',1000)}
       else{session=null;settleUntil=t+2800}
     }else if(session.stage==='play'&&t>=session.next){const first=session.phase++%2===0?a:b,second=first===a?b:a;poseRest(first,t,'swat',rnd(600,950));poseRest(second,t,Math.random()<.42?'crouch':'sit',850);session.next=t+rnd(600,1050)}
     return;
   }
 }
 if(t-lastDirect>1100&&t-lastScroll>650){lastDirect=t;if(ready.every(a=>canChoose(a,t)||(!busy(a)&&a.mode==='sit'))&&t>=settleUntil&&Math.random()<.32){if(beginSocial(t))return}}
 ready.forEach(a=>independent(a,t));
}
function updateScene(t){
 const where=scene(),changed=where!==lastScene;
 if(!changed&&!dirty&&t-lastScan<900)return;
 if(!changed&&t-lastScan<130)return;
 lastScene=where;dirty=false;lastScan=t;scan();
 if(changed||!firstVisible){session=null;settleUntil=t+2400;firstVisible=t||1;const preferred=points.find(p=>p.kind==='photo'||p.kind==='reel')||points[0];if(!preferred)return;
 const b=bounds(),gap=Math.min(150,innerWidth*.32),mid=clamp(preferred.x,b.margin+gap/2,innerWidth-b.margin-gap/2);
 cats.forEach((a,i)=>{const q=ground({x:mid+(i===0?-gap/2:gap/2),y:preferred.y});a.x=q.x;a.y=q.y;a.anchor={...preferred,...q,id:preferred.id+'-spawn'+i,baseId:preferred.id,baseY:preferred.y};a.target=null;a.from=null;a.task=null;a.face=i===0?1:-1;a.fade=t;poseRest(a,t,i===0?'stand':'sit',rnd(...a.personality.rest))});
 return}
 // Keep a resting cat on the physical edge when the page scrolls. Retarget or fade only if the edge leaves the viewport.
 for(const a of cats){if(!a.ready)continue;const old=a.anchor;
   if(!busy(a)&&old){const q=points.find(p=>p.id===(old.baseId||old.id));if(q&&Math.abs(q.y-(old.baseY??old.y))<240){if(old.baseId){a.y+=q.y-(old.baseY??old.y);a.anchor={...old,y:a.y,baseY:q.y}}else{a.x+=q.x-old.x;a.y+=q.y-old.y;a.anchor=q}}}
   if(busy(a)&&a.target?.kind!=='tap'&&a.target){const q=points.find(p=>p.id===a.target.id);if(q&&distance(q,a.target)<45){a.target={...a.target,y:q.y}}}
   if(a.y>floor()+20||a.y<bounds().top-50||a.x<10||a.x>innerWidth-10){const q=nearest(points,a);if(q){a.x=q.x;a.y=q.y;a.anchor=q;a.fade=t;rest(a,t)}} 
 }
}
function frame(a,t){
 const ms=t-a.start;
 if(a.mode==='walk'||a.mode==='trot'){const d=a.from?distance(a,a.from):ms*.06,step=(a.mode==='trot'?7.2:6.0)*(innerWidth<768?.85:1);return Math.floor(d/step)%8}
 if(a.mode==='prepare'||a.mode==='crouch')return 9;if(a.mode==='jump')return 10;if(a.mode==='land')return 11;if(a.mode==='stretch')return 15;
 if(a.mode==='tap'||a.mode==='swat'){const phase=ms%640;return phase<170?12:phase<390?14:phase<500?13:12;}
 if(a.mode==='stand')return 8;
 const blink=(ms+ (a.name==='tabby'?0:1250))%4800;return blink>4510?13:12
}
function paint(a,t,i){
 const f=a.frames[i],ctx=a.ctx;if(!f)return;
 ctx.setTransform(a.dpr,0,0,a.dpr,0,0);ctx.clearRect(0,0,a.w,a.h);
 const ratio=a.scale*240/f.cw,w=f.sw*ratio,h=f.sh*ratio,foot=a.h-10,phase=a.duration?clamp((t-a.start)/a.duration,0,1):0,air=a.mode==='jump'?Math.sin(Math.PI*phase):0;
 const breath=busy(a)?1:1+Math.sin((t-a.start)/rndStable(a))*.007;
 const angle=a.mode==='jump'?(-.15+.25*phase)*a.face:0;
 ctx.save();ctx.translate(a.w/2,foot+1);ctx.scale(1,.16);const radius=Math.max(16,w*.41),g=ctx.createRadialGradient(0,0,0,0,0,radius);g.addColorStop(0,'rgba(35,23,18,'+(.20*(1-air*.9))+')');g.addColorStop(1,'rgba(35,23,18,0)');ctx.fillStyle=g;ctx.beginPath();ctx.arc(0,0,radius,0,Math.PI*2);ctx.fill();ctx.restore();
 ctx.save();ctx.translate(a.w/2,foot);ctx.rotate(angle);ctx.scale(a.face,1);ctx.drawImage(a.image,f.sx,f.sy,f.sw,f.sh,-w/2,-h*breath,w,h*breath);ctx.restore();
 a.bounds={w,h};a.lastPaint=t;a.lastFrame=i
}
function rndStable(a){return a.name==='tabby'?870:1120}
function tick(t){
 raf=0;if(!active()||!loaded){hide();return}
 updateScene(t);
 const ready=cats.filter(a=>a.ready);
 for(const a of ready)updateActor(a,t);director(t);
 for(const a of ready){
  a.canvas.style.display='block';const i=frame(a,t);if(i!==a.lastFrame||t-a.lastPaint>(a.mode==='jump'?32:busy(a)?84:130))paint(a,t,i);
  a.canvas.style.transform='translate3d('+(a.x-a.w/2).toFixed(1)+'px,'+(a.y-a.h+10).toFixed(1)+'px,0)';
  a.canvas.style.opacity=String(clamp((t-a.fade)/240,0,1));a.canvas.style.zIndex=String(125+(a.y>ready[0].y+2?1:0)); 
 }
 raf=requestAnimationFrame(tick)
}
function hide(){if(raf)cancelAnimationFrame(raf);raf=0;session=null;firstVisible=0;lastScene='';for(const a of cats){a.canvas.style.display='none';a.canvas.style.opacity='0'}}
function wake(){if(!active()){hide();return}if(!loaded){load();return}if(!raf)raf=requestAnimationFrame(tick)}
function interact(e,click){if(!active()||!firstVisible)return;const t=performance.now();for(const a of cats){if(!a.ready||busy(a))continue;const near=Math.abs(e.clientX-a.x)<a.bounds.w*.55+10&&e.clientY>a.y-a.bounds.h-8&&e.clientY<a.y+13;if(!near){a.hover=0;continue}if(!a.hover)a.hover=t;if(t-a.lastTouch<1800||!click&&t-a.hover<260)continue;a.lastTouch=t;a.face=e.clientX>a.x?1:-1;session=null;settleUntil=t+2400;poseRest(a,t,'swat',rnd(1250,1800));break}}
window.addEventListener('resize',()=>{cats.forEach(resize);dirty=true;wake()},{passive:true});window.addEventListener('scroll',()=>{dirty=true;lastScroll=performance.now()},{capture:true,passive:true});
document.addEventListener('pointermove',e=>interact(e,false),{passive:true});document.addEventListener('pointerdown',e=>interact(e,true),{passive:true,capture:true});
document.addEventListener('visibilitychange',wake);reduce.addEventListener?.('change',wake);
const observer=new MutationObserver(()=>{dirty=true;wake()});for(const e of [document.body,...['admin-panel-view','product-modal','reel-modal','product-image-zoom','admin-pin-modal','owner-admin-auth-modal','staff-login-modal'].map(id)])if(e)observer.observe(e,{attributes:true,attributeFilter:['class','style','aria-hidden']});
wake();
})();