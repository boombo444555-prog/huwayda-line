(() => {
  const BUCKET = 'huwayda-media';
  const ROOT = 'image-archive';
  const CLASSIFIED = 'image-classified';
  const IMAGE_EXTS = ['jpg','jpeg','png','webp','gif','avif'];
  let archiveItems = [];
  let selected = new Set();
  let loading = false;
  const $ = id => document.getElementById(id);
  const esc = value => String(value == null ? '' : value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const slug = value => String(value || '').normalize('NFKD').replace(/[\\u0300-\\u036f]/g,'').trim().replace(/[^a-zA-Z0-9_-]+/g,'-').replace(/^-+|-+$/g,'').slice(0,70) || 'group';
  const CATEGORY_FOLDERS = {'أحذية':'shoes','ملابس رياضية':'sportswear','لانجري':'lingerie','أدوات رياضية':'equipment'};
  const CATEGORY_LABELS = {shoes:'أحذية',sportswear:'ملابس رياضية',lingerie:'لانجري',equipment:'أدوات رياضية'};
  function safeSegment(value) {
    const raw = String(value || '').trim();
    if (/^[a-zA-Z0-9_-]+$/.test(raw)) return slug(raw);
    return 'u' + Array.from(new TextEncoder().encode(raw)).map(byte => byte.toString(16).padStart(2,'0')).join('');
  }
  function displaySegment(value) {
    if (/^u(?:[0-9a-f]{2})+$/i.test(value)) {
      try { return new TextDecoder().decode(new Uint8Array((value.slice(1).match(/.{2}/g)||[]).map(pair=>parseInt(pair,16)))); } catch(e) {}
    }
    return String(value || '').replace(/-/g,' ');
  }
  function categoryFolder(value) { return CATEGORY_FOLDERS[value] || safeSegment(value); }
  function categoryLabel(value) { return CATEGORY_LABELS[value] || displaySegment(value); }
  const storage = () => supabaseClient.storage.from(BUCKET);
  function ensureUI() {
    if ($('image-archive-panel')) return;
    const nav = document.querySelector('#admin-panel-view .max-w-7xl > div');
    if (!nav) return;
    const btn = document.createElement('button');
    btn.id = 'admin-tab-btn-image-archive';
    btn.type = 'button';
    btn.className = 'admin-tab-btn bg-dark-800 text-gray-300 hover:bg-dark-700 px-5 py-2.5 rounded-xl text-sm font-bold flex items-center gap-2 shrink-0';
    btn.innerHTML = '<i class="fa-solid fa-box-archive"></i> أرشيف الصور';
    btn.addEventListener('click', openArchive);
    nav.appendChild(btn);
    const panel = document.createElement('section');
    panel.id = 'image-archive-panel';
    panel.className = 'admin-tab-content hidden bg-dark-800 border border-dark-600 rounded-2xl p-4 sm:p-6 space-y-5';
    panel.innerHTML = `
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div><h3 class="text-xl font-black">أرشيف الصور</h3><p class="text-xs text-gray-400 mt-1">ارفع ألبوم صور أو مجلداً كاملاً أو ZIP، وبعدها فرز الصور على دفعات. الصور المصنفة تختفي من هذه القائمة.</p></div>
        <button type="button" id="archive-refresh" class="bg-dark-700 border border-dark-600 rounded-xl px-4 py-2 text-xs font-bold"><i class="fa-solid fa-rotate ml-1"></i> تحديث الأرشيف</button>
      </div>
      <div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3 bg-dark-900 border border-dark-600 rounded-xl p-3">
        <div><label class="block text-xs font-bold text-gray-300 mb-2">القسم قبل الرفع</label><select id="archive-category" class="w-full bg-dark-800 border border-dark-600 rounded-lg px-3 py-2.5 text-sm text-white"><option value="أحذية">أحذية</option><option value="ملابس رياضية">ملابس رياضية</option><option value="لانجري">لانجري</option><option value="أدوات رياضية">أدوات رياضية</option></select></div>
        <div><label class="block text-xs font-bold text-gray-300 mb-2">رفع ألبوم صور</label><input id="archive-files" type="file" accept="image/*" multiple class="w-full text-xs text-gray-300"></div>
        <div><label class="block text-xs font-bold text-gray-300 mb-2">رفع مجلد كامل</label><input id="archive-folder" type="file" webkitdirectory directory multiple accept="image/*" class="w-full text-xs text-gray-300"><p class="text-[10px] text-gray-500 mt-1">اختر المجلد الذي يحتوي الصور والمجلدات الفرعية.</p></div>
        <div><label class="block text-xs font-bold text-gray-300 mb-2">رفع ملف ZIP</label><input id="archive-zip" type="file" accept=".zip,application/zip" class="w-full text-xs text-gray-300"></div>
        <p id="archive-upload-status" class="md:col-span-3 text-xs text-gray-400" aria-live="polite">اختر القسم أولاً، ثم ارفع ألبوم صور أو مجلداً أو ZIP. يمكن رفع مئات الصور على دفعات.</p>
      </div>
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div><strong id="archive-count" class="text-sm">0 صورة غير مصنفة</strong><p class="text-[11px] text-gray-400">حدد الصور التي تخص نفس الموديل واللون.</p></div>
        <button type="button" id="archive-select-all" class="bg-dark-700 border border-dark-600 rounded-lg px-3 py-2 text-xs">تحديد الكل</button>
      </div>
      <div class="grid grid-cols-1 sm:grid-cols-[1fr_1fr_auto] gap-2 bg-dark-900 border border-dark-600 rounded-xl p-3">
        <input id="archive-model" type="text" placeholder="اسم الموديل (اختياري)" class="bg-dark-800 border border-dark-600 rounded-lg px-3 py-2 text-sm text-white">
        <input id="archive-color" type="text" placeholder="اللون (مثلاً أسود) *" class="bg-dark-800 border border-dark-600 rounded-lg px-3 py-2 text-sm text-white">
        <button type="button" id="archive-classify" class="bg-fire-gradient text-white rounded-lg px-4 py-2 text-xs font-extrabold">تصنيف الصور المحددة</button>
      </div>
      <div id="archive-grid" class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3"></div>
      <div class="border-t border-dark-600 pt-4">
        <div class="flex items-center justify-between gap-2 mb-3"><h4 class="font-black">المجموعات المصنفة</h4><span class="text-[11px] text-gray-400">جاهزة لإضافتها إلى نموذج المنتج</span></div>
        <div id="archive-classified-list" class="space-y-3"><p class="text-xs text-gray-500">اضغط تحديث الأرشيف لعرض المجموعات.</p></div>
      </div>`;
    nav.parentElement.insertAdjacentElement('afterend', panel);
    $('archive-files').addEventListener('change', e => uploadImages(Array.from(e.target.files || []), e.target));
    $('archive-folder').addEventListener('change', e => uploadFolder(Array.from(e.target.files || []), e.target));
    $('archive-zip').addEventListener('change', e => uploadZip(e.target));
    $('archive-refresh').addEventListener('click', refreshArchive);
    $('archive-select-all').addEventListener('click', () => {
      selected = selected.size === archiveItems.length ? new Set() : new Set(archiveItems.map(x => x.path));
      renderArchive();
    });
    $('archive-classify').addEventListener('click', classifySelected);
  }
  function openArchive() {
    document.querySelectorAll('#admin-panel-view .admin-tab-content').forEach(el => el.classList.add('hidden'));
    document.querySelectorAll('#admin-panel-view .admin-tab-btn').forEach(el => {
      el.className = 'admin-tab-btn bg-dark-800 text-gray-300 hover:bg-dark-700 px-5 py-2.5 rounded-xl text-sm font-bold flex items-center gap-2 shrink-0';
    });
    $('image-archive-panel').classList.remove('hidden');
    $('admin-tab-btn-image-archive').className = 'admin-tab-btn bg-fire-gradient text-white px-5 py-2.5 rounded-xl text-sm font-bold flex items-center gap-2 shrink-0';
    refreshArchive();
  }
  async function checkSession() {
    const {data,error} = await supabaseClient.auth.getSession();
    if (error || !data.session) throw new Error('سجّل دخول حساب الإدارة من تبويب الواجهة والريلز أولاً.');
  }
  async function uploadOne(file, batch, category) {
    if (!file.type.startsWith('image/') && !IMAGE_EXTS.includes((file.name.split('.').pop() || '').toLowerCase())) return {ok:false,reason:'نوع غير مدعوم'};
    if (file.size > 12 * 1024 * 1024) return {ok:false,reason:'الصورة أكبر من 12MB'};
    const ext = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g,'') || 'jpg';
    const path = ROOT + '/' + categoryFolder(category) + '/' + batch + '/' + Date.now() + '-' + Math.random().toString(36).slice(2,10) + '.' + ext;
    const mimeMap = {jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',webp:'image/webp',gif:'image/gif',avif:'image/avif'};
    const {error} = await storage().upload(path,file,{cacheControl:'3600',upsert:false,contentType:file.type || mimeMap[ext] || 'image/jpeg'});
    if (error) return {ok:false,reason:error.message};
    return {ok:true};
  }
  async function uploadImages(files,input) {
    if (!files.length) return;
    try {
      await checkSession();
      const category = $('archive-category').value;
      const batch = Date.now().toString(36);
      let done=0,failed=0; const failureReasons=new Map();
      $('archive-upload-status').textContent = 'جاري رفع الصور إلى أرشيف ' + category + '...';
      for (let i=0;i<files.length;i+=4) {
        const chunk=files.slice(i,i+4);
        const results=await Promise.all(chunk.map(file=>uploadOne(file,batch,category)));
        results.forEach(r=>{if(r.ok)done++;else{failed++;const reason=r.reason||'خطأ غير معروف';failureReasons.set(reason,(failureReasons.get(reason)||0)+1);}});
        $('archive-upload-status').textContent = 'تم رفع ' + done + ' من ' + files.length + ' صورة' + (failed?'، تعذر رفع '+failed:'') + '...';
      }
      $('archive-upload-status').textContent = 'اكتمل رفع ' + done + ' من ' + files.length + ' صورة إلى أرشيف ' + category + (failed ? '. فشل '+failed+'؛ السبب: '+[...failureReasons].slice(0,2).map(([reason,count])=>reason+' ('+count+')').join('، ') : '.');
      if (failed) showToast('تعذر رفع ' + failed + ' صورة. راجع حجمها وصيغتها.','warning');
      if (done) showToast('تمت إضافة ' + done + ' صورة إلى الأرشيف.');
      await refreshArchive();
    } catch(err) {
      $('archive-upload-status').textContent = err.message || String(err);
      showToast(err.message || String(err),'error');
    } finally { if(input) input.value=''; }
  }
  async function uploadFolder(files,input) {
    if (!files.length) return;
    const images = files.filter(file => {
      const ext = (file.name.split('.').pop() || '').toLowerCase();
      return (file.type && file.type.startsWith('image/')) || IMAGE_EXTS.includes(ext);
    });
    if (!images.length) {
      $('archive-upload-status').textContent = 'المجلد المحدد لا يحتوي صوراً مدعومة.';
      showToast('لم نعثر على صور داخل المجلد المحدد.','warning');
      input.value = '';
      return;
    }
    $('archive-upload-status').textContent = 'تم العثور على '+images.length+' صورة داخل المجلد. جاري الرفع...';
    await uploadImages(images,input);
  }
  async function uploadZip(input) {
    const file=input.files && input.files[0]; if(!file)return;
    try {
      await checkSession();
      if (!window.JSZip) throw new Error('قارئ ZIP غير جاهز. حدّث الصفحة وحاول مجدداً.');
      if (!file.name.toLowerCase().endsWith('.zip')) throw new Error('ارفع ملف ZIP حقيقي.');
      if (file.size > 500*1024*1024) throw new Error('حجم ZIP يتجاوز 500MB. قسّمه إلى عدة ملفات.');
      $('archive-upload-status').textContent='جاري قراءة ملف ZIP...';
      const zip=await window.JSZip.loadAsync(file);
      const entries=Object.values(zip.files).filter(x=>!x.dir && IMAGE_EXTS.includes((x.name.split('.').pop()||'').toLowerCase()));
      if(!entries.length) throw new Error('لم نعثر على صور داخل ZIP.');
      const total=entries.reduce((sum,x)=>sum+(x._data?.uncompressedSize||0),0);
      if(total>1024*1024*1024) throw new Error('حجم الصور بعد فك الضغط يتجاوز 1GB. ارفعها على دفعات أصغر.');
      const batch=Date.now().toString(36), category=$('archive-category').value;
      let done=0,failed=0;
      for(let i=0;i<entries.length;i++){
        const entry=entries[i], ext=(entry.name.split('.').pop()||'jpg').toLowerCase();
        try {
          const blob=await entry.async('blob');
          const mime=({jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',webp:'image/webp',gif:'image/gif',avif:'image/avif'})[ext];
          const f=new File([blob],entry.name.split('/').pop()||('image.'+ext),{type:mime});
          const result=await uploadOne(f,batch,category);
          if(result.ok)done++;else failed++;
        } catch(e){failed++;}
        if((i+1)%10===0 || i===entries.length-1) $('archive-upload-status').textContent='جاري رفع صور ZIP: '+(i+1)+' / '+entries.length+' — نجح '+done+'، تعذر '+failed;
      }
      $('archive-upload-status').textContent='اكتمل رفع '+done+' صورة إلى أرشيف '+category+'.';
      showToast('تم رفع '+done+' صورة من ملف ZIP.'+(failed?' تعذر رفع '+failed+' صورة.':''));
      await refreshArchive();
    } catch(err) {
      $('archive-upload-status').textContent=err.message || String(err);
      showToast(err.message || String(err),'error');
    } finally {input.value='';}
  }
  async function listRecursive(folder) {
    const {data,error}=await storage().list(folder,{limit:1000,sortBy:{column:'name',order:'asc'}});
    if(error) throw error;
    const files=[];
    for(const item of data||[]){
      const path=folder ? folder+'/'+item.name : item.name;
      if(item.id || item.metadata) files.push({path,name:item.name,metadata:item.metadata||{}});
      else files.push(...await listRecursive(path));
    }
    return files;
  }
  async function refreshArchive() {
    if(loading)return;
    loading=true;
    $('archive-grid').innerHTML='<p class="text-xs text-gray-400 col-span-full">جاري تحميل الأرشيف...</p>';
    try {
      await checkSession();
      archiveItems=await listRecursive(ROOT);
      archiveItems=archiveItems.filter(x=>IMAGE_EXTS.includes((x.name.split('.').pop()||'').toLowerCase()));
      selected=new Set([...selected].filter(path=>archiveItems.some(x=>x.path===path)));
      renderArchive();
      await renderClassified();
    } catch(err) {
      $('archive-grid').innerHTML='<p class="text-sm text-red-300 col-span-full">'+esc(err.message||String(err))+'</p>';
    } finally {loading=false;}
  }
  function renderArchive() {
    $('archive-count').textContent=archiveItems.length+' صورة غير مصنفة — المحدد '+selected.size;
    if(!archiveItems.length){$('archive-grid').innerHTML='<p class="text-xs text-gray-400 col-span-full py-8 text-center">الأرشيف فارغ حالياً. ارفع ألبوم صور أو ملف ZIP بالأعلى.</p>';return;}
    $('archive-grid').innerHTML=archiveItems.map(item=>{
      const {data}=storage().getPublicUrl(item.path),url=data.publicUrl,checked=selected.has(item.path);
      return '<label class="relative bg-dark-900 border '+(checked?'border-fire-orange':'border-dark-600')+' rounded-xl p-2 cursor-pointer"><input type="checkbox" data-archive-select="'+esc(item.path)+'" '+(checked?'checked':'')+' class="absolute top-3 right-3 z-10 w-5 h-5 accent-orange-500"><img loading="lazy" src="'+esc(url)+'" class="w-full aspect-square object-cover rounded-lg" alt=""><span class="block text-[10px] text-gray-400 truncate mt-1">'+esc(item.name)+'</span></label>';
    }).join('');
    $('archive-grid').querySelectorAll('[data-archive-select]').forEach(el=>el.addEventListener('change',()=>{
      if(el.checked)selected.add(el.dataset.archiveSelect);else selected.delete(el.dataset.archiveSelect);
      $('archive-count').textContent=archiveItems.length+' صورة غير مصنفة — المحدد '+selected.size;
    }));
  }
  async function classifySelected() {
    if(!selected.size)return showToast('حدد الصور التي تريد تصنيفها أولاً.','warning');
    const color=$('archive-color').value.trim(); if(!color)return showToast('اكتب اسم اللون أولاً.','warning');
    const model=$('archive-model').value.trim()||'بدون اسم موديل';
    const targets=[...selected];
    const categories=new Set(targets.map(path=>path.split('/')[1]||''));
    if(categories.size!==1)return showToast('حدد صوراً من نفس القسم فقط في كل عملية تصنيف.','warning');
    const category=[...categories][0];
    const modelSlug=safeSegment(model),colorSlug=safeSegment(color);
    if(!confirm('سيتم نقل '+targets.length+' صورة من الأرشيف إلى مجموعة '+model+' / '+color+'. هل تريد المتابعة؟'))return;
    let moved=0,failed=0;
    for(let i=0;i<targets.length;i++){
      const source=targets[i],name=source.split('/').pop(),dest=CLASSIFIED+'/'+category+'/'+modelSlug+'/'+colorSlug+'/'+Date.now()+'-'+i+'-'+name;
      const {error}=await storage().move(source,dest);
      if(error){failed++;console.warn('Archive classify failed',source,error.message);}else{moved++;selected.delete(source);}
      if((i+1)%10===0 || i===targets.length-1)$('archive-upload-status').textContent='جاري التصنيف: '+(i+1)+' / '+targets.length;
    }
    $('archive-model').value='';$('archive-color').value='';
    showToast('تم تصنيف '+moved+' صورة.'+(failed?' تعذر نقل '+failed+' صورة.':''));
    await refreshArchive();
  }
  async function renderClassified() {
    const host=$('archive-classified-list');
    try {
      const all=await listRecursive(CLASSIFIED);
      const groups=new Map();
      for(const item of all){
        if(!IMAGE_EXTS.includes((item.name.split('.').pop()||'').toLowerCase()))continue;
        const parts=item.path.split('/');
        const category=parts[1]||'',model=parts[2]||'',color=parts[3]||'';
        const id=[category,model,color].join('/');
        if(!groups.has(id))groups.set(id,{category,model,color,images:[]});
        const {data}=storage().getPublicUrl(item.path);
        groups.get(id).images.push(data.publicUrl);
      }
      if(!groups.size){host.innerHTML='<p class="text-xs text-gray-500">لا توجد مجموعات مصنفة بعد.</p>';return;}
      host.innerHTML=[...groups.entries()].map(([id,g])=>'<div class="bg-dark-900 border border-dark-600 rounded-xl p-3"><div class="flex flex-wrap items-center justify-between gap-2 mb-2"><div><p class="text-sm font-bold">'+esc(displaySegment(g.model))+' — '+esc(displaySegment(g.color))+'</p><p class="text-[10px] text-gray-400">'+esc(categoryLabel(g.category))+' · '+g.images.length+' صورة</p></div><button type="button" data-use-group="'+esc(id)+'" class="bg-fire-gradient text-white rounded-lg px-3 py-2 text-xs font-bold">استخدام في المنتج</button></div><div class="flex gap-2 overflow-x-auto">'+g.images.slice(0,12).map(url=>'<img src="'+esc(url)+'" loading="lazy" class="w-14 h-14 rounded-lg object-cover shrink-0" alt="">').join('')+'</div></div>').join('');
      host.querySelectorAll('[data-use-group]').forEach(btn=>btn.addEventListener('click',()=>{
        const g=groups.get(btn.dataset.useGroup);
        if(!g || typeof window.addArchivedImagesToProduct!=='function')return showToast('حدّث الصفحة لإتاحة ربط الأرشيف بنموذج المنتج.','error');
        const colorName=displaySegment(g.color);
        const categoryValue = categoryLabel(g.category);
        window.addArchivedImagesToProduct(g.images,colorName,categoryValue);
        document.querySelector('#admin-tab-btn-products')?.click();
        document.getElementById('admin-product-form')?.scrollIntoView({behavior:'smooth',block:'start'});
      }));
    } catch(err){host.innerHTML='<p class="text-xs text-red-300">'+esc(err.message||String(err))+'</p>';}
  }
  function boot(){
    ensureUI();
    if($('image-archive-panel') && !window.__huwaydaArchiveAuthHook){
      window.__huwaydaArchiveAuthHook=true;
      supabaseClient.auth.onAuthStateChange(()=>{if(!$('image-archive-panel').classList.contains('hidden'))refreshArchive();});
    }
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot);else boot();
})();