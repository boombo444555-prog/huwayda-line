/* Huwayda Line — owner-only Stilo sorting inbox. No product imports or full-state writes. */
(()=>{
'use strict';
const $=id=>document.getElementById(id),esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),fmt=n=>Number(n||0).toLocaleString('ar-PS');
let host,open=false,busy=false,snapshot=null,page=1,selected=new Map(),filters={status:'all',source:'',category:'',search:''};
const pageSize=24,source=p=>String(p.stiloSourceCategory||'تصنيف غير مسجل'),cats=()=>snapshot?.categories||[],products=()=>Array.isArray(snapshot?.products)?snapshot.products.filter(p=>p.importSource==='stilo'):[],cat=id=>cats().find(c=>c.id===id);
function classification(p){const c=cat(p.category);return !c?'missing':c.parentId?'sub':'root'}
function path(c){let result=[],seen=new Set();while(c&&!seen.has(c.id)){seen.add(c.id);result.unshift(c.name||c.id);c=cat(c.parentId)}return result.join(' / ')}
function groups(){const m=new Map();products().forEach(p=>m.set(source(p),(m.get(source(p))||0)+1));return [...m].sort((a,b)=>b[1]-a[1])}
function filtered(){const q=filters.search.trim().toLowerCase();return products().filter(p=>(filters.status==='all'||classification(p)===filters.status)&&(!filters.source||(filters.source.startsWith('family:')?source(p).includes(filters.source.slice(7)):source(p)===filters.source))&&(!filters.category||p.category===filters.category)&&(!q||[p.title,p.sku,p.importSourceId,p.barcode].some(v=>String(v||'').toLowerCase().includes(q))))}
function photo(p){try{const u=new URL(p.image||p.images?.[0]||'',location.href);return ['https:','http:'].includes(u.protocol)?u.href:''}catch{return ''}}
const inputClass='w-full bg-dark-900 border border-dark-600 text-white rounded-xl p-2.5 text-sm',btnClass='bg-dark-700 border border-dark-600 px-3 py-2 rounded-xl text-sm font-bold';
const options=(values,placeholder)=>'<option value="">'+esc(placeholder)+'</option>'+values.map(([v,l])=>'<option value="'+esc(v)+'">'+esc(l)+'</option>').join('');
function setOptions(id,values,placeholder,value){const el=$(id);if(!el)return;const html=options(values,placeholder);if(el.innerHTML!==html)el.innerHTML=html;if([...el.options].some(x=>x.value===value))el.value=value;else el.value=''}
function statusText(msg,error=false){const e=$('stilo-sort-msg');if(e){e.textContent=msg;e.style.color=error?'#ef4444':''}}
function setBusy(value){busy=value;host?.querySelectorAll('[data-sort-write], [data-sort-refresh]').forEach(b=>b.disabled=value);if(host)host.setAttribute('aria-busy',String(value))}
function render(){
 if(!open||!snapshot)return;
 const pp=products(), counts={all:pp.length,missing:0,root:0,sub:0};pp.forEach(p=>counts[classification(p)]++);
 host.querySelectorAll('[data-sort-status]').forEach(el=>{const k=el.dataset.sortStatus;el.textContent=({all:'الكل',missing:'بدون قسم صالح',root:'قسم رئيسي فقط',sub:'ضمن قسم فرعي'})[k]+' · '+fmt(counts[k]);el.style.borderColor=filters.status===k?'#f97316':'';el.setAttribute('aria-pressed',String(filters.status===k))});
 const choices=cats().map(c=>[c.id,path(c)]).sort((a,b)=>a[1].localeCompare(b[1],'ar'));
 setOptions('stilo-sort-source',[['family:ملابس','كل الملابس ('+fmt(pp.filter(p=>source(p).includes('ملابس')).length)+')'],['family:حذية','كل الأحذية ('+fmt(pp.filter(p=>source(p).includes('حذية')).length)+')'],...groups().map(([s,n])=>[s,s+' ('+fmt(n)+')'])],'كل تصنيفات ستيلو',filters.source);
 setOptions('stilo-sort-category',choices,'كل أقسام المتجر',filters.category);
 const target=$('stilo-sort-target').value,parent=$('stilo-sort-parent').value;
 setOptions('stilo-sort-target',choices,'اختر القسم الموجود',target);
 setOptions('stilo-sort-parent',choices,'قسم رئيسي جديد',parent);
 const matches=filtered(),max=Math.max(1,Math.ceil(matches.length/pageSize));page=Math.min(page,max);
 $('stilo-sort-results').textContent=fmt(matches.length)+' منتج مطابق · '+fmt(selected.size)+' محدد';
 $('stilo-sort-pages').textContent=fmt(page)+' / '+fmt(max);
 $('stilo-sort-prev').disabled=page<=1;$('stilo-sort-next').disabled=page>=max;
 $('stilo-sort-list').innerHTML=matches.slice((page-1)*pageSize,page*pageSize).map(p=>{
 const img=photo(p),c=cat(p.category),label=c?path(c):'بدون قسم صالح';
 return '<label class="flex gap-3 bg-dark-900 border border-dark-600 rounded-xl p-2 items-center cursor-pointer"><input type="checkbox" class="w-5 h-5 shrink-0" data-sort-product="'+esc(p.id)+'" '+(selected.has(String(p.id))?'checked':'')+'>'+(img?'<img src="'+esc(img)+'" alt="" loading="lazy" decoding="async" class="rounded-lg w-16 h-16 object-cover shrink-0">':'')+'<span class="min-w-0 flex-1"><span class="block text-sm font-bold text-white break-words">'+esc(p.title||p.sku||p.id)+'</span><span class="block text-xs text-gray-400">'+esc(source(p))+'</span><span class="block text-xs '+(c?'text-gray-300':'text-amber-400')+'">'+esc(label)+'</span><span class="block text-[11px] text-gray-500">'+esc(p.sku||'')+'</span></span></label>'
 }).join('')||'<p class="text-center text-gray-400 p-5">لا توجد منتجات مطابقة.</p>';
 $('stilo-sort-selectall').textContent='تحديد كل نتائج الفلتر ('+fmt(matches.length)+')';
 $('stilo-sort-move').textContent='نقل المحدد ('+fmt(selected.size)+')';
 $('stilo-sort-create').textContent=selected.size?'إنشاء القسم ونقل المحدد ('+fmt(selected.size)+')':'إنشاء القسم فقط';
 setBusy(busy)
}
async function loadCatalog(useApp=false){
 if(typeof isHuwaydaStaffMode==='function'&&isHuwaydaStaffMode())throw Error('هذا القسم متاح لمالك المتجر فقط.');
 const {data:{session}}=await supabaseClient.auth.getSession();if(!session?.user)throw Error('سجّل دخول مالك المتجر أولاً.');
 const {data,error}=await supabaseClient.from('storefront_state').select('state').eq('id','main').single();
 if(error||!Array.isArray(data?.state?.products))throw Error('تعذر قراءة الكتالوج من السيرفر.');
 snapshot=data.state;selected.clear();
 if(useApp){appState=data.state;ensureStoreCategories();cacheHuwaydaState();try{renderAll();renderAdminAll()}catch(e){console.warn('Stilo sorting: refresh display',e)}}
 render()
}
async function refresh(){if(busy)return;setBusy(true);try{await loadCatalog();statusText('تم تحديث السلة من قاعدة البيانات.')}catch(e){statusText(e.message,true)}finally{setBusy(false)}}
function clearSelection(){selected.clear();page=1;render()}
function suggestedParent(s){
 const isShoe=/حذية|حذاء|سنيكرز/.test(s);if(isShoe){
 const root=cats().find(c=>c.id==='أحذية')||cats().find(c=>!c.parentId&&/حذية/.test(c.name));
 if(root){const regex=/نسائي/.test(s)?/نسائ|ستاتي/:/رجالي/.test(s)?/رجال/:/طفال/.test(s)?/طفال/:/كلا/.test(s)?/كلا|مشترك/:null;
 return (regex&&cats().find(c=>c.parentId===root.id&&regex.test(c.name)))?.id||root.id;}
 }
 if(/ملابس/.test(s))return cats().find(c=>!c.parentId&&/ملابس ستاتية|ملابس نسائية/.test(c.name))?.id||'';
 return ''
}
function suggest(){if(!filters.source)return;const s=filters.source.replace(/^family:/,'');$('stilo-sort-name').value=s.split(/\s*[-–—]\s*/).pop();$('stilo-sort-parent').value=suggestedParent(s)}
async function write(create){
 if(busy||!snapshot)return;
 const name=create?$('stilo-sort-name').value.trim():null,parent=create?$('stilo-sort-parent').value:null,target=create?null:$('stilo-sort-target').value;
 if(create&&!name)return statusText('اكتب اسم القسم الجديد.',true);
 if(!create&&(!target||!selected.size))return statusText('حدد المنتجات واختر القسم المطلوب.',true);
 const n=selected.size,label=create?name:path(cat(target));
 if(!window.confirm((create?'إنشاء قسم «'+label+'»':'نقل المنتجات إلى «'+label+'»')+(n?' ونقل '+fmt(n)+' منتج إليه؟':'؟')+' لن يتم حذف أي منتج.'))return;
 setBusy(true);statusText('جاري حفظ التصنيف على السيرفر…');
 try{
 const {data,error}=await supabaseClient.rpc('hl_stilo_sort_products',{p_selected:[...selected.values()],p_target:target,p_new_name:name,p_parent:parent});
 if(error)throw Error(error.message);
 selected.clear();
 try{await loadCatalog(true);statusText('تم الحفظ: '+fmt(data?.moved)+' منتج. '+(create?'تم إنشاء القسم.':''));}
 catch{statusText('تم الحفظ على السيرفر. اضغط تحديث السلة لتحديث العرض.');}
 if(create){$('stilo-sort-name').value='';if(data?.category_id)$('stilo-sort-target').value=data.category_id;}
 try{showToast('تم حفظ تصنيف منتجات ستيلو.')}catch{}
 }catch(e){statusText('تعذر الحفظ: '+e.message+' · حدّث السلة إذا تغيّرت البيانات.',true)}finally{setBusy(false);render()}
}
async function autoPlan(assign){
 if(busy||!snapshot)return;
 setBusy(true);statusText('جاري إعداد معاينة شجرة الأقسام…');
 try{
 const {data:preview,error}=await supabaseClient.rpc('hl_stilo_auto_categories',{p_apply:false,p_assign:assign});
 if(error)throw Error(error.message);
 const list=(preview.groups||[]).map(g=>g.source+' ← '+g.target+' ('+fmt(g.eligible)+' جاهز)').join('\n');
 if(!window.confirm('معاينة إنشاء الأقسام من ستيلو\nأقسام جديدة: '+fmt(preview.created)+'\n'+(assign?'منتجات جاهزة للفرز: '+fmt(preview.eligible):'إنشاء وربط الأقسام فقط، دون نقل البضاعة الحالية')+'\n\n'+list+'\n\nتأكيد؟ لن تتغير المنتجات المصنفة مسبقاً ضمن أقسام فرعية.')){statusText('تم إلغاء العملية دون تغيير البيانات.');return;}
 const {data,error:applyError}=await supabaseClient.rpc('hl_stilo_auto_categories',{p_apply:true,p_assign:assign});if(applyError)throw Error(applyError.message);
 try{await loadCatalog(true);statusText('تم إنشاء '+fmt(data.created)+' قسم ونقل '+fmt(data.assigned)+' منتج. تم حفظ ربط التصنيفات للمزامنة القادمة.');}catch{statusText('تم الحفظ على السيرفر. اضغط تحديث السلة لتحديث العرض.');}
 try{showToast('تم حفظ شجرة تصنيفات ستيلو.')}catch{}
 }catch(e){statusText('تعذر إعداد التصنيف: '+e.message,true)}finally{setBusy(false);render()}
}
function mount(){
 const parent=$('admin-tab-products');if(!parent||$('stilo-sort-inbox'))return;
 host=document.createElement('section');host.id='stilo-sort-inbox';host.dir='rtl';host.className='bg-dark-800 border border-dark-600 rounded-2xl p-4 space-y-3';
 host.innerHTML='<div class="flex flex-wrap justify-between items-center gap-2"><div><h3 class="font-black text-lg text-white">سلة فرز منتجات ستيلو</h3><p class="text-xs text-gray-400">عرض البضاعة المستوردة حسب تصنيف المورد وربطها بأقسام متجرك.</p></div><button type="button" id="stilo-sort-toggle" class="bg-fire-gradient text-white font-bold rounded-xl px-4 py-2">فتح سلة الفرز</button></div>'+
 '<div id="stilo-sort-body" class="hidden space-y-3"><div class="bg-dark-900 border border-dark-600 p-3 rounded-xl space-y-2"><strong class="block text-sm">أقسام ستيلو الجاهزة</strong><div class="flex flex-wrap gap-2"><button type="button" id="stilo-sort-auto-create" data-sort-write class="'+btnClass+'">معاينة وإنشاء الأقسام فقط</button><button type="button" id="stilo-sort-auto-assign" data-sort-write class="bg-fire-gradient text-white px-3 py-2 rounded-xl text-sm font-bold">معاينة وإنشاء وتوزيع تلقائي</button></div><p class="text-xs text-gray-400">ربط الأقسام الحالية وإنشاء الناقص؛ لا تُنقل البضاعة المصنفة مسبقاً في قسم فرعي.</p></div><div class="flex flex-wrap gap-2">'+['all','missing','root','sub'].map(k=>'<button type="button" data-sort-status="'+k+'" class="'+btnClass+'"></button>').join('')+'</div>'+
 '<div class="grid sm:grid-cols-3 gap-2"><select id="stilo-sort-source" aria-label="تصنيف ستيلو" class="'+inputClass+'"></select><select id="stilo-sort-category" aria-label="قسم المتجر" class="'+inputClass+'"></select><input id="stilo-sort-search" placeholder="بحث باسم أو كود المنتج" class="'+inputClass+'"></div>'+
 '<div class="flex flex-wrap gap-2 items-center"><button type="button" id="stilo-sort-selectall" class="'+btnClass+'">تحديد النتائج</button><button type="button" id="stilo-sort-clear" class="'+btnClass+'">إلغاء التحديد</button><button type="button" id="stilo-sort-refresh" data-sort-refresh class="'+btnClass+'">تحديث السلة</button><span id="stilo-sort-results" aria-live="polite" class="text-xs text-gray-400"></span></div>'+
 '<div class="grid sm:grid-cols-2 gap-2 bg-dark-900 p-3 rounded-xl"><div><label class="text-xs text-gray-400">نقل إلى قسم موجود<select id="stilo-sort-target" class="'+inputClass+' mt-1"></select></label><button type="button" id="stilo-sort-move" data-sort-write class="w-full bg-fire-gradient text-white font-bold rounded-xl p-2 mt-2">نقل المحدد</button></div><div class="space-y-2"><label class="block text-xs text-gray-400">إنشاء قسم جديد<input id="stilo-sort-name" maxlength="100" placeholder="اسم القسم الجديد" class="'+inputClass+' mt-1"></label><label class="block text-xs text-gray-400">القسم الأب<select id="stilo-sort-parent" class="'+inputClass+' mt-1"></select></label><button type="button" id="stilo-sort-create" data-sort-write class="w-full '+btnClass+'">إنشاء القسم</button></div></div>'+
 '<p id="stilo-sort-msg" class="text-sm text-gray-300" role="status"></p><div id="stilo-sort-list" class="grid gap-2 sm:grid-cols-2"></div><div class="flex justify-center gap-3 items-center"><button type="button" id="stilo-sort-prev" class="'+btnClass+'">السابق</button><span id="stilo-sort-pages" class="text-sm"></span><button type="button" id="stilo-sort-next" class="'+btnClass+'">التالي</button></div></div>';
 parent.prepend(host);
 $('stilo-sort-toggle').addEventListener('click',async()=>{open=!open;$('stilo-sort-body').classList.toggle('hidden',!open);$('stilo-sort-toggle').textContent=open?'إغلاق السلة':'فتح سلة الفرز';if(open)await refresh()});
 host.querySelectorAll('[data-sort-status]').forEach(b=>b.addEventListener('click',()=>{if(busy)return;filters.status=b.dataset.sortStatus;clearSelection()}));
 $('stilo-sort-source').addEventListener('change',e=>{filters.source=e.target.value;clearSelection();suggest()});
 $('stilo-sort-category').addEventListener('change',e=>{filters.category=e.target.value;clearSelection()});
 $('stilo-sort-search').addEventListener('input',e=>{filters.search=e.target.value;clearSelection()});
 $('stilo-sort-list').addEventListener('change',e=>{const id=e.target.dataset.sortProduct;if(!id||busy)return;const p=products().find(p=>String(p.id)===id);if(!p)return;if(e.target.checked)selected.set(id,{id,category:p.category||''});else selected.delete(id);render()});
 $('stilo-sort-selectall').addEventListener('click',()=>{if(busy)return;filtered().forEach(p=>selected.set(String(p.id),{id:String(p.id),category:p.category||''}));render()});
 $('stilo-sort-clear').addEventListener('click',()=>{if(!busy)clearSelection()});
 $('stilo-sort-auto-create').addEventListener('click',()=>autoPlan(false));$('stilo-sort-auto-assign').addEventListener('click',()=>autoPlan(true));$('stilo-sort-refresh').addEventListener('click',refresh);$('stilo-sort-move').addEventListener('click',()=>write(false));$('stilo-sort-create').addEventListener('click',()=>write(true));
 $('stilo-sort-prev').addEventListener('click',()=>{if(page>1){page--;render()}});$('stilo-sort-next').addEventListener('click',()=>{page++;render()});
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});else mount();
})();