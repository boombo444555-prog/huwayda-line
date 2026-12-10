(() => {
  let draft = [], colorStock = {}, activeColors = {}, zipProductQueue = [], activeZipQueueId = '';
  const $ = id => document.getElementById(id);
  const sizesByType = {
    women: Array.from({length:6}, (_,i)=>String(36+i)),
    men: Array.from({length:6}, (_,i)=>String(40+i)),
    kids: Array.from({length:16}, (_,i)=>String(20+i))
  };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const key = s => String(s || '').trim().toLowerCase();
  const shoeForm = () => $('prod-category') && $('prod-category').value === 'أحذية';
  const apparelSizes = category => category==='ملابس أطفال' ? ['2','4','6','8','10','12','14'] : ['XS','S','M','L','XL','XXL'];
  const isShoe = p => p && p.category === 'أحذية';
  const adminSizes = () => Array.from(document.querySelectorAll('[data-shoe-size]:checked')).map(x=>x.value);
  function stockFor(k, sizes) {
    if (!colorStock[k]) colorStock[k] = {mode:'common', commonQuantity:0, bySize:{}};
    sizes.forEach(s => { if (colorStock[k].bySize[s] == null) colorStock[k].bySize[s] = 0; });
    return colorStock[k];
  }
  function groups() {
    const map = new Map();
    draft.forEach((x,i) => {
      const c = String(x.color || '').trim(), k = key(c);
      if (!c) return;
      if (!map.has(k)) map.set(k,{key:k,color:c,items:[]});
      map.get(k).items.push({...x,index:i});
    });
    return Array.from(map.values());
  }
  function renderDraft() {
    const host = $('product-color-images-list'); if (!host) return;
    const gs = groups(), sizes = adminSizes();
    const rows = draft.map((x,i) =>
      '<div class="flex items-center gap-3 bg-dark-900 border border-dark-600 rounded-xl p-2">' +
      '<img loading="lazy" decoding="async" src="'+esc(x.url)+'" class="w-16 h-16 rounded-lg object-cover shrink-0" alt="">' +
      '<div class="flex-1 min-w-0"><input data-color-name="'+i+'" class="w-full bg-dark-800 border border-dark-600 rounded-lg px-2 py-1.5 text-xs text-white" value="'+esc(x.color)+'" placeholder="اسم اللون (مثلاً أسود)">' +
      '<label class="text-[11px] text-gray-400 flex items-center gap-2 mt-2"><input type="radio" name="cover-'+i+'" data-cover="'+i+'" '+(x.cover?'checked':'')+'> الصورة المصغّرة لهذا اللون</label></div>' +
      '<button type="button" data-remove="'+i+'" class="text-red-400 px-2">حذف</button></div>'
    ).join('');
    const cards = gs.map(g => {
      const st = stockFor(g.key,sizes);
      let stockUI = '';
      if (shoeForm()) {
        stockUI = '<div class="mt-3 border-t border-dark-600 pt-3"><p class="text-xs font-bold text-gray-200 mb-2">مخزون اللون '+esc(g.color)+' حسب النمرة</p>' +
          '<select data-stock-mode="'+esc(g.key)+'" class="w-full bg-dark-800 border border-dark-600 rounded-lg px-3 py-2 text-xs text-white mb-2">' +
          '<option value="common" '+(st.mode==='common'?'selected':'')+'>جميع النمر متوفرة بكمية موحدة</option>' +
          '<option value="perSize" '+(st.mode==='perSize'?'selected':'')+'>تحديد كمية كل نمرة</option></select>';
        if (st.mode === 'common') {
          stockUI += '<label class="text-[11px] text-gray-400">الكمية المتوفرة من كل نمرة بهذا اللون</label>' +
            '<input data-stock-common="'+esc(g.key)+'" type="number" min="0" step="1" value="'+Number(st.commonQuantity||0)+'" class="w-full bg-dark-800 border border-dark-600 rounded-lg px-3 py-2 text-sm text-white mt-1" placeholder="مثلاً 5">';
        } else {
          stockUI += '<div class="grid grid-cols-2 sm:grid-cols-4 gap-2">'+sizes.map(s =>
            '<label class="text-[11px] text-gray-300 bg-dark-800 rounded-lg p-2">EU '+s+
            '<input data-stock-size="'+esc(g.key)+'" data-size="'+s+'" type="number" min="0" step="1" value="'+Number(st.bySize[s]||0)+'" class="w-full bg-dark-900 border border-dark-600 rounded-md px-2 py-1 mt-1 text-sm text-white"></label>'
          ).join('')+'</div>';
        }
        stockUI += '</div>';
      }
      return '<section class="bg-dark-800 border border-fire-orange/40 rounded-xl p-3">' +
        '<div class="flex items-center justify-between gap-2 mb-2"><strong class="text-sm text-white">'+esc(g.color)+'</strong><span class="text-[11px] text-gray-400">'+g.items.length+' صورة</span></div>' +
        '<div class="flex gap-2 overflow-x-auto pb-2">'+g.items.map(x=>'<img src="'+esc(x.url)+'" class="w-16 h-16 rounded-lg object-cover shrink-0 border '+(x.cover?'border-fire-orange':'border-dark-600')+'" alt="">').join('')+'</div>' +
        '<label class="inline-flex items-center gap-2 text-xs text-fire-orange font-bold cursor-pointer"><i class="fa-solid fa-plus"></i> إضافة صور أخرى لنفس اللون' +
        '<input type="file" accept="image/*" multiple data-add-color="'+esc(g.color)+'" class="hidden"></label>'+stockUI+'</section>';
    }).join('');
    host.innerHTML = '<div class="grid grid-cols-1 sm:grid-cols-2 gap-2">'+rows+'</div>' +
      (gs.length ? '<div class="mt-4 space-y-3"><p class="text-xs font-black text-gray-200">مجموعات الألوان والصور الإضافية</p>'+cards+'</div>' : '') +
      (draft.length ? '<p class="text-[11px] text-amber-300 mt-2">اكتب اسم اللون لكل صورة بالأعلى. الصور التي تحمل الاسم نفسه ستُجمع في مجموعة واحدة.</p>' : '');
    host.querySelectorAll('[data-color-name]').forEach(el=>el.addEventListener('change',()=>{draft[+el.dataset.colorName].color=el.value.trim();renderDraft()}));
    host.querySelectorAll('[data-cover]').forEach(el=>el.addEventListener('change',()=>{const i=+el.dataset.cover,k=key(draft[i].color);draft.forEach((x,j)=>{if(key(x.color)===k)x.cover=j===i});renderDraft()}));
    host.querySelectorAll('[data-remove]').forEach(el=>el.addEventListener('click',()=>{draft.splice(+el.dataset.remove,1);renderDraft()}));
    host.querySelectorAll('[data-add-color]').forEach(el=>el.addEventListener('change',()=>uploadFiles(el,el.dataset.addColor)));
    host.querySelectorAll('[data-stock-mode]').forEach(el=>el.addEventListener('change',()=>{stockFor(el.dataset.stockMode,sizes).mode=el.value;renderDraft()}));
    host.querySelectorAll('[data-stock-common]').forEach(el=>el.addEventListener('change',()=>{stockFor(el.dataset.stockCommon,sizes).commonQuantity=Math.max(0,Number(el.value||0))}));
    host.querySelectorAll('[data-stock-size]').forEach(el=>el.addEventListener('change',()=>{stockFor(el.dataset.stockSize,sizes).bySize[el.dataset.size]=Math.max(0,Number(el.value||0))}));
  }
  async function uploadFiles(input, forcedColor) {
    const files=Array.from(input.files||[]); if(!files.length)return;
    if(typeof supabaseClient==='undefined'||!supabaseClient){showToast('تعذر الاتصال بخدمة التخزين.','error');input.value='';return}
    const {data:sessionData}=await supabaseClient.auth.getSession();
    if(!sessionData.session){showToast('سجّل دخول حساب الإدارة من تبويب الصور والريلز أولاً.','error');input.value='';return}
    let added=0;
    for(const file of files){
      if(!file.type.startsWith('image/')){showToast('تم تجاهل ملف غير صوري: '+file.name,'warning');continue}
      if(file.size>12*1024*1024){showToast('تم تجاهل صورة أكبر من 12MB: '+file.name,'warning');continue}
      const ext=(file.name.split('.').pop()||'jpg').toLowerCase().replace(/[^a-z0-9]/g,'')||'jpg';
      const path='image/'+Date.now()+'-'+Math.random().toString(36).slice(2,10)+'.'+ext;
      const {data,error}=await supabaseClient.storage.from('huwayda-media').upload(path,file,{cacheControl:'3600',upsert:false,contentType:file.type||'image/jpeg'});
      if(error){showToast('فشل رفع '+file.name+': '+error.message,'error');continue}
      const {data:pub}=supabaseClient.storage.from('huwayda-media').getPublicUrl(data.path);
      draft.push({url:pub.publicUrl,color:forcedColor||'',cover:!!forcedColor&&!draft.some(x=>key(x.color)===key(forcedColor)&&x.cover)}); added++;
    }
    renderDraft(); input.value='';
    if(added)showToast(forcedColor?'تمت إضافة '+added+' صورة إلى مجموعة '+forcedColor+'.':'تم رفع الصور. سمِّ الصور حسب اللون لتجميعها.');
    return added;
  }
  function renderZipImportQueue() {
    const host = $('product-images-zip-queue');
    if (!host) return;
    if (!zipProductQueue.length) {
      host.innerHTML = '';
      return;
    }
    host.innerHTML = '<p class="text-xs font-bold text-gray-200 mb-2">الموديلات المرفوعة — اختر موديلًا لإضافة صوره للمنتج:</p>' +
      zipProductQueue.map(item => '<div class="flex items-center gap-2 bg-dark-800 border border-dark-600 rounded-lg p-2"><div class="flex-1 min-w-0"><p class="text-xs font-bold text-white truncate">' + esc(item.name) + '</p><p class="text-[10px] text-gray-400">' + item.images.length + ' صورة</p></div><button type="button" onclick="window.applyZipProductToDraft(\'' + item.id + '\')" class="bg-fire-gradient text-white px-3 py-2 rounded-lg text-[11px] font-bold">تحميل الصور</button><button type="button" onclick="window.removeZipProductFromQueue(\'' + item.id + '\')" class="text-red-400 px-2 text-xs">حذف</button></div>').join('');
  }

  function applyZipProductToDraft(id) {
    const item = zipProductQueue.find(entry => entry.id === id);
    if (!item) return;
    if (draft.length && !confirm('سيتم استبدال الصور الموجودة حاليًا في نموذج المنتج. هل تريد المتابعة؟')) return;
    $('prod-category').value = 'أحذية';
    updateShoeVisibility();
    draft = item.images.map((image,index) => ({...image,cover:!!image.cover || index===0}));
    colorStock = {};
    activeZipQueueId = id;
    renderDraft();
    const status = $('product-images-zip-status');
    if (status) status.textContent = 'تم تحميل صور ' + item.name + ' في النموذج. أدخل اسم المنتج والسعر والمخزون ثم احفظه لإزالة هذا الموديل من قائمة الانتظار.';
    $('prod-title').value = item.name;
    showToast('تم تجهيز صور ' + item.name + ' في نموذج المنتج. أكمل البيانات واحفظ.');
    $('admin-product-form').scrollIntoView({behavior:'smooth',block:'start'});
  }
  window.applyZipProductToDraft = applyZipProductToDraft;
  window.removeZipProductFromQueue = id => {
    zipProductQueue = zipProductQueue.filter(item => item.id !== id);
    if (activeZipQueueId === id) activeZipQueueId = '';
    renderZipImportQueue();
  };

  async function importProductImagesZip(input) {
    const file = input.files && input.files[0];
    const status = $('product-images-zip-status');
    const say = message => { if (status) status.textContent = message; };
    if (!file) return;
    if (!window.JSZip) {
      say('تعذر تحميل قارئ ZIP. حدّث الصفحة وحاول مرة ثانية.');
      showToast('تعذر تحميل أداة قراءة ZIP.', 'error');
      input.value = '';
      return;
    }
    if (!file.name.toLowerCase().endsWith('.zip')) {
      say('الملف لازم يكون بصيغة ZIP.');
      input.value = '';
      return;
    }
    if (file.size > 100 * 1024 * 1024) {
      say('حجم ملف ZIP أكبر من 100MB. قسّمه إلى ملفات أصغر.');
      input.value = '';
      return;
    }
    if (typeof supabaseClient === 'undefined' || !supabaseClient) {
      say('تعذر الاتصال بخدمة التخزين.');
      input.value = '';
      return;
    }
    const {data:sessionData} = await supabaseClient.auth.getSession();
    if (!sessionData.session) {
      say('سجّل دخول حساب الإدارة من تبويب الصور والريلز أولاً.');
      input.value = '';
      return;
    }
    try {
      say('جاري قراءة ملف ZIP...');
      const zip = await window.JSZip.loadAsync(file);
      const entries = Object.values(zip.files).filter(entry => {
        if (entry.dir) return false;
        return ['jpg','jpeg','png','webp','gif','avif'].includes(entry.name.split('.').pop().toLowerCase());
      });
      if (!entries.length) {
        say('ما لقينا صور داخل ملف ZIP.');
        input.value = '';
        return;
      }
      const paths = entries.map(entry => entry.name.split('/').filter(Boolean));
      const first = paths[0] && paths[0][0];
      const rootName = String(first || '').toLowerCase();
      const hasBatchRoot = paths.length > 0 && paths.every(parts => parts.length > 1 && parts[0] === first) &&
        (/(batch|stilo|women|shoes|products|export|catalog)/i.test(rootName) || paths.every(parts => parts.length > 3));
      const normalized = paths.map(parts => parts.slice(hasBatchRoot ? 1 : 0));
      const products = new Map();
      for (let i = 0; i < entries.length; i++) {
        const parts = normalized[i];
        const productName = parts.length > 1 ? parts[0] : 'صور المنتج';
        const color = parts.length > 2 ? parts[1] : '';
        const ext = entries[i].name.split('.').pop().toLowerCase();
        const mime = ({jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',webp:'image/webp',gif:'image/gif',avif:'image/avif'})[ext];
        if (!products.has(productName)) products.set(productName, []);
        products.get(productName).push({entry:entries[i],name:parts[parts.length-1],color,mime,ext});
      }
      const totalBytes = entries.reduce((sum, entry) => sum + (entry._data && entry._data.uncompressedSize || 0), 0);
      if (totalBytes > 250 * 1024 * 1024) {
        say('مجموع الصور بعد فك الضغط أكبر من 250MB. قسّم الملف.');
        input.value = '';
        return;
      }
      const batchId = Date.now().toString(36);
      let uploaded = 0, failed = 0, productIndex = 0;
      for (const [productName, files] of products.entries()) {
        productIndex++;
        const productImages = [];
        say('رفع الموديل ' + productIndex + ' من ' + products.size + ': ' + productName);
        for (let j = 0; j < files.length; j++) {
          const item = files[j];
          const blob = await item.entry.async('blob');
          const imageFile = new File([blob], item.name, {type:item.mime});
          if (imageFile.size > 12 * 1024 * 1024) {
            failed++;
            continue;
          }
          const safeProduct = productName.replace(/[^a-zA-Z0-9_-]/g,'_').slice(0,60) || 'product';
          const ext = item.ext.replace(/[^a-z0-9]/g,'') || 'jpg';
          const path = 'image/import-' + batchId + '/' + safeProduct + '/' + Date.now() + '-' + Math.random().toString(36).slice(2,10) + '.' + ext;
          const {data,error} = await supabaseClient.storage.from('huwayda-media').upload(path,imageFile,{cacheControl:'3600',upsert:false,contentType:item.mime});
          if (error) {
            failed++;
            console.warn('ZIP image upload failed:', item.name, error.message);
            continue;
          }
          const {data:publicData} = supabaseClient.storage.from('huwayda-media').getPublicUrl(data.path);
          productImages.push({url:publicData.publicUrl,color:item.color,cover:!productImages.some(image=>key(image.color)===key(item.color))});
          uploaded++;
        }
        if (productImages.length) zipProductQueue.push({id:batchId+'-'+productIndex,name:productName,images:productImages});
      }
      renderZipImportQueue();
      say('اكتمل رفع ' + uploaded + ' صورة ضمن ' + zipProductQueue.length + ' موديل. ' + (failed ? 'تعذر رفع ' + failed + ' صورة.' : '') + ' اختر كل موديل وأكمل بياناته ثم احفظه.');
      if (uploaded) showToast('تم رفع صور ' + products.size + ' مجلد/موديل إلى التخزين. اختر الموديلات من القائمة لإكمال إضافتها.');
      else showToast('لم يتم رفع أي صورة. تأكد من صيغ الصور وحجمها.', 'warning');
    } catch (error) {
      console.error('ZIP image import failed:', error);
      say('فشل فك أو قراءة ZIP: ' + (error && error.message || error));
      showToast('تعذر قراءة ملف ZIP: ' + (error && error.message || error), 'error');
    } finally {
      input.value = '';
    }
  }
  window.importProductImagesZip = importProductImagesZip;

  function variantsFromDraft(existing) {
    const map=new Map();
    draft.forEach(x=>{
      const color=String(x.color||'').trim(),k=key(color); if(!color)return;
      if(!map.has(k)){const old=(existing||[]).find(v=>key(v.color)===k)||{};map.set(k,{color,thumbnail:'',images:[],stockMode:old.stockMode||'common',commonQuantity:Number(old.commonQuantity||0),stockBySize:{...(old.stockBySize||{})}})}
      const v=map.get(k);v.images.push(x.url);if(x.cover||!v.thumbnail)v.thumbnail=x.url;
    });
    return Array.from(map.values()).map(v=>{const st=colorStock[key(v.color)];if(st){v.stockMode=st.mode||'common';v.commonQuantity=Number(st.commonQuantity||0);v.stockBySize={...(st.bySize||{})}}return v});
  }
  function quantityFor(v,size){if(!v)return Infinity;return v.stockMode==='perSize'?Math.max(0,Number(v.stockBySize&&v.stockBySize[size]||0)):Math.max(0,Number(v.commonQuantity||0))}
  function currentVariant(p){const c=activeColors[p.id]||(p.colorVariants&&p.colorVariants[0]&&p.colorVariants[0].color)||'';return (p.colorVariants||[]).find(v=>v.color===c)||null}
  function paintVariant(id,v){
    const main=$('modal-main-img'),gallery=$('product-color-gallery'),images=v.images||[];
    if(main){main.src=v.thumbnail||images[0]||'';main.loading='eager';main.decoding='async'}
    if(gallery){
      gallery.innerHTML='';gallery.dataset.rendered='0';
      const batchSize=12;
      const appendBatch=()=>{
        const start=Number(gallery.dataset.rendered||0),end=Math.min(images.length,start+batchSize);
        const fragment=document.createDocumentFragment();
        for(let i=start;i<end;i++){
          const img=document.createElement('img');
          img.dataset.img=images[i];img.src=images[i];img.loading='lazy';img.decoding='async';
          img.className='w-20 h-20 rounded-xl object-cover border '+(images[i]===(v.thumbnail||images[0])?'border-fire-red':'border-dark-600')+' cursor-pointer shrink-0';
          img.alt='صورة المنتج '+(i+1);
          img.addEventListener('click',()=>{if(main){main.src=images[i];main.decoding='async'}gallery.querySelectorAll('[data-img]').forEach(x=>{x.classList.toggle('border-fire-red',x===img);x.classList.toggle('border-dark-600',x!==img)})});
          fragment.appendChild(img);
        }
        gallery.dataset.rendered=String(end);gallery.appendChild(fragment);
        const more=gallery.querySelector('[data-gallery-more]');if(more)more.remove();
        if(end<images.length){const button=document.createElement('button');button.type='button';button.dataset.galleryMore='1';button.className='shrink-0 px-3 h-20 rounded-xl border border-dark-600 text-xs font-bold text-gray-300';button.textContent='عرض المزيد ('+(images.length-end)+')';button.addEventListener('click',appendBatch);gallery.appendChild(button)}
      };
      appendBatch();
    }
    const picker=$('product-color-picker');if(picker)picker.querySelectorAll('[data-color]').forEach(btn=>{const yes=btn.dataset.color===v.color;btn.querySelector('img').classList.toggle('border-fire-red',yes);btn.querySelector('img').classList.toggle('border-dark-600',!yes)});
  }
  function renderShoeSizes(p){
    const host=$('modal-size-options');if(!host)return;
    const v=currentVariant(p),available=(p.sizes||[]).filter(s=>quantityFor(v,s)>0);
    if(!available.includes(selectedProductSizes[p.id]))selectedProductSizes[p.id]=available[0]||'';
    host.innerHTML=(p.sizes||[]).map(s=>{const q=quantityFor(v,s),off=q<1,active=selectedProductSizes[p.id]===s;return '<button type="button" data-shoe-choice="'+esc(s)+'" '+(off?'disabled':'')+' class="px-4 py-2 rounded-xl text-sm font-bold border transition '+(off?'opacity-35 cursor-not-allowed line-through bg-dark-950 border-dark-700 text-gray-500':active?'bg-fire-gradient border-transparent text-white':'bg-dark-900 border-dark-600 text-gray-300 hover:border-fire-red')+'">EU '+esc(s)+(off?' · نفدت':'')+'</button>'}).join('');
    host.querySelectorAll('[data-shoe-choice]').forEach(btn=>btn.addEventListener('click',()=>{selectedProductSizes[p.id]=btn.dataset.shoeChoice;renderShoeSizes(p)}));
  }
  window.selectProductColorVariant=(id,color)=>{
    const p=appState.products.find(x=>x.id===id),v=p&&p.colorVariants&&p.colorVariants.find(x=>x.color===color);if(!v)return;
    activeColors[id]=color;paintVariant(id,v);if(isShoe(p))renderShoeSizes(p);
  };
  function install(){
    const form=$('admin-product-form');if(!form||form.dataset.colorVariantInit)return;form.dataset.colorVariantInit='1';
    const sizeField=$('prod-sizes')&&$('prod-sizes').parentElement;
    if(sizeField){
      const shoePanel=document.createElement('div');shoePanel.id='shoe-admin-options';shoePanel.className='md:col-span-2 bg-dark-900/70 border border-fire-orange/40 rounded-xl p-4 hidden';
      shoePanel.innerHTML='<p class="text-sm font-black text-white mb-3">إعدادات الأحذية والنمر الأوروبية</p><label class="block text-xs font-bold text-gray-300 mb-1">فئة الحذاء</label><select id="shoe-type" class="w-full bg-dark-800 border border-dark-600 rounded-xl px-3 py-2.5 text-sm text-white mb-3"><option value="women">نسوان</option><option value="men">رجالي</option><option value="kids">أطفال</option></select><p class="text-xs font-bold text-gray-300 mb-2">اختر نمر EU المتوفرة لهذا المنتج</p><div id="shoe-size-checkboxes" class="grid grid-cols-4 sm:grid-cols-6 gap-2"></div><p class="text-[11px] text-gray-400 mt-2">ستظهر للزبون النمر التي تختارها فقط.</p>';
      sizeField.insertAdjacentElement('afterend',shoePanel);
      const colorPanel=document.createElement('div');colorPanel.className='md:col-span-3 bg-dark-900/70 border border-dark-600 rounded-xl p-4';
      colorPanel.innerHTML='<label class="block text-xs font-bold text-gray-200 mb-2">صور المنتج ومجموعات الألوان</label><p class="text-[11px] text-gray-400 mb-3">ارفع صوراً كثيرة دفعة واحدة، ثم اكتب اسم اللون لكل صورة. بعد تجميع اللون ستجد خيار إضافة صور أخرى من زوايا مختلفة لنفس اللون.</p><input type="file" id="product-color-images-input" accept="image/*" multiple class="w-full bg-dark-800 border border-dark-600 rounded-xl px-3 py-2 text-xs text-white"><div class="mt-4 border-t border-dark-700 pt-4"><label class="block text-xs font-bold text-fire-orange mb-2">استيراد دفعة أحذية من ملف ZIP</label><p class="text-[11px] text-gray-400 mb-2">ارفع ZIP يحتوي مجلدًا لكل موديل. الأداة ترفع صور كل مجلد إلى التخزين وتعرض الموديلات هنا. اختر موديلًا لتحميل صوره إلى نموذج المنتج، ثم أدخل الاسم والسعر والمخزون واحفظه. المجلدات الفرعية داخل الموديل تُعامل كمجموعات ألوان.</p><input type="file" id="product-images-zip" accept=".zip,application/zip" class="w-full bg-dark-800 border border-dark-600 rounded-xl px-3 py-2 text-xs text-white"><p id="product-images-zip-status" class="text-[11px] text-gray-400 mt-2" aria-live="polite"></p><div id="product-images-zip-queue" class="space-y-2 mt-3"></div></div><div id="product-color-images-list" class="space-y-3 mt-3"></div>';
      const image2=$('prod-image2')&&$('prod-image2').parentElement;if(image2)image2.insertAdjacentElement('afterend',colorPanel);else form.appendChild(colorPanel);
      $('product-color-images-input').addEventListener('change',e=>uploadFiles(e.target,''));
      $('product-images-zip').addEventListener('change',e=>importProductImagesZip(e.target));
      $('shoe-type').addEventListener('change',()=>renderShoeAdminSizes());
      $('prod-category').addEventListener('change',()=>{if(!$('edit-product-id').value)$('prod-sizes').value=apparelSizes($('prod-category').value).join(', ');updateShoeVisibility()});
    }
    function renderShoeAdminSizes(checked){
      const type=$('shoe-type').value,list=sizesByType[type]||sizesByType.women,selected=checked||list;
      $('shoe-size-checkboxes').innerHTML=list.map(s=>'<label class="flex items-center justify-center gap-1 bg-dark-800 border border-dark-600 rounded-lg p-2 text-xs text-white"><input type="checkbox" data-shoe-size value="'+s+'" '+(selected.includes(s)?'checked':'')+'> '+s+'</label>').join('');
      $('shoe-size-checkboxes').querySelectorAll('[data-shoe-size]').forEach(el=>el.addEventListener('change',()=>{$('prod-sizes').value=adminSizes().join(', ');if(typeof setSelectedProductSizes==='function')setSelectedProductSizes(adminSizes());renderDraft()}));
      $('prod-sizes').value=adminSizes().join(', ');if(typeof setSelectedProductSizes==='function')setSelectedProductSizes(adminSizes());renderDraft();
    }
    function updateShoeVisibility(){const shoe=shoeForm(),category=$('prod-category').value,makeup=typeof isMakeupCategory==='function'&&isMakeupCategory(category);$('shoe-admin-options').classList.toggle('hidden',!shoe);sizeField.classList.toggle('hidden',shoe||makeup);$('prod-sizes').required=false;if(shoe&&!$('shoe-size-checkboxes').children.length)renderShoeAdminSizes();if(!shoe&&!makeup&&!$('edit-product-id').value)$('prod-sizes').value=apparelSizes(category).join(', ');}
    const saveOriginal=window.saveProduct,editOriginal=window.editProduct,openOriginal=window.openProductModal,resetOriginal=window.resetProductForm;
    window.saveProduct=function(e){
      const id=$('edit-product-id').value,old=id&&appState.products.find(p=>p.id===id),shoe=shoeForm(),shoeType=$('shoe-type').value,selected=shoe?adminSizes():[];
      const variants=draft.length?variantsFromDraft(old&&old.colorVariants||[]):(old&&old.colorVariants||[]),draftSnapshot=draft.map(item=>({...item}));
      if(shoe){
        if(!selected.length){showToast('اختر نمرة أوروبية واحدة على الأقل.','error');e.preventDefault();return}
        if(!variants.length&&draft.length){showToast('يمكنك حفظ صور المنتج بدون تقسيمها إلى ألوان.','warning')}
        for(const v of variants){const st=colorStock[key(v.color)]||{mode:v.stockMode||'common',commonQuantity:v.commonQuantity||0};if(st.mode==='common'&&Number(st.commonQuantity||0)<1){showToast('حدد كمية أكبر من صفر للون '+v.color+'.','error');e.preventDefault();return}}
        $('prod-sizes').value=selected.join(', ');if(typeof setSelectedProductSizes==='function')setSelectedProductSizes(selected);
      }
      if(variants.length)$('prod-image').value=variants[0].thumbnail||variants[0].images[0];
      const queuedId=activeZipQueueId;
      const result=saveOriginal.call(this,e);
      const p=id?appState.products.find(x=>x.id===id):appState.products[0];
      if(p&&variants.length){p.colorVariants=variants;p.image=variants[0].thumbnail||variants[0].images[0]}else if(p&&draftSnapshot.length){p.colorVariants=[];p.image=draftSnapshot[0].url;}
      if(p&&draftSnapshot.length)p.productImages=Array.from(new Set(draftSnapshot.map(item=>item.url).filter(Boolean)));
      if(p&&shoe){p.shoeType=shoeType;p.sizes=selected}
      if(p){saveState();renderAdminAll()}
      if(p&&queuedId){zipProductQueue=zipProductQueue.filter(item=>item.id!==queuedId);renderZipImportQueue();activeZipQueueId='';}
      draft=[];colorStock={};renderDraft();return result;
    };
    window.editProduct=function(id){
      editOriginal.call(this,id);const p=appState.products.find(x=>x.id===id);
      draft=(p&&p.colorVariants||[]).flatMap(v=>(v.images||[]).map((url,i)=>({url,color:v.color,cover:url===v.thumbnail||(!v.thumbnail&&i===0)})));if(!draft.length&&Array.isArray(p?.productImages))draft=p.productImages.map((url,i)=>({url,color:'',cover:i===0}));
      colorStock={};(p&&p.colorVariants||[]).forEach(v=>{colorStock[key(v.color)]={mode:v.stockMode||'common',commonQuantity:Number(v.commonQuantity||0),bySize:{...(v.stockBySize||{})}}});
      if(isShoe(p)){$('shoe-type').value=p.shoeType||'women';renderShoeAdminSizes(p.sizes||sizesByType[$('shoe-type').value])}
      updateShoeVisibility();renderDraft();
    };
    window.resetProductForm=function(){
      resetOriginal.call(this);draft=[];colorStock={};$('shoe-type').value='women';renderShoeAdminSizes();updateShoeVisibility();renderDraft();
    };
    window.openProductModal=function(id){
      openOriginal.call(this,id);const p=appState.products.find(x=>x.id===id),vs=p&&p.colorVariants||[];
      if(!vs.length&&Array.isArray(p?.productImages)&&p.productImages.length>1){
        const main=$('modal-main-img'),stage=main?.parentElement;
        if(stage){const gallery=document.createElement('div');gallery.className='flex gap-2 overflow-x-auto mt-3';gallery.id='product-archive-gallery';p.productImages.forEach((url,index)=>{const img=document.createElement('img');img.src=url;img.loading='lazy';img.decoding='async';img.alt='صورة المنتج '+(index+1);img.className='w-16 h-16 rounded-lg object-cover border border-dark-600 cursor-pointer shrink-0';img.addEventListener('click',()=>{if(main)main.src=url;gallery.querySelectorAll('img').forEach(item=>item.classList.toggle('border-fire-red',item===img));});gallery.appendChild(img);});stage.insertAdjacentElement('afterend',gallery);}
      }
      if(vs.length){
        const size=$('modal-size-options');if(size){
          const box=document.createElement('div');box.id='product-color-picker';box.className='mb-5';
          box.innerHTML='<p class="text-xs font-bold text-gray-300 mb-2">اختر اللون:</p><div class="flex flex-wrap gap-3">'+vs.map(v=>'<button type="button" data-color="'+esc(v.color)+'" class="flex flex-col items-center gap-1 text-[11px] font-bold"><img src="'+esc(v.thumbnail||(v.images||[])[0]||'')+'" class="w-14 h-14 rounded-xl object-cover border-2 border-dark-600" alt=""><span>'+esc(v.color)+'</span></button>').join('')+'</div><div id="product-color-gallery" class="flex gap-3 overflow-x-auto mt-3"></div>';
          size.parentElement.parentElement.insertBefore(box,size.parentElement);
          box.querySelectorAll('[data-color]').forEach(btn=>btn.addEventListener('click',()=>window.selectProductColorVariant(id,btn.dataset.color)));
        }
        const initial=vs.find(v=>v.color===(activeColors[id]||vs[0].color))||vs[0];activeColors[id]=initial.color;paintVariant(id,initial);
      }
      if(isShoe(p))renderShoeSizes(p);
    };
    window.addToCart=function(id){
      const p=appState.products.find(x=>x.id===id);if(!p)return;if(p.finished){showToast('هذا المنتج منتهي ولا يمكن إضافته إلى السلة.','warning');return}
      const color=activeColors[id]||(p.colorVariants&&p.colorVariants[0]&&p.colorVariants[0].color)||'',v=(p.colorVariants||[]).find(x=>x.color===color),size=selectedProductSizes[id]||(p.sizes||[])[0]||'Standard';
      if(isShoe(p)&&(p.colorVariants&&p.colorVariants.length>0)&&(!v||quantityFor(v,size)<1)){showToast('هذه النمرة غير متوفرة بهذا اللون حالياً.','error');return}
      const image=v&&(v.thumbnail||(v.images||[])[0])||p.image,found=cart.find(x=>x.productId===id&&x.size===size&&(x.color||'')===color),available=isShoe(p)&&p.colorVariants&&p.colorVariants.length>0?quantityFor(v,size):Infinity;
      if(found){if(found.qty+1>available){showToast('الكمية المطلوبة أكبر من المخزون المتوفر لهذا اللون والنمرة.','error');return}found.qty++}
      else cart.push({productId:p.id,sku:p.sku,title:p.title+(color?' - '+color:''),price:p.price,image,size,color,qty:1});
      saveCart();showToast('تمت إضافة "'+p.title+'"'+(color?' - '+color:'')+'، نمرة '+size+' إلى السلة.');
    };
    const updateOriginal=window.updateCartQty;
    window.updateCartQty=function(index,delta){
      const item=cart[index],p=item&&appState.products.find(x=>x.id===item.productId);
      if(delta>0&&isShoe(p)){const v=(p.colorVariants||[]).find(x=>x.color===item.color);if(item.qty+delta>quantityFor(v,item.size)){showToast('وصلت للكمية المتوفرة من هذا اللون والنمرة.','error');return}}
      updateOriginal.call(this,index,delta);
    };
    window.addArchivedImageGroupsToProduct = function(groups,category,price,productName) {
       if(!Array.isArray(groups)||!groups.length)return;
       const allImages=groups.flatMap(group=>(group.images||[]).map(url=>({url,color:String(group.color||'').trim(),cover:false})));
       if(!allImages.length)return;
       $('prod-category').value=category||'ملابس رياضية';
       $('prod-category').dispatchEvent(new Event('change',{bubbles:true}));
       updateShoeVisibility();
       if(productName)$('prod-title').value=productName;
       if(price!=null&&Number(price)>0)$('prod-price').value=Number(price);
       draft=allImages;
       $('prod-image').value=allImages[0].url;
       const preview=$('prod-image-preview');if(preview){preview.src=allImages[0].url;preview.classList.remove('hidden')}
       renderDraft();
       document.querySelector('#admin-tab-btn-products')?.click();
       $('admin-product-form')?.scrollIntoView({behavior:'smooth',block:'start'});
       showToast('تم نقل '+draft.length+' صورة إلى نموذج إضافة المنتج. تقسيم الألوان اختياري؛ أكمل البيانات الأساسية واحفظ.');
     };
  window.addArchivedImagesToProduct = function(images,color,category,price,productName) {
      if (!Array.isArray(images) || !images.length) return;
      const targetCategory = category || 'أحذية';
      if (draft.length && !confirm('سيتم إضافة صور الأرشيف إلى الصور الموجودة حالياً في نموذج المنتج. هل تريد المتابعة؟')) return;
      const firstImageForProduct = draft.length === 0;
      $('prod-category').value = targetCategory;
      $('prod-category').dispatchEvent(new Event('change',{bubbles:true}));
      updateShoeVisibility();
      if (productName && $('prod-title') && !$('prod-title').value.trim()) $('prod-title').value = productName;
      if (price != null && Number(price) > 0 && $('prod-price') && !$('prod-price').value) $('prod-price').value = Number(price);
      const hasCover = draft.some(item => key(item.color) === key(color) && item.cover);
      images.forEach((url,index) => draft.push({url,color,cover:!hasCover && index===0}));
      if(firstImageForProduct && $('prod-image')) {
        $('prod-image').value = images[0];
        const preview=$('prod-image-preview');
        if(preview){preview.src=images[0];preview.classList.remove('hidden');}
      }
      renderDraft();
      showToast('تمت إضافة '+images.length+' صورة من الأرشيف إلى نموذج المنتج. تم تعبئة الصورة الرئيسية والاسم والسعر المحفوظين إن كانا متوفرين؛ أكمل المقاسات والمخزون واحفظ المنتج.');
    };
    updateShoeVisibility();
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',install);else install();
})();