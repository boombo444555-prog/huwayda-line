/* Articulated, non-blocking companion for the girls' theme. */
(() => {
  'use strict';
  const canvas=document.createElement('canvas'),W=176,H=112,DPR=Math.min(2,window.devicePixelRatio||1);
  canvas.id='huwayda-cute-cat';canvas.setAttribute('aria-hidden','true');canvas.width=W*DPR;canvas.height=H*DPR;
  Object.assign(canvas.style,{position:'fixed',left:'0',top:'0',width:W/2+'px',height:H/2+'px',zIndex:'125',display:'none',pointerEvents:'none',userSelect:'none',willChange:'transform',filter:'drop-shadow(0 3px 2px rgba(42,24,33,.12))'});
  document.body.appendChild(canvas);
  const c=canvas.getContext('2d');if(!c)return;
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  let x=12,y=0,face=1,target=null,from=null,start=0,duration=0,restUntil=0,lastFrame=0,mode='sit',index=0,scrollDirty=true;
  const lerp=(a,b,t)=>a+(b-a)*t,clamp=(n,a,b)=>Math.max(a,Math.min(b,n)),ease=t=>t*t*(3-2*t);
  function oval(x,y,rx,ry,fill){c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);c.fillStyle=fill;c.fill()}
  function line(points,color,width){c.beginPath();c.moveTo(...points[0]);points.slice(1).forEach(p=>c.lineTo(...p));c.lineCap='round';c.lineJoin='round';c.strokeStyle=color;c.lineWidth=width;c.stroke()}
  function curve(color,width,draw){c.beginPath();draw();c.lineCap='round';c.lineJoin='round';c.strokeStyle=color;c.lineWidth=width;c.stroke()}
  function shape(fill,draw){c.beginPath();draw();c.closePath();c.fillStyle=fill;c.fill()}
  function coat(y0,y1){let g=c.createLinearGradient(0,y0,0,y1);g.addColorStop(0,'#a56b45');g.addColorStop(.38,'#d9a16f');g.addColorStop(.72,'#e8bd90');g.addColorStop(1,'#f8e0c5');return g}
  function leg(topX,topY,phase,far,sit,paw){
    const moving=mode==='walk',jump=mode==='jump',stride=moving?Math.sin(phase)*12:0,lift=moving?Math.max(0,Math.cos(phase))*9:0;
    const footX=topX+(sit?(paw?-10:8):jump?9:stride),footY=(sit?88:94)-(jump?15:lift),kneeX=lerp(topX,footX,.5)+(paw?3:-5);
    const fur=far?'#9f6c4d':'#d7a578';line([[topX,topY],[kneeX,topY+15],[footX,footY-4]],fur,paw?9:12);
    oval(footX+2,footY,6,3.5,far?'#d4b18d':'#f1d3ae');
  }
  function draw(t){
    c.setTransform(DPR,0,0,DPR,0,0);c.clearRect(0,0,W,H);
    const sit=mode==='sit'||mode==='play',phase=t/1000*10,breath=Math.sin(t/750)*.8;
    c.save();if(face<0){c.translate(W,0);c.scale(-1,1)}
    const backY=sit?61:59,neckY=sit?43:53,bodyY=backY+breath;
    oval(90,98,51,4,'rgba(63,39,22,.13)');
    curve('#976240',9,()=>{c.moveTo(48,bodyY);c.bezierCurveTo(13,bodyY+12,15,35+Math.sin(t/580)*9,32,23+Math.sin(t/580)*8)});
    curve('#d09a6a',6,()=>{c.moveTo(48,bodyY-1);c.bezierCurveTo(13,bodyY+11,16,34+Math.sin(t/580)*9,32,22+Math.sin(t/580)*8)});
    leg(62,bodyY+9,phase+Math.PI,true,sit,false);leg(115,bodyY+3,phase,true,sit,true);
    shape(coat(40,82),()=>{c.moveTo(48,bodyY+8);c.bezierCurveTo(42,bodyY-14,56,bodyY-21,82,bodyY-13);c.bezierCurveTo(104,bodyY-17,119,neckY-13,128,neckY+5);c.bezierCurveTo(136,neckY+21,119,bodyY+24,94,bodyY+23);c.bezierCurveTo(78,bodyY+21,52,bodyY+24,48,bodyY+8)});
    // Fur grain and natural tabby stripes.
    for(let i=0;i<7;i++){const xx=55+i*9;curve('rgba(114,68,40,.22)',2,()=>{c.moveTo(xx,bodyY-12+(i%2));c.quadraticCurveTo(xx-3,bodyY-2,xx+1,bodyY+4)})}
    leg(61,bodyY+9,phase,false,sit,false);leg(115,bodyY+3,phase+Math.PI,false,sit,true);
    const nod=mode==='play'?Math.sin(t/180)*3:Math.sin(t/900)*1.2;
    c.save();c.translate(129,neckY+nod);
    shape('#a26b49',()=>{c.moveTo(-16,-8);c.lineTo(-19,-33);c.quadraticCurveTo(-6,-29,0,-17);c.lineTo(7,-18);c.quadraticCurveTo(15,-32,20,-30);c.lineTo(20,-3)});
    shape('#dca2a0',()=>{c.moveTo(-14,-10);c.lineTo(-16,-27);c.lineTo(-3,-17)});shape('#dca2a0',()=>{c.moveTo(11,-17);c.lineTo(18,-24);c.lineTo(17,-8)});
    oval(1,0,21,19,coat(-18,20));oval(10,10,13,8,'#f5dec2');oval(14,5,8,7,'#f3d6b7');
    const blink=(t%5100)>4900;
    if(blink)line([[5,-4],[13,-4]],'#62452f',2);else{oval(9,-5,4.2,5.4,'#9fba75');oval(10,-5,1.4,4.2,'#252b21');oval(9,-7,1.1,1.2,'#fff9e7')}
    shape('#945b5a',()=>{c.moveTo(20,4);c.lineTo(25,5);c.lineTo(21,9)});
    curve('#815d49',1,()=>{c.moveTo(21,9);c.quadraticCurveTo(19,13,15,11)});
    for(let i=0;i<3;i++)curve('rgba(113,84,69,.65)',.7,()=>{c.moveTo(13,10+i*2);c.lineTo(32,7+i*5)});
    for(let i=0;i<3;i++)curve('rgba(122,78,44,.25)',1.5,()=>{c.moveTo(-9+i*5,-14);c.lineTo(-6+i*5,-6)});
    c.restore();
    if(mode==='play'){const p=15+Math.sin(t/250)*4;oval(141,94,p/3,4,'#a57b87')}
    c.restore();
  }
  function visible(el){if(!el||el.classList.contains('hidden'))return false;const r=el.getBoundingClientRect();return r.height>4&&r.width>4;}
  function anchors(){
    const vw=innerWidth,vh=innerHeight,w=W/2,h=H/2;
    const modal=document.getElementById('product-modal'),reel=document.getElementById('reel-modal');
    if(visible(modal)||visible(reel))return [{x:clamp(vw-w-12,12,vw-w),y:vh-h-16,kind:'sit'},{x:10,y:vh-h-16,kind:'play'}];
    const out=[],add=(a,b,kind)=>out.push({x:clamp(a,8,Math.max(8,vw-w-8)),y:clamp(b,8,Math.max(8,vh-h-10)),kind});
    for(const sel of ['header','#reels-section','#feedback-reels-section','.mobile-store-nav']){
      const el=document.querySelector(sel);if(!visible(el))continue;const r=el.getBoundingClientRect();
      const edge=sel==='.mobile-store-nav'?r.top:r.bottom;
      if(edge>h+8&&edge<vh-10){add(Math.max(r.left+6,10),edge-h-2,'walk');add(Math.min(r.right-w-5,vw-w-10),edge-h-2,'walk')}
    }
    add(12,vh-h-70,'walk');add(vw-w-12,vh-h-70,'sit');return out;
  }
  function hide(){canvas.style.display='none';target=null;restUntil=0;}
  function loop(t){
    const admin=document.getElementById('admin-panel-view');
    if(document.hidden||!document.body.classList.contains('cute-theme')||visible(admin)||reduce.matches){hide();setTimeout(()=>requestAnimationFrame(loop),500);return}
    if(t-lastFrame<32){requestAnimationFrame(loop);return}lastFrame=t;
    canvas.style.display='block';
    if(!target||scrollDirty){const pts=anchors();scrollDirty=false;restUntil=0;target=pts[index++%pts.length];if(!start){x=target.x;y=target.y;}from={x,y};start=t;duration=clamp(Math.hypot(target.x-x,target.y-y)*12,850,3000);mode=Math.abs(target.y-y)>45?'jump':'walk';if(Math.abs(target.x-x)>4)face=target.x>x?1:-1;}
    const progress=clamp((t-start)/duration,0,1);
    if(progress<1){const q=ease(progress);x=lerp(from.x,target.x,q);y=lerp(from.y,target.y,q)-(mode==='jump'?Math.sin(Math.PI*q)*Math.min(42,Math.abs(target.y-from.y)*.35):0);}
    else{if(!restUntil){mode=target.kind==='play'?'play':'sit';restUntil=t+1800+Math.random()*1700;}if(t>=restUntil){restUntil=0;target=null;}}
    canvas.style.transform='translate3d('+Math.round(x)+'px,'+Math.round(y)+'px,0)';
    draw(t);requestAnimationFrame(loop);
  }
  window.addEventListener('resize',()=>{scrollDirty=true},{passive:true});window.addEventListener('scroll',()=>{scrollDirty=true},{passive:true,capture:true});
  let lastModal=false;setInterval(()=>{const now=visible(document.getElementById('product-modal'))||visible(document.getElementById('reel-modal'));if(now!==lastModal){lastModal=now;scrollDirty=true;restUntil=0}},350);
  requestAnimationFrame(loop);
})();