(function(){
'use strict';
var host=document.getElementById('multi-supplier-importer-host');if(!host)return;
host.innerHTML='<section class="bg-dark-800 border border-fire-orange/40 rounded-2xl p-5 space-y-4">'+
'<div><h3 class="text-lg font-black">استيراد من محلات ومورّدين متعددين</h3><p class="text-xs text-gray-400 mt-1">كل محل له معرّف مستقل؛ لا تختلط منتجاته مع منتجات Stilo أو غيره.</p></div>'+
'<div class="flex flex-wrap gap-2 items-center"><label class="text-xs text-gray-300">المحل / المصدر <select id="multi-source" class="mr-2 bg-dark-900 border border-dark-600 rounded-lg px-3 py-2 text-white"><option value="nancy">Nancy Shoes</option></select></label>'+
'<div class="flex flex-wrap gap-2"><button type="button" data-mode="import" class="multi-mode bg-fire-gradient text-white px-4 py-2 rounded-lg text-xs font-bold">إضافة منتجات</button><button type="button" data-mode="update" class="multi-mode bg-dark-900 border border-dark-600 text-gray-300 px-4 py-2 rounded-lg text-xs font-bold">تحديث الصور</button><button type="button" data-mode="delete" class="multi-mode bg-dark-900 border border-dark-600 text-gray-300 px-4 py-2 rounded-lg text-xs font-bold">حذف منتجات الملف</button></div></div>'+
'<label class="block text-xs text-gray-300">اختر ملف Excel<input id="multi-xlsx-file" type="file" accept=".xlsx,.xls" class="mt-2 w-full bg-dark-900 border border-dark-600 rounded-xl p-3 text-xs text-white"></label>'+
'<div id="multi-summary" class="hidden grid grid-cols-2 sm:grid-cols-4 gap-2 text-center"></div>'+
'<div id="multi-preview" class="hidden border border-dark-600 rounded-xl overflow-hidden"><div class="p-3 bg-dark-900 border-b border-dark-600"><span id="multi-file-label" class="text-xs text-gray-300"></span><span id="multi-note" class="text-xs text-gray-400 mr-3"></span></div><div class="max-h-[430px] overflow-auto"><table class="w-full text-right text-xs min-w-[650px]"><thead class="sticky top-0 bg-dark-950 text-gray-400"><tr><th class="p-2">اختيار</th><th class="p-2">الصورة</th><th class="p-2">المنتج</th><th class="p-2">معرّف المحل</th><th class="p-2">المقاسات/الألوان</th><th class="p-2">الحالة</th></tr></thead><tbody id="multi-rows" class="divide-y divide-dark-600/60"></tbody></table></div></div>'+
'<div id="multi-progress-wrap" class="hidden space-y-2"><div class="flex justify-between text-xs"><span id="multi-progress-label">جاري التنفيذ...</span><span id="multi-progress-count" dir="ltr">0/0</span></div><div class="h-2 rounded-full bg-dark-900 overflow-hidden"><div id="multi-progress-bar" class="h-full bg-fire-gradient" style="width:0%"></div></div><p id="multi-errors" class="text-xs text-red-300 whitespace-pre-wrap"></p></div>'+
'<div class="flex flex-wrap items-center gap-3"><button id="multi-confirm" type="button" disabled class="bg-fire-gradient disabled:opacity-40 text-white px-5 py-2.5 rounded-xl text-xs font-extrabold">تنفيذ</button><button id="multi-reset" type="button" class="hidden bg-dark-700 border border-dark-600 text-gray-300 px-4 py-2.5 rounded-xl text-xs font-bold">مسح المعاينة</button><span id="multi-status" class="text-xs text-gray-400">اختر المحل وطريقة العمل وملف Excel.</span></div><p class="text-[10px] text-gray-500">الحذف يطال المنتجات التابعة للمحل المحدد فقط. لا تُحذف ملفات الصور من التخزين.</p></section>';
var $=function(id){return document.getElementById(id);};
var state={mode:'import',rows:[],busy:false,source:'nancy'};
function esc(v){return String(v==null?'':v).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function num(v){if(typeof v==='number')return v;var n=Number(String(v||'').replace(/[٠-٩]/g,function(d){return String('٠١٢٣٤٥٦٧٨٩'.indexOf(d));}).replace(/[٬،]/g,'').replace(/[^\d.-]/g,''));return Number.isFinite(n)?n:0;}
function products(){return Array.isArray(appState.products)?appState.products:[];}
function findProduct(id){return products().find(function(p){return p.importSource==='nancy_shoes'&&String(p.importSourceId||'')===String(id);});}
function unique(a){return Array.from(new Set(a.filter(Boolean).map(function(x){return String(x).trim();}).filter(Boolean)));}
function chosen(){return state.rows.filter(function(r){return r.include&&!r.locked;});}
function summary(){
 var n=chosen().length,matched=state.rows.filter(function(r){return r.matched;}).length;
 var vals=state.mode==='import'?[['صفوف الملف',state.rows.length],['جاهز للإضافة',n],['موجود مسبقاً',state.rows.filter(function(r){return r.duplicate;}).length],['غير صالح',state.rows.filter(function(r){return r.problem;}).length]]:
 state.mode==='update'?[['مطابق في المتجر',matched],['سيتم تحديثه',n],['صور جديدة',state.rows.reduce(function(a,r){return a+r.extraCount;},0)],['غير موجود',state.rows.length-matched]]:
 [['صفوف الملف',state.rows.length],['أصناف مطابقة',n],['غير موجود',state.rows.length-matched],['الحذف المحدد',n]];
 $('multi-summary').classList.remove('hidden');$('multi-summary').innerHTML=vals.map(function(x){return '<div class="bg-dark-900 rounded-xl p-3"><strong class="block text-lg text-white">'+x[1]+'</strong><span class="text-[10px] text-gray-400">'+x[0]+'</span></div>';}).join('');
 $('multi-confirm').disabled=state.busy||!n;
 $('multi-confirm').textContent=state.busy?'جاري التنفيذ...':(state.mode==='import'?'أضف '+n+' منتج وارفع صوره':state.mode==='update'?'حدّث صور '+n+' منتج':'احذف '+n+' منتج');
}
function render(){
 $('multi-rows').innerHTML=state.rows.map(function(r,i){
 var status=state.mode==='import'?(r.problem||(r.duplicate?'موجود مسبقاً':'جاهز للإضافة')):state.mode==='update'?(r.matched?(r.extraCount+' صورة جديدة'):'غير موجود في هويدا لاين'):(r.matched?'سيتم حذفه':'غير موجود في هويدا لاين');
 return '<tr class="'+(r.locked?'opacity-60':'')+'"><td class="p-2"><input type="checkbox" data-row="'+i+'" '+(r.include&&!r.locked?'checked':'')+' '+(r.locked?'disabled':'')+'></td><td class="p-2"><img src="'+esc(r.imageUrl)+'" loading="lazy" class="w-12 h-12 rounded-lg object-cover bg-dark-900"></td><td class="p-2 font-bold">'+esc(r.title)+'</td><td class="p-2" dir="ltr">#'+esc(r.id)+'</td><td class="p-2">'+esc(r.sizes.join(', '))+' / '+esc(r.colors.join(', '))+'</td><td class="p-2">'+esc(status)+'</td></tr>';
 }).join('');
 $('multi-rows').querySelectorAll('[data-row]').forEach(function(b){b.addEventListener('change',function(){state.rows[Number(b.dataset.row)].include=b.checked;summary();});});summary();
}
function reset(){state.rows=[];$('multi-preview').classList.add('hidden');$('multi-summary').classList.add('hidden');$('multi-progress-wrap').classList.add('hidden');$('multi-reset').classList.add('hidden');$('multi-confirm').disabled=true;$('multi-xlsx-file').value='';}
document.querySelectorAll('.multi-mode').forEach(function(b){b.addEventListener('click',function(){if(state.busy)return;state.mode=b.dataset.mode;document.querySelectorAll('.multi-mode').forEach(function(x){x.className='multi-mode bg-dark-900 border border-dark-600 text-gray-300 px-4 py-2 rounded-lg text-xs font-bold';});b.className='multi-mode bg-fire-gradient text-white px-4 py-2 rounded-lg text-xs font-bold';reset();$('multi-status').textContent='اختر ملف Excel.';});});
$('multi-source').addEventListener('change',function(){state.source=this.value;reset();});
$('multi-xlsx-file').addEventListener('change',async function(){
 var file=this.files&&this.files[0];if(!file)return;if(!window.XLSX)return showToast('تعذر تحميل قارئ Excel.','error');
 $('multi-status').textContent='جاري قراءة الملف...';
 try{
  var wb=XLSX.read(await file.arrayBuffer(),{type:'array'});
  if(!wb.Sheets.Products)throw new Error('الملف لازم يحتوي صفحة Products.');
  var raw=XLSX.utils.sheet_to_json(wb.Sheets.Products,{defval:''}),variants=wb.Sheets.Variants?XLSX.utils.sheet_to_json(wb.Sheets.Variants,{defval:''}):[],imageRows=wb.Sheets['Product Images']?XLSX.utils.sheet_to_json(wb.Sheets['Product Images'],{defval:''}):[];
  var variantMap={},imageMap={};
  variants.forEach(function(v){var id=String(v['معرّف المنتج']||'').trim();if(!id)return;var x=variantMap[id]||(variantMap[id]={sizes:[],colors:[],options:[],available:0});var size=String(v['القيمة 1']||'').trim(),color=String(v['القيمة 2']||'').trim();if(!size||!/^\d{1,2}(?:\.\d)?$/.test(size)){size=String(v['القيمة 2']||'').trim();color=String(v['القيمة 1']||'').trim();}if(size)x.sizes.push(size);if(color)x.colors.push(color);x.options.push({id:String(v['معرّف الخيار']||''),title:String(v['الخيار']||''),size:size,color:color,price:num(v['السعر (NIS)']),available:String(v['متوفر؟']||'').trim()==='نعم',stock:v['المخزون']});if(String(v['متوفر؟']||'').trim()==='نعم')x.available++;});
  imageRows.forEach(function(im){var id=String(im['معرّف المنتج']||'').trim(),u=String(im['رابط الصورة']||'').trim();if(id&&u){imageMap[id]=imageMap[id]||[];if(imageMap[id].indexOf(u)<0)imageMap[id].push(u);}});
  state.rows=raw.map(function(x){
   var id=String(x['معرّف المنتج']||'').trim(),title=String(x['اسم المنتج']||'').trim(),img=String(x['رابط الصورة الرئيسية']||'').trim(),vm=variantMap[id]||{sizes:[],colors:[],options:[],available:0};
   var urls=imageMap[id]&&imageMap[id].length?imageMap[id].slice():String(x['روابط صور المعرض (افصل بينها |)']||'').split('|').map(function(u){return u.trim();}).filter(Boolean);
   if(img){urls=urls.filter(function(u){return u!==img;});urls.unshift(img);}urls=unique(urls);
   var p=findProduct(id),known=p?(p.importSourceImageUrls||[]):[],extras=p?urls.filter(function(u){return known.indexOf(u)<0;}):[];
   var sizes=unique(String(x['المقاسات المتاحة']||'').split(/[،,]/).concat(vm.sizes).map(function(v){return String(v).trim();}));
   var colors=unique(String(x['الألوان']||'').split(/[،,]/).concat(vm.colors).map(function(v){return String(v).trim();}));
   var price=num(x['أقل سعر (NIS)']),oldPrice=num(x['السعر السابق الأعلى (NIS)']);
   var problem='';if(!/^\d{1,20}$/.test(id))problem='معرّف منتج غير صالح';else if(!title)problem='اسم المنتج فارغ';else if(!/^https:\/\/cdn\.shopify\.com\//i.test(img))problem='رابط الصورة الرئيسية غير صالح';
   if(state.mode==='import'&&(!price||price<=0))problem='السعر غير صالح';
   var duplicate=products().some(function(z){return z.importSource==='nancy_shoes'&&String(z.importSourceId||'')===id;});
   var row={id:id,title:title,imageUrl:img,urls:urls,product:p,matched:!!p,duplicate:duplicate,problem:problem,extraUrls:extras,extraCount:extras.length,price:price,oldPrice:oldPrice,sizes:sizes,colors:colors,options:vm.options,available:vm.available,productUrl:String(x['رابط المنتج']||'')};
   row.locked=state.mode==='import'?(!!problem||duplicate):(!p||(state.mode==='update'&&extras.length===0));row.include=!row.locked;return row;
  });
  $('multi-file-label').textContent=file.name;$('multi-note').textContent=state.mode==='delete'?'الحذف حسب معرّف Nancy فقط':state.mode==='update'?'إضافة الصور الجديدة فقط':'منتجات Nancy Shoes الجديدة';$('multi-preview').classList.remove('hidden');$('multi-reset').classList.remove('hidden');$('multi-status').textContent='راجع النتائج قبل التنفيذ.';render();
 }catch(e){reset();$('multi-status').textContent=e.message||'تعذرت قراءة الملف.';showToast($('multi-status').textContent,'error');}
});
$('multi-reset').addEventListener('click',reset);
$('multi-confirm').addEventListener('click',async function(){
 if(state.busy)return;var rows=chosen();if(!rows.length)return;if(!supabaseClient)return showToast('تعذر الاتصال بقاعدة البيانات.','error');
 var ses=await supabaseClient.auth.getSession();if(ses.error||!ses.data.session)return showToast('سجّل دخول الإدارة أولاً.','warning');
 if(state.mode==='delete'){
  var ids=rows.map(function(r){return r.id;});if(!confirm('سيتم حذف '+ids.length+' منتجاً تابعاً لـ Nancy Shoes فقط. هل توافق؟'))return;
  state.busy=true;summary();var before=JSON.parse(JSON.stringify(appState));
  appState.products=products().filter(function(p){return !(p.importSource==='nancy_shoes'&&ids.indexOf(String(p.importSourceId||''))>=0);});
  try{var saved=await supabaseClient.from('storefront_state').upsert({id:'main',state:appState,updated_at:new Date().toISOString()});if(saved.error)throw saved.error;localStorage.setItem('huwayda_line_state',JSON.stringify(appState));renderAll();if(typeof renderAdminProductsTable==='function')renderAdminProductsTable();$('multi-status').textContent='تم حذف '+ids.length+' منتج.';showToast('تم حذف '+ids.length+' منتج.');state.rows.forEach(function(r){r.include=false;});}
  catch(e){appState=before;$('multi-status').textContent='فشل الحذف: '+e.message;showToast(e.message,'error');}
  finally{state.busy=false;summary();}return;
 }
 var tasks=[];rows.forEach(function(r){var list=state.mode==='import'?r.urls:r.extraUrls;list.forEach(function(u){tasks.push({r:r,url:u,index:r.urls.indexOf(u)});});});
 if(!confirm(state.mode==='import'?'سيتم رفع '+tasks.length+' صورة وإضافة '+rows.length+' منتج. هل توافق؟':'سيتم رفع '+tasks.length+' صورة جديدة وإضافتها إلى '+rows.length+' منتج دون تغيير الأسعار أو المقاسات. هل توافق؟'))return;
 state.busy=true;$('multi-xlsx-file').disabled=true;summary();$('multi-errors').textContent='';
 var q=tasks.slice(),done=0,failed=[],uploaded={};
 function progress(){$('multi-progress-wrap').classList.remove('hidden');$('multi-progress-label').textContent='رفع الصور إلى تخزين هويدا لاين...';$('multi-progress-count').textContent=done+'/'+tasks.length;$('multi-progress-bar').style.width=(tasks.length?Math.round(done/tasks.length*100):100)+'%';}
 async function worker(){while(q.length){var t=q.shift();try{var res=await supabaseClient.functions.invoke('stilo-image-import',{body:{source:'nancy',sourceId:t.r.id,sourceUrl:t.url,imageIndex:t.index}});if(res.error||!res.data||!res.data.publicUrl)throw new Error(res.error?res.error.message:(res.data&&res.data.error)||'فشل رفع الصورة');uploaded[t.r.id+'|'+t.index]=res.data.publicUrl;}catch(e){failed.push('Nancy #'+t.r.id+' صورة '+(t.index+1)+': '+(e.message||e));}done++;progress();}}
 var before=JSON.parse(JSON.stringify(appState));
 try{
  await Promise.all([worker(),worker(),worker(),worker()]);
  if(failed.length){$('multi-errors').textContent=failed.slice(0,50).join('\n');$('multi-status').textContent='فشل رفع '+failed.length+' صورة. لم يتم حفظ المنتجات. أعد المحاولة.';return;}
  if(state.mode==='import'){
   var added=rows.map(function(r){var gal=r.urls.slice(1).map(function(u){return uploaded[r.id+'|'+r.urls.indexOf(u)];}).filter(Boolean);return {id:'nancy_'+r.id,sku:'SH-WO-NC'+r.id,audience:'WO',audiences:['WO'],importSource:'nancy_shoes',importSourceId:r.id,importSourceImageUrls:r.urls.slice(),title:r.title,category:'أحذية',price:r.price,oldPrice:r.oldPrice>r.price?r.oldPrice:null,sizes:r.sizes,colors:r.colors,variantOptions:r.options,stockQuantity:null,finished:r.available===0,badge:r.oldPrice>r.price?'خصم':'',image:uploaded[r.id+'|0'],images:gal,image2:gal[0]||'',description:'',theme:'both',sourceProductUrl:r.productUrl};});
   appState.products=added.concat(products());
  }else{
   rows.forEach(function(r){var p=findProduct(r.id);if(!p)return;var gallery=Array.isArray(p.images)?p.images.slice():[];r.extraUrls.forEach(function(u){var ix=r.urls.indexOf(u),local=uploaded[r.id+'|'+ix];if(local&&gallery.indexOf(local)<0)gallery.push(local);});p.images=gallery;p.importSourceImageUrls=unique((p.importSourceImageUrls||[]).concat(r.extraUrls));if(!p.image2&&gallery.length)p.image2=gallery[0];});
  }
  var saved=await supabaseClient.from('storefront_state').upsert({id:'main',state:appState,updated_at:new Date().toISOString()});if(saved.error)throw saved.error;
  localStorage.setItem('huwayda_line_state',JSON.stringify(appState));renderAll();if(typeof renderAdminProductsTable==='function')renderAdminProductsTable();
  $('multi-status').textContent=state.mode==='import'?'تمت إضافة '+rows.length+' منتج من Nancy Shoes.':'تم تحديث صور '+rows.length+' منتج.';showToast($('multi-status').textContent);$('multi-progress-label').textContent='اكتمل بنجاح.';state.rows.forEach(function(r){r.include=false;});
 }catch(e){appState=before;$('multi-status').textContent='فشل حفظ التغييرات: '+(e.message||e);$('multi-errors').textContent=$('multi-status').textContent;showToast($('multi-status').textContent,'error');}
 finally{state.busy=false;$('multi-xlsx-file').disabled=false;summary();}
});
})();