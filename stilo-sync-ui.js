/* Huwayda Line - owner-only Stilo synchronization */
(() => {
  'use strict';
  let running=false, lastMessage='', lastRun='';
  const buttons=()=>[...document.querySelectorAll('[data-stilo-action]')];
  const status=(message,error=false)=>{lastMessage=message;document.querySelectorAll('[data-stilo-status]').forEach(el=>{el.textContent=message;el.classList.toggle('text-red-400',error)});};
  function mount(container){
    if(!container||container.querySelector(':scope > [data-stilo-panel]'))return;
    const panel=document.createElement('section');panel.dataset.stiloPanel='1';panel.className='rounded-2xl border border-dark-600 bg-dark-800 p-4 space-y-3';
    panel.innerHTML='<div class="flex flex-wrap items-center justify-between gap-3"><div><h3 class="font-black text-base text-white">استرداد البضاعة من ستيلو</h3><p class="text-xs text-gray-400 mt-1">يحدّث المخزون والمقاسات دون تكرار المنتج أو تغيير سعر البيع. الاستكمال يتجاوز المنتجات المحفوظة في آخر تشغيل أو آخر أربع ساعات.</p></div><div class="flex flex-wrap gap-2"><button type="button" data-stilo-action="check" class="bg-dark-700 border border-dark-600 px-4 py-2 rounded-xl text-sm font-bold">فحص الاتصال</button><button type="button" data-stilo-action="resume" class="bg-dark-700 border border-dark-600 px-4 py-2 rounded-xl text-sm font-bold"><i class="fa-solid fa-forward-step ml-1"></i> استكمال المزامنة</button><button type="button" data-stilo-action="sync" class="bg-fire-gradient text-white font-bold px-4 py-2 rounded-xl text-sm"><i class="fa-solid fa-rotate ml-1"></i> مزامنة ستيلو</button></div></div><p data-stilo-status role="status" aria-live="polite" class="text-sm text-gray-300"></p>';
    container.prepend(panel);
    panel.querySelectorAll('[data-stilo-action]').forEach(b=>{b.disabled=running;b.addEventListener('click',()=>run(b.dataset.stiloAction));});
    panel.querySelector('[data-stilo-status]').textContent=lastMessage||lastRun||'جاهز لفحص الاتصال';
  }
  async function invoke(body){
    if(!supabaseClient)throw Error('الاتصال بقاعدة بيانات المتجر غير متاح.');
    const {data:{session}}=await supabaseClient.auth.getSession();
    if(!session?.access_token||typeof getHuwaydaStaffSession==='function'&&getHuwaydaStaffSession())throw Error('سجّل دخول مالك المتجر لإجراء المزامنة.');
    const response=await fetch(SUPABASE_URL+'/functions/v1/stilo-api-sync',{method:'POST',headers:{'Content-Type':'application/json',apikey:SUPABASE_PUBLISHABLE_KEY,Authorization:'Bearer '+session.access_token},body:JSON.stringify(body),signal:AbortSignal.timeout(120000)});
    const result=await response.json().catch(()=>({}));
    if(!response.ok||!result.ok)throw Error(result.error||result.message||'تعذر الاتصال (HTTP '+response.status+').');
    return result;
  }
  async function refreshState(){
    const {data,error}=await supabaseClient.from('storefront_state').select('state').eq('id','main').single();
    if(error||!Array.isArray(data?.state?.products))throw Error('تمت المزامنة، لكن تعذر إعادة تحميل البيانات. حدّث الصفحة.');
    appState=data.state;ensureStoreCategories();cacheHuwaydaState();
    renderAll();renderAdminAll();
  }
  async function run(action){
    if(running)return;
    running=true;buttons().forEach(b=>b.disabled=true);
    let writes=false, overlay=null;
    if(action==='sync'||action==='resume'){
      overlay=document.createElement('div');overlay.className='fixed inset-0 z-[180] bg-black/55 flex items-center justify-center p-5';
      overlay.innerHTML='<div class="bg-dark-800 border border-dark-600 rounded-2xl p-6 max-w-sm shadow-xl text-center"><i class="fa-solid fa-rotate fa-spin text-2xl text-fire-orange"></i><h3 class="font-black mt-3">جاري مزامنة ستيلو</h3><p data-stilo-status role="status" aria-live="polite" class="text-sm text-gray-300 mt-2"></p><p class="text-xs text-gray-400 mt-3">لا تغلق الصفحة حتى تنتهي العملية.</p></div>';
      document.body.appendChild(overlay);
    }
    const totals={added:0,updated:0,skipped:0,conflicts:0,already_synced:0};
    let resumeSince=Date.now()-4*60*60*1000;
    try{const stored=Number(localStorage.getItem('hl_stilo_sync_started'));if(action==='resume'&&stored> Date.now()-24*60*60*1000&&stored<=Date.now())resumeSince=stored;if(action==='sync')localStorage.setItem('hl_stilo_sync_started',String(Date.now()));else if(action==='resume')localStorage.setItem('hl_stilo_sync_started',String(resumeSince));}catch{}
    try{
      status('جاري فحص الاتصال…');
      const info=await invoke({mode:'check'});
      if(!Number.isInteger(info.total_pages)||info.total_pages<0||info.total_pages>1000)throw Error('قائمة الصفحات غير صالحة.');
      if(action==='check'){status('الاتصال ناجح — '+info.total_pages+' صفحة منتجات.');return;}
      for(let page=1;page<=info.total_pages;page++){
        status('الصفحة '+page+' من '+info.total_pages+' — جديد: '+totals.added+'، محدّث: '+totals.updated+'، محفوظ سابقاً: '+totals.already_synced);
        const result=await invoke(action==='resume'?{page,mode:'resume',resume_since:resumeSince}:{page});
        writes=true;Object.keys(totals).forEach(k=>totals[k]+=Number(result[k])||0);
        if(result.done)break;
      }
      if(writes)await refreshState();
      try{localStorage.removeItem('hl_stilo_sync_started')}catch{}
      lastRun='آخر مزامنة: '+new Date().toLocaleString('ar-PS');
      status('اكتملت المزامنة: أضيف '+totals.added+'، حُدّث '+totals.updated+'، تخطّى '+(totals.skipped+totals.conflicts)+' (منها تعارض '+totals.conflicts+')، محفوظ سابقاً: '+totals.already_synced+'. '+lastRun);
      showToast('تمت مزامنة ستيلو وحفظ سعر البيع الخاص بك.');
    }catch(error){
      if(writes)try{await refreshState()}catch{}
      status((writes?'توقفت المزامنة بعد حفظ بعض الصفحات؛ اضغط «استكمال المزامنة». ':'')+error.message,true);
      showToast(error.message,'error');
    }finally{overlay?.remove();running=false;buttons().forEach(b=>b.disabled=false);}
  }
  function priceHint(id){
    const field=document.getElementById('prod-price');if(!field)return;
    let hint=document.getElementById('stilo-price-note');
    if(!hint){hint=document.createElement('p');hint.id='stilo-price-note';hint.className='text-xs mt-1 text-gray-400';field.insertAdjacentElement('afterend',hint);}
    const product=appState.products.find(p=>p.id===id);
    hint.hidden=product?.importSource!=='stilo';
    hint.textContent=hint.hidden?'':'سعر البيع هنا مستقل عن ستيلو. '+(product.stiloRetailPrice!=null?'مفرق ستيلو: '+product.stiloRetailPrice+' ₪. ':'')+(product.stiloWholesalePrice!=null?'جملة ستيلو: '+product.stiloWholesalePrice+' ₪.':'');
  }
  function init(){
    mount(document.getElementById('admin-tab-products'));mount(document.getElementById('image-archive-panel'));
    const nav=document.getElementById('admin-panel-view');if(nav)new MutationObserver(()=>mount(document.getElementById('image-archive-panel'))).observe(nav,{childList:true,subtree:true});
    const edit=window.editProduct,reset=window.resetProductForm;
    if(typeof edit==='function')window.editProduct=function(id,...args){const r=edit.call(this,id,...args);priceHint(id);return r;};
    if(typeof reset==='function')window.resetProductForm=function(...args){const r=reset.apply(this,args);priceHint(null);return r;};
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();