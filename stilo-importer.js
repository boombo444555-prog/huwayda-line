(function () {
  'use strict';
  var host = document.getElementById('stilo-importer-host');
  if (!host) return;
  host.innerHTML = '<section class="bg-dark-800 border border-fire-orange/40 rounded-2xl p-5 space-y-4">' +
    '<div><h3 class="text-lg font-black"><i class="fa-solid fa-file-excel text-green-400 ml-2"></i>استيراد منتجات Stilo من Excel</h3>' +
    '<p class="text-xs text-gray-400 mt-1">معاينة أولاً، ثم رفع الصور إلى تخزين المتجر وإضافة المنتجات بعد موافقتك.</p></div>' +
    '<label class="block text-xs text-gray-300">اختر ملف Excel<input id="stilo-xlsx-file" type="file" accept=".xlsx,.xls" class="mt-2 w-full bg-dark-900 border border-dark-600 rounded-xl p-3 text-xs text-white"></label>' +
    '<div id="stilo-import-summary" class="hidden grid grid-cols-2 sm:grid-cols-4 gap-2 text-center"></div>' +
    '<div id="stilo-import-preview" class="hidden border border-dark-600 rounded-xl overflow-hidden">' +
    '<div class="flex justify-between p-3 bg-dark-900 border-b border-dark-600"><span id="stilo-import-file-label" class="text-xs text-gray-300"></span><div class="flex gap-3"><button id="stilo-select-all" type="button" class="text-xs text-fire-orange">تحديد الكل</button><button id="stilo-select-none" type="button" class="text-xs text-gray-400">إلغاء التحديد</button></div></div>' +
    '<div class="max-h-[430px] overflow-auto"><table class="w-full text-right text-xs min-w-[760px]"><thead class="sticky top-0 bg-dark-950 text-gray-400"><tr><th class="p-2">إضافة</th><th class="p-2">الصورة</th><th class="p-2">المنتج</th><th class="p-2">الفئة</th><th class="p-2">السعر</th><th class="p-2">المقاسات</th><th class="p-2">الحالة</th></tr></thead><tbody id="stilo-import-rows" class="divide-y divide-dark-600/60"></tbody></table></div></div>' +
    '<div id="stilo-import-progress-wrap" class="hidden space-y-2"><div class="flex justify-between text-xs"><span id="stilo-import-progress-label">جاري رفع الصور...</span><span id="stilo-import-progress-count" dir="ltr">0/0</span></div><div class="h-2 rounded-full bg-dark-900 overflow-hidden"><div id="stilo-import-progress-bar" class="h-full bg-fire-gradient" style="width:0%"></div></div><p id="stilo-import-errors" class="text-xs text-red-300 whitespace-pre-wrap"></p></div>' +
    '<div class="flex flex-wrap items-center gap-3"><button id="stilo-import-confirm" type="button" disabled class="bg-fire-gradient disabled:opacity-40 text-white px-5 py-2.5 rounded-xl text-xs font-extrabold">ارفع الصور وأضف المحدد</button><button id="stilo-import-reset" type="button" class="hidden bg-dark-700 border border-dark-600 text-gray-300 px-4 py-2.5 rounded-xl text-xs font-bold">مسح المعاينة</button><span id="stilo-import-status" class="text-xs text-gray-400">لم يتم اختيار ملف بعد.</span></div>' +
    '<p class="text-[10px] text-gray-500">الكمية العددية غير موجودة في ملف Stilo، لذلك لن نخترع رقماً للمخزون. المنتجات المنتهية ستدخل كمنتهية.</p></section>';

  var state = { rows: [], busy: false };
  var $ = function(id){ return document.getElementById(id); };
  var escapeHtml = function(value){ return String(value == null ? '' : value).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];}); };
  var number = function(value){
    if (typeof value === 'number') return value;
    var normalized = String(value == null ? '' : value).replace(/[٠-٩]/g,function(d){return String('٠١٢٣٤٥٦٧٨٩'.indexOf(d));}).replace(/[٬،]/g,'').replace(/[^\d.-]/g,'');
    return Number(normalized);
  };
  var parseSizes = function(value){return String(value == null ? '' : value).split(/[،,]/).map(function(v){return v.trim();}).filter(Boolean);};
  var audienceInfo = function(section){
    var value = String(section || '').trim();
    if(value === 'نساء') return {audience:'WO',audiences:['WO'],code:'WO',label:'نسائي'};
    if(value === 'رجال') return {audience:'ME',audiences:['ME'],code:'ME',label:'رجالي'};
    if(value === 'أطفال') return {audience:'CH',audiences:['CH'],code:'CH',label:'أطفال'};
    if(value.indexOf('مشترك') !== -1) return {audience:'WO',audiences:['WO','ME'],code:'MX',label:'نسائي ورجالي'};
    return null;
  };
  var selectedRows = function(){return state.rows.filter(function(r){return r.include && !r.duplicate && !r.invalid;});};
  var updateSummary = function(){
    var chosen = selectedRows().length;
    var duplicates = state.rows.filter(function(r){return r.duplicate;}).length;
    var invalid = state.rows.filter(function(r){return r.invalid;}).length;
    $('stilo-import-summary').classList.remove('hidden');
    $('stilo-import-summary').innerHTML = [
      ['إجمالي الصفوف',state.rows.length],['محدد للإضافة',chosen],['موجود مسبقاً',duplicates],['يحتاج مراجعة',invalid]
    ].map(function(pair){return '<div class="bg-dark-900 rounded-xl p-3"><strong class="block text-lg text-white">'+pair[1]+'</strong><span class="text-[10px] text-gray-400">'+pair[0]+'</span></div>';}).join('');
    $('stilo-import-confirm').disabled = state.busy || !chosen;
    $('stilo-import-confirm').textContent = state.busy ? 'جاري التنفيذ...' : 'ارفع الصور وأضف ' + chosen + ' منتج';
  };
  var renderRows = function(){
    $('stilo-import-rows').innerHTML = state.rows.map(function(row,index){
      var locked = row.duplicate || row.invalid;
      var label = row.duplicate ? 'موجود مسبقاً' : row.invalid ? row.problem : row.finished ? 'نفدت الكمية' : 'متوفر حسب المقاسات';
      var color = row.duplicate ? 'text-amber-300' : row.invalid ? 'text-red-300' : row.finished ? 'text-gray-400' : 'text-green-300';
      return '<tr class="'+(locked?'opacity-60':'')+'"><td class="p-2"><input type="checkbox" data-stilo-row="'+index+'" '+(row.include&&!locked?'checked':'')+' '+(locked?'disabled':'')+'></td>' +
        '<td class="p-2"><img src="'+escapeHtml(row.imageUrl)+'" loading="lazy" class="w-12 h-12 rounded-lg object-cover bg-dark-900" alt=""></td>' +
        '<td class="p-2"><strong>'+escapeHtml(row.title)+'</strong><div class="text-[10px] text-gray-500" dir="ltr">Stilo #'+escapeHtml(row.id)+'</div></td>' +
        '<td class="p-2">'+escapeHtml(row.audienceLabel || row.section)+'</td>' +
        '<td class="p-2"><strong>'+row.price+' ₪</strong>'+(row.oldPrice>row.price?'<div class="line-through text-gray-500">'+row.oldPrice+' ₪</div>':'')+'</td>' +
        '<td class="p-2" dir="ltr">'+escapeHtml(row.sizes.join(', ') || '—')+'</td><td class="p-2 '+color+'">'+escapeHtml(label)+'</td></tr>';
    }).join('');
    $('stilo-import-rows').querySelectorAll('[data-stilo-row]').forEach(function(box){
      box.addEventListener('change',function(){var row=state.rows[Number(box.dataset.stiloRow)];if(row)row.include=box.checked;updateSummary();});
    });
    updateSummary();
  };
  var clearPreview = function(){
    state.rows=[];$('stilo-import-preview').classList.add('hidden');$('stilo-import-summary').classList.add('hidden');
    $('stilo-import-progress-wrap').classList.add('hidden');$('stilo-import-reset').classList.add('hidden');
    $('stilo-import-confirm').disabled=true;$('stilo-import-status').textContent='لم يتم اختيار ملف بعد.';$('stilo-xlsx-file').value='';
  };

  $('stilo-xlsx-file').addEventListener('change',async function(){
    var file=this.files && this.files[0];if(!file)return;
    if(!window.XLSX){$('stilo-import-status').textContent='تعذر تحميل قارئ Excel. حدّث الصفحة وحاول مجدداً.';return;}
    $('stilo-import-status').textContent='جاري قراءة ملف Excel...';$('stilo-import-confirm').disabled=true;
    try{
      var workbook=XLSX.read(await file.arrayBuffer(),{type:'array'});
      var sheet=workbook.Sheets.Products || workbook.Sheets[workbook.SheetNames[0]];
      if(!sheet)throw new Error('الملف لا يحتوي على ورقة منتجات.');
      var raw=XLSX.utils.sheet_to_json(sheet,{defval:''});
      var required=['معرّف Stilo','اسم المنتج','القسم','السعر (₪)','المقاسات المتاحة','حالة المخزون','رابط الصورة'];
      var headers=Object.keys(raw[0] || {});var missing=required.filter(function(h){return headers.indexOf(h)===-1;});
      if(missing.length)throw new Error('أعمدة ناقصة: '+missing.join('، '));
      var seen=new Set();
      var existingIds=new Set((appState.products||[]).filter(function(p){return p.importSource==='stilo';}).map(function(p){return String(p.importSourceId||'');}));
      var existingSkus=new Set((appState.products||[]).map(function(p){return String(p.sku||'').toUpperCase();}));
      state.rows=raw.map(function(item){
        var id=String(item['معرّف Stilo']||'').trim(),title=String(item['اسم المنتج']||'').trim(),section=String(item['القسم']||'').trim();
        var info=audienceInfo(section),price=number(item['السعر (₪)']),old=number(item['السعر السابق (₪)']);
        var sizes=parseSizes(item['المقاسات المتاحة']),finished=String(item['حالة المخزون']||'').indexOf('نفذت')!==-1,imageUrl=String(item['رابط الصورة']||'').trim();
        var problem='';
        if(!/^\d+$/.test(id))problem='معرّف غير صالح';
        else if(!title)problem='اسم المنتج فارغ';
        else if(!info)problem='قسم غير معروف';
        else if(!Number.isFinite(price)||price<=0)problem='سعر غير صالح';
        else if(!/^https:\/\/stilo\.ps\/rails\/active_storage\/representations\/redirect\//i.test(imageUrl))problem='رابط صورة غير صالح';
        else if(!finished&&!sizes.length)problem='لا توجد مقاسات للمنتج المتوفر';
        else if(seen.has(id))problem='معرّف مكرر داخل الملف';
        var sku=info?'SH-'+info.code+'-ST'+id:'';
        var duplicate=!problem&&(existingIds.has(id)||existingSkus.has(sku.toUpperCase()));
        seen.add(id);
        return {id:id,title:title,section:section,price:price,oldPrice:Number.isFinite(old)&&old>price?old:null,sizes:sizes,finished:finished,imageUrl:imageUrl,
          audience:info?info.audience:'WO',audiences:info?info.audiences:['WO'],sku:sku,audienceLabel:info?info.label:section,
          duplicate:duplicate,invalid:!!problem,problem:problem,include:!duplicate&&!problem};
      });
      $('stilo-import-file-label').textContent=file.name;$('stilo-import-preview').classList.remove('hidden');$('stilo-import-reset').classList.remove('hidden');
      $('stilo-import-status').textContent='تمت قراءة الملف. راجع الصفوف المحددة قبل الإضافة.';renderRows();
    }catch(error){clearPreview();$('stilo-import-status').textContent=error.message||'تعذرت قراءة الملف.';showToast($('stilo-import-status').textContent,'error');}
  });

  $('stilo-select-all').addEventListener('click',function(){state.rows.forEach(function(r){if(!r.duplicate&&!r.invalid)r.include=true;});renderRows();});
  $('stilo-select-none').addEventListener('click',function(){state.rows.forEach(function(r){r.include=false;});renderRows();});
  $('stilo-import-reset').addEventListener('click',clearPreview);

  $('stilo-import-confirm').addEventListener('click',async function(){
    if(state.busy)return;
    var chosen=selectedRows();if(!chosen.length)return;
    if(!supabaseClient)return showToast('تعذر الاتصال بقاعدة البيانات.','error');
    var session=await supabaseClient.auth.getSession();
    if(session.error||!session.data.session){showToast('سجّل دخول حساب الإدارة من تبويب الواجهة والريلز أولاً، ثم أعد المحاولة.','warning');return;}
    if(!confirm('سيتم رفع صور '+chosen.length+' منتجاً وإضافتها إلى هويدا لاين. لن يتم تغيير المنتجات الموجودة. هل توافق؟'))return;
    state.busy=true;$('stilo-import-confirm').disabled=true;$('stilo-xlsx-file').disabled=true;$('stilo-import-errors').textContent='';
    var queue=chosen.filter(function(r){return !r.uploadedImage;});var total=chosen.length;var done=total-queue.length;var failures=[];
    var progress=function(label){$('stilo-import-progress-wrap').classList.remove('hidden');$('stilo-import-progress-label').textContent=label;$('stilo-import-progress-count').textContent=done+'/'+total;$('stilo-import-progress-bar').style.width=(total?Math.round(done/total*100):0)+'%';};
    progress('رفع صور المنتجات إلى تخزين هويدا لاين...');
    var worker=async function(){
      while(queue.length){
        var row=queue.shift();
        try{
          var result=await supabaseClient.functions.invoke('stilo-image-import',{body:{stiloId:row.id,sourceUrl:row.imageUrl}});
          if(result.error||!result.data||!result.data.publicUrl)throw new Error(result.error?result.error.message:(result.data&&result.data.error)||'لم يرجع رابط الصورة');
          row.uploadedImage=result.data.publicUrl;
        }catch(error){failures.push('Stilo #'+row.id+': '+(error.message||'فشل رفع الصورة'));}
        done++;progress('رفع صور المنتجات إلى تخزين هويدا لاين...');
      }
    };
    try{
      await Promise.all([worker(),worker(),worker(),worker()]);
      if(failures.length){
        $('stilo-import-errors').textContent='فشل رفع '+failures.length+' صورة. لم تتم إضافة أي منتج بعد. أعد المحاولة لإكمال الصور:\n'+failures.slice(0,30).join('\n');
        $('stilo-import-status').textContent='اكتمل جزئياً: '+(total-failures.length)+' صورة ناجحة و'+failures.length+' فاشلة.';return;
      }
      var latestIds=new Set((appState.products||[]).filter(function(p){return p.importSource==='stilo';}).map(function(p){return String(p.importSourceId||'');}));
      var latestSkus=new Set((appState.products||[]).map(function(p){return String(p.sku||'').toUpperCase();}));
      var products=chosen.filter(function(r){return !latestIds.has(r.id)&&!latestSkus.has(r.sku.toUpperCase());}).map(function(r){
        return {id:'stilo_'+r.id,sku:r.sku,audience:r.audience,audiences:r.audiences,importSource:'stilo',importSourceId:r.id,
          title:r.title,category:'أحذية',price:r.price,oldPrice:r.oldPrice,sizes:r.sizes,stockQuantity:r.finished?0:null,
          finished:r.finished,badge:r.oldPrice?'خصم':'',image:r.uploadedImage,image2:'',description:'',theme:'both'};
      });
      if(!products.length)throw new Error('كل المنتجات المحددة أصبحت موجودة مسبقاً.');
      var previousState=JSON.parse(JSON.stringify(appState));
      appState.products=products.concat(appState.products||[]);
      var saved=await supabaseClient.from('storefront_state').upsert({id:'main',state:appState,updated_at:new Date().toISOString()});
      if(saved.error){appState=previousState;throw new Error('فشل حفظ المنتجات في قاعدة البيانات: '+saved.error.message);}
      localStorage.setItem('huwayda_line_state',JSON.stringify(appState));renderAll();
      if(typeof renderAdminProductsTable==='function')renderAdminProductsTable();
      $('stilo-import-status').textContent='تمت إضافة '+products.length+' منتج بنجاح.';
      $('stilo-import-progress-label').textContent='اكتمل الاستيراد بنجاح.';
      $('stilo-import-confirm').textContent='تم الاستيراد';$('stilo-import-confirm').disabled=true;
      state.rows.forEach(function(r){r.include=false;});updateSummary();
      showToast('تمت إضافة '+products.length+' منتج من Stilo إلى هويدا لاين.');
    }catch(error){$('stilo-import-status').textContent=error.message||'تعذر إكمال الاستيراد.';$('stilo-import-errors').textContent=$('stilo-import-status').textContent;showToast($('stilo-import-status').textContent,'error');}
    finally{
      state.busy=false;$('stilo-xlsx-file').disabled=false;
      if(selectedRows().length)updateSummary();else $('stilo-import-confirm').disabled=true;
    }
  });
})();