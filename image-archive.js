(() => {
  const BUCKET = 'huwayda-media';
  const ROOT = 'image-archive';
  const CLASSIFIED = 'image-classified';
  const IMAGE_EXTS = ['jpg','jpeg','png','webp','gif','avif'];
  let archiveItems = [];
  let selected = new Set();
  let loading = false;
  let archiveVisibleCount = 60;
  const ARCHIVE_PAGE_SIZE = 60;
  const $ = id => document.getElementById(id);
  const esc = value => String(value == null ? '' : value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const slug = value => String(value || '').normalize('NFKD').replace(/[\\u0300-\\u036f]/g,'').trim().replace(/[^a-zA-Z0-9_-]+/g,'-').replace(/^-+|-+$/g,'').slice(0,70) || 'group';
  const CATEGORY_FOLDERS = {'أحذية':'shoes','ملابس رياضية':'sportswear','لانجري':'lingerie','أدوات رياضية':'equipment','ملابس أطفال':'kids-clothing','لبس سبور':'sport-outfits','جاكيتات':'jackets','بنطلونات':'pants'};
  const CATEGORY_LABELS = {shoes:'أحذية',sportswear:'ملابس رياضية',lingerie:'لانجري',equipment:'أدوات رياضية','kids-clothing':'ملابس أطفال','sport-outfits':'لبس سبور',jackets:'جاكيتات',pants:'بنطلونات'};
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
  function storeCategories(){return typeof appState!=='undefined'&&Array.isArray(appState.categories)?appState.categories:[];}
  function categoryLabel(value) { const decoded=displaySegment(value),stored=storeCategories().find(c=>c.id===value||c.id===decoded||c.name===decoded);return stored?.name||CATEGORY_LABELS[value]||decoded; }
  function categoryValue(value) { const decoded=displaySegment(value),stored=storeCategories().find(c=>c.id===value||c.id===decoded||c.name===decoded);if(stored)return stored.id;const entry=Object.entries(CATEGORY_FOLDERS).find(([,folder])=>folder===value);return entry?entry[0]:decoded; }
  const storage = () => supabaseClient.storage.from(BUCKET);
  function ensureUI() {
    if ($('image-archive-panel')) return;
    const nav = document.getElementById('admin-navigation-tabs');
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
    panel.className = 'admin-tab-content hidden w-full min-w-0 max-w-7xl mx-auto mb-8 bg-dark-800 border border-dark-600 rounded-2xl p-4 sm:p-6 space-y-5 box-border';
    panel.innerHTML = `
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div><h3 class="text-xl font-black">أرشيف الصور</h3><p class="text-xs text-gray-400 mt-1">ارفع ألبوم صور أو مجلداً كاملاً أو ZIP، وبعدها فرز الصور على دفعات. الصور المصنفة تختفي من هذه القائمة.</p></div>
        <button type="button" id="archive-refresh" class="bg-dark-700 border border-dark-600 rounded-xl px-4 py-2 text-xs font-bold"><i class="fa-solid fa-rotate ml-1"></i> تحديث الأرشيف</button>
      </div>
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-dark-900 border border-dark-600 rounded-xl p-4">
        <div><label class="block text-xs font-bold text-gray-300 mb-2">القسم قبل الرفع</label><select id="archive-category" class="block w-full min-w-0 max-w-full bg-dark-800 border border-dark-600 rounded-lg px-3 py-2.5 text-sm text-white"><option value="أحذية">أحذية</option><option value="ملابس رياضية">ملابس رياضية</option><option value="لانجري">لانجري</option><option value="أدوات رياضية">أدوات رياضية</option><option value="ملابس أطفال">ملابس أطفال</option><option value="لبس سبور">لبس سبور</option><option value="جاكيتات">جاكيتات</option><option value="بنطلونات">بنطلونات</option></select></div>
        <div><label class="block text-xs font-bold text-gray-300 mb-2">رفع ألبوم صور</label><input id="archive-files" type="file" accept="image/*" multiple class="block w-full min-w-0 max-w-full text-xs text-gray-300 file:max-w-full"></div>
        <div><label class="block text-xs font-bold text-gray-300 mb-2">رفع مجلد كامل</label><input id="archive-folder" type="file" webkitdirectory directory multiple accept="image/*" class="block w-full min-w-0 max-w-full text-xs text-gray-300 file:max-w-full"><p class="text-[10px] text-gray-500 mt-1">اختر المجلد الذي يحتوي الصور والمجلدات الفرعية.</p></div>
        <div><label class="block text-xs font-bold text-gray-300 mb-2">رفع ملف ZIP</label><input id="archive-zip" type="file" accept=".zip,application/zip" class="block w-full min-w-0 max-w-full text-xs text-gray-300 file:max-w-full"></div>
        <p id="archive-upload-status" class="sm:col-span-2 min-w-0 text-xs text-gray-400 break-words" aria-live="polite">اختر القسم أولاً، ثم ارفع ألبوم صور أو مجلداً أو ZIP. يمكن رفع مئات الصور على دفعات.</p>
      </div>
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div><strong id="archive-count" class="text-sm">0 صورة غير مصنفة</strong><p class="text-[11px] text-gray-400">حدد الصور التي تخص نفس الموديل واللون.</p></div>
        <button type="button" id="archive-select-all" class="bg-dark-700 border border-dark-600 rounded-lg px-3 py-2 text-xs">تحديد الكل</button>
      </div>
      <p class="text-xs text-gray-400 bg-dark-900 border border-dark-600 rounded-xl p-3">حدد الصور التي تريد جمعها في صنف واحد. سيظهر شريط ثابت أسفل الشاشة فيه خيارات التصنيف والحذف حتى أثناء التنقل بين الصور.</p>
      <div id="archive-grid" class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3 pb-28"></div>
      <div class="border-t border-dark-600 pt-4">
        <div class="flex items-center justify-between gap-2 mb-3"><h4 class="font-black">المجموعات المصنفة</h4><span class="text-[11px] text-gray-400">جاهزة لإضافتها إلى نموذج المنتج</span></div>
        <div id="archive-classified-list" class="space-y-3"><p class="text-xs text-gray-500">اضغط تحديث الأرشيف لعرض المجموعات.</p></div>
      </div>`;
    nav.insertAdjacentElement('afterend', panel);
    const categorySelect=$('archive-category');
    if(categorySelect&&storeCategories().length)categorySelect.innerHTML=storeCategories().map(cat=>'<option value="'+esc(cat.id)+'">'+esc(cat.name)+'</option>').join('');
    const sticky = document.createElement('div');
    sticky.id = 'archive-selection-bar';
    sticky.className = 'hidden fixed bottom-3 left-1/2 -translate-x-1/2 z-[100] w-[min(96vw,760px)] bg-dark-900 border border-fire-orange/70 shadow-2xl rounded-2xl p-3 flex flex-wrap items-center justify-between gap-2';
    sticky.innerHTML = '<div class="text-sm font-black text-white"><span id="archive-sticky-count">0</span> صورة محددة</div><div class="flex flex-wrap gap-2"><button type="button" id="archive-sticky-clear" class="bg-dark-700 text-gray-200 rounded-xl px-3 py-2 text-xs font-bold">إلغاء التحديد</button><button type="button" id="archive-sticky-delete" class="bg-red-700 text-white rounded-xl px-3 py-2 text-xs font-bold"><i class="fa-solid fa-trash ml-1"></i> حذف المحدد</button><button type="button" id="archive-sticky-classify" class="bg-dark-700 border border-dark-600 text-white rounded-xl px-3 py-2 text-xs font-bold"><i class="fa-solid fa-folder-plus ml-1"></i> صنّف</button><button type="button" id="archive-sticky-add-product" class="bg-fire-gradient text-white rounded-xl px-4 py-2 text-xs font-extrabold"><i class="fa-solid fa-box-open ml-1"></i> إضافة المحدد للمنتج</button></div>';
    document.body.appendChild(sticky);
    const modal = document.createElement('div');
    modal.id = 'archive-model-modal';
    modal.className = 'hidden fixed inset-0 z-[110] bg-black/80 p-3 sm:p-6 overflow-y-auto';
    modal.innerHTML = '<div class="max-w-xl mx-auto mt-8 bg-dark-800 border border-dark-600 rounded-2xl p-4 sm:p-6"><div class="flex items-center justify-between gap-3 mb-4"><h3 id="archive-modal-title" class="text-lg font-black">صنف جديد</h3><button type="button" id="archive-modal-close" class="text-gray-300 text-2xl leading-none">×</button></div><div id="archive-modal-content"></div></div>';
    document.body.appendChild(modal);
    $('archive-modal-close').addEventListener('click', () => modal.classList.add('hidden'));
    modal.addEventListener('click', e => { if (e.target === modal) modal.classList.add('hidden'); });
    $('archive-sticky-clear').addEventListener('click', () => { selected.clear(); renderArchive(); });
    $('archive-sticky-delete').addEventListener('click', deleteSelectedArchiveImages);
    $('archive-sticky-classify').addEventListener('click', openCreateModelModal);
    $('archive-sticky-add-product').addEventListener('click', addSelectedImagesToProduct);
    $('archive-files').addEventListener('change', e => uploadImages(Array.from(e.target.files || []), e.target));
    $('archive-folder').addEventListener('change', e => uploadFolder(Array.from(e.target.files || []), e.target));
    $('archive-zip').addEventListener('change', e => uploadZip(e.target));
    $('archive-refresh').addEventListener('click', refreshArchive);
    $('archive-select-all').addEventListener('click', () => {
      selected = selected.size === archiveItems.length ? new Set() : new Set(archiveItems.map(x => x.path));
      renderArchive();
    });
  }
  function openArchive() {
    const categorySelect=$('archive-category');if(categorySelect&&storeCategories().length){const selectedValue=categorySelect.value;categorySelect.innerHTML=storeCategories().map(cat=>'<option value="'+esc(cat.id)+'">'+esc(cat.name)+'</option>').join('');if(storeCategories().some(cat=>cat.id===selectedValue))categorySelect.value=selectedValue;}
    document.querySelectorAll('#admin-panel-view .admin-tab-content').forEach(el => el.classList.add('hidden'));
    document.querySelectorAll('#admin-panel-view .admin-tab-btn').forEach(el => {
      el.className = 'admin-tab-btn bg-dark-800 text-gray-300 hover:bg-dark-700 px-5 py-2.5 rounded-xl text-sm font-bold flex items-center gap-2 shrink-0';
    });
    $('image-archive-panel').classList.remove('hidden');
    $('admin-tab-btn-image-archive').className = 'admin-tab-btn bg-fire-gradient text-white px-5 py-2.5 rounded-xl text-sm font-bold flex items-center gap-2 shrink-0';
    refreshArchive();
  }
  async function checkSession() {
    if(typeof supabaseClient==='undefined'||!supabaseClient?.auth)throw new Error('خدمة الأرشيف غير متصلة. حدّث الصفحة وحاول مجدداً.');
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
    if(error)throw error;
    const files=[],folders=[];
    for(const item of data||[]){
      const path=folder?folder+'/'+item.name:item.name;
      if(item.id||item.metadata)files.push({path,name:item.name,metadata:item.metadata||{}});
      else folders.push(path);
    }
    const nested=Array(folders.length);
    let cursor=0;
    await Promise.all(Array.from({length:Math.min(4,folders.length)},async()=>{
      while(cursor<folders.length){const index=cursor++;nested[index]=await listRecursive(folders[index]);}
    }));
    return files.concat(...nested);
  }
  async function refreshArchive() {
    if(loading)return;
    loading=true;
    $('archive-grid').innerHTML='<p class="text-xs text-gray-400 col-span-full">جاري تحميل الأرشيف...</p>';
    try {
      await checkSession();
      archiveItems=await listRecursive(ROOT);
      archiveVisibleCount=ARCHIVE_PAGE_SIZE;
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
    updateSelectionBar();
    if(!archiveItems.length){$('archive-grid').innerHTML='<p class="text-xs text-gray-400 col-span-full py-8 text-center">الأرشيف فارغ حالياً. ارفع ألبوم صور أو ملف ZIP بالأعلى.</p>';return;}
    const visible=archiveItems.slice(0,archiveVisibleCount);
    $('archive-grid').innerHTML=visible.map(item=>{
      const {data}=storage().getPublicUrl(item.path),url=data.publicUrl,checked=selected.has(item.path);
      return '<label class="relative bg-dark-900 border '+(checked?'border-fire-orange':'border-dark-600')+' rounded-xl p-2 cursor-pointer"><input type="checkbox" data-archive-select="'+esc(item.path)+'" '+(checked?'checked':'')+' class="absolute top-3 right-3 z-10 w-5 h-5 accent-orange-500"><img loading="lazy" decoding="async" src="'+esc(url)+'" width="360" height="360" class="w-full aspect-square object-cover rounded-lg" alt=""><span class="block text-[10px] text-gray-400 truncate mt-1">'+esc(item.name)+'</span></label>';
    }).join('')+(archiveItems.length>visible.length?'<div class="col-span-full text-center py-3"><button type="button" id="archive-load-more" class="bg-dark-700 border border-dark-600 rounded-xl px-5 py-3 text-xs font-bold">تحميل 60 صورة إضافية ('+(archiveItems.length-visible.length)+' متبقية)</button></div>':'');
    $('archive-grid').querySelectorAll('[data-archive-select]').forEach(el=>el.addEventListener('change',()=>{
      if(el.checked)selected.add(el.dataset.archiveSelect);else selected.delete(el.dataset.archiveSelect);
      $('archive-count').textContent=archiveItems.length+' صورة غير مصنفة — المحدد '+selected.size;
      updateSelectionBar();
      el.closest('label')?.classList.toggle('border-fire-orange',el.checked);
      el.closest('label')?.classList.toggle('border-dark-600',!el.checked);
    }));
    $('archive-load-more')?.addEventListener('click',()=>{archiveVisibleCount=Math.min(archiveItems.length,archiveVisibleCount+ARCHIVE_PAGE_SIZE);renderArchive();});
  }
  function updateSelectionBar() {
    const bar=$('archive-selection-bar');
    if(!bar)return;
    $('archive-sticky-count').textContent=selected.size;
    bar.classList.toggle('hidden',selected.size===0);
  }
  function addSelectedImagesToProduct() {
    const paths=[...selected];
    if(!paths.length)return showToast('حدد الصور التي تريد إضافتها للمنتج أولاً.','warning');
    const categories=new Set(paths.map(path=>path.split('/')[1]||''));
    if(categories.size!==1)return showToast('حدد صوراً من قسم واحد فقط في كل مرة.','warning');
    if(typeof window.addArchivedImagesToProduct!=='function')return showToast('تعذر تحميل نموذج صور المنتجات. حدّث الصفحة وحاول مرة ثانية.','error');
    const category=categoryValue([...categories][0]);
    const images=paths.map(path=>storage().getPublicUrl(path).data.publicUrl).filter(Boolean);
    if(!images.length)return showToast('تعذر تجهيز روابط الصور المحددة.','error');
    window.addArchivedImagesToProduct(images,'',category,null,'');
    document.querySelector('#admin-tab-btn-products')?.click();
    $('admin-product-form')?.scrollIntoView({behavior:'smooth',block:'start'});
    selected.clear();renderArchive();
    showToast('تم تجهيز '+images.length+' صورة في نموذج إضافة المنتج. أكمل بيانات المنتج واحفظه.');
  }
  function openCreateModelModal() {
    if(!selected.size)return showToast('حدد الصور التي تريد تصنيفها أولاً.','warning');
    const modal=$('archive-model-modal');
    $('archive-modal-title').textContent='إنشاء صنف جديد';
    $('archive-modal-content').innerHTML='<p class="text-xs text-gray-400 mb-4">سيتم جمع '+selected.size+' صورة في صنف جديد. يمكنك تجهيز المنتج مباشرة حتى لو لم تقسّم الصور إلى ألوان.</p><label class="block text-xs text-gray-300 mb-1">اسم الصنف / الموديل</label><input id="archive-new-model-name" type="text" class="w-full bg-dark-900 border border-dark-600 rounded-xl px-3 py-3 text-sm text-white mb-3" placeholder="مثلاً: حذاء رياضي 2026"><label class="block text-xs text-gray-300 mb-1">السعر (شيكل)</label><input id="archive-new-model-price" type="number" min="0" step="0.01" class="w-full bg-dark-900 border border-dark-600 rounded-xl px-3 py-3 text-sm text-white mb-4" placeholder="اختياري — مثلاً: 120"><button type="button" id="archive-create-model-submit" class="w-full bg-fire-gradient text-white rounded-xl px-4 py-3 text-sm font-black">إنشاء الصنف</button>';
    $('archive-create-model-submit').addEventListener('click',createModelFromSelection);
    modal.classList.remove('hidden');
  }
  async function createModelFromSelection() {
    const name=$('archive-new-model-name').value.trim(),priceText=$('archive-new-model-price').value.trim(),price=Number(priceText);
    if(!name)return showToast('اكتب اسم الصنف.','warning');
    if(priceText!==''&&(!Number.isFinite(price)||price<0))return showToast('اكتب سعراً صحيحاً للصنف.','warning');
    const targets=[...selected],categories=new Set(targets.map(path=>path.split('/')[1]||''));
    if(categories.size!==1)return showToast('حدد صوراً من نفس القسم فقط في كل صنف.','warning');
    const category=[...categories][0],modelSlug=safeSegment(name)+'-'+Date.now().toString(36),modelPath=CLASSIFIED+'/'+category+'/'+modelSlug;
    const metadata={name,price:priceText===''?null:price,category,createdAt:new Date().toISOString()};
    const {error:metaError}=await storage().upload(modelPath+'/__model.json',new Blob([JSON.stringify(metadata)],{type:'application/json'}),{contentType:'application/json',upsert:false});
    if(metaError)return showToast('تعذر إنشاء الصنف: '+metaError.message,'error');
    const unassigned=safeSegment('غير مصنف');let moved=0,failed=0;
    for(let i=0;i<targets.length;i++){
      const source=targets[i],namePart=source.split('/').pop(),dest=modelPath+'/'+unassigned+'/'+Date.now()+'-'+i+'-'+namePart;
      const {error}=await storage().move(source,dest);
      if(error){failed++;console.warn('Archive model create failed',source,error.message);}
      else{moved++;selected.delete(source);}
      if((i+1)%10===0||i===targets.length-1)$('archive-upload-status').textContent='إنشاء الصنف ونقل الصور: '+(i+1)+' / '+targets.length;
    }
    $('archive-model-modal').classList.add('hidden');
    showToast('تم إنشاء «'+name+'» بسعر '+price+' شيكل ونقل '+moved+' صورة.'+(failed?' تعذر نقل '+failed+' صورة.':''));
    await refreshArchive();
    if(moved)openModelManager(category,modelSlug,metadata);
  }
  async function deleteSelectedArchiveImages() {
    const paths=[...selected];if(!paths.length)return;
    if(!confirm('حذف '+paths.length+' صورة نهائياً من الأرشيف؟ لا يمكن التراجع عن الحذف.'))return;
    const {error}=await storage().remove(paths);
    if(error){showToast('تعذر حذف الصور: '+error.message,'error');return;}
    selected.clear();showToast('تم حذف الصور المحددة.');await refreshArchive();
  }
  async function openModelManager(category,model,metadata) {
    const modal=$('archive-model-modal'),modelPath=CLASSIFIED+'/'+category+'/'+model;
    $('archive-modal-title').textContent='إدارة الصنف: '+(metadata.name||displaySegment(model));
    $('archive-modal-content').innerHTML='<div class="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-3"><label class="text-xs text-gray-300">اسم المنتج / الصنف<input id="archive-edit-name" value="'+esc(metadata.name||displaySegment(model))+'" class="w-full mt-1 bg-dark-900 border border-dark-600 rounded-lg px-3 py-2 text-sm text-white"></label><label class="text-xs text-gray-300">السعر<input id="archive-edit-price" type="number" min="0" step="0.01" value="'+esc(metadata.price==null?'':metadata.price)+'" class="w-full mt-1 bg-dark-900 border border-dark-600 rounded-lg px-3 py-2 text-sm text-white"></label></div><button type="button" id="archive-save-meta" class="bg-dark-700 text-white rounded-lg px-3 py-2 text-xs font-bold mb-3">حفظ الاسم والسعر</button><p class="text-xs text-gray-400 mb-3">السعر الحالي: '+esc(metadata.price==null?'—':metadata.price+' شيكل')+' · حدد الصور التي تريد جمعها في لون واحد، ثم اكتب اسم اللون.</p><div class="flex flex-wrap gap-2 mb-3"><input id="archive-manager-color" class="flex-1 min-w-[150px] bg-dark-900 border border-dark-600 rounded-xl px-3 py-2 text-sm text-white" placeholder="اسم اللون (مثلاً أسود)"><button type="button" id="archive-manager-move" class="bg-fire-gradient text-white rounded-xl px-3 py-2 text-xs font-bold">نقل المحدد للون</button></div><div id="archive-manager-grid" class="grid grid-cols-2 sm:grid-cols-3 gap-2"><p class="text-xs text-gray-400">جاري تحميل صور الصنف...</p></div><div class="flex justify-end mt-4"><button type="button" id="archive-manager-done" class="bg-dark-700 text-white rounded-xl px-4 py-2 text-xs font-bold">تم</button></div>';
    modal.classList.remove('hidden');
    $('archive-manager-done').addEventListener('click',()=>modal.classList.add('hidden'));
    $('archive-save-meta').addEventListener('click',async()=>{const name=$('archive-edit-name').value.trim(),raw=$('archive-edit-price').value.trim(),price=raw===''?null:Number(raw);if(!name)return showToast('اكتب اسم الصنف.','warning');if(price!==null&&(!Number.isFinite(price)||price<0))return showToast('اكتب سعراً صحيحاً.','warning');const next={...metadata,name,price,updatedAt:new Date().toISOString()};const {error}=await storage().upload(modelPath+'/__model.json',new Blob([JSON.stringify(next)],{type:'application/json'}),{contentType:'application/json',upsert:true});if(error)return showToast('تعذر حفظ الاسم والسعر: '+error.message,'error');showToast('تم تحديث اسم الصنف والسعر.');await renderClassified();openModelManager(category,model,next);});
    const all=await listRecursive(modelPath),images=all.filter(x=>IMAGE_EXTS.includes((x.name.split('.').pop()||'').toLowerCase()));
    const grid=$('archive-manager-grid');
    if(!images.length){grid.innerHTML='<p class="text-xs text-gray-400 col-span-full">لا توجد صور داخل هذا الصنف.</p>';return;}
    grid.innerHTML=images.map(item=>{
      const {data}=storage().getPublicUrl(item.path),parts=item.path.split('/'),color=parts[3]||'';
      return '<label class="bg-dark-900 border border-dark-600 rounded-xl p-2 cursor-pointer"><div class="relative"><input type="checkbox" data-manager-image="'+esc(item.path)+'" class="absolute top-2 right-2 z-10 w-5 h-5 accent-orange-500"><img src="'+esc(data.publicUrl)+'" loading="lazy" class="w-full aspect-square object-cover rounded-lg" alt=""></div><span class="block text-[10px] text-gray-300 mt-1 truncate">'+esc(displaySegment(color))+'</span></label>';
    }).join('');
    $('archive-manager-move').addEventListener('click',async()=>{
      const chosen=[...grid.querySelectorAll('[data-manager-image]:checked')].map(el=>el.dataset.managerImage),color=$('archive-manager-color').value.trim();
      if(!chosen.length)return showToast('حدد صوراً من الصنف أولاً.','warning');
      if(!color)return showToast('اكتب اسم اللون.','warning');
      let moved=0,failed=0;const colorSlug=safeSegment(color);
      for(let i=0;i<chosen.length;i++){
        const source=chosen[i],namePart=source.split('/').pop(),dest=modelPath+'/'+colorSlug+'/'+Date.now()+'-'+i+'-'+namePart;
        const {error}=await storage().move(source,dest);if(error)failed++;else moved++;
      }
      showToast('تم نقل '+moved+' صورة إلى لون '+color+(failed?'، وفشل نقل '+failed:'')+'.');
      await openModelManager(category,model,metadata);
      await renderClassified();
    });
  }
  async function renderClassified() {
    const host=$('archive-classified-list');
    try {
      const all=await listRecursive(CLASSIFIED),models=new Map();
      for(const item of all){
        const parts=item.path.split('/'),category=parts[1]||'',model=parts[2]||'';
        if(!category||!model)continue;
        if(!models.has(category+'/'+model))models.set(category+'/'+model,{category,model,colors:new Map(),metadata:{name:displaySegment(model),price:null}});
        const entry=models.get(category+'/'+model);
        if(item.name==='__model.json'){
          try{const {data,error}=await storage().download(item.path);if(!error&&data)entry.metadata=JSON.parse(await data.text());}catch(e){}
          continue;
        }
        if(!IMAGE_EXTS.includes((item.name.split('.').pop()||'').toLowerCase()))continue;
        const color=parts[3]||safeSegment('غير مصنف');
        if(!entry.colors.has(color))entry.colors.set(color,[]);
        const {data}=storage().getPublicUrl(item.path);
        entry.colors.get(color).push(data.publicUrl);
      }
      if(!models.size){host.innerHTML='<p class="text-xs text-gray-500">لا توجد أصناف مصنفة بعد.</p>';return;}
      host.innerHTML=[...models.entries()].map(([id,g])=>{
        const colors=[...g.colors.entries()];
        const colorCards=colors.map(([color,images])=>'<div class="bg-dark-800 border border-dark-600 rounded-xl p-2"><div class="flex items-center justify-between gap-2 mb-2"><strong class="text-xs">'+esc(displaySegment(color))+'</strong><span class="text-[10px] text-gray-400">'+images.length+' صور</span></div><div class="flex gap-1 overflow-x-auto mb-2">'+images.slice(0,6).map(url=>'<img src="'+esc(url)+'" loading="lazy" class="w-12 h-12 rounded-lg object-cover shrink-0" alt="">').join('')+'</div>'+(color===safeSegment('غير مصنف')?'':'<button type="button" data-use-color="'+esc(id+'|'+color)+'" class="w-full bg-fire-gradient text-white rounded-lg px-2 py-2 text-[11px] font-bold">إضافة هذا اللون للمنتج</button>')+'</div>').join('');
        return '<section class="bg-dark-900 border border-dark-600 rounded-xl p-3"><div class="flex flex-wrap items-center justify-between gap-3 mb-3"><div><p class="text-sm font-black">'+esc(g.metadata.name||displaySegment(g.model))+'</p><p class="text-[11px] text-gray-400">'+esc(categoryLabel(g.category))+' · '+(g.metadata.price==null?'السعر غير محدد':esc(g.metadata.price)+' شيكل')+' · '+colors.reduce((n,x)=>n+x[1].length,0)+' صورة</p></div><div class="flex flex-wrap gap-2"><button type="button" data-manage-model="'+esc(id)+'" class="bg-dark-700 border border-dark-600 rounded-lg px-3 py-2 text-xs font-bold">فتح الصنف وفرز الألوان</button><button type="button" data-prepare-product="'+esc(id)+'" class="bg-fire-gradient text-white rounded-lg px-3 py-2 text-xs font-bold">إدارة المنتج / تجهيز للنشر</button></div></div><div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">'+colorCards+'</div></section>';
      }).join('');
      host.querySelectorAll('[data-manage-model]').forEach(btn=>btn.addEventListener('click',()=>{
        const [category,model]=btn.dataset.manageModel.split('/');
        const g=models.get(btn.dataset.manageModel);openModelManager(category,model,g.metadata);
      }));
      host.querySelectorAll('[data-prepare-product]').forEach(btn=>btn.addEventListener('click',()=>{const g=models.get(btn.dataset.prepareProduct);if(!g)return;const groups=[...g.colors.entries()].filter(([,images])=>images.length).map(([color,images])=>({color:color===safeSegment('غير مصنف')?'':displaySegment(color),images}));if(!groups.length)return showToast('لا توجد صور في هذا الصنف.','warning');if(typeof window.addArchivedImageGroupsToProduct!=='function')return showToast('تعذر ربط الأرشيف بنموذج المنتج. حدّث الصفحة وحاول مرة ثانية.','error');window.addArchivedImageGroupsToProduct(groups,categoryValue(g.category),g.metadata.price,g.metadata.name);document.querySelector('#admin-tab-btn-products')?.click();document.getElementById('admin-product-form')?.scrollIntoView({behavior:'smooth',block:'start'});}));host.querySelectorAll('[data-use-color]').forEach(btn=>btn.addEventListener('click',()=>{
        const [id,color]=btn.dataset.useColor.split('|'),g=models.get(id),images=g&&g.colors.get(color);
        if(!images||!images.length)return;
        if(typeof window.addArchivedImagesToProduct!=='function')return showToast('حدّث الصفحة لإتاحة ربط الأرشيف بنموذج المنتج.','error');
        window.addArchivedImagesToProduct(images,displaySegment(color),categoryValue(g.category),g.metadata.price,g.metadata.name);
        document.querySelector('#admin-tab-btn-products')?.click();
        document.getElementById('admin-product-form')?.scrollIntoView({behavior:'smooth',block:'start'});
      }));
    } catch(err){host.innerHTML='<p class="text-xs text-red-300">'+esc(err.message||String(err))+'</p>';}
  }
  window.openHuwaydaImageArchive=openArchive;
  function boot(){
    ensureUI();
    if($('image-archive-panel') && !window.__huwaydaArchiveAuthHook && typeof supabaseClient!=='undefined' && supabaseClient?.auth?.onAuthStateChange){
      window.__huwaydaArchiveAuthHook=true;
      supabaseClient.auth.onAuthStateChange(()=>{if(!$('image-archive-panel').classList.contains('hidden'))refreshArchive();});
    }
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot);else boot();
})();