(() => {
'use strict';
const $=id=>document.getElementById(id), esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const products=()=>Array.isArray(appState?.products)?appState.products:[];
const wc=()=>appState.whatsapp||(appState.whatsapp={});
const enabled=()=>wc().exchangeEnabled!==false;
const price=p=>Number(p?.price)||0;
const label=p=>(p.sku||'')+' — '+(p.title||'');
const opts=(chosen='')=>products().map(p=>'<option value="'+esc(p.id)+'" '+(String(p.id)===String(chosen)?'selected':'')+'>'+esc(label(p))+'</option>').join('');
const sizes=(p,chosen='')=>(p?.sizes||[]).map(x=>'<option value="'+esc(x)+'" '+(String(x)===String(chosen)?'selected':'')+'>'+esc(x)+'</option>').join('');

function ensureAdmin(){
 // Create the VIP tab before any optional product/exchange UI can fail.
 try{ensureVipAdmin();}catch(error){console.error('[VIP admin] Early tab setup failed:',error);}
 const wa=$('admin-tab-whatsapp');
 if(wa&&!$('exchange-admin-settings')){
  const panel=document.createElement('section');panel.id='exchange-admin-settings';panel.className='mt-5 bg-dark-900 border border-dark-600 rounded-2xl p-5 space-y-4';
  panel.innerHTML='<h3 class="font-black text-base">إعدادات طلبات التبديل</h3><label class="flex items-center gap-2 text-sm"><input id="exchange-enabled" type="checkbox" class="accent-orange-500"> تفعيل خيار التبديل للزبائن</label><div class="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-gray-300"><label class="flex items-center gap-2"><input id="exchange-same-model" type="checkbox" class="accent-orange-500"> تبديل مقاس من نفس الموديل</label><label class="flex items-center gap-2"><input id="exchange-other-product" type="checkbox" class="accent-orange-500"> تبديل بقطعة ثانية</label><label class="flex items-center gap-2"><input id="exchange-order-number" type="checkbox" class="accent-orange-500"> رقم الطلب السابق (اختياري)</label></div><p class="text-[11px] text-gray-500">فرق السعر يُحسب تلقائياً من أسعار المنتجات الحالية. إذا كانت قيمة البديلة أقل يُسجل المبلغ كرصيد للزبونة.</p><button type="button" id="save-exchange-settings" class="bg-fire-gradient text-white px-5 py-2.5 rounded-xl text-sm font-bold">حفظ إعدادات التبديل</button>';
  const form=wa.querySelector('form');if(form)form.insertAdjacentElement('afterend',panel);else wa.appendChild(panel);
  $('save-exchange-settings').onclick=saveExchangeSettings;
 }
 syncExchangeSettings();ensureVipAdmin();
}
function syncExchangeSettings(){const c=wc();if($('exchange-enabled'))$('exchange-enabled').checked=c.exchangeEnabled!==false;if($('exchange-same-model'))$('exchange-same-model').checked=c.exchangeSameModel!==false;if($('exchange-other-product'))$('exchange-other-product').checked=c.exchangeOtherProduct!==false;if($('exchange-order-number'))$('exchange-order-number').checked=c.exchangeOrderNumber!==false;}
function saveExchangeSettings(){const c=wc(),same=$('exchange-same-model').checked,other=$('exchange-other-product').checked;if($('exchange-enabled').checked&&!same&&!other)return showToast('فعّل نوع تبديل واحداً على الأقل أو أوقف خيار التبديل بالكامل.','error');c.exchangeEnabled=$('exchange-enabled').checked;c.exchangeSameModel=same;c.exchangeOtherProduct=other;c.exchangeOrderNumber=$('exchange-order-number').checked;saveState();renderCheckoutOptions();showToast('تم حفظ إعدادات التبديل.');}

function ensureVipAdmin(){
 const wa=$('admin-tab-whatsapp');
 if(!wa)return;
 // VIP management belongs inside the WhatsApp settings section, not in a separate tab.
 $('admin-tab-btn-vip')?.remove();
 $('admin-tab-vip')?.remove();
 if(!$('vip-admin-panel')){
  const panel=document.createElement('section');panel.id='vip-admin-panel';panel.className='mt-5 bg-dark-900 border border-amber-400/30 rounded-2xl p-5 space-y-4';
  panel.innerHTML='<div class="flex items-center gap-2"><span class="text-2xl">👑</span><div><h3 class="font-black">إدارة زبائن VIP</h3><p class="text-xs text-gray-400">أضف زبائنك وحدد لكل زبون رمزاً خاصاً يستخدمه عند الطلب لتعبئة بياناته تلقائياً.</p></div></div><form id="vip-customer-form" class="grid grid-cols-1 sm:grid-cols-2 gap-2"><input type="hidden" id="vip-edit-id"><input id="vip-code" required minlength="4" maxlength="24" placeholder="رمز VIP (4–24 حرفاً أو رقماً)" class="bg-dark-800 border border-dark-600 rounded-xl px-3 py-2 text-sm text-white" dir="ltr"><input id="vip-name" required placeholder="اسم الزبون" class="bg-dark-800 border border-dark-600 rounded-xl px-3 py-2 text-sm text-white"><input id="vip-phone" required placeholder="رقم الهاتف" class="bg-dark-800 border border-dark-600 rounded-xl px-3 py-2 text-sm text-white" dir="ltr"><input id="vip-phone2" placeholder="رقم إضافي (اختياري)" class="bg-dark-800 border border-dark-600 rounded-xl px-3 py-2 text-sm text-white" dir="ltr"><input id="vip-address" required placeholder="العنوان" class="sm:col-span-2 bg-dark-800 border border-dark-600 rounded-xl px-3 py-2 text-sm text-white"><div class="sm:col-span-2 flex gap-2"><button class="bg-fire-gradient text-white px-5 py-2.5 rounded-xl text-sm font-bold" type="submit">حفظ زبون VIP</button><button type="button" id="vip-reset" class="bg-dark-700 text-white px-4 py-2.5 rounded-xl text-sm">تفريغ</button></div></form><div id="vip-admin-list" class="space-y-2"><p class="text-xs text-gray-500">جاري تحميل قائمة VIP...</p></div>';
  const exchange=$('exchange-admin-settings');
  if(exchange)exchange.insertAdjacentElement('afterend',panel);else wa.appendChild(panel);
  $('vip-customer-form').addEventListener('submit',saveVip);$('vip-reset').onclick=resetVip;
 }
}
function resetVip(){$('vip-customer-form')?.reset();if($('vip-edit-id'))$('vip-edit-id').value='';}
async function renderVip(){
 if(!$('vip-admin-list')||!supabaseClient)return;
 const {data:s}=await supabaseClient.auth.getSession();
 if(!s?.session?.user){$('vip-admin-list').innerHTML='<p class="text-xs text-amber-300">سجّل الدخول بحساب الإدارة من تبويب الطلبات أو رفع الملفات لإدارة قائمة VIP.</p>';return;}
 const {data,error}=await supabaseClient.from('vip_customers').select('id,code,customer_name,phone,alternate_phone,address,active').order('created_at',{ascending:false});
 if(error){$('vip-admin-list').innerHTML='<p class="text-xs text-red-400">تعذر تحميل VIP: '+esc(error.message)+'</p>';return;}
 $('vip-admin-list').innerHTML=data?.length?data.map(v=>'<div class="flex flex-wrap items-center justify-between gap-3 bg-dark-800 border border-dark-700 rounded-xl p-3"><div class="min-w-0"><b class="text-amber-300" dir="ltr">👑 '+esc(v.code)+'</b><p class="text-sm font-bold">'+esc(v.customer_name)+'</p><p class="text-xs text-gray-400" dir="ltr">'+esc(v.phone)+' · '+esc(v.address)+'</p><span class="text-[10px] '+(v.active?'text-emerald-400':'text-gray-500')+'">'+(v.active?'فعال':'موقوف')+'</span></div><div class="flex gap-2"><button type="button" data-vip-edit="'+esc(v.id)+'" class="bg-dark-700 px-3 py-2 rounded-lg text-xs">تعديل</button><button type="button" data-vip-toggle="'+esc(v.id)+'" data-active="'+v.active+'" class="bg-dark-700 px-3 py-2 rounded-lg text-xs">'+(v.active?'إيقاف':'تفعيل')+'</button><button type="button" data-vip-delete="'+esc(v.id)+'" class="bg-red-900/70 px-3 py-2 rounded-lg text-xs">حذف</button></div></div>').join(''):'<p class="text-xs text-gray-500">ما في زباين VIP مضافين بعد.</p>';
 $('vip-admin-list').querySelectorAll('[data-vip-edit]').forEach(b=>b.onclick=()=>{const v=data.find(x=>x.id===b.dataset.vipEdit);if(!v)return;$('vip-edit-id').value=v.id;$('vip-code').value=v.code;$('vip-name').value=v.customer_name;$('vip-phone').value=v.phone;$('vip-phone2').value=v.alternate_phone||'';$('vip-address').value=v.address;$('vip-customer-form').scrollIntoView({behavior:'smooth',block:'center'});});
 $('vip-admin-list').querySelectorAll('[data-vip-toggle]').forEach(b=>b.onclick=async()=>{const {error}=await supabaseClient.from('vip_customers').update({active:b.dataset.active!=='true',updated_at:new Date().toISOString()}).eq('id',b.dataset.vipToggle);if(error)return showToast(error.message,'error');renderVip();});
 $('vip-admin-list').querySelectorAll('[data-vip-delete]').forEach(b=>b.onclick=async()=>{if(!confirm('متأكد من حذف زبون VIP؟'))return;const {error}=await supabaseClient.from('vip_customers').delete().eq('id',b.dataset.vipDelete);if(error)return showToast(error.message,'error');renderVip();});
}
async function saveVip(e){
 e.preventDefault();const {data:s}=await supabaseClient.auth.getSession();if(!s?.session?.user)return showToast('سجّل الدخول بحساب الإدارة أولاً.','error');
 const id=$('vip-edit-id').value,record={code:$('vip-code').value.trim().toUpperCase(),customer_name:$('vip-name').value.trim(),phone:$('vip-phone').value.trim(),alternate_phone:$('vip-phone2').value.trim(),address:$('vip-address').value.trim(),updated_at:new Date().toISOString()};
 if(!/^[A-Z0-9_-]{4,24}$/.test(record.code))return showToast('رمز VIP يجب أن يكون من 4 إلى 24 حرفاً أو رقماً إنجليزياً.','error');
 if(!record.customer_name||!record.phone||!record.address)return showToast('أكمل بيانات زبون VIP.','error');
 const q=id?supabaseClient.from('vip_customers').update(record).eq('id',id):supabaseClient.from('vip_customers').insert(record);
 const {error}=await q;if(error)return showToast('تعذر حفظ VIP: '+error.message,'error');resetVip();await renderVip();showToast('تم حفظ بيانات زبون VIP.');
}

function ensureCheckout(){
 const footer=$('cart-footer');if(!footer)return;
 const grid=footer.querySelector('input[name="order-kind"]')?.parentElement;
 if(grid&&!$('exchange-checkout-panel')){
  const p=document.createElement('div');p.id='exchange-checkout-panel';p.className='hidden mt-3 bg-dark-800 border border-amber-500/30 rounded-xl p-3 space-y-3';
  p.innerHTML='<div class="font-black text-amber-300 text-sm">🔄 تفاصيل التبديل</div><label class="block text-xs text-gray-300">القطعة الموجودة عندك<select id="exchange-old-product" class="mt-1 w-full bg-dark-900 border border-dark-600 rounded-lg p-2 text-sm text-white"><option value="">اختر القطعة القديمة</option>'+opts()+'</select></label><div class="grid grid-cols-2 gap-2"><label class="text-xs text-gray-300">مقاس القطعة القديمة<select id="exchange-old-size" class="mt-1 w-full bg-dark-900 border border-dark-600 rounded-lg p-2 text-sm text-white"></select></label><label class="text-xs text-gray-300">نوع التبديل<select id="exchange-mode" class="mt-1 w-full bg-dark-900 border border-dark-600 rounded-lg p-2 text-sm text-white"><option value="same">نفس الموديل — مقاس أكبر/أصغر</option><option value="other">قطعة ثانية</option></select></label></div><div id="exchange-new-product-wrap" class="hidden"><label class="block text-xs text-gray-300">القطعة البديلة<select id="exchange-new-product" class="mt-1 w-full bg-dark-900 border border-dark-600 rounded-lg p-2 text-sm text-white"><option value="">اختر القطعة البديلة</option>'+opts()+'</select></label></div><label class="block text-xs text-gray-300">المقاس المطلوب للبديلة<select id="exchange-new-size" class="mt-1 w-full bg-dark-900 border border-dark-600 rounded-lg p-2 text-sm text-white"></select></label><div class="grid grid-cols-2 gap-2 text-xs"><div class="bg-dark-900 rounded-lg p-2">قيمة القديمة: <b id="exchange-old-price">—</b></div><div class="bg-dark-900 rounded-lg p-2">قيمة البديلة: <b id="exchange-new-price">—</b></div></div><div id="exchange-difference" class="rounded-lg bg-black/30 border border-amber-500/30 p-3 text-sm font-black text-amber-200">فرق المبلغ: —</div><label id="exchange-order-number-wrap" class="hidden block text-xs text-gray-300">رقم الطلب السابق (اختياري)<input id="exchange-order-number" class="mt-1 w-full bg-dark-900 border border-dark-600 rounded-lg p-2 text-sm text-white" placeholder="HL-000123" dir="ltr"></label><p class="text-[10px] text-gray-500">يُحسب الفرق تلقائياً حسب أسعار المنتجات الحالية. إذا كانت البديلة أرخص يظهر المبلغ كرصيد للزبونة.</p>';
  p.classList.add('hidden');
  const launch=document.createElement('button');launch.type='button';launch.id='open-exchange-tab';launch.className='hidden w-full mt-3 rounded-xl bg-amber-500 text-dark-950 px-4 py-3 font-black text-sm';launch.textContent='فتح صفحة التبديل في تبويب جديد';
  grid.insertAdjacentElement('afterend',launch);launch.insertAdjacentElement('afterend',p);launch.onclick=openExchangeTab;
  $('exchange-old-product').onchange=()=>{fillSizes('old');fillSizes('new');summary();};
  $('exchange-new-product').onchange=()=>{fillSizes('new');summary();};
  $('exchange-mode').onchange=renderMode;
  $('exchange-old-size').onchange=summary;$('exchange-new-size').onchange=summary;
  document.querySelectorAll('input[name="order-kind"]').forEach(x=>x.addEventListener('change',renderOptions));
 }
 if(!$('vip-checkout-panel')){
  const p=document.createElement('div');p.id='vip-checkout-panel';p.className='bg-dark-800 border border-amber-400/30 rounded-xl p-3 space-y-2';
  p.innerHTML='<div class="flex items-center gap-2 text-sm font-black text-amber-300"><span class="text-xl">👑</span><span>زبون VIP</span></div><div class="flex gap-2"><input id="vip-checkout-code" maxlength="24" placeholder="أدخل رمز VIP الخاص بك" class="min-w-0 flex-1 bg-dark-900 border border-dark-600 rounded-lg px-3 py-2 text-sm text-white" dir="ltr"><button type="button" id="vip-lookup-button" class="bg-amber-500 text-dark-950 px-3 rounded-lg text-xs font-black">تفعيل</button></div><p id="vip-lookup-status" class="text-[10px] text-gray-500">أدخل الرمز الذي زودك به المتجر لتعبئة بياناتك تلقائياً.</p>';
  const submit=footer.querySelector('button[onclick="checkoutWhatsApp()"]');if(submit)footer.insertBefore(p,submit);
  $('vip-lookup-button').onclick=lookupVip;
  $('vip-checkout-code').oninput=()=>{if(window.currentVipCode!==$('vip-checkout-code').value.trim().toUpperCase()){window.currentVipCode='';window.currentVipData=null;}};
  $('vip-checkout-code').onblur=()=>{if($('vip-checkout-code').value.trim())lookupVip();};
  $('vip-checkout-code').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();lookupVip();}};
 }
 renderOptions();
}
function openExchangeTab(){
 const win=window.open('about:blank','_blank');if(!win)return showToast('اسمح بفتح النوافذ المنبثقة لإكمال التبديل.','error');
 const data=JSON.stringify(products().map(p=>({id:String(p.id),sku:p.sku||'',title:p.title||'',price:price(p),sizes:Array.isArray(p.sizes)?p.sizes:[]}))).replace(/</g,'\\u003c');
 const optsHtml=products().map(p=>'<option value="'+esc(p.id)+'">'+esc(label(p))+'</option>').join('');
 const html='<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>طلب تبديل — Huwayda Line</title><style>*{box-sizing:border-box}body{margin:0;background:#fff5f8;color:#3b1c32;font-family:Arial,sans-serif;padding:18px}.wrap{max-width:560px;margin:18px auto;background:#fff;border:1px solid #fbcfe8;border-radius:22px;padding:20px;box-shadow:0 12px 35px #7b36531c}h1{font-size:22px;margin:0 0 8px}.sub{color:#815d72;font-size:13px;margin-bottom:20px}label{display:block;font-size:13px;font-weight:bold;margin:14px 0}select,input{display:block;width:100%;margin-top:7px;padding:13px;border:1px solid #e9bfd2;border-radius:12px;background:#fff;color:#3b1c32;font-size:15px}button{width:100%;border:0;border-radius:12px;padding:15px;background:#ec4899;color:white;font-weight:bold;font-size:16px;margin-top:20px}.price{padding:13px;background:#fff0f6;border-radius:12px;margin-top:14px;font-weight:bold}.hidden{display:none}</style><div class="wrap"><h1>طلب تبديل القطعة</h1><p class="sub">اختاري القطعة والمقاس القديم، ثم حددي البديل والمقاس المطلوب.</p><label>القطعة الموجودة عندك<select id="old">'+optsHtml+'</select></label><label>مقاس القطعة القديمة<select id="oldSize"></select></label><label>نوع التبديل<select id="mode"><option value="same">نفس الموديل — مقاس مختلف</option><option value="other">قطعة ثانية</option></select></label><label id="newWrap" class="hidden">القطعة البديلة<select id="new">'+optsHtml+'</select></label><label>المقاس المطلوب للبديلة<select id="newSize"></select></label><label>رقم الطلب السابق (اختياري)<input id="orderNumber" placeholder="HL-000123"></label><div class="price" id="difference">فرق السعر: —</div><button id="save">اعتماد اختيار التبديل</button></div><script>const products='+data+';const $=id=>document.getElementById(id);function sizes(which){const p=products.find(x=>x.id===$(which).value);const el=$(which==="old"?"oldSize":"newSize");el.innerHTML=(p?.sizes||[]).map(x=>"<option>"+String(x).replace(/[&<>]/g,"")+"</option>").join("");}function calc(){const a=products.find(x=>x.id===$("old").value),b=$("mode").value==="same"?a:products.find(x=>x.id===$("new").value);if(!a||!b)return;$("difference").textContent="قيمة القديمة: "+a.price+" ₪ — البديلة: "+b.price+" ₪ — "+(b.price>a.price?"فرق عليك "+(b.price-a.price):b.price<a.price?"رصيد لك "+(a.price-b.price):"بدون فرق سعر");}function refresh(){ $("newWrap").classList.toggle("hidden",$("mode").value!=="other");sizes("new");calc();} $("old").onchange=()=>{sizes("old");if($("mode").value==="same")$("new").value=$("old").value;refresh();};$("new").onchange=()=>{sizes("new");calc();};$("mode").onchange=()=>{if($("mode").value==="same")$("new").value=$("old").value;refresh();};$("oldSize").onchange=calc;$("newSize").onchange=calc;$("old").value=products[0]?.id||"";$("new").value=$("old").value;sizes("old");sizes("new");refresh();$("save").onclick=()=>{if(!$("old").value||!$("oldSize").value||!$("newSize").value)return alert("أكملي اختيار القطعة والمقاسات.");if($("mode").value==="same"&&$("oldSize").value===$("newSize").value)return alert("اختاري مقاساً مختلفاً.");if($("mode").value==="other"&&$("old").value===$("new").value)return alert("اختاري قطعة ثانية مختلفة.");opener.postMessage({type:"huwayda-exchange-selection",oldProductId:$("old").value,oldSize:$("oldSize").value,mode:$("mode").value,newProductId:$("mode").value==="same"?$("old").value:$("new").value,newSize:$("newSize").value,previousOrderNumber:$("orderNumber").value},"*");window.close();};</script></html>';
 win.document.open();win.document.write(html);win.document.close();
 window.addEventListener('message',function receive(event){if(event.source!==win||event.data?.type!=='huwayda-exchange-selection')return;window.removeEventListener('message',receive);const d=event.data;$('exchange-old-product').value=d.oldProductId;$('exchange-mode').value=d.mode;renderMode();fillSizes('old');$('exchange-old-size').value=d.oldSize;$('exchange-new-product').value=d.newProductId;fillSizes('new');$('exchange-new-size').value=d.newSize;if($('exchange-order-number'))$('exchange-order-number').value=d.previousOrderNumber||'';summary();showToast('تم اعتماد اختيارات التبديل. أكمل بيانات الطلب.');});
}
function fillSizes(which){
 const id=which==='old'?'exchange-old-product':'exchange-new-product',el=$(which==='old'?'exchange-old-size':'exchange-new-size');
 const p=products().find(x=>String(x.id)===String($(id)?.value)),prev=el.value;el.innerHTML=sizes(p,prev);if(!el.value&&p?.sizes?.length)el.value=p.sizes[0];
}
function renderMode(){
 const mode=$('exchange-mode')?.value||'same',c=wc();
 if(c.exchangeSameModel===false&&c.exchangeOtherProduct===false){$('exchange-new-product-wrap')?.classList.add('hidden');return;}
 $('exchange-new-product-wrap')?.classList.toggle('hidden',mode!=='other');
 if(mode==='same'&&c.exchangeSameModel===false){$('exchange-mode').value='other';return renderMode();}
 if(mode==='other'&&c.exchangeOtherProduct===false){$('exchange-mode').value='same';return renderMode();}
 fillSizes('new');summary();
}
function renderOptions(){
 const on=enabled(),radio=document.querySelector('input[name="order-kind"][value="تبديل"]');
 if(radio){radio.closest('label').classList.toggle('hidden',!on);if(!on&&radio.checked)document.querySelector('input[name="order-kind"][value="شراء"]').checked=true;}
 const show=on&&document.querySelector('input[name="order-kind"]:checked')?.value==='تبديل';
 $('exchange-checkout-panel')?.classList.add('hidden');
 $('open-exchange-tab')?.classList.toggle('hidden',!show);
 if($('exchange-order-number-wrap'))$('exchange-order-number-wrap').classList.toggle('hidden',wc().exchangeOrderNumber===false);
 const mode=$('exchange-mode');if(mode){mode.querySelector('option[value="same"]').hidden=wc().exchangeSameModel===false;mode.querySelector('option[value="other"]').hidden=wc().exchangeOtherProduct===false;renderMode();}
}
function summary(){
 const old=products().find(p=>String(p.id)===$('exchange-old-product')?.value),mode=$('exchange-mode')?.value||'same',target=mode==='same'?old:products().find(p=>String(p.id)===$('exchange-new-product')?.value);
 if(!old||!target||!$('exchange-old-size')?.value||!$('exchange-new-size')?.value){$('exchange-old-price').textContent='—';$('exchange-new-price').textContent='—';$('exchange-difference').textContent='اختر القطعة القديمة والبديلة والمقاسات لحساب الفرق.';return;}
 const a=price(old),b=price(target),d=Number((b-a).toFixed(2));$('exchange-old-price').textContent=a+' ₪';$('exchange-new-price').textContent=b+' ₪';
 $('exchange-difference').textContent=d>0?'عليك دفع فرق '+d+' ₪':d<0?'إلك رصيد '+Math.abs(d)+' ₪':'ما في فرق بالسعر';
}
function exchangeDetails(){
 const old=products().find(p=>String(p.id)===$('exchange-old-product')?.value),mode=$('exchange-mode')?.value||'same',target=mode==='same'?old:products().find(p=>String(p.id)===$('exchange-new-product')?.value);
 const oldSize=$('exchange-old-size')?.value,newSize=$('exchange-new-size')?.value;
 if(!old||!target||!oldSize||!newSize)throw new Error('حدد القطعة القديمة والبديلة والمقاسين لإتمام التبديل.');
 const oldPrice=price(old),newPrice=price(target),difference=Number((newPrice-oldPrice).toFixed(2));return {oldProductId:String(old.id),oldProductSku:old.sku,oldProductTitle:old.title,oldSize,oldProductPrice:oldPrice,newProductId:String(target.id),newProductSku:target.sku,newProductTitle:target.title,newSize,newProductPrice:newPrice,priceDifference:difference,creditAmount:Math.max(0,-difference),exchangeMode:mode,previousOrderNumber:wc().exchangeOrderNumber?$('exchange-order-number')?.value.trim()||'':''};
}
let vipLookupPromise=null;
function lookupVip(){
 if(vipLookupPromise)return vipLookupPromise;
 const code=$('vip-checkout-code').value.trim().toUpperCase();if(!code)return Promise.resolve(false);
 if(window.currentVipCode===code&&window.currentVipData){applyVipCheckoutData(window.currentVipData);return Promise.resolve(true);}
 if(!supabaseClient){showToast('تعذر الاتصال بقاعدة البيانات.','error');return Promise.resolve(false);}
 $('vip-lookup-button').disabled=true;$('vip-lookup-status').textContent='جاري التحقق من الرمز...';
 vipLookupPromise=(async()=>{
  try{const {data,error}=await supabaseClient.rpc('lookup_vip_customer',{p_code:code});if(error)throw error;const v=Array.isArray(data)?data[0]:data;
   if(!v){window.currentVipCode='';window.currentVipData=null;$('vip-lookup-status').textContent='الرمز غير صحيح أو غير فعال.';showToast('رمز VIP غير صحيح أو غير فعال.','error');return false;}
   window.currentVipCode=code;window.currentVipData=v;applyVipCheckoutData(v);$('vip-lookup-status').textContent='👑 تم التعرف عليك كزبون VIP وتعبئة بياناتك تلقائياً.';showToast('أهلاً بزبون VIP 👑');return true;
  }catch(e){$('vip-lookup-status').textContent='تعذر التحقق من الرمز.';showToast('تعذر التحقق من VIP: '+(e.message||''),'error');return false;}
  finally{$('vip-lookup-button').disabled=false;vipLookupPromise=null;}
 })();
 return vipLookupPromise;
}
function applyVipCheckoutData(v){
 if(!v)return;
 $('cust-name').value=v.customer_name||'';$('cust-phone').value=v.phone||'';$('cust-phone2').value=v.alternate_phone||'';$('cust-city').value=v.address||'';
}
const oldAdmin=window.renderAdminAll;if(oldAdmin)window.renderAdminAll=function(){oldAdmin();ensureAdmin();renderVip();};
const oldWa=window.renderAdminWhatsAppSettings;if(oldWa)window.renderAdminWhatsAppSettings=function(){oldWa();ensureAdmin();renderVip();};
const oldSwitch=window.switchAdminTab;if(oldSwitch)window.switchAdminTab=function(tab){ensureAdmin();oldSwitch(tab);if(tab==='whatsapp'||tab==='vip')renderVip();};
const oldTable=window.renderAdminProductsTable;if(oldTable)window.renderAdminProductsTable=function(){oldTable();const tbody=$('admin-products-table');if(!tbody)return;tbody.querySelectorAll('tr').forEach((row,i)=>{const p=products()[i];if(!p)return;const first=row.querySelector('td:first-child');if(first){first.classList.add('cursor-pointer');first.title='عرض صفحة المنتج';first.onclick=()=>openProductModal(p.id);}const actions=row.querySelector('td:last-child > div');if(actions){const b=document.createElement('button');b.type='button';b.textContent='عرض';b.className='bg-dark-700 hover:bg-sky-700 text-white px-3 py-1.5 rounded-lg text-xs font-bold';b.onclick=()=>openProductModal(p.id);actions.insertBefore(b,actions.firstChild);}});};
const oldCart=window.renderCart;if(oldCart)window.renderCart=function(){oldCart();ensureCheckout();};
const oldSaveWa=window.saveWhatsAppSettings;if(oldSaveWa)window.saveWhatsAppSettings=function(e){oldSaveWa(e);syncExchangeSettings();saveState();renderOptions();};
const oldCheckout=window.checkoutWhatsApp;if(oldCheckout)window.checkoutWhatsApp=async function(){
 const originalCart=cart,kind=document.querySelector('input[name="order-kind"]:checked')?.value||'شراء';let meta={};
 const typedVipCode=$('vip-checkout-code')?.value.trim().toUpperCase();
 if(typedVipCode&&typedVipCode!==window.currentVipCode){const valid=await lookupVip();if(!valid)return;}
 if(window.currentVipData)applyVipCheckoutData(window.currentVipData);
 if(window.currentVipCode)meta={isVip:true,vipCode:window.currentVipCode};
 if(kind==='تبديل'){
  if(!enabled())return showToast('خيار التبديل غير متاح حالياً.','error');
  let d;try{d=exchangeDetails();}catch(e){return showToast(e.message,'error');}
  const target=products().find(p=>String(p.id)===d.newProductId);if(!target)return showToast('المنتج البديل غير موجود.','error');
  meta={...meta,exchangeDetails:d};
  cart=[{productId:target.id,sku:target.sku,title:target.title,category:target.category,price:price(target),image:target.image,size:d.newSize,qty:1,dealApplied:false}];
 }
 window.checkoutOrderMeta=Object.keys(meta).length?meta:null;
 try{await oldCheckout();if(cart.length!==0){cart=originalCart;saveCart();}else{window.currentVipCode='';window.currentVipData=null;if($('vip-checkout-code'))$('vip-checkout-code').value='';if($('vip-lookup-status'))$('vip-lookup-status').textContent='أدخل الرمز الذي زودك به المتجر لتعبئة بياناتك تلقائياً.';}}finally{window.checkoutOrderMeta=null;}
};
const oldInit=window.initializeStorefront;if(oldInit)window.initializeStorefront=async function(){await oldInit();ensureAdmin();ensureCheckout();renderVip();};
function initializeAdminFeatures(){
 try{ensureVipAdmin();}catch(error){console.error('[VIP admin] Tab initialization failed:',error);}
 try{ensureAdmin();}catch(error){console.error('[Admin features] Optional admin setup failed:',error);}
 try{ensureCheckout();}catch(error){console.error('[Checkout features] Initialization failed:',error);}
}
if(document.readyState!=='loading')initializeAdminFeatures();
else document.addEventListener('DOMContentLoaded',initializeAdminFeatures);
})();