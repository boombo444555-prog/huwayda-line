/* Huwayda Line — durable staged Stilo sync (protocol 5). Server progress is the only checkpoint. */
(() => {
  'use strict';
  let running=false,pauseRequested=false,loadingStatus=false,progress=null,connection='unknown',connectionAt='',message='جاهز لفحص الاتصال.',messageTone='neutral',activePage=0,stageEnd=0,overlay=null;
  const $=id=>document.getElementById(id),buttonList=()=>[...document.querySelectorAll('[data-stilo-action]')];
  const fmt=n=>Number(n||0).toLocaleString('ar-PS'),pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
  const niceDate=v=>v?new Date(v).toLocaleString('ar-PS'):'—';
  function say(s,tone='neutral'){message=s;messageTone=tone;render();}
  function toast(s,type){try{if(typeof showToast==='function')showToast(s,type)}catch{}}
  function fields(){
    return '<div class="flex flex-wrap items-center justify-between gap-3"><div><h3 class="font-black text-lg text-white">مزامنة بضاعة ستيلو</h3><p class="text-xs text-gray-400 mt-1">كل دفعة 3 صفحات، والحفظ على السيرفر بعد كل صفحة.</p></div><span data-stilo-field="connection" class="rounded-full px-3 py-1 text-xs font-bold border"></span></div>'+
    '<div class="flex justify-between items-center text-sm font-black"><span data-stilo-field="page"></span><span data-stilo-field="percent"></span></div><progress data-stilo-field="bar" max="100" value="0" style="width:100%;height:12px;accent-color:#16a34a;border:0;border-radius:8px;overflow:hidden"></progress>'+
    '<div class="grid grid-cols-2 sm:grid-cols-3 gap-2">'+[['pages','الصفحات المحفوظة'],['seen','المنتجات المفحوصة'],['added','منتجات جديدة'],['updated','تم تحديثها'],['already_synced','محفوظة سابقاً'],['skipped','تم تجاوزها / تعارض']].map(([k,l])=>'<div class="rounded-xl border border-dark-600 bg-dark-900 p-3"><span class="text-[11px] text-gray-400">'+l+'</span><p data-stilo-field="'+k+'" class="text-lg font-black text-white tabular-nums">0</p></div>').join('')+'</div>'+
    '<div class="flex flex-wrap gap-x-4 gap-y-1 text-xs text-gray-400"><span data-stilo-field="stage"></span><span data-stilo-field="last"></span><span data-stilo-field="checked"></span></div>'+
    '<p data-stilo-field="notice" role="status" aria-live="polite" class="rounded-xl border border-dark-600 p-3 text-sm font-bold"></p>';
  }
  function controls(modal=false){
    if(modal)return '<button type="button" data-stilo-action="pause" class="w-full bg-dark-700 border border-dark-600 px-4 py-3 rounded-xl text-sm font-bold">إيقاف مؤقت بعد الصفحة الحالية</button>';
    return '<div class="flex flex-wrap gap-2"><button type="button" data-stilo-action="check" class="bg-dark-700 border border-dark-600 px-4 py-2.5 rounded-xl text-sm font-bold">فحص الاتصال</button><button type="button" data-stilo-action="auto" class="bg-fire-gradient text-white px-4 py-2.5 rounded-xl text-sm font-bold"><i class="fa-solid fa-rotate ml-1"></i> <span data-stilo-field="primary">ابدأ / استكمل المزامنة</span></button><button type="button" data-stilo-action="batch" class="bg-dark-700 border border-dark-600 px-4 py-2.5 rounded-xl text-sm font-bold">مزامنة 3 صفحات فقط</button></div>';
  }
  function mount(container){
    if(!container||container.querySelector(':scope > [data-stilo-panel]'))return false;
    const panel=document.createElement('section');panel.dataset.stiloPanel='5';panel.className='rounded-2xl border border-dark-600 bg-dark-800 p-4 space-y-4';panel.dir='rtl';
    panel.innerHTML=fields()+controls();container.prepend(panel);bind(panel);return true;
  }
  function bind(el){el.querySelectorAll('[data-stilo-action]').forEach(b=>b.addEventListener('click',()=>action(b.dataset.stiloAction)));}
  function render(){
    const total=Number(progress?.total_pages)||0,done=progress?.status==='completed'?total:Math.max(0,Math.min(total,(Number(progress?.next_page)||1)-1));
    const pc=total?Math.min(100,Math.round(done/total*100)):progress?.status==='completed'?100:0,c=progress?.counts||{};
    const map={page:activePage?'الصفحة '+fmt(activePage)+' من '+fmt(total):progress?.status==='completed'?'اكتملت المزامنة':progress?'الصفحة التالية '+fmt(progress.next_page)+' من '+fmt(total):'لم تبدأ المزامنة',
      percent:fmt(pc)+'%',pages:fmt(done)+' / '+fmt(total),seen:fmt(c.seen),added:fmt(c.added),updated:fmt(c.updated),already_synced:fmt(c.already_synced),skipped:fmt(Number(c.skipped||0)+Number(c.conflicts||0)),
      stage:activePage?'الدفعة الحالية إلى الصفحة '+fmt(stageEnd):'الدفعات المحفوظة: '+fmt(Math.floor(done/3))+' (3 صفحات لكل دفعة)',
      last:'آخر حفظ: '+niceDate(progress?.updated_at),checked:'آخر فحص: '+(connectionAt||'—'),notice:message,primary:progress?.status==='running'?'استكمال المزامنة':progress?.status==='completed'?'مزامنة جديدة':'ابدأ المزامنة'};
    for(const [k,v] of Object.entries(map))document.querySelectorAll('[data-stilo-field="'+k+'"]').forEach(el=>{if(el.textContent!==String(v))el.textContent=String(v)});
    document.querySelectorAll('[data-stilo-field="bar"]').forEach(el=>{el.value=pc;el.setAttribute('aria-label','نسبة المزامنة')});
    document.querySelectorAll('[data-stilo-field="connection"]').forEach(el=>{const v=connection==='ok'?'● متصل بستيلو':connection==='checking'?'● جاري الفحص':connection==='error'?'● تعذر الاتصال':'● لم يتم الفحص';if(el.textContent!==v)el.textContent=v;el.style.color=connection==='ok'?'#16a34a':connection==='error'?'#dc2626':connection==='checking'?'#d97706':'#64748b';el.style.borderColor=el.style.color;});
    document.querySelectorAll('[data-stilo-field="notice"]').forEach(el=>{el.style.color=messageTone==='error'?'#dc2626':messageTone==='success'?'#16a34a':messageTone==='warning'?'#d97706':''});
    buttonList().forEach(b=>{b.disabled=b.dataset.stiloAction==='pause'?pauseRequested:running||loadingStatus;b.style.opacity=b.disabled?'.6':'1';});
  }
  async function invoke(body){
    if(!supabaseClient)throw Object.assign(Error('الاتصال بقاعدة البيانات غير متاح.'),{code:'NO_CLIENT'});
    const {data:{session}}=await supabaseClient.auth.getSession();
    if(!session?.access_token||typeof getHuwaydaStaffSession==='function'&&getHuwaydaStaffSession())throw Object.assign(Error('سجّل دخول مالك المتجر لإجراء المزامنة.'),{status:403});
    const response=await fetch(SUPABASE_URL+'/functions/v1/stilo-api-sync',{method:'POST',headers:{'Content-Type':'application/json',apikey:SUPABASE_PUBLISHABLE_KEY,Authorization:'Bearer '+session.access_token},body:JSON.stringify(body),signal:AbortSignal.timeout(120000)});
    const result=await response.json().catch(()=>({}));
    if(!response.ok||!result.ok)throw Object.assign(Error(result.error||result.message||'تعذر الاتصال (HTTP '+response.status+').'),{status:response.status,code:result.code,connected:result.connected,progress:result.progress});
    if(result.protocol!==5)throw Object.assign(Error('نسخة المزامنة غير متوافقة. حدّث الصفحة.'),{status:426});
    return result;
  }
  async function getStatus(){
    const s=await invoke({mode:'status'});progress=s.progress||null;render();return progress;
  }
  async function loadStatus(){
    if(running||loadingStatus)return;loadingStatus=true;render();
    try{await getStatus();if(progress?.status==='running')say('نقطة الاستكمال محفوظة على السيرفر. اضغط استكمال المزامنة.','success');else if(progress?.status==='completed')say('اكتملت آخر مزامنة. يمكنك بدء مزامنة جديدة.','success');}
    catch(error){say(error.message,'warning');}finally{loadingStatus=false;render();}
  }
  async function checkConnection(){
    connection='checking';say('جاري فحص الاتصال بستيلو…');
    try{const r=await invoke({mode:'check'});connection='ok';connectionAt=nicerNow();progress=r.progress||null;say('الاتصال ناجح — '+fmt(r.total_pages)+' صفحة متاحة.','success');return r;}
    catch(e){connection='error';connectionAt=nicerNow();say(e.message,'error');throw e;}
  }
  function nicerNow(){return new Date().toLocaleTimeString('ar-PS',{hour:'2-digit',minute:'2-digit',second:'2-digit'});}
  function openOverlay(){
    overlay=document.createElement('div');overlay.dir='rtl';overlay.className='fixed inset-0 z-[180] bg-black/60 flex items-center justify-center p-3 overflow-y-auto';
    overlay.innerHTML='<section class="bg-dark-800 border border-dark-600 rounded-2xl shadow-xl w-full max-w-xl p-4 sm:p-6 space-y-4 max-h-[92vh] overflow-y-auto">'+fields()+controls(true)+'</section>';
    document.body.appendChild(overlay);bind(overlay);render();
  }
  async function refreshCatalog(){
    // The catalog cache is optional. Never let local quota or rendering failure affect sync/checkpoint.
    try{
      const {data,error}=await supabaseClient.from('storefront_state').select('state').eq('id','main').single();
      if(error||!Array.isArray(data?.state?.products))return false;
      appState=data.state;ensureStoreCategories();
      try{if(typeof cacheHuwaydaState==='function')cacheHuwaydaState();else localStorage.removeItem('huwayda_line_state')}catch{}
      try{renderAll();renderAdminAll()}catch{return false}
      return true;
    }catch{return false}
  }
  async function step(page,runId){
    let last;
    for(let attempt=0;attempt<3;attempt++){
      try{
        const r=await invoke({mode:'step',page,run_id:runId});if(!r.progress)throw Error('تعذر قراءة نقطة الحفظ.');
        progress=r.progress;connection='ok';render();return;
      }catch(e){
        last=e;
        // A timeout can mean the server committed the page but the response was lost.
        try{await getStatus();if(progress?.run_id===runId&&(progress.status==='completed'||progress.next_page>page))return;}catch{}
        if(e.status&&!([429,500,502,503,504].includes(e.status))||pauseRequested||attempt===2)break;
        say('تعذر حفظ الصفحة '+fmt(page)+'؛ إعادة المحاولة '+fmt(attempt+1)+' من 2 من نفس النقطة.','warning');
        await pause((attempt+1)*2500);
      }
    }
    throw last;
  }
  async function run(auto){
    if(running||loadingStatus)return;running=true;pauseRequested=false;activePage=0;render();openOverlay();
    let didWork=false;
    try{
      await checkConnection();
      if(!progress||progress.status==='completed'){
        const r=await invoke({mode:'start',recover:!progress});progress=r.progress;render();
      }
      if(!progress)throw Error('لم يتم إنشاء سجل المزامنة.');
      if(progress.resume_since)say('استرداد العملية القديمة: فحص الفهارس وتجاوز التفاصيل التي حفظت سابقاً.','success');
      while(progress.status!=='completed'&&!pauseRequested){
        const start=Number(progress.next_page);stageEnd=Math.min(start+2,progress.total_pages||start+2);
        for(let offset=0;offset<3&&!pauseRequested&&progress.status!=='completed';offset++){
          const page=Number(progress.next_page);activePage=page;say('جاري مزامنة الصفحة '+fmt(page)+'…');
          await step(page,progress.run_id);didWork=true;
          if(!progress||progress.next_page<=page&&progress.status!=='completed')throw Error('لم تتقدم نقطة الاستكمال؛ أعد المحاولة.');
          say('تم حفظ الصفحة '+fmt(page)+' على السيرفر.','success');
        }
        activePage=0;render();
        if(progress.status==='completed'||pauseRequested)break;
        toast('تم حفظ الدفعة؛ الصفحة التالية '+fmt(progress.next_page));
        say('تم حفظ الدفعة على السيرفر. الصفحة التالية '+fmt(progress.next_page)+'.','success');
        if(!auto)break;
        await pause(1000);
      }
      const updated=didWork?await refreshCatalog():true;
      const suffix=updated?'':' تم حفظ المزامنة، لكن عرض المتجر يحتاج تحديث الصفحة.';
      if(progress.status==='completed'){say('اكتملت المزامنة بنسبة 100%. جميع الدفعات محفوظة.'+suffix,'success');toast('اكتملت مزامنة ستيلو.');}
      else{say((pauseRequested?'تم الإيقاف المؤقت. ':'تم حفظ الدفعة. ')+'استكمل من الصفحة '+fmt(progress.next_page)+'.'+suffix,'success');}
    }catch(error){
      if(error.connected===false)connection='error';
      const text=error.message||'تعذر المزامنة.';
      try{await getStatus()}catch{}
      if(didWork)await refreshCatalog();
      say(text+(progress?.status==='running'?' — الاستكمال من الصفحة '+fmt(progress.next_page)+'.':''),'error');toast(text,'error');
    }finally{activePage=0;running=false;pauseRequested=false;overlay?.remove();overlay=null;render();}
  }
  async function action(name){
    if(name==='pause'){pauseRequested=true;say('سيتم الإيقاف بعد حفظ الصفحة الحالية.','warning');return;}
    if(running||loadingStatus)return;
    if(name==='check'){running=true;render();try{await checkConnection()}catch(e){toast(e.message,'error')}finally{running=false;render()}return}
    await run(name==='auto');
  }
  function priceHint(id){
    const field=$('prod-price');if(!field)return;
    let hint=$('stilo-price-note');if(!hint){hint=document.createElement('p');hint.id='stilo-price-note';hint.className='text-xs mt-1 text-gray-400';field.insertAdjacentElement('afterend',hint)}
    const product=appState.products.find(p=>p.id===id);hint.hidden=product?.importSource!=='stilo';hint.textContent=hint.hidden?'':'سعر البيع هنا مستقل عن ستيلو. '+(product.stiloRetailPrice!=null?'مفرق ستيلو: '+product.stiloRetailPrice+' ₪. ':'')+(product.stiloWholesalePrice!=null?'جملة ستيلو: '+product.stiloWholesalePrice+' ₪.':'');
  }
  function init(){
    mount($('admin-tab-products'));mount($('image-archive-panel'));render();
    const nav=$('admin-panel-view');
    if(nav){
      new MutationObserver(()=>{if(mount($('image-archive-panel')))render()}).observe(nav,{childList:true,subtree:true});
      new MutationObserver(()=>{if(!nav.classList.contains('hidden')&&!running)loadStatus()}).observe(nav,{attributes:true,attributeFilter:['class']});
      if(!nav.classList.contains('hidden'))loadStatus();
    }
    const edit=window.editProduct,reset=window.resetProductForm;
    if(typeof edit==='function')window.editProduct=function(id,...args){const r=edit.call(this,id,...args);priceHint(id);return r;};
    if(typeof reset==='function')window.resetProductForm=function(...args){const r=reset.apply(this,args);priceHint(null);return r;};
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();