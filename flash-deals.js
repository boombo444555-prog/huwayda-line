(() => {
  'use strict';
  const specFields = [
    ['fabric','prod-spec-fabric','نوع القماش'],['pieceCount','prod-spec-piece-count','عدد القطع'],
    ['lengthType','prod-spec-length-type','تصنيف الطول'],['lengthCm','prod-spec-length','الطول'],
    ['waistWidthCm','prod-spec-waist','عرض الخصر'],['pockets','prod-spec-pockets','الجيوب'],['shine','prod-spec-shine','اللمعة']
  ];
  const $ = id => document.getElementById(id);
  const escape = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  function addAdminControls() {
    specFields.forEach(([key,id,label]) => {
      const field=$(id); if(!field || field.dataset.visibilityToggle) return;
      const wrap=field.closest('label'); if(!wrap) return;
      const toggle=document.createElement('label');
      toggle.className='flex items-center gap-1.5 text-[10px] text-amber-300 mb-1';
      toggle.innerHTML='<input type="checkbox" class="prod-spec-visible accent-orange-500" value="'+key+'"> إظهار '+label+' للزبونة';
      wrap.insertBefore(toggle,field);
      field.dataset.visibilityToggle='1';
    });
  }
  window.readFlashDealForm = function(){const id=$('edit-product-id')?.value;const p=(appState.products||[]).find(x=>String(x.id)===String(id));return p?.flashDeal||null;};
  window.readVisibleProductSpecifications = () => Array.from(document.querySelectorAll('.prod-spec-visible:checked')).map(x=>x.value);
  function toLocalDateTimeValue(value) {
    if (!value) return '';
    const date = new Date(value);
    if (!Number.isFinite(date.getTime())) return '';
    const pad = n => String(n).padStart(2, '0');
    return date.getFullYear()+'-'+pad(date.getMonth()+1)+'-'+pad(date.getDate())+'T'+pad(date.getHours())+':'+pad(date.getMinutes());
  }
  function isActive(p,now=Date.now()) {
    const d=p?.flashDeal;if(!d?.enabled)return false;
    if(d.mode==='quantity')return Number(d.remainingQuantity)>0;
    if(d.mode==='time'){const a=Date.parse(d.startsAt),b=Date.parse(d.endsAt);return Number.isFinite(a)&&Number.isFinite(b)&&now>=a&&now<b;}
    return false;
  }
  function ensureDealSection() {
    if($('flash-deals-section'))return;
    const anchor=$('reels-section');if(!anchor)return;
    const section=document.createElement('section');
    section.id='flash-deals-section';
    section.className='hidden max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10';
    section.innerHTML='<div class="relative overflow-hidden rounded-3xl border border-amber-500/50 p-5 sm:p-7 bg-gradient-to-br from-[#310707] via-[#651010] to-[#16090a] shadow-[0_12px_45px_rgba(255,42,42,.18)]">'+
      '<div class="flex flex-wrap items-center justify-between gap-3 mb-6"><div><span class="text-amber-300 text-xs font-black tracking-[.2em]" dir="ltr">⚡ FLASH DEAL</span><h2 class="text-2xl sm:text-3xl font-black mt-1">🔥 صفقة سريعة</h2><p class="text-xs text-red-100/70 mt-1">عروض محدودة — الحق قبل انتهاء العرض</p></div><span class="border border-amber-300/50 bg-black/25 text-amber-200 rounded-full px-3 py-1.5 text-xs font-black">🔥 عرض محدود</span></div>'+
      '<div id="flash-deals-grid" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5"></div></div>';
    const position=appState.flashDealsPosition==='before-reels'?'before':'after';
    anchor.insertAdjacentElement(position==='before'?'beforebegin':'afterend',section);
  }
  function renderDeals() {
    ensureDealSection();
    const section=$('flash-deals-section'),grid=$('flash-deals-grid'),reels=$('reels-section');if(!section||!grid||!reels)return;
    const position=appState.flashDealsPosition==='before-reels'?'before':'after';
    const expected=position==='before'?reels.previousElementSibling:reels.nextElementSibling;
    if(expected!==section)reels.insertAdjacentElement(position==='before'?'beforebegin':'afterend',section);
    const deals=(appState.products||[]).filter(p=>isActive(p));
    section.classList.toggle('hidden',!deals.length);
    grid.innerHTML=deals.map(p=>{
      const d=p.flashDeal,quantity=d.mode==='quantity';
      const status=quantity?'🔥 بقي '+Number(d.remainingQuantity)+' قطع فقط!':'⏳ ينتهي العرض خلال <span class="deal-countdown" data-end="'+escape(d.endsAt)+'">--:--:--</span>';
      return '<article class="rounded-2xl overflow-hidden flex flex-col bg-[#190b0c] border border-amber-400/70 shadow-[0_0_22px_rgba(239,68,68,.15)]"><div class="relative h-56"><img class="w-full h-full object-cover" src="'+escape(p.image)+'" alt="'+escape(p.title)+'"><span class="absolute top-3 right-3 bg-gradient-to-r from-red-600 to-orange-500 text-white px-3 py-1 rounded-lg text-[11px] font-black" dir="ltr">FLASH DEAL 🔥</span></div><div class="p-4 flex-1 flex flex-col"><span class="text-xs text-amber-300 font-bold">'+escape(p.category)+'</span><h3 class="font-black text-lg mt-1">'+escape(p.title)+'</h3><div class="flex items-baseline gap-3 mt-3"><strong class="text-3xl text-amber-300">'+Number(d.price).toLocaleString()+' ₪</strong><span class="line-through text-sm text-red-300">'+Number(p.price).toLocaleString()+' ₪</span></div><div class="mt-3 text-sm font-black text-amber-200">'+status+'</div><button data-add-deal="'+escape(p.id)+'" class="mt-4 w-full bg-gradient-to-r from-red-600 via-orange-500 to-amber-400 text-white rounded-xl py-3 font-black">🔥 احصل على الصفقة</button></div></article>';
    }).join('');
    grid.querySelectorAll('[data-add-deal]').forEach(b=>b.addEventListener('click',()=>addDealToCart(b.dataset.addDeal)));
    updateCountdowns();
  }
  function addDealToCart(id) {
    const p=appState.products.find(x=>x.id===id);if(!p||!isActive(p))return showToast('انتهت الصفقة أو نفدت الكمية.','error');
    const size=selectedProductSizes[p.id]||(p.sizes||[])[0]||'Standard';
    const i=cart.findIndex(x=>x.productId===id&&x.size===size&&x.dealApplied);
    if(i>=0)cart[i].qty+=1;else cart.push({productId:p.id,sku:p.sku,title:p.title,category:p.category,price:Number(p.flashDeal.price),originalPrice:Number(p.price),dealApplied:true,image:p.image,size,qty:1});
    saveCart();showToast('تمت إضافة الصفقة إلى السلة');
  }
  function updateCountdowns() {
    document.querySelectorAll('[data-end]').forEach(el=>{
      const ms=Date.parse(el.dataset.end)-Date.now();
      if(ms<=0){renderDeals();return;}
      const sec=Math.floor(ms/1000),days=Math.floor(sec/86400),h=Math.floor(sec%86400/3600),m=Math.floor(sec%3600/60),s=sec%60;
      el.textContent=(days?days+'ي ':'')+[h,m,s].map(v=>String(v).padStart(2,'0')).join(':');
    });
  }
  const originalSpecs=window.renderProductSpecifications;
  if(typeof originalSpecs==='function') window.renderProductSpecifications=function(x,keys){
    const visible=Array.isArray(keys)?keys:(Array.isArray(window.__activeProductSpecKeys)?window.__activeProductSpecKeys:['fabric','pieceCount','lengthType','lengthCm','waistWidthCm','pockets','shine']);
    const labels={fabric:'نوع القماش',pieceCount:'عدد القطع',lengthType:'طول القطعة',lengthCm:'الطول',waistWidthCm:'عرض الخصر',pockets:'الجيوب',shine:'اللمعة'};
    const values={fabric:x?.fabric,pieceCount:x?.pieceCount,lengthType:x?.lengthType,lengthCm:x?.lengthCm&&x.lengthCm+' cm',waistWidthCm:x?.waistWidthCm&&x.waistWidthCm+' cm',pockets:x?.pockets==='yes'?'تحتوي على جيوب':x?.pockets==='no'?'بدون جيوب':'',shine:x?.shine==='yes'?'لامعة':x?.shine==='no'?'بدون لمعة':''};
    const rows=visible.filter(k=>values[k]).map(k=>'<p class="text-xs text-gray-300">'+labels[k]+': '+escape(values[k])+'</p>');
    return rows.length?'<div class="mb-5 border border-dark-600 rounded-xl p-3"><b class="text-sm text-fire-orange">مواصفات القطعة</b><div class="grid grid-cols-2 gap-2 mt-2">'+rows.join('')+'</div></div>':'';
  };


  const oldCard=window.renderProductCard;
  if(typeof oldCard==='function')window.renderProductCard=function(p){
    let html=oldCard(p);
    if(isActive(p)){
      const priceMarkup=new RegExp('<span class="text-xl font-black text-white">[^<]+ <span class="text-sm text-fire-red">₪</span></span>');
      html=html.replace(priceMarkup,'<span class="text-xl font-black text-amber-300">'+Number(p.flashDeal.price).toLocaleString()+' <span class="text-sm">₪</span></span><span class="text-xs text-red-300 line-through mr-2">'+Number(p.price).toLocaleString()+' ₪</span>');
    }
    return html;
  };
  const oldOpenModal=window.openProductModal;
  if(typeof oldOpenModal==='function')window.openProductModal=function(id){
    const p=appState.products.find(x=>x.id===id);
    window.__activeProductSpecKeys=Array.isArray(p?.visibleSpecifications)?p.visibleSpecifications:(p?Object.keys(p.specifications||{}).filter(k=>p.specifications[k]!==''&&p.specifications[k]!=null):[]);
    try{const result=oldOpenModal(id);if(isActive(p)){const price=document.querySelector('#product-modal-content .text-3xl');if(price)price.innerHTML=Number(p.flashDeal.price).toLocaleString()+' ₪ <span class="text-sm text-red-300 line-through mr-2">'+Number(p.price).toLocaleString()+' ₪</span>';}return result;}finally{window.__activeProductSpecKeys=null;}
  };
  const oldEdit=window.editProduct;
  if(typeof oldEdit==='function') window.editProduct=function(id){
    oldEdit(id);const p=appState.products.find(x=>x.id===id);if(!p)return;
    const keys=Array.isArray(p.visibleSpecifications)?p.visibleSpecifications:Object.keys(p.specifications||{}).filter(k=>p.specifications[k]!==''&&p.specifications[k]!=null);
    document.querySelectorAll('.prod-spec-visible').forEach(x=>x.checked=keys.includes(x.value));
  };
  const oldReset=window.resetProductForm;
  if(typeof oldReset==='function') window.resetProductForm=function(){oldReset();document.querySelectorAll('.prod-spec-visible').forEach(x=>x.checked=false);};
  const oldAdd=window.addToCart;
  if(typeof oldAdd==='function') window.addToCart=function(id){
    const p=appState.products.find(x=>x.id===id);
    if(!p||!isActive(p))return oldAdd(id);
    const size=selectedProductSizes[id]||(p.sizes||[])[0]||'Standard';
    const item=cart.find(x=>x.productId===id&&x.size===size&&x.dealApplied===true);
    if(item)item.qty+=1;
    else cart.push({productId:p.id,sku:p.sku,title:p.title,category:p.category,price:Number(p.flashDeal.price),originalPrice:Number(p.price),dealApplied:true,image:p.image,size,qty:1});
    saveCart();showToast('تمت إضافة المنتج بسعر الصفقة السريعة 🔥');
  };
  const oldCheckout=window.checkoutWhatsApp;
  if(typeof oldCheckout==='function') window.checkoutWhatsApp=async function(){
    const rpc=supabaseClient.rpc.bind(supabaseClient);
    supabaseClient.rpc=async function(name,args){
      if(name==='create_whatsapp_order'&&args?.p_items)args.p_items=args.p_items.map((it,index)=>({...it,dealApplied:cart[index]?.productId===it.productId&&cart[index]?.size===it.size&&cart[index]?.dealApplied===true}));
      return rpc(name,args);
    };
    try{await oldCheckout();}finally{supabaseClient.rpc=rpc;}
    const {data,error}=await supabaseClient.from('storefront_state').select('state').eq('id','main').single();
    if(!error&&data?.state){appState=data.state;try{if(typeof cacheHuwaydaState==='function')cacheHuwaydaState();else localStorage.removeItem('huwayda_line_state')}catch{};renderAll();}
  };
  const oldRender=window.renderAll;
  if(typeof oldRender==='function')window.renderAll=function(){oldRender();renderDeals();window.refreshFlashDealManager?.();};
  const oldSave=window.saveProduct;
  if(typeof oldSave==='function')window.saveProduct=async function(e){
    const result=await oldSave.call(this,e);
    if(typeof window.renderAll==='function')window.renderAll();else renderDeals();
    return result;
  };
  function installDealManager(){
    const host=$('flash-deal-manager-host')||$('admin-tab-products');
    if(!host||$('flash-deal-manager'))return;
    const panel=document.createElement('details');panel.id='flash-deal-manager';
    panel.className='mb-5 rounded-2xl border border-amber-500/40 bg-dark-900 p-4 space-y-4';
    panel.innerHTML='<summary class="cursor-pointer list-none flex items-center justify-between gap-3 text-sm font-black text-amber-300"><span>🔥 إدارة الصفقة السريعة</span><span class="text-xs text-gray-400">فتح / إغلاق</span></summary>'+
      '<div class="space-y-3 pt-3"><p class="text-xs text-gray-400">اختر المنتج من كل الأقسام مباشرة. الصفقة ترتبط بمعرّف المنتج نفسه، حتى لو كان معروضاً ضمن قسم مستقل.</p>'+
      '<div class="grid grid-cols-1 sm:grid-cols-2 gap-3"><label class="text-xs text-gray-300">المنتج<select id="flash-manager-product" class="mt-1 w-full bg-dark-800 border border-dark-600 rounded-lg p-2 text-sm text-white"><option value="">اختر منتجاً</option></select></label>'+
      '<label class="text-xs text-gray-300">مكان العرض في الصفحة الرئيسية<select id="flash-manager-position" class="mt-1 w-full bg-dark-800 border border-dark-600 rounded-lg p-2 text-sm text-white"><option value="after-reels">تحت الريلز</option><option value="before-reels">فوق الريلز</option></select></label></div>'+
      '<label class="flex items-center gap-2 text-sm text-amber-300"><input id="flash-manager-enabled" type="checkbox" class="accent-orange-500"> تفعيل الصفقة لهذا المنتج</label>'+
      '<div class="grid grid-cols-1 sm:grid-cols-2 gap-3"><label class="text-xs text-gray-300">نوع الصفقة<select id="flash-manager-mode" class="mt-1 w-full bg-dark-800 border border-dark-600 rounded-lg p-2 text-sm text-white"><option value="quantity">حسب الكمية</option><option value="time">حسب الوقت</option></select></label><label class="text-xs text-gray-300">سعر الصفقة (₪)<input id="flash-manager-price" type="number" min="0.01" step="0.01" class="mt-1 w-full bg-dark-800 border border-dark-600 rounded-lg p-2 text-sm text-white"></label></div>'+
      '<div id="flash-manager-quantity-fields" class="grid grid-cols-2 gap-3" style="display:grid"><label class="text-xs text-gray-300">إجمالي القطع<input id="flash-manager-total" type="number" min="1" step="1" class="mt-1 w-full bg-dark-800 border border-dark-600 rounded-lg p-2 text-sm text-white"></label><label class="text-xs text-gray-300">المتبقي<input id="flash-manager-remaining" type="number" min="0" step="1" class="mt-1 w-full bg-dark-800 border border-dark-600 rounded-lg p-2 text-sm text-white"></label></div>'+
      '<div id="flash-manager-time-fields" class="grid grid-cols-1 sm:grid-cols-2 gap-3" style="display:none"><label class="text-xs text-gray-300">تاريخ ووقت بداية العرض<input id="flash-manager-start" type="datetime-local" step="60" autocomplete="off" class="mt-1 w-full min-w-0 [color-scheme:dark] bg-dark-800 border border-dark-600 rounded-lg p-2 text-sm text-white"></label><label class="text-xs text-gray-300">تاريخ ووقت نهاية العرض<input id="flash-manager-end" type="datetime-local" step="60" autocomplete="off" class="mt-1 w-full min-w-0 [color-scheme:dark] bg-dark-800 border border-dark-600 rounded-lg p-2 text-sm text-white"></label></div>'+
      '<div class="flex flex-wrap gap-2"><button type="button" id="flash-manager-save" class="bg-gradient-to-r from-red-600 to-orange-500 text-white px-4 py-2.5 rounded-xl text-sm font-black">حفظ الصفقة على المنتج</button><button type="button" id="flash-manager-clear" class="bg-dark-700 text-white px-4 py-2.5 rounded-xl text-sm">إلغاء الصفقة</button></div></div>';
    const dedicatedHost=$('flash-deal-manager-host');
    if(dedicatedHost)dedicatedHost.replaceChildren(panel);
    else {const form=$('admin-product-form');if(form)host.insertBefore(panel,form);else host.prepend(panel);}
    const productSelect=$('flash-manager-product'),mode=$('flash-manager-mode'),position=$('flash-manager-position');
    const updateModeFields=()=>{
      const timeMode=mode.value==='time';
      $('flash-manager-quantity-fields').style.display=timeMode?'none':'grid';
      $('flash-manager-time-fields').style.display=timeMode?'grid':'none';
    };
    const fill=()=>{
      const p=(appState.products||[]).find(x=>String(x.id)===String(productSelect.value)),d=p?.flashDeal||{};
      $('flash-manager-enabled').checked=d.enabled===true;
      mode.value=d.mode||'quantity';
      $('flash-manager-price').value=d.price??'';
      $('flash-manager-total').value=d.totalQuantity??'';
      $('flash-manager-remaining').value=d.remainingQuantity??d.totalQuantity??'';
      $('flash-manager-start').value=toLocalDateTimeValue(d.startsAt);
      $('flash-manager-end').value=toLocalDateTimeValue(d.endsAt);
      updateModeFields();
    };
    const refresh=()=>{
      const selected=productSelect.value;
      productSelect.innerHTML='<option value="">اختر منتجاً</option>'+(appState.products||[]).map(p=>'<option value="'+escape(p.id)+'">['+escape(p.sku||'')+'] '+escape(p.title||'بدون اسم')+' — '+escape(p.category||'')+'</option>').join('');
      if((appState.products||[]).some(p=>String(p.id)===String(selected)))productSelect.value=selected;
      position.value=appState.flashDealsPosition||'after-reels';fill();
    };
    productSelect.addEventListener('change',fill);
    // Changing the deal type must not reload the saved product settings:
    // doing so resets the select back to the product's previous mode.
    mode.addEventListener('change',updateModeFields);
    window.prepareFlashDealForProduct=function(id){
      refresh();
      const p=(appState.products||[]).find(x=>String(x.id)===String(id));
      if(!p)return showToast('لم يتم العثور على الصنف المطلوب.','error');
      productSelect.value=String(id);
      fill();
      if(!p.flashDeal){
        $('flash-manager-enabled').checked=true;
        mode.value='quantity';
        $('flash-manager-price').value='';
        const available=Math.max(1,Math.floor(Number(p.stockQuantity)||1));
        $('flash-manager-total').value=available;
        $('flash-manager-remaining').value=available;
        $('flash-manager-start').value='';
        $('flash-manager-end').value='';
        fill();
      }
      $('flash-deal-manager')?.setAttribute('open','');
      $('flash-deal-manager')?.scrollIntoView({behavior:'smooth',block:'start'});
      $('flash-manager-price')?.focus({preventScroll:true});
    };
    position.addEventListener('change',()=>{appState.flashDealsPosition=position.value;saveState();renderDeals();});
    $('flash-manager-save').onclick=()=>{
      const p=(appState.products||[]).find(x=>String(x.id)===String(productSelect.value));if(!p)return showToast('اختر المنتج الذي تريد ربط الصفقة به.','error');
      if(!$('flash-manager-enabled').checked){p.flashDeal=null;saveState();renderDeals();fill();return showToast('تم إيقاف الصفقة لهذا المنتج.');}
      const price=Number($('flash-manager-price').value);if(!Number.isFinite(price)||price<=0||price>=Number(p.price))return showToast('سعر الصفقة يجب أن يكون أقل من السعر الأصلي وأكبر من صفر.','error');
      let deal;
      if(mode.value==='quantity'){
        const total=Math.floor(Number($('flash-manager-total').value)),remaining=Math.floor(Number($('flash-manager-remaining').value));
        if(total<1||remaining<0||remaining>total)return showToast('تحقق من إجمالي القطع والكمية المتبقية.','error');
        deal={enabled:true,mode:'quantity',price,totalQuantity:total,remainingQuantity:remaining};
      }else{
        const start=$('flash-manager-start').value,end=$('flash-manager-end').value;
        const parseLocal=value=>{
          const m=String(value||'').match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/);
          if(!m)return null;
          const date=new Date(Number(m[1]),Number(m[2])-1,Number(m[3]),Number(m[4]),Number(m[5]),0,0);
          if(!Number.isFinite(date.getTime())||date.getFullYear()!==Number(m[1])||date.getMonth()!==Number(m[2])-1||date.getDate()!==Number(m[3])||date.getHours()!==Number(m[4])||date.getMinutes()!==Number(m[5]))return null;
          return date;
        };
        const startDate=parseLocal(start),endDate=parseLocal(end);
        if(!startDate||!endDate||endDate.getTime()<=startDate.getTime())return showToast('حدد تاريخ ووقت بداية ونهاية صحيحين، ويجب أن تكون النهاية بعد البداية.','error');
        deal={enabled:true,mode:'time',price,startsAt:startDate.toISOString(),endsAt:endDate.toISOString()};
      }
      p.flashDeal=deal;saveState();renderDeals();refresh();showToast('تم ربط الصفقة وحفظها على المنتج المحدد.');
    };
    $('flash-manager-clear').onclick=()=>{const p=(appState.products||[]).find(x=>String(x.id)===String(productSelect.value));if(!p)return;p.flashDeal=null;saveState();renderDeals();refresh();showToast('تم إلغاء الصفقة لهذا المنتج.');};
    window.refreshFlashDealManager=refresh;refresh();
  }
  addAdminControls();
  window.ensureFlashDealManager=installDealManager;
  try{installDealManager();}catch(error){console.error('[Flash Deals] Admin manager initialization failed:',error);}
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>{try{installDealManager();}catch(error){console.error('[Flash Deals] Admin manager initialization failed:',error);}});
  renderDeals();
  setInterval(updateCountdowns,1000);
})();