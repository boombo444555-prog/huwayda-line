/* Huwayda Line — local-only companions, natural self-care routines and play (v7). */
(()=>{
'use strict';
const here=document.currentScript?.src||location.href,reduce=matchMedia('(prefers-reduced-motion: reduce)');
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),mix=(a,b,t)=>a+(b-a)*t,ease=t=>t*t*(3-2*t),rnd=(a,b)=>a+Math.random()*(b-a),pick=a=>a[Math.floor(Math.random()*a.length)],distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const shown=e=>!!e&&!e.classList.contains('hidden')&&(e.offsetHeight>0||e.offsetWidth>0);
const id=x=>document.getElementById(x);
function active(){return !document.hidden&&!reduce.matches&&document.body.classList.contains('cute-theme')&&!['admin-panel-view','product-image-zoom','admin-pin-modal','owner-admin-auth-modal','staff-login-modal'].some(x=>shown(id(x)))}
function scene(){return shown(id('product-modal'))?'product':shown(id('reel-modal'))?'reel':'store'}
let raf=0,loading=false,loadQueued=false,loaded=false,failed=false,cats=[],points=[],tapPoints=[],dirty=true,lastScan=0,lastScene='',lastScroll=0,lastDirect=0,session=null,settleUntil=0,firstVisible=0;
let toy=null,toyLayer=null,nextToyAt=0,lastToy='',toyBag=[],lastToyPaint=0,lastActiveCheck=0,lastPointer=0;
const TOYS=['laser','rope','ball','butterfly'];
const edgeIds=new WeakMap();let edgeSerial=0;
function stableEdge(el,prefix){if(!edgeIds.has(el))edgeIds.set(el,++edgeSerial);return prefix+'-'+edgeIds.get(el)}
function createActor(name,asset,globalName,personality){
 const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
 canvas.id=name==='tabby'?'huwayda-cute-cat':'huwayda-cute-persian';canvas.setAttribute('aria-hidden','true');
 Object.assign(canvas.style,{position:'fixed',inset:'0 auto auto 0',zIndex:'125',display:'none',pointerEvents:'none',userSelect:'none',willChange:'transform',contain:'strict',opacity:'0'});
 document.body.appendChild(canvas);
 return {name,asset,globalName,personality,canvas,ctx,ready:false,frames:[],image:null,x:0,y:0,face:name==='tabby'?1:-1,mode:'sit',start:0,duration:0,until:0,from:null,target:null,anchor:null,rest:'sit',task:null,scale:1,w:160,h:132,dpr:1,bounds:{w:100,h:85},lastFrame:-1,lastPaint:0,fade:0,hover:0,lastTouch:0,lastChoice:'',care:null,careDue:0,careKind:'',motionSeed:rnd(0,Math.PI*2),lastTransform:'',lastOpacity:'',lastZ:'',visible:false};
}
cats=[createActor('tabby','huwayda-cat-sprite.js?v=3','HUWAYDA_CAT_ATLAS',{size:1,speed:1.12,rest:[1400,3300],curiosity:.88,sleepiness:.18,playfulness:.94,cleanliness:.72,careDelay:[16000,29000],reaction:[260,530]}),createActor('persian','huwayda-cat-persian-sprite.js?v=1','HUWAYDA_PERSIAN_ATLAS',{size:.96,speed:.88,rest:[2200,4800],curiosity:.56,sleepiness:.39,playfulness:.65,cleanliness:.96,careDelay:[12500,24000],reaction:[480,900]})];
function resize(a){const mobile=innerWidth<768;a.scale=(mobile?.40:.54)*a.personality.size;a.w=Math.round(305*a.scale);a.h=Math.round(265*a.scale);a.dpr=Math.min(2,devicePixelRatio||1);a.canvas.width=Math.round(a.w*a.dpr);a.canvas.height=Math.round(a.h*a.dpr);a.canvas.style.width=a.w+'px';a.canvas.style.height=a.h+'px';a.ctx.imageSmoothingEnabled=true;a.ctx.imageSmoothingQuality='high';a.lastFrame=-1;dirty=true}
function extract(img){const c=document.createElement('canvas'),s=c.getContext('2d',{willReadFrequently:true});c.width=img.naturalWidth;c.height=img.naturalHeight;s.drawImage(img,0,0);const cw=c.width/4,ch=c.height/4,rs=[];for(let i=0;i<16;i++){const x=Math.round(i%4*cw),y=Math.round(Math.floor(i/4)*ch),w=Math.round((i%4+1)*cw)-x,h=Math.round((Math.floor(i/4)+1)*ch)-y,rgba=s.getImageData(x,y,w,h).data;let x0=w,y0=h,x1=0,y1=0,n=0;for(let j=0;j<h;j++)for(let k=0;k<w;k++)if(rgba[(j*w+k)*4+3]>96){n++;x0=Math.min(x0,k);y0=Math.min(y0,j);x1=Math.max(x1,k);y1=Math.max(y1,j)}if(n<100)throw Error('empty sprite '+i);x0=Math.max(0,x0-3);y0=Math.max(0,y0-3);x1=Math.min(w-1,x1+3);y1=Math.min(h-1,y1+3);rs.push({sx:x+x0,sy:y+y0,sw:x1-x0+1,sh:y1-y0+1,cw,ch,cellX:x,cellY:y})}return rs}
function idleWork(){return new Promise(resolve=>{if(typeof window.requestIdleCallback==='function')window.requestIdleCallback(resolve,{timeout:1800});else window.setTimeout(resolve,180)})}
async function loadActor(a){try{if(!a.ctx)throw Error('canvas unavailable');await new Promise((res,rej)=>{const s=document.createElement('script');s.src=new URL(a.asset,here).href;s.async=true;s.onload=()=>{s.remove();res()};s.onerror=()=>{s.remove();rej(Error('atlas unavailable'))};document.head.appendChild(s)});const src=window[a.globalName];delete window[a.globalName];if(!src)throw Error('atlas missing');a.image=new Image();a.image.src=src;await a.image.decode();await idleWork();a.frames=extract(a.image);resize(a);a.ready=true}catch(e){a.ready=false;console.warn('[Huwayda companions] '+a.name,e.message)}}
async function load(){if(loading||loaded||failed)return;loading=true;await Promise.all(cats.map(loadActor));loaded=cats.some(a=>a.ready);failed=!loaded;loading=false;wake()}
function scheduleLoad(){if(loadQueued||loading||loaded||failed)return;loadQueued=true;idleWork().then(()=>{loadQueued=false;if(active())load()})}
function floor(){const n=document.querySelector('.mobile-store-nav');return shown(n)?Math.min(innerHeight-15,n.getBoundingClientRect().top-4):innerHeight-22}
function bounds(){const margin=Math.min(innerWidth/3,Math.max(...cats.map(a=>a.w))*.44),top=Math.min(floor()-12,Math.max(...cats.map(a=>a.h))*.75+8);return {margin,top,bottom:floor()}}
function ground(p){const b=bounds();return {x:clamp(p.x,b.margin,Math.max(b.margin,innerWidth-b.margin)),y:clamp(p.y,b.top,b.bottom)}}
function scan(){
 const W=innerWidth,H=innerHeight,b=bounds(),where=scene(),next=[],taps=[];
 function add(key,x,y,kind='ledge',rail=key,el=null){if(!Number.isFinite(x)||!Number.isFinite(y)||y<b.top||y>b.bottom+3)return;const v={id:key,x:clamp(x,b.margin,Math.max(b.margin,W-b.margin)),y:clamp(y,b.top,b.bottom),kind,rail,el};if(!next.some(p=>distance(p,v)<24))next.push(v)}
 function edge(el,key,side='top',kind='ledge'){if(!shown(el))return;const r=el.getBoundingClientRect();if(r.width<45||r.height<5||r.right<0||r.left>W)return;const y=(side==='top'?r.top:r.bottom)-2,lo=Math.max(b.margin,r.left+b.margin*.79),hi=Math.min(W-b.margin,r.right-b.margin*.79);if(hi<lo)return;add(key+'-l',lo,y,kind,key,el);if(hi-lo>50)add(key+'-r',hi,y,kind,key,el);if(hi-lo>185)add(key+'-m',(lo+hi)/2,y,kind,key,el)}
 function tap(el,k){if(!shown(el)||el.disabled)return;const r=el.getBoundingClientRect();if(r.width<18||r.height<18||r.top<50||r.bottom>b.bottom-12||r.left<0||r.right>W)return;const face=r.left>80?1:-1,x=face===1?r.left-44:r.right+44,y=r.bottom+18;const p=ground({x,y});if(Math.abs(x-p.x)>15)return;taps.push({...p,id:'tap-'+k,kind:'tap',rail:'tap-'+k,face,el})}
 // Bound layout checks even on a storefront with thousands of cards. Sample
 // the current viewport, then a small fallback set; never scan every product.
 function visibleCards(selector,limit){const found=new Set();if(typeof document.elementFromPoint==='function'){for(const px of [.16,.50,.84])for(const py of [.17,.36,.55,.74,.89]){const item=document.elementFromPoint(W*px,H*py)?.closest?.(selector);if(item)found.add(item);if(found.size>=limit)return [...found]}}
  const list=document.querySelectorAll(selector);for(let i=0;i<Math.min(list.length,36)&&found.size<limit;i++){const el=list[i],r=el.getBoundingClientRect();if(r.right>0&&r.left<W&&r.bottom>0&&r.top<H)found.add(el)}return [...found];}
 if(where==='product'){
   edge(id('modal-main-img'),'photo-top','top','photo');edge(id('modal-main-img'),'photo-bottom','bottom','photo');edge(id('product-modal-content'),'product','bottom','photo');
   let n=0;for(const el of document.querySelectorAll('#modal-size-options button, #modal-size-options label')){tap(el,n++);if(n>=14)break;}
 }else if(where==='reel'){
   edge(id('reel-modal-body'),'reel-video','top','reel');edge(id('reel-modal-body'),'reel-base','bottom','reel');
 }else{
   edge(id('desktop-nav'),'nav','bottom');edge(id('category-tabs'),'category','top');edge(id('audience-filter-tabs'),'audience','top');
   edge(id('shoppable-reels-grid'),'reels','top','reel');edge(id('feedback-reels-grid'),'reviews','top','reel');
   for(const el of visibleCards('#shoppable-reels-grid > *, #feedback-reels-grid > *',7))edge(el,stableEdge(el,'reel-card'),'top','reel');
   const cards=visibleCards('.store-category-section, #products-grid article',5);for(const el of cards)edge(el,stableEdge(el,'product-card'),'top','photo');
   let n=0;for(const el of document.querySelectorAll('#category-tabs button, #audience-filter-tabs button')){if(n>=12)break;tap(el,n++);}
   for(const card of cards){if(n>=18)break;const buttons=card.querySelectorAll?.('button[onclick*="selectCardSize"]')||[];for(const el of buttons){if(n>=18)break;tap(el,n++);}}
 }
 add('floor-left',b.margin+4,b.bottom,'floor','floor');add('floor-right',W-b.margin-4,b.bottom,'floor','floor');if(W>430)add('floor-mid',W/2,b.bottom,'floor','floor');
 points=next;tapPoints=taps;
}
function nearest(arr,p){return arr.reduce((best,q)=>!best||distance(q,p)<distance(best,p)?q:best,null)}
function set(a,mode,t,d=0){if(a.care&&!mode.startsWith('care-'))a.care=null;a.mode=mode;a.start=t;a.duration=d;a.lastFrame=-1;a.motionSeed=rnd(0,Math.PI*2)}
function busy(a){return ['walk','trot','prepare','jump','land'].includes(a.mode)}
function rest(a,t,mode='sit',duration=rnd(...a.personality.rest)){a.anchor=a.target||a.anchor;a.target=null;a.from=null;a.task=null;set(a,mode,t,duration);a.until=t+duration}
function poseRest(a,t,type,d){a.from=null;a.target=null;set(a,type,t,d);a.until=t+d}
// A self-care sequence has its own timeline. Individual cats have their own
// preferences, pauses and lick cadence; no server, timers, or new sprite downloads.
const CARE_STEPS={
 full:[['care-settle',450,750],['care-paw',1600,2300],['care-face',1400,2100],['care-pause',420,840],['care-paw',1100,1700],['care-face',1100,1700],['care-chest',1300,2100],['care-shoulder',1200,1800],['care-shake',450,700]],
 face:[['care-settle',400,650],['care-paw',1500,2200],['care-face',1500,2200],['care-pause',450,700],['care-paw',1050,1500],['care-face',1050,1600],['care-shake',400,620]],
 quick:[['care-settle',350,600],['care-paw',1300,1800],['care-face',1100,1650],['care-pause',330,600],['care-shake',400,620]],
 chest:[['care-settle',400,700],['care-chest',1650,2450],['care-shoulder',1500,2200],['care-pause',400,800],['care-paw',1200,1700],['care-face',1000,1500],['care-shake',400,650]]
};
function beginCare(a,t,kind){
 if(!a.ready||busy(a)||a.care)return false;
 const choices=a.name==='persian'?['full','face','chest','full','quick']:['quick','face','chest','full','quick'];
 const pool=choices.filter(k=>k!==a.careKind);
 kind=CARE_STEPS[kind]?kind:pick(pool.length?pool:choices);
 a.careKind=kind;a.care={kind,index:-1,steps:CARE_STEPS[kind],tempo:rnd(.87,1.10)*(a.name==='persian'?1.10:1),cadence:rnd(360,510),side:Math.random()<.5?-1:1};
 a.careDue=t+rnd(...a.personality.careDelay);a.lastChoice='care';advanceCare(a,t);return true
}
function advanceCare(a,t){
 const c=a.care;if(!c)return;
 const step=c.steps[++c.index];
 if(!step){a.care=null;a.careDue=t+rnd(...a.personality.careDelay);
   poseRest(a,t,Math.random()<.44?'stretch':'sit',rnd(1000,2300));return}
 if(step[0]==='care-paw')c.side*=-1;
 poseRest(a,t,step[0],rnd(step[1],step[2])*c.tempo);
}
function isCare(a){return !!a.care}
function lickPhase(a,t){return ((t-a.start)/(a.care?.cadence||450))%1}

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
 if(task==='toy'){poseRest(a,t,Math.random()<.55?'watch':'crouch',rnd(240,550));return}
 if(task==='peek'){poseRest(a,t,'peek',rnd(900,1850));return}
 poseRest(a,t,Math.random()<.65?'stand':'sit',rnd(450,1050));
}
function updateActor(a,t){
 if(isCare(a)){if(t>=a.until)advanceCare(a,t);return}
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
function canChoose(a,t){return !busy(a)&&!isCare(a)&&t>=a.until&&t-lastScroll>260}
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
 if(a.mode==='doze'){poseRest(a,t,'wake',rnd(700,1100));return}
 if(a.mode==='wake'){poseRest(a,t,'stretch',rnd(1100,1900));a.careDue=Math.min(a.careDue||Infinity,t+1500);return}
 if(a.mode==='groom'||a.mode==='peek'){poseRest(a,t,'watch',rnd(450,1100));return}
 if(t>=a.careDue&&beginCare(a,t))return;
 if(a.mode==='stand'){poseRest(a,t,Math.random()<.35?'watch':'sit-settle',rnd(...a.personality.rest));return}
 if(a.mode==='sit-settle'){poseRest(a,t,'sit',rnd(1100,2200));return}
 const r=Math.random();
 if(tapPoints.length&&r<.19*a.personality.curiosity&&a.lastChoice!=='tap'){const nearby=tapPoints.filter(p=>distance(a,p)<310);if(nearby.length){a.lastChoice='tap';goto(a,pick(nearby),t,'tap');return}}
 if(a.lastChoice!=='doze'&&r<.19+a.personality.sleepiness*.24){a.lastChoice='doze';poseRest(a,t,'doze',rnd(3400,7100));return}
 if(a.lastChoice!=='care'&&r<.19+a.personality.cleanliness*.18&&t>a.careDue-7500){if(beginCare(a,t,'quick'))return}
 if(r<.46&&a.lastChoice!=='watch'){a.lastChoice='watch';poseRest(a,t,pick(['watch','sniff','stretch']),rnd(750,1700));return}
 if(r<.53&&a.lastChoice!=='peek'){const sides=points.filter(p=>p.kind!=='floor'&&(p.x<innerWidth*.27||p.x>innerWidth*.73)&&distance(a,p)<250);if(sides.length){a.lastChoice='peek';goto(a,pick(sides),t,'peek');return}}
 a.lastChoice='move';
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
 const [a,b]=cats.filter(x=>x.ready);if(!a||!b||t<settleUntil||busy(a)||busy(b)||isCare(a)||isCare(b))return false;
 if(Math.random()<.38&&Math.abs(a.y-b.y)<24){
   const leader=Math.random()<.72?a:b,follower=leader===a?b:a;
   const options=points.filter(p=>Math.abs(p.y-leader.y)<22&&Math.abs(p.x-leader.x)>100&&Math.abs(p.x-leader.x)<370);
   if(options.length){const q=pick(options),direction=Math.sign(q.x-leader.x),trail=ground({x:q.x-direction*Math.min(112,innerWidth*.26),y:q.y});session={kind:'chase',leader,follower,dest:{...q,...trail,id:q.id+'-chase-trail',baseId:q.id},lag:t+rnd(250,440),followed:false,until:t+5500};goto(leader,q,t,'chase',true);poseRest(follower,t,'crouch',500);return true}
 }
 const ps=meetPoints(a,b);if(!ps)return false;
 session={kind:'meet',a,b,stage:'approach',until:t+7000,direction:a.x<=b.x?1:-1};const left=a.x<=b.x?a:b,right=left===a?b:a;
 goto(left,ps[0],t,'meet');goto(right,ps[1],t,'meet');return true
}
// The playroom is entirely local: procedural pixels, no remote images, API,
// storage, requests, product mutations, synthetic taps or checkout actions.
function nextToyKind(){
 if(!toyBag.length)toyBag=TOYS.slice();
 let i=Math.floor(Math.random()*toyBag.length);
 if(toyBag[i]===lastToy&&toyBag.length>1)i=(i+1)%toyBag.length;
 return toyBag.splice(i,1)[0];
}
function ensureToyLayer(){
 if(toyLayer)return toyLayer;
 const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');if(!ctx)return null;
 canvas.id='huwayda-cat-playroom';canvas.setAttribute('aria-hidden','true');
 Object.assign(canvas.style,{position:'fixed',inset:'0',width:'100%',height:'100%',zIndex:'124',display:'none',pointerEvents:'none',userSelect:'none',contain:'strict'});
 document.body.appendChild(canvas);toyLayer={canvas,ctx,w:0,h:0,dpr:1};return toyLayer;
}
function sizeToyLayer(){
 if(!toyLayer)return;
 const {canvas}=toyLayer,w=Math.max(1,innerWidth),h=Math.max(1,innerHeight),dpr=Math.min(1.25,devicePixelRatio||1,Math.sqrt(1900000/(w*h)));
 if(toyLayer.w===w&&toyLayer.h===h&&toyLayer.dpr===dpr)return;
 toyLayer.w=w;toyLayer.h=h;toyLayer.dpr=dpr;canvas.width=Math.max(1,Math.round(w*dpr));canvas.height=Math.max(1,Math.round(h*dpr));lastToyPaint=0;
}
function stopToy(t,reward=false){
 if(toy){
   if(reward)for(const a of cats)if(a.ready&&!busy(a)&&!isCare(a)&&a.mode!=='doze'){a.careDue=Math.min(a.careDue||Infinity,t+rnd(800,3500));poseRest(a,t,'sit',rnd(850,1600))}
   toy=null;nextToyAt=t+rnd(8500,18000);settleUntil=Math.max(settleUntil,t+1800);
 }
 if(toyLayer){toyLayer.canvas.style.display='none';lastToyPaint=0}
}
function beginToy(t,ready){
 const available=ready.filter(a=>!busy(a)&&!isCare(a)&&a.mode!=='doze');if(!available.length||!points.length||!ensureToyLayer())return false;
 const leader=available.length===1?available[0]:(Math.random()<.78?available[0]:available[1]);
 const origin=nearest(points,leader)||ground(leader),kind=nextToyKind(),span=Math.min(innerWidth*.30,210),b=bounds();
 const mid=clamp(origin.x,b.margin+Math.min(40,span*.3),Math.max(b.margin+Math.min(40,span*.3),innerWidth-b.margin-Math.min(40,span*.3)));
 const waypoints=[rnd(-.35,.35),rnd(.52,.94),rnd(-.98,-.52),rnd(.05,.45),rnd(-.68,-.25)].map(x=>clamp(mid+x*span,b.margin,Math.max(b.margin,innerWidth-b.margin)));
 if(Math.random()<.5)waypoints.reverse();
 toy={kind,start:t,until:t+rnd(6800,10100),footY:origin.y,mid,span,waypoints,seed:rnd(0,Math.PI*2),ropeX:clamp(mid,20,innerWidth-20),plans:ready.map(a=>({a,joins:available.includes(a)&&(a===leader||Math.random()<a.personality.playfulness),next:t+rnd(...a.personality.reaction)+650,side:a===leader?-1:1}))};
 lastToy=kind;lastToyPaint=0;sizeToyLayer();toyLayer.canvas.style.display='block';
 for(const a of available){a.face=toy.mid<a.x?-1:1;poseRest(a,t,'watch',rnd(450,1000))}return true;
}
function toyPosition(s,t){
 const ms=Math.max(0,t-s.start),sec=ms/1000,seg=s.kind==='laser'?1050:s.kind==='ball'?1850:2350;
 const phase=Math.max(0,ms-900)/seg,idx=Math.floor(phase),p=phase%1,at=i=>s.waypoints[i%s.waypoints.length],raw=s.kind==='laser'?ease(clamp((p-.16)/.64,0,1)):ease(p);
 let x=mix(at(idx),at(idx+1),raw),y=s.footY-7;
 if(s.kind==='rope'){x=s.ropeX+Math.sin(sec*2.55+s.seed)*Math.min(s.span*.6,65);y=s.footY-23+Math.sin(sec*3.4)*7;const top=Math.max(0,s.footY-Math.min(190,innerHeight*.33));y=mix(top,y,ease(clamp(ms/1050,0,1)));}
 else if(s.kind==='ball'){y-=Math.abs(Math.sin(sec*3.8))*20*Math.exp(-p*1.25);}
 else if(s.kind==='butterfly'){x+=Math.sin(sec*5+s.seed)*13;y-=36+Math.sin(sec*3.9+s.seed)*17+Math.sin(sec*7)*5;}
 else{x+=Math.sin(sec*8)*2;y-=Math.sin(sec*5)*3;}
 return{x:clamp(x,15,innerWidth-15),y:clamp(y,12,Math.max(12,innerHeight-22)),footY:s.footY,ms,sec};
}
function paintToy(s,q,t){
 if(!toyLayer||t-lastToyPaint<38)return;lastToyPaint=t;sizeToyLayer();
 const {ctx,w,h,dpr}=toyLayer,fade=Math.min(clamp(q.ms/380,0,1),clamp((s.until-t)/500,0,1));
 ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);ctx.save();ctx.globalAlpha=fade;
 const {x,y,sec}=q;
 if(s.kind==='laser'){
   const glow=ctx.createRadialGradient(x,y,0,x,y,13);glow.addColorStop(0,'rgba(255,30,50,.78)');glow.addColorStop(.26,'rgba(255,30,50,.44)');glow.addColorStop(1,'rgba(255,30,50,0)');ctx.fillStyle=glow;ctx.fillRect(x-13,y-13,26,26);
   ctx.fillStyle='#ff2749';ctx.beginPath();ctx.ellipse(x,y,4.5,2.7,0,0,Math.PI*2);ctx.fill();ctx.fillStyle='#fff4f5';ctx.beginPath();ctx.ellipse(x-.6,y-.5,1.8,1.2,0,0,Math.PI*2);ctx.fill();
 }else if(s.kind==='rope'){
   const top=Math.max(0,s.footY-Math.min(190,innerHeight*.33)),bend=Math.sin(sec*4)*13;
   ctx.lineCap='round';ctx.lineWidth=3.8;ctx.strokeStyle='#664628';ctx.beginPath();ctx.moveTo(s.ropeX,top);ctx.bezierCurveTo(s.ropeX+bend,top+(y-top)*.32,x-bend,y-(y-top)*.28,x,y);ctx.stroke();
   ctx.lineWidth=1.5;ctx.strokeStyle='#e3bd87';ctx.beginPath();ctx.moveTo(s.ropeX-.7,top);ctx.bezierCurveTo(s.ropeX+bend-.7,top+(y-top)*.32,x-bend-.7,y-(y-top)*.28,x-.7,y);ctx.stroke();
   ctx.fillStyle='#b88755';ctx.beginPath();ctx.ellipse(x,y+1,4.4,5.4,Math.sin(sec*2),0,Math.PI*2);ctx.fill();for(let i=-2;i<=2;i++){ctx.strokeStyle=i%2?'#9e683d':'#ecd2ad';ctx.lineWidth=1.4;ctx.beginPath();ctx.moveTo(x+i*1.2,y+2);ctx.quadraticCurveTo(x+i*1.8+Math.sin(sec*5+i)*2,y+8,x+i*2.4,y+11+Math.sin(sec*5+i)*2);ctx.stroke()}
 }else if(s.kind==='ball'){
   ctx.save();ctx.globalAlpha*=.22;ctx.fillStyle='#352331';ctx.beginPath();ctx.ellipse(x,s.footY+1,9,2.7,0,0,Math.PI*2);ctx.fill();ctx.restore();
   const ball=ctx.createRadialGradient(x-3,y-4,1,x,y,10);ball.addColorStop(0,'#fff0c6');ball.addColorStop(.36,'#eb9f55');ball.addColorStop(1,'#8c3c33');ctx.fillStyle=ball;ctx.beginPath();ctx.arc(x,y,9,0,Math.PI*2);ctx.fill();ctx.strokeStyle='rgba(255,248,225,.62)';ctx.lineWidth=1.5;ctx.beginPath();ctx.ellipse(x,y,8,2.6,sec*3,0,Math.PI*2);ctx.stroke();
 }else{
   ctx.translate(x,y);ctx.rotate(Math.sin(sec*4)*.28);const flap=.22+.78*Math.abs(Math.sin(sec*18));
   for(const side of [-1,1]){ctx.save();ctx.scale(side*flap,1);const wing=ctx.createLinearGradient(0,-8,13,7);wing.addColorStop(0,'#54447d');wing.addColorStop(.45,'#b07ee2');wing.addColorStop(1,'#efb9dc');ctx.fillStyle=wing;ctx.strokeStyle='#5a3b68';ctx.lineWidth=.7;ctx.beginPath();ctx.moveTo(0,0);ctx.bezierCurveTo(13,-17,19,-4,8,2);ctx.bezierCurveTo(15,11,4,13,0,2);ctx.closePath();ctx.fill();ctx.stroke();ctx.fillStyle='rgba(255,255,255,.7)';ctx.beginPath();ctx.ellipse(8,-4,2,1.2,-.4,0,Math.PI*2);ctx.fill();ctx.restore()}
   ctx.strokeStyle='#382b3b';ctx.lineWidth=1.6;ctx.beginPath();ctx.moveTo(0,-5);ctx.lineTo(0,5);ctx.stroke();ctx.lineWidth=.7;ctx.beginPath();ctx.moveTo(0,-4);ctx.quadraticCurveTo(-2,-10,-4,-9);ctx.moveTo(0,-4);ctx.quadraticCurveTo(2,-10,4,-9);ctx.stroke();
 }
 ctx.restore();
}
function playToy(t){
 const s=toy;if(!s)return false;
 if(t>=s.until||t-lastScroll<210){stopToy(t,t>=s.until);return false}
 const q=toyPosition(s,t);paintToy(s,q,t);
 for(const plan of s.plans){const a=plan.a;if(!a.ready||t<plan.next||busy(a)||isCare(a)||a.mode==='doze')continue;
   plan.next=t+rnd(...a.personality.reaction)+(plan.joins?150:620);a.face=q.x<a.x?-1:1;
   if(!plan.joins){if(t>=a.careDue&&beginCare(a,t,'quick'))continue;poseRest(a,t,'watch',rnd(700,1250));continue}
   if(q.ms<1000){poseRest(a,t,'watch',350);continue}
   const offset=Math.min(38,a.bounds.w*.45),side=Math.abs(q.x-a.x)<20?plan.side:Math.sign(a.x-q.x),target={...ground({x:q.x+side*offset,y:q.footY}),id:'toy-'+a.name,kind:'toy'};
   if(distance(a,target)>31){goto(a,target,t,'toy',s.kind!=='rope'||Math.random()<.4);continue}
   poseRest(a,t,s.kind==='butterfly'&&Math.random()<.24?'sniff':Math.random()<.76?'swat':'crouch',rnd(370,880));
 }
 return true;
}
function director(t){
 const ready=cats.filter(a=>a.ready);if(!ready.length)return;
 if(toy&&playToy(t))return;
 if(!session&&t>=nextToyAt&&t-lastScroll>750&&t>=settleUntil){if(beginToy(t,ready))return;nextToyAt=t+rnd(1200,2000)}
 if(ready.length<2){ready.forEach(a=>independent(a,t));return}
 if(session){
   if(t>=session.until){session=null;settleUntil=t+rnd(3500,7400);}
   else if(session.kind==='chase'){
     if(!session.followed&&t>=session.lag){session.followed=true;goto(session.follower,session.dest,t,'chase',true)}
     if(session.followed&&!busy(session.leader)&&!busy(session.follower)){poseRest(session.leader,t,'sit',rnd(1600,2800));poseRest(session.follower,t,'stretch',rnd(900,1300));session=null;settleUntil=t+rnd(3600,7000)}
     return;
   }else if(session.kind==='meet'){
     const {a,b}=session;
     if(session.stage==='approach'&&!busy(a)&&!busy(b)){
        if(distance(a,b)<Math.max(a.w,b.w)*1.7){a.face=a.x<b.x?1:-1;b.face=-a.face;session.stage='play';session.phase=0;session.until=t+rnd(2900,4600);session.next=t+rnd(500,850);poseRest(a,t,'sniff',1000);poseRest(b,t,'watch',1000)}
       else{session=null;settleUntil=t+2800}
      }else if(session.stage==='play'&&t>=session.next){const first=session.phase++%2===0?a:b,second=first===a?b:a;poseRest(first,t,Math.random()<.22?'watch':'swat',rnd(600,950));poseRest(second,t,Math.random()<.42?'crouch':'watch',850);session.next=t+rnd(600,1050)}
     return;
   }
 }
 if(t-lastDirect>1100&&t-lastScroll>650){lastDirect=t;if(ready.every(a=>canChoose(a,t)||(!busy(a)&&a.mode==='sit'))&&t>=settleUntil&&Math.random()<.32){if(beginSocial(t))return}}
 ready.forEach(a=>independent(a,t));
}
function updateScene(t){
 if(lastScene&&!dirty&&t-lastScan<900)return;
 const where=scene(),changed=where!==lastScene;
 if(!changed&&t-lastScan<130)return;
 lastScene=where;dirty=false;lastScan=t;scan();
 if(changed||!firstVisible){stopToy(t);session=null;settleUntil=t+2400;nextToyAt=t+rnd(4500,8500);firstVisible=t||1;const preferred=points.find(p=>p.kind==='photo'||p.kind==='reel')||points[0];if(!preferred)return;
 const b=bounds(),gap=Math.min(150,innerWidth*.32),mid=clamp(preferred.x,b.margin+gap/2,innerWidth-b.margin-gap/2);
 cats.forEach((a,i)=>{const q=ground({x:mid+(i===0?-gap/2:gap/2),y:preferred.y});a.x=q.x;a.y=q.y;a.anchor={...preferred,...q,id:preferred.id+'-spawn'+i,baseId:preferred.id,baseY:preferred.y};a.target=null;a.from=null;a.task=null;a.face=i===0?1:-1;a.care=null;a.careDue=t+(i===0?rnd(1900,4300):rnd(4200,6900));a.fade=t;poseRest(a,t,i===0?'stand':'sit',rnd(...a.personality.rest))});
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
 if(a.mode==='groom'){const phase=ms%930;return phase<230?12:phase<650?14:phase<820?13:12}
 if(a.mode==='care-settle')return ms<160?8:ms<300?9:12;
 if(a.mode==='care-paw'||a.mode==='care-face')return ms<130?12:14;
 if(a.mode==='care-chest'||a.mode==='care-shoulder')return 13;
 if(a.mode==='care-pause')return ms%820>650?13:12;
 if(a.mode==='care-shake')return 12;
 if(a.mode==='sit-settle')return ms<150?8:ms<290?9:12;
 if(a.mode==='wake')return ms<180?13:ms<430?12:8;
 if(a.mode==='doze')return ms<500?12:13;
 if(a.mode==='sniff')return Math.floor(ms/210)%3===1?9:8;
 if(a.mode==='peek')return 9;
 if(a.mode==='watch')return ms%2500>2330?13:12;
 if(a.mode==='stand')return 8;
 const blink=(ms+ (a.name==='tabby'?0:1250))%4800;return blink>4510?13:12
}
function paint(a,t,i){
 const f=a.frames[i],ctx=a.ctx;if(!f)return;
 ctx.setTransform(a.dpr,0,0,a.dpr,0,0);ctx.clearRect(0,0,a.w,a.h);
 const ratio=a.scale*240/f.cw,w=f.sw*ratio,h=f.sh*ratio,foot=a.h-10,phase=a.duration?clamp((t-a.start)/a.duration,0,1):0,air=a.mode==='jump'?Math.sin(Math.PI*phase):0;
 const ms=t-a.start,quiet=a.mode==='doze',groom=a.mode==='groom',care=isCare(a);
 const breath=busy(a)?1:1+Math.sin(ms/(quiet?1300:rndStable(a))+a.motionSeed)*(quiet?.013:.007);
 const angle=a.mode==='jump'?(-.15+.25*phase)*a.face:a.mode==='care-shake'?Math.sin(ms/42)*.048*Math.sin(Math.PI*phase)*a.face:care?Math.sin(ms/320)*.009*a.face:groom?Math.sin(ms/240)*.022:a.mode==='sniff'?Math.sin(ms/175)*.028*a.face:a.mode==='watch'||a.mode==='peek'?Math.sin(ms/450)*.018*a.face:quiet?Math.sin(ms/1300)*.007:0;
 ctx.save();ctx.translate(a.w/2,foot+1);ctx.scale(1,.16);const radius=Math.max(16,w*.41),g=ctx.createRadialGradient(0,0,0,0,0,radius);g.addColorStop(0,'rgba(35,23,18,'+(.20*(1-air*.9))+')');g.addColorStop(1,'rgba(35,23,18,0)');ctx.fillStyle=g;ctx.beginPath();ctx.arc(0,0,radius,0,Math.PI*2);ctx.fill();ctx.restore();
 ctx.save();ctx.translate(a.w/2,foot);ctx.rotate(angle);ctx.scale(a.face,1);if(care&&i>=12&&i<=14)paintCare(a,t,i,f,w,h*breath,ratio);else ctx.drawImage(a.image,f.sx,f.sy,f.sw,f.sh,-w/2,-h*breath,w,h*breath);ctx.restore();
 a.bounds={w,h};a.lastPaint=t;a.lastFrame=i
}
// Small, foot-anchored deformation adds head nods, paw-to-face movement
// and breathing to the original art. Bounded to eight strips, at most 22 Hz.
// No large generated frame sets, no extra assets, and no DOM elements per lick.
function paintCare(a,t,i,f,w,h,ratio){
 const ctx=a.ctx,mode=a.mode,ms=t-a.start,p=lickPhase(a,t),ramp=ease(clamp(ms/240,0,1)),wave=Math.sin(Math.PI*p);
 let dx=0,dy=0,tilt=0;
 if(mode==='care-paw'){dx=ratio*(1+2.8*wave);dy=ratio*(2+8*wave);tilt=.8*wave}
 else if(mode==='care-face'){const wipe=Math.sin(p*Math.PI*2);dx=ratio*(-3.5-2.5*wipe);dy=ratio*(1.2+3.5*wave);tilt=2.7*wipe}
 else if(mode==='care-chest'){dx=-ratio*(6+5*wave);dy=ratio*(7+11*wave);tilt=1.2*wave}
 else if(mode==='care-shoulder'){dx=-ratio*(7+4*wave);dy=ratio*(4+6*wave);tilt=2.1*Math.sin(p*Math.PI*2)}
 else if(mode==='care-shake'){dx=ratio*2.4*Math.sin(ms/40);dy=ratio*Math.sin(ms/36);tilt=1.2*Math.sin(ms/40)}
 else if(mode==='care-pause'){dx=ratio*.7*Math.sin(ms/220);dy=ratio*1.0*Math.sin(ms/370)}
 dx*=ramp;dy*=ramp;
 const weight=y=>{const q=clamp((.88-y)/.70,0,1);return q*q*(3-2*q)};
 const mapY=y=>-h+y*h+dy*weight(y);
 const mapX=y=>-w/2+dx*weight(y)+ratio*tilt*weight(y)*(1-y)*ramp;
 if(Math.abs(dx)+Math.abs(dy)+Math.abs(tilt)<.2){ctx.drawImage(a.image,f.sx,f.sy,f.sw,f.sh,-w/2,-h,w,h);return}
 const strips=8;
 for(let j=0;j<strips;j++){
   const start=Math.floor(j*f.sh/strips),end=Math.min(f.sh,Math.ceil((j+1)*f.sh/strips)+1);
   const y0=start/f.sh,y1=end/f.sh,ym=(y0+y1)/2;
   const destH=mapY(y1)-mapY(y0);if(destH>0)ctx.drawImage(a.image,f.sx,f.sy+start,f.sw,end-start,mapX(ym),mapY(y0),w,destH);
 }
 // The tongue is only visible for a fraction of each paw lick and remains
 // anchored to the muzzle in the raised-paw art of each specific cat.
 if(i===14&&mode==='care-paw'&&p>.25&&p<.63&&ramp>.9){
   const mouth=a.name==='persian'?[166,65]:[182,89];
   const sx=f.cellX+mouth[0]*f.cw/240-f.sx,sy=f.cellY+mouth[1]*f.ch/240-f.sy,yn=sy/f.sh;
   if(sx>0&&sx<f.sw&&yn>0&&yn<1){
     const show=Math.sin((p-.25)/.38*Math.PI),x=mapX(yn)+sx*ratio,y=mapY(yn),len=ratio*(3.2+5.5*show);
     ctx.save();ctx.strokeStyle='rgba(183,102,111,.86)';ctx.lineWidth=ratio*3.2;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(x,y);ctx.quadraticCurveTo(x+ratio*1.5,y+len*.35,x+ratio*(a.name==='persian'?4.5:2.5),y+len);ctx.stroke();ctx.restore();
   }
 }
}
function rndStable(a){return a.name==='tabby'?870:1120}
function tick(t){
 try{renderTick(t)}catch(e){failed=true;hide();console.warn('[Huwayda companions] Animation disabled safely:',e.message)}
}
function renderTick(t){
 raf=0;if(document.hidden||reduce.matches||!document.body.classList.contains('cute-theme')||!loaded){hide();return}
 if(t-lastActiveCheck>220){lastActiveCheck=t;if(!active()){hide();return}}
 updateScene(t);
 const ready=cats.filter(a=>a.ready);
 for(const a of ready)updateActor(a,t);director(t);
 for(const a of ready){
   if(!a.visible){a.canvas.style.display='block';a.visible=true}const i=frame(a,t);if(i!==a.lastFrame||t-a.lastPaint>(a.mode==='jump'?32:busy(a)?84:isCare(a)?46:a.mode==='groom'?100:150))paint(a,t,i);
   const transform='translate3d('+(a.x-a.w/2).toFixed(1)+'px,'+(a.y-a.h+10).toFixed(1)+'px,0)',opacity=String(clamp((t-a.fade)/240,0,1)),z=String(125+(a.y>ready[0].y+2?1:0));
   if(transform!==a.lastTransform){a.canvas.style.transform=transform;a.lastTransform=transform}if(opacity!==a.lastOpacity){a.canvas.style.opacity=opacity;a.lastOpacity=opacity}if(z!==a.lastZ){a.canvas.style.zIndex=z;a.lastZ=z}
 }
 raf=requestAnimationFrame(tick)
}
function hide(){if(raf)cancelAnimationFrame(raf);raf=0;session=null;firstVisible=0;lastScene='';stopToy(performance.now());for(const a of cats){a.canvas.style.display='none';a.canvas.style.opacity='0';a.care=null;a.visible=false;a.lastOpacity='0'}}
function wake(){if(failed||!active()){hide();return}if(!loaded){scheduleLoad();return}if(!raf)raf=requestAnimationFrame(tick)}
function interact(e,click){const t=performance.now();if(!click&&t-lastPointer<65)return;lastPointer=t;if(!raf||!firstVisible||!active())return;for(const a of cats){if(!a.ready||busy(a))continue;const near=Math.abs(e.clientX-a.x)<a.bounds.w*.55+10&&e.clientY>a.y-a.bounds.h-8&&e.clientY<a.y+13;if(!near){a.hover=0;continue}if(!a.hover)a.hover=t;if(t-a.lastTouch<1800||!click&&t-a.hover<260)continue;a.lastTouch=t;a.face=e.clientX>a.x?1:-1;if(isCare(a)){a.care=null;a.careDue=t+rnd(1800,4000)}session=null;stopToy(t);settleUntil=t+2400;poseRest(a,t,'swat',rnd(1250,1800));break}}
window.addEventListener('resize',()=>{cats.forEach(resize);sizeToyLayer();stopToy(performance.now());dirty=true;wake()},{passive:true});window.addEventListener('scroll',()=>{dirty=true;lastScroll=performance.now()},{capture:true,passive:true});
document.addEventListener('pointermove',e=>interact(e,false),{passive:true});document.addEventListener('pointerdown',e=>interact(e,true),{passive:true,capture:true});
document.addEventListener('visibilitychange',wake);reduce.addEventListener?.('change',wake);
const observer=new MutationObserver(()=>{dirty=true;wake()});for(const e of [document.body,...['admin-panel-view','product-modal','reel-modal','product-image-zoom','admin-pin-modal','owner-admin-auth-modal','staff-login-modal'].map(id)])if(e)observer.observe(e,{attributes:true,attributeFilter:['class','style','aria-hidden']});
wake();
})();
