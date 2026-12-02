(() => {
  let draft = [];
  let activeColors = {};
  const $ = id => document.getElementById(id);
  const esc = s => String(s || '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  function renderDraft() {
    const host = $('product-color-images-list'); if (!host) return;
    host.innerHTML = draft.map((x,i) => '<div class="flex items-center gap-3 bg-dark-900 border border-dark-600 rounded-xl p-2"><img src="'+esc(x.url)+'" class="w-16 h-16 rounded-lg object-cover"><div class="flex-1 min-w-0"><input data-i="'+i+'" class="color-name w-full bg-dark-800 border border-dark-600 rounded-lg px-2 py-1.5 text-xs text-white" value="'+esc(x.color)+'" placeholder="اسم اللون"><label class="text-[11px] text-gray-400 flex items-center gap-2"><input type="radio" name="color-cover" data-cover="'+i+'" '+(x.cover?'checked':'')+'> صورة اللون المصغّرة</label></div><button type="button" data-remove="'+i+'" class="text-red-400 px-2">حذف</button></div>').join('');
    host.querySelectorAll('.color-name').forEach(el => el.addEventListener('input',()=>draft[+el.dataset.i].color=el.value));
    host.querySelectorAll('[data-cover]').forEach(el => el.addEventListener('change',()=>{const i=+el.dataset.cover,k=(draft[i].color||'').trim().toLowerCase();draft.forEach((x,j)=>{if((x.color||'').trim().toLowerCase()===k)x.cover=j===i});renderDraft()}));
    host.querySelectorAll('[data-remove]').forEach(el=>el.addEventListener('click',()=>{draft.splice(+el.dataset.remove,1);renderDraft()}));
  }
  function variantsFromDraft() {
    const groups = new Map();
    draft.forEach(x=>{const color=(x.color||'').trim();if(!color)return;const key=color.toLowerCase();if(!groups.has(key))groups.set(key,{color,thumbnail:'',images:[]});const g=groups.get(key);g.images.push(x.url);if(x.cover||!g.thumbnail)g.thumbnail=x.url});
    return Array.from(groups.values());
  }
  async function uploadFiles(input) {
    const files=Array.from(input.files||[]);if(!files.length)return;
    if(typeof supabaseClient==='undefined')return showToast('تعذر الاتصال بخدمة التخزين.','error');
    const {data:sessionData}=await supabaseClient.auth.getSession();
    if(!sessionData.session){showToast('سجّل دخول حساب الإدارة من تبويب الصور والريلز أولاً.','error');input.value='';return}
    for(const file of files){
      if(!file.type.startsWith('image/')){showToast('تم تجاهل ملف غير صوري: '+file.name,'warning');continue}
      if(file.size>12*1024*1024){showToast('تم تجاهل صورة أكبر من 12MB: '+file.name,'warning');continue}
      const ext=(file.name.split('.').pop()||'jpg').toLowerCase().replace(/[^a-z0-9]/g,'')||'jpg';
      const path='image/'+Date.now()+'-'+Math.random().toString(36).slice(2,10)+'.'+ext;
      const {data,error}=await supabaseClient.storage.from('huwayda-media').upload(path,file,{cacheControl:'3600',upsert:false,contentType:file.type||'image/jpeg'});
      if(error){showToast('فشل رفع '+file.name+': '+error.message,'error');continue}
      const {data:pub}=supabaseClient.storage.from('huwayda-media').getPublicUrl(data.path);
      draft.push({url:pub.publicUrl,color:'',cover:false});
    }
    renderDraft();input.value='';showToast('تم رفع الصور. اكتب لون كل صورة وحدد صورة مصغّرة لكل لون.');
  }
  function paintVariant(productId,variant) {
    const main=$('modal-main-img'),gallery=$('product-color-gallery');if(main)main.src=(variant.images||[])[0]||variant.thumbnail;
    if(gallery){gallery.innerHTML=(variant.images||[]).map((url,i)=>'<img data-img="'+esc(url)+'" src="'+esc(url)+'" class="w-20 h-20 rounded-xl object-cover border '+(i===0?'border-fire-red':'border-dark-600')+' cursor-pointer">').join('');gallery.querySelectorAll('[data-img]').forEach(el=>el.addEventListener('click',()=>{if(main)main.src=el.dataset.img}))}
    const picker=$('product-color-picker');if(picker)picker.querySelectorAll('button').forEach(btn=>{const yes=btn.dataset.color===variant.color;btn.querySelector('img').classList.toggle('border-fire-red',yes);btn.querySelector('img').classList.toggle('border-dark-600',!yes)});
  }
  window.selectProductColorVariant=(id,color)=>{const p=appState.products.find(x=>x.id===id),v=p&&p.colorVariants&&p.colorVariants.find(x=>x.color===color);if(!v)return;activeColors[id]=color;paintVariant(id,v)};
  function install() {
    const form=$('admin-product-form');if(!form||form.dataset.colorVariantInit)return;form.dataset.colorVariantInit='1';
    const image2=$('prod-image2')&&$('prod-image2').parentElement;
    if(image2){const panel=document.createElement('div');panel.className='md:col-span-3 bg-dark-900/70 border border-dark-600 rounded-xl p-4';panel.innerHTML='<label class="block text-xs font-bold text-gray-200 mb-2">صور متعددة حسب اللون</label><p class="text-[11px] text-gray-400 mb-3">ارفع مجموعة صور دفعة واحدة، ثم اكتب لون كل صورة واختر صورة مصغّرة من الصور المرفوعة نفسها.</p><input type="file" id="product-color-images-input" accept="image/*" multiple class="w-full bg-dark-800 border border-dark-600 rounded-xl px-3 py-2 text-xs text-white"><div id="product-color-images-list" class="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-3"></div>';image2.insertAdjacentElement('afterend',panel);$('product-color-images-input').addEventListener('change',e=>uploadFiles(e.target))}
    const save=window.saveProduct,edit=window.editProduct,open=window.openProductModal,reset=window.resetProductForm;
    window.saveProduct=function(e){const id=$('edit-product-id').value,old=id&&appState.products.find(p=>p.id===id),vs=draft.length?variantsFromDraft():(old&&old.colorVariants||[]);if(vs.length)$('prod-image').value=vs[0].thumbnail||vs[0].images[0];save.call(this,e);if(vs.length){const p=id?appState.products.find(x=>x.id===id):appState.products[0];if(p){p.colorVariants=vs;p.image=vs[0].thumbnail||vs[0].images[0];saveState();renderAdminAll()}}draft=[];renderDraft()};
    window.editProduct=function(id){edit.call(this,id);const p=appState.products.find(x=>x.id===id);draft=(p&&p.colorVariants||[]).flatMap(v=>(v.images||[]).map((url,i)=>({url,color:v.color,cover:url===v.thumbnail||(!v.thumbnail&&i===0)})));renderDraft()};
    window.resetProductForm=function(){reset.call(this);draft=[];renderDraft()};
    window.openProductModal=function(id){open.call(this,id);const p=appState.products.find(x=>x.id===id),vs=p&&p.colorVariants;if(!vs||!vs.length)return;const size=$('modal-size-options');if(!size)return;const box=document.createElement('div');box.id='product-color-picker';box.className='mb-5';box.innerHTML='<p class="text-xs font-bold text-gray-300 mb-2">اختر اللون:</p><div class="flex flex-wrap gap-3">'+vs.map(v=>'<button type="button" data-color="'+esc(v.color)+'" class="flex flex-col items-center gap-1 text-[11px] font-bold"><img src="'+esc(v.thumbnail||v.images[0])+'" class="w-14 h-14 rounded-xl object-cover border-2 border-dark-600"><span>'+esc(v.color)+'</span></button>').join('')+'</div><div id="product-color-gallery" class="flex gap-3 overflow-x-auto mt-3"></div>';size.parentElement.parentElement.insertBefore(box,size.parentElement);box.querySelectorAll('[data-color]').forEach(btn=>btn.addEventListener('click',()=>window.selectProductColorVariant(id,btn.dataset.color)));const initial=vs.find(v=>v.color===(activeColors[id]||vs[0].color))||vs[0];activeColors[id]=initial.color;paintVariant(id,initial)};
    window.addToCart=function(id){const p=appState.products.find(x=>x.id===id);if(!p)return;const color=activeColors[id]||(p.colorVariants&&p.colorVariants[0]&&p.colorVariants[0].color)||'',size=selectedProductSizes[id]||(p.sizes||[])[0]||'Standard',v=(p.colorVariants||[]).find(x=>x.color===color),image=v&&(v.thumbnail||v.images[0])||p.image,found=cart.find(x=>x.productId===id&&x.size===size&&(x.color||'')===color);if(found)found.qty++;else cart.push({productId:id,sku:p.sku,title:p.title+(color?' - '+color:''),price:p.price,image,size,color,qty:1});saveCart();showToast('تمت إضافة "'+p.title+'"'+(color?' - '+color:'')+' إلى السلة')};
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',install);else install();
})();