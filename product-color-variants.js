(() => {
  let draft = [], colorStock = {}, activeColors = {};
  const $ = id => document.getElementById(id);
  const sizesByType = {
    women: Array.from({length:6}, (_,i)=>String(36+i)),
    men: Array.from({length:6}, (_,i)=>String(40+i)),
    kids: Array.from({length:16}, (_,i)=>String(20+i))
  };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const key = s => String(s || '').trim().toLowerCase();
  const shoeForm = () => $('prod-category') && $('prod-category').value === 'أحذية';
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
      '<img src="'+esc(x.url)+'" class="w-16 h-16 rounded-lg object-cover shrink-0" alt="">' +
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
  async function importProductImagesZip(input) {
    const file = input.files && input.files[0];
    const status = $('product-images-zip-status');
    if (!file) return;
    const say = message => { if (status) status.textContent = message; };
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
      say('جاري قراءة الملف المضغوط...');
      const zip = await window.JSZip.loadAsync(file);
      const imageEntries = Object.values(zip.files).filter(entry => {
        if (entry.dir) return false;
        const ext = entry.name.split('.').pop().toLowerCase();
        return ['jpg','jpeg','png','webp','gif','avif'].includes(ext);
      });
      if (!imageEntries.length) {
        say('ما لقينا صور داخل ملف ZIP.');
        input.value = '';
        return;
      }
      const totalBytes = imageEntries.reduce((sum, entry) => sum + (entry._data && entry._data.uncompressedSize || 0), 0);
      if (totalBytes > 250 * 1024 * 1024) {
        say('مجموع الصور بعد فك الضغط أكبر من 250MB. قسّم الملف.');
        input.value = '';
        return;
      }
      const paths = imageEntries.map(entry => entry.name.split('/').filter(Boolean));
      const first = paths[0] && paths[0][0];
      const hasSingleRoot = paths.length > 0 && paths.every(parts => parts.length > 1 && parts[0] === first);
      const grouped = new Map();
      for (let i = 0; i < imageEntries.length; i++) {
        const entry = imageEntries[i];
        const parts = paths[i].slice(hasSingleRoot ? 1 : 0);
        const color = parts.length > 1 ? parts[parts.length - 2] : '';
        const blob = await entry.async('blob');
        const ext = entry.name.split('.').pop().toLowerCase();
        const mime = ({jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',webp:'image/webp',gif:'image/gif',avif:'image/avif'})[ext] || 'application/octet-stream';
        const imageFile = new File([blob], parts[parts.length - 1] || ('image-' + i + '.' + ext), {type:mime});
        const groupKey = key(color);
        if (!grouped.has(groupKey)) grouped.set(groupKey, {color, files:[]});
        grouped.get(groupKey).files.push(imageFile);
      }
      let uploaded = 0, groupIndex = 0;
      for (const group of grouped.values()) {
        groupIndex++;
        say('جاري رفع المجموعة ' + groupIndex + ' من ' + grouped.size + ' — ' + group.files.length + ' صورة...');
        uploaded += Number(await uploadFiles({files:group.files, value:''}, group.color) || 0);
      }
      say('اكتمل الرفع: ' + uploaded + ' من ' + imageEntries.length + ' صورة. راجع الصور ومجموعات الألوان قبل حفظ المنتج.');
      if (uploaded) showToast('تم رفع ' + uploaded + ' صورة من ملف ZIP وإضافتها لمسودة المنتج.');
      else showToast('لم يتم رفع أي صورة. راجع رسائل الأخطاء.', 'warning');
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
    const main=$('modal-main-img'),gallery=$('product-color-gallery');
    if(main)main.src=v.thumbnail||(v.images||[])[0]||'';
    if(gallery){gallery.innerHTML=(v.images||[]).map((url,i)=>'<img data-img="'+esc(url)+'" src="'+esc(url)+'" class="w-20 h-20 rounded-xl object-cover border '+(i===0?'border-fire-red':'border-dark-600')+' cursor-pointer" alt="">').join('');gallery.querySelectorAll('[data-img]').forEach(el=>el.addEventListener('click',()=>{if(main)main.src=el.dataset.img}))}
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
      colorPanel.innerHTML='<label class="block text-xs font-bold text-gray-200 mb-2">صور المنتج ومجموعات الألوان</label><p class="text-[11px] text-gray-400 mb-3">ارفع صوراً كثيرة دفعة واحدة، ثم اكتب اسم اللون لكل صورة. بعد تجميع اللون ستجد خيار إضافة صور أخرى من زوايا مختلفة لنفس اللون.</p><input type="file" id="product-color-images-input" accept="image/*" multiple class="w-full bg-dark-800 border border-dark-600 rounded-xl px-3 py-2 text-xs text-white"><div class="mt-4 border-t border-dark-700 pt-4"><label class="block text-xs font-bold text-fire-orange mb-2">أو ارفع ZIP لصور هذا المنتج</label><p class="text-[11px] text-gray-400 mb-2">اختر ZIP لمنتج واحد. إذا وضعت الصور داخل مجلدات فرعية، سيُستخدم اسم المجلد كمجموعة لون. كل الصور ستظهر هنا قبل حفظ المنتج.</p><input type="file" id="product-images-zip" accept=".zip,application/zip" class="w-full bg-dark-800 border border-dark-600 rounded-xl px-3 py-2 text-xs text-white"><p id="product-images-zip-status" class="text-[11px] text-gray-400 mt-2" aria-live="polite"></p></div><div id="product-color-images-list" class="space-y-3 mt-3"></div>';
      const image2=$('prod-image2')&&$('prod-image2').parentElement;if(image2)image2.insertAdjacentElement('afterend',colorPanel);else form.appendChild(colorPanel);
      $('product-color-images-input').addEventListener('change',e=>uploadFiles(e.target,''));
      $('product-images-zip').addEventListener('change',e=>importProductImagesZip(e.target));
      $('shoe-type').addEventListener('change',()=>renderShoeAdminSizes());
      $('prod-category').addEventListener('change',updateShoeVisibility);
    }
    function renderShoeAdminSizes(checked){
      const type=$('shoe-type').value,list=sizesByType[type]||sizesByType.women,selected=checked||list;
      $('shoe-size-checkboxes').innerHTML=list.map(s=>'<label class="flex items-center justify-center gap-1 bg-dark-800 border border-dark-600 rounded-lg p-2 text-xs text-white"><input type="checkbox" data-shoe-size value="'+s+'" '+(selected.includes(s)?'checked':'')+'> '+s+'</label>').join('');
      $('shoe-size-checkboxes').querySelectorAll('[data-shoe-size]').forEach(el=>el.addEventListener('change',()=>{$('prod-sizes').value=adminSizes().join(', ');renderDraft()}));
      $('prod-sizes').value=adminSizes().join(', ');renderDraft();
    }
    function updateShoeVisibility(){
      const shoe=shoeForm();$('shoe-admin-options').classList.toggle('hidden',!shoe);sizeField.classList.toggle('hidden',shoe);$('prod-sizes').required=!shoe;
      if(shoe&&!$('shoe-size-checkboxes').children.length)renderShoeAdminSizes();
    }
    const saveOriginal=window.saveProduct,editOriginal=window.editProduct,openOriginal=window.openProductModal,resetOriginal=window.resetProductForm;
    window.saveProduct=function(e){
      const id=$('edit-product-id').value,old=id&&appState.products.find(p=>p.id===id),shoe=shoeForm(),shoeType=$('shoe-type').value,selected=shoe?adminSizes():[];
      const variants=draft.length?variantsFromDraft(old&&old.colorVariants||[]):(old&&old.colorVariants||[]);
      if(shoe){
        if(!selected.length){showToast('اختر نمرة أوروبية واحدة على الأقل.','error');e.preventDefault();return}
        if(!variants.length){showToast('ارفع صور الحذاء واجمعها حسب اللون أولاً.','error');e.preventDefault();return}
        for(const v of variants){const st=colorStock[key(v.color)]||{mode:v.stockMode||'common',commonQuantity:v.commonQuantity||0};if(st.mode==='common'&&Number(st.commonQuantity||0)<1){showToast('حدد كمية أكبر من صفر للون '+v.color+'.','error');e.preventDefault();return}}
        $('prod-sizes').value=selected.join(', ');
      }
      if(variants.length)$('prod-image').value=variants[0].thumbnail||variants[0].images[0];
      const result=saveOriginal.call(this,e);
      const p=id?appState.products.find(x=>x.id===id):appState.products[0];
      if(p&&variants.length){p.colorVariants=variants;p.image=variants[0].thumbnail||variants[0].images[0]}
      if(p&&shoe){p.shoeType=shoeType;p.sizes=selected}
      if(p){saveState();renderAdminAll()}
      draft=[];colorStock={};renderDraft();return result;
    };
    window.editProduct=function(id){
      editOriginal.call(this,id);const p=appState.products.find(x=>x.id===id);
      draft=(p&&p.colorVariants||[]).flatMap(v=>(v.images||[]).map((url,i)=>({url,color:v.color,cover:url===v.thumbnail||(!v.thumbnail&&i===0)})));
      colorStock={};(p&&p.colorVariants||[]).forEach(v=>{colorStock[key(v.color)]={mode:v.stockMode||'common',commonQuantity:Number(v.commonQuantity||0),bySize:{...(v.stockBySize||{})}}});
      if(isShoe(p)){$('shoe-type').value=p.shoeType||'women';renderShoeAdminSizes(p.sizes||sizesByType[$('shoe-type').value])}
      updateShoeVisibility();renderDraft();
    };
    window.resetProductForm=function(){
      resetOriginal.call(this);draft=[];colorStock={};$('shoe-type').value='women';renderShoeAdminSizes();updateShoeVisibility();renderDraft();
    };
    window.openProductModal=function(id){
      openOriginal.call(this,id);const p=appState.products.find(x=>x.id===id),vs=p&&p.colorVariants||[];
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
      const p=appState.products.find(x=>x.id===id);if(!p)return;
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
    updateShoeVisibility();
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',install);else install();
})();