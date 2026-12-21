(function(){
'use strict';
var host=document.getElementById('stilo-importer-host');if(!host)return;
host.innerHTML='<section class="bg-dark-800 border border-fire-orange/40 rounded-2xl p-5 space-y-4">'+
'<div><h3 class="text-lg font-black">إدارة منتجات Stilo من Excel</h3><p class="text-xs text-gray-400 mt-1">استيراد المنتجات أو تحديث الصور الفرعية أو حذف الأصناف من نفس الملف.</p></div>'+
'<div class="flex flex-wrap items-center gap-2"><button id="stilo-api-sync-btn" type="button" class="bg-emerald-700 text-white px-4 py-2 rounded-lg text-xs font-bold">مزامنة مباشرة من Stilo API</button><span id="stilo-api-sync-status" class="text-xs text-gray-400">مزامنة المنتجات من حساب Stilo</span></div>'+
'<div class="flex flex-wrap gap-2"><button type="button" data-mode="import" class="stilo-mode bg-fire-gradient text-white px-4 py-2 rounded-lg text-xs font-bold">استيراد منتجات</button><button type="button" data-mode="update" class="stilo-mode bg-dark-900 border border-dark-600 text-gray-300 px-4 py-2 rounded-lg text-xs font-bold">تحديث الصور الفرعية</button><button type="button" data-mode="delete" class="stilo-mode bg-dark-900 border border-dark-600 text-gray-300 px-4 py-2 rounded-lg text-xs font-bold">حذف أصناف من الملف</button></div>'+
'<label class="block text-xs text-gray-300">اسحب ملف Excel إلى هنا أو اضغط لاختياره<input id="stilo-xlsx-file" type="file" accept=".xlsx,.xls" class="mt-2 w-full bg-dark-900 border border-dark-600 rounded-xl p-3 text-xs text-white"></label>'+
'<div id="stilo-import-summary" class="hidden grid grid-cols-2 sm:grid-cols-4 gap-2 text-center"></div>'+
'<div id="stilo-import-preview" class="hidden border border-dark-600 rounded-xl overflow-hidden"><div class="p-3 bg-dark-900 border-b border-dark-600"><span id="stilo-import-file-label" class="text-xs text-gray-300"></span><span id="stilo-import-preview-note" class="text-xs text-gray-400 mr-3"></span></div><div class="max-h-[430px] overflow-auto"><table class="w-full text-right text-xs min-w-[650px]"><thead class="sticky top-0 bg-dark-950 text-gray-400"><tr><th class="p-2">اختيار</th><th class="p-2">الصورة</th><th class="p-2">المنتج</th><th class="p-2">Stilo ID</th><th class="p-2">الحالة</th></tr></thead><tbody id="stilo-import-rows" class="divide-y divide-dark-600/60"></tbody></table></div></div>'+
'<div id="stilo-import-progress-wrap" class="hidden space-y-2"><div class="flex justify-between text-xs"><span id="stilo-import-progress-label">جاري التنفيذ...</span><span id="stilo-import-progress-count" dir="ltr">0/0</span></div><div class="h-2 rounded-full bg-dark-900 overflow-hidden"><div id="stilo-import-progress-bar" class="h-full bg-fire-gradient" style="width:0%"></div></div><p id="stilo-import-errors" class="text-xs text-red-300 whitespace-pre-wrap"></p></div>'+
'<div class="flex flex-wrap items-center gap-3"><button id="stilo-import-confirm" type="button" disabled class="bg-fire-gradient disabled:opacity-40 text-white px-5 py-2.5 rounded-xl text-xs font-extrabold">تنفيذ</button><button id="stilo-import-reset" type="button" class="hidden bg-dark-700 border border-dark-600 text-gray-300 px-4 py-2.5 rounded-xl text-xs font-bold">مسح المعاينة</button><span id="stilo-import-status" class="text-xs text-gray-400">اختر طريقة العمل وملف Excel.</span></div><p class="text-[10px] text-gray-500">الحذف يزيل الأصناف المطابقة لمعرّفات الملف فقط. ملفات الصور تبقى في التخزين لتجنب حذف صورة مشتركة.</p></section>';
var state={mode:'import',rows:[],busy:false},$=function(id){return document.getElementById(id);};
$('stilo-api-sync-btn').addEventListener('click',async function(){var b=this,s=$('stilo-api-sync-status');if(!supabaseClient)return showToast('تعذر الاتصال بقاعدة البيانات.','error');var session=await supabaseClient.auth.getSession();if(session.error||!session.data.session)return showToast('سجّل دخول الإدارة أولاً.','warning');if(!confirm('سيتم جلب منتجات Stilo وتحديث المستورد منها سابقاً مع الحفاظ على المنتجات اليدوية. هل تريد المتابعة؟'))return;b.disabled=true;s.textContent='جاري المزامنة...';try{var r=await supabaseClient.functions.invoke('stilo-api-sync',{body:{max_pages:20}});if(r.error)throw new Error(r.error.message);if(!r.data||!r.data.ok)throw new Error((r.data&&r.data.error)||'فشلت المزامنة');s.textContent='اكتملت: '+r.data.added+' جديد، '+r.data.updated+' تحديث، '+r.data.skipped+' تخطي.';showToast(s.textContent);if(typeof loadStorefrontState==='function')await loadStorefrontState();if(typeof renderAll==='function')renderAll();if(typeof renderAdminProductsTable==='function')renderAdminProductsTable();}catch(e){s.textContent=e.message||'تعذرت المزامنة';showToast(s.textContent,'error');}finally{b.disabled=false;}});
function esc(v){return String(v==null?'':v).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function num(v){if(typeof v==='number')return v;return Number(String(v||'').replace(/[٠-٩]/g,function(d){return String('٠١٢٣٤٥٦٧٨٩'.indexOf(d));}).replace(/[٬،]/g,'').replace(/[^\d.-]/g,''));}
function getProducts(){return Array.isArray(appState.products)?appState.products:[];}
function findProduct(id){return getProducts().find(function(p){return p.importSource==='stilo'&&String(p.importSourceId||'')===String(id);});}
function chosen(){return state.rows.filter(function(r){return r.include&&!r.locked;});}
function summary(){
 var n=chosen().length,matched=state.rows.filter(function(r){return r.matched;}).length,extra=state.rows.reduce(function(a,r){return a+(r.extraCount||0);},0);
 var vals=state.mode==='import'?[['صفوف الملف',state.rows.length],['جاهز للإضافة',n],['موجود مسبقاً',state.rows.filter(function(r){return r.duplicate;}).length],['غير صالح',state.rows.filter(function(r){return r.problem;}).length]]:
 state.mode==='update'?[['مطابق في المتجر',matched],['سيتم تحديثه',n],['صور جديدة',extra],['غير موجود',state.rows.length-matched]]:
 [['صفوف الملف',state.rows.length],['أصناف مطابقة',n],['غير موجود',state.rows.length-matched],['الحذف المحدد',n]];
 $('stilo-import-summary').classList.remove('hidden');$('stilo-import-summary').innerHTML=vals.map(function(x){return '<div class="bg-dark-900 rounded-xl p-3"><strong class="block text-lg text-white">'+x[1]+'</strong><span class="text-[10px] text-gray-400">'+x[0]+'</span></div>';}).join('');
 $('stilo-import-confirm').disabled=state.busy||!n;
 $('stilo-import-confirm').textContent=state.busy?'جاري التنفيذ...':(state.mode==='import'?'أضف '+n+' منتج وارفع صوره':state.mode==='update'?'حدّث صور '+n+' منتج':'احذف '+n+' صنف');
}
function render(){
 $('stilo-import-rows').innerHTML=state.rows.map(function(r,i){var status=state.mode==='import'?(r.problem|| (r.duplicate?'موجود مسبقاً':'جاهز للإضافة')):state.mode==='update'?(r.matched?(r.extraCount+' صورة جديدة'):'غير موجود في هويدا لاين'):(r.matched?'سيتم حذفه':'غير موجود في هويدا لاين');
 return '<tr class="'+(r.locked?'opacity-60':'')+'"><td class="p-2"><input type="checkbox" data-row="'+i+'" '+(r.include&&!r.locked?'checked':'')+' '+(r.locked?'disabled':'')+'></td><td class="p-2"><img src="'+esc(r.imageUrl)+'" loading="lazy" class="w-12 h-12 rounded-lg object-cover bg-dark-900"></td><td class="p-2 font-bold">'+esc(r.title)+'</td><td class="p-2" dir="ltr">#'+esc(r.id)+'</td><td class="p-2">'+esc(status)+'</td></tr>';}).join('');
 $('stilo-import-rows').querySelectorAll('[data-row]').forEach(function(b){b.addEventListener('change',function(){state.rows[Number(b.dataset.row)].include=b.checked;summary();});});summary();
}
function reset(){state.rows=[];$('stilo-import-preview').classList.add('hidden');$('stilo-import-summary').classList.add('hidden');$('stilo-import-progress-wrap').classList.add('hidden');$('stilo-import-reset').classList.add('hidden');$('stilo-import-confirm').disabled=true;$('stilo-xlsx-file').value='';}
document.querySelectorAll('.stilo-mode').forEach(function(b){b.addEventListener('click',function(){if(state.busy)return;state.mode=b.dataset.mode;document.querySelectorAll('.stilo-mode').forEach(function(x){x.className='stilo-mode bg-dark-900 border border-dark-600 text-gray-300 px-4 py-2 rounded-lg text-xs font-bold';});b.className='stilo-mode bg-fire-gradient text-white px-4 py-2 rounded-lg text-xs font-bold';reset();$('stilo-import-status').textContent='اختر ملف Excel.';});});
$('stilo-xlsx-file').addEventListener('change',async function(){
 var file=this.files&&this.files[0];if(!file)return;if(!window.XLSX)return showToast('تعذر تحميل قارئ Excel.','error');
 $('stilo-import-status').textContent='جاري قراءة الملف...';
 try{
  var wb=XLSX.read(await file.arrayBuffer(),{type:'array'}),sh=wb.Sheets.Products||wb.Sheets[wb.SheetNames[0]],raw=XLSX.utils.sheet_to_json(sh,{defval:''}),map={};
  if(wb.Sheets['Product Images'])XLSX.utils.sheet_to_json(wb.Sheets['Product Images'],{defval:''}).forEach(function(x){var id=String(x['معرّف Stilo']||'').trim(),u=String(x['رابط الصورة']||'').trim();if(id&&u){map[id]=map[id]||[];if(map[id].indexOf(u)<0)map[id].push(u);}});
  state.rows=raw.map(function(x){
   var id=String(x['معرّف Stilo']||'').trim(),title=String(x['اسم المنتج']||''),section=String(x['القسم']||''),img=String(x['رابط الصورة الرئيسية']||x['رابط الصورة']||'').trim(),urls=map[id]||[];
   if(!urls.length){urls=img?[img]:[];String(x['روابط صور المعرض (افصل بينها |)']||'').split('|').forEach(function(u){u=u.trim();if(u&&urls.indexOf(u)<0)urls.push(u);});}if(img&&urls.indexOf(img)<0)urls.unshift(img);
   var p=findProduct(id),known=p?(Array.isArray(p.importSourceImageUrls)?p.importSourceImageUrls.slice():[img]):[],extras=p?urls.filter(function(u){return known.indexOf(u)<0;}):[];
   var problem='';if(!/^\d{1,12}$/.test(id))problem='معرّف غير صالح';
   var info=section==='نساء'?{a:'WO',as:['WO'],c:'WO'}:section==='رجال'?{a:'ME',as:['ME'],c:'ME'}:section==='أطفال'?{a:'CH',as:['CH'],c:'CH'}:section.indexOf('مشترك')>=0?{a:'WO',as:['WO','ME'],c:'MX'}:null;
   var price=num(x['السعر (₪)']),sz=String(x['المقاسات المتاحة']||'').split(/[،,]/).map(function(v){return v.trim();}).filter(Boolean),finished=String(x['حالة المخزون']||'').indexOf('نفذت')>=0;
   if(state.mode==='import'){if(!title)problem='اسم المنتج فارغ';else if(!info)problem='قسم غير معروف';else if(!Number.isFinite(price)||price<=0)problem='سعر غير صالح';else if(!/^https:\/\/stilo\.ps\/rails\/active_storage\/representations\/redirect\//i.test(img))problem='رابط الصورة غير صالح';else if(!finished&&!sz.length)problem='لا توجد مقاسات';}
   var dup=getProducts().some(function(z){return z.importSource==='stilo'&&String(z.importSourceId||'')===id;});
   var r={id:id,title:title,section:section,imageUrl:img,urls:urls,product:p,matched:!!p,duplicate:dup,problem:problem,extraUrls:extras,extraCount:extras.length,price:price,oldPrice:num(x['السعر السابق (₪)']),sizes:sz,finished:finished,info:info};
   r.locked=state.mode==='import'?(!!problem||dup):(!p||(state.mode==='update'&&extras.length===0));r.include=!r.locked;return r;
  });
  $('stilo-import-file-label').textContent=file.name;$('stilo-import-preview-note').textContent=state.mode==='delete'?'الحذف حسب Stilo ID فقط':state.mode==='update'?'إضافة الصور الجديدة فقط':'الأصناف الجديدة فقط';$('stilo-import-preview').classList.remove('hidden');$('stilo-import-reset').classList.remove('hidden');$('stilo-import-status').textContent='راجع النتائج قبل التنفيذ.';render();
 }catch(e){reset();$('stilo-import-status').textContent=e.message||'تعذرت قراءة الملف.';showToast($('stilo-import-status').textContent,'error');}
});
var dropZone=$('stilo-xlsx-file').parentElement;
['dragenter','dragover'].forEach(function(type){dropZone.addEventListener(type,function(e){e.preventDefault();dropZone.classList.add('border-fire-orange');});});
['dragleave','drop'].forEach(function(type){dropZone.addEventListener(type,function(e){e.preventDefault();dropZone.classList.remove('border-fire-orange');});});
dropZone.addEventListener('drop',function(e){var files=e.dataTransfer&&e.dataTransfer.files;if(!files||!files.length)return;try{var transfer=new DataTransfer();transfer.items.add(files[0]);$('stilo-xlsx-file').files=transfer.files;$('stilo-xlsx-file').dispatchEvent(new Event('change',{bubbles:true}));}catch(err){$('stilo-import-status').textContent='تعذر قراءة الملف المسحوب؛ اختَره بالضغط على خانة الملف.';}});
$('stilo-import-reset').addEventListener('click',reset);
$('stilo-import-confirm').addEventListener('click',async function(){
 if(state.busy)return;var rows=chosen();if(!rows.length)return;
 if(!supabaseClient)return showToast('تعذر الاتصال بقاعدة البيانات.','error');
 var ses=await supabaseClient.auth.getSession();if(ses.error||!ses.data.session)return showToast('سجّل دخول الإدارة أولاً.','warning');
 if(state.mode==='delete'){
  var ids=rows.map(function(r){return r.id;});if(!confirm('سيتم حذف '+ids.length+' صنفاً مطابقاً لمعرّفات Stilo من هويدا لاين فقط. هل توافق؟'))return;
  state.busy=true;summary();var before=JSON.parse(JSON.stringify(appState));
  appState.products=getProducts().filter(function(p){return !(p.importSource==='stilo'&&ids.indexOf(String(p.importSourceId||''))>=0);});
  try{var saved=await supabaseClient.from('storefront_state').upsert({id:'main',state:appState,updated_at:new Date().toISOString()});if(saved.error)throw saved.error;localStorage.setItem('huwayda_line_state',JSON.stringify(appState));renderAll();if(typeof renderAdminProductsTable==='function')renderAdminProductsTable();$('stilo-import-status').textContent='تم حذف '+ids.length+' صنف.';showToast('تم حذف '+ids.length+' صنف.');state.rows.forEach(function(r){r.include=false;});}
  catch(e){appState=before;$('stilo-import-status').textContent='فشل الحذف: '+e.message;showToast(e.message,'error');}
  finally{state.busy=false;summary();}return;
 }
 var tasks=[];rows.forEach(function(r){var list=state.mode==='import'?r.urls:r.extraUrls;list.forEach(function(u){tasks.push({r:r,url:u,index:r.urls.indexOf(u)});});});
 if(!confirm(state.mode==='import'?'سيتم رفع '+tasks.length+' صورة وإضافة '+rows.length+' منتج. هل توافق؟':'سيتم رفع '+tasks.length+' صورة جديدة وإضافتها إلى '+rows.length+' منتج موجود دون تغيير الأسعار أو المقاسات. هل توافق؟'))return;
 state.busy=true;$('stilo-xlsx-file').disabled=true;summary();$('stilo-import-errors').textContent='';
 var q=tasks.slice(),done=0,failed=[],uploaded={};
 function progress(){$('stilo-import-progress-wrap').classList.remove('hidden');$('stilo-import-progress-label').textContent='رفع الصور إلى تخزين هويدا لاين...';$('stilo-import-progress-count').textContent=done+'/'+tasks.length;$('stilo-import-progress-bar').style.width=(tasks.length?Math.round(done/tasks.length*100):100)+'%';}
 async function worker(){while(q.length){var t=q.shift();try{var res=await supabaseClient.functions.invoke('stilo-image-import',{body:{stiloId:t.r.id,sourceUrl:t.url,imageIndex:t.index}});if(res.error||!res.data||!res.data.publicUrl)throw new Error(res.error?res.error.message:(res.data&&res.data.error)||'فشل رفع الصورة');uploaded[t.r.id+'|'+t.index]=res.data.publicUrl;}catch(e){failed.push('Stilo #'+t.r.id+' صورة '+(t.index+1)+': '+(e.message||e));}done++;progress();}}
 var before=JSON.parse(JSON.stringify(appState));
 try{
  await Promise.all([worker(),worker(),worker(),worker()]);
  if(failed.length){$('stilo-import-errors').textContent=failed.slice(0,50).join('\n');$('stilo-import-status').textContent='فشل رفع '+failed.length+' صورة. لم يتم حفظ أي تحديث. أعد المحاولة.';return;}
  if(state.mode==='import'){
   var added=rows.map(function(r){var gal=r.urls.slice(1).map(function(u){return uploaded[r.id+'|'+r.urls.indexOf(u)];}).filter(Boolean);return {id:'stilo_'+r.id,sku:'SH-'+r.info.c+'-ST'+r.id,audience:r.info.a,audiences:r.info.as,importSource:'stilo',importSourceId:r.id,importSourceImageUrls:r.urls.slice(),title:r.title,category:'أحذية',price:r.price,oldPrice:r.oldPrice>r.price?r.oldPrice:null,sizes:r.sizes,stockQuantity:r.finished?0:null,finished:r.finished,badge:r.oldPrice>r.price?'خصم':'',image:uploaded[r.id+'|0'],images:gal,image2:gal[0]||'',description:'',theme:'both'};});
   appState.products=added.concat(getProducts());
  }else{
   rows.forEach(function(r){var p=findProduct(r.id);if(!p)return;var gallery=Array.isArray(p.images)?p.images.slice():[];r.extraUrls.forEach(function(u){var ix=r.urls.indexOf(u),local=uploaded[r.id+'|'+ix];if(local&&gallery.indexOf(local)<0)gallery.push(local);});p.images=gallery;p.importSourceImageUrls=Array.from(new Set((p.importSourceImageUrls||[r.imageUrl]).concat(r.extraUrls)));if(!p.image2&&gallery.length)p.image2=gallery[0];});
  }
  var saved=await supabaseClient.from('storefront_state').upsert({id:'main',state:appState,updated_at:new Date().toISOString()});if(saved.error)throw saved.error;
  localStorage.setItem('huwayda_line_state',JSON.stringify(appState));renderAll();if(typeof renderAdminProductsTable==='function')renderAdminProductsTable();
  $('stilo-import-status').textContent=state.mode==='import'?'تمت إضافة '+rows.length+' منتج.':'تم تحديث صور '+rows.length+' منتج.';showToast($('stilo-import-status').textContent);$('stilo-import-progress-label').textContent='اكتمل بنجاح.';state.rows.forEach(function(r){r.include=false;});
 }catch(e){appState=before;$('stilo-import-status').textContent='فشل حفظ التغييرات: '+(e.message||e);$('stilo-import-errors').textContent=$('stilo-import-status').textContent;showToast($('stilo-import-status').textContent,'error');}
 finally{state.busy=false;$('stilo-xlsx-file').disabled=false;summary();}
});
})();