import { createClient } from "npm:@supabase/supabase-js@2";
const cors = {
  "Access-Control-Allow-Origin":"*",
  "Access-Control-Allow-Headers":"authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods":"POST, OPTIONS",
  "Content-Type":"application/json"
};
const reply=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:cors});
const txt=v=>String(v??"").trim();
const money=v=>v!==null&&v!==undefined&&txt(v)!==""&&Number.isFinite(Number(v))&&Number(v)>=0?Number(v):null;
const normalize=v=>txt(v).normalize("NFKC").toLowerCase().replace(/\s+/g," ");
const keyOf=p=>p?.importSource==="stilo"?txt(p.importSourceId)||txt(p.id).replace(/^stilo_/,""):"";
const safeImage=v=>{try{const u=new URL(txt(v));if(!["stilo.ps","www.stilo.ps"].includes(u.hostname))return "";u.protocol="https:";return u.toString()}catch{return ""}};
function newProduct(detail,stock,sizes,attributes,retail,wholesale){
  const id=txt(detail.id),sourceCategory=txt(detail.category);
  const child=/أطفال|اطفال|طفل|kids|children/i.test(sourceCategory),unisex=/كلا الجنسين|unisex/i.test(sourceCategory),female=/نسائي|نسائية|نساء|women/i.test(sourceCategory),male=!female&&/رجال|men/i.test(sourceCategory);
  const audience=child?"CH":male?"ME":"WO";
  const shoes=/حذاء|أحذية|احذية|shoes|سنيكرز/i.test(sourceCategory);
  const clothes=/ملابس|clothes|clothing/i.test(sourceCategory);
  const category=shoes?"أحذية":clothes?(child?"ملابس أطفال":male?"ملابس رجالية":"ملابس ستاتية"):"بدون قسم";
  const images=[safeImage(detail.cover_image),...(Array.isArray(detail.images)?detail.images.map(i=>safeImage(i.original||i.thumb)):[])].filter(Boolean);
  const unique=[...new Set(images)].slice(0,8);
  if(!unique.length||retail===null||category==="بدون قسم")return null;
  return {id:"stilo_"+id,sku:(shoes?"SH":child?"KB":"SD")+"-"+audience+"-ST"+id,importSource:"stilo",importSourceId:id,
    title:txt(detail.name_ar||detail.name_en)||"منتج ستيلو "+id,category,audience,audiences:unisex?["WO","ME"]:[audience],theme:"both",
    price:retail,wholesalePrice:wholesale,stiloRetailPrice:retail,stiloWholesalePrice:wholesale,
    description:txt(detail.description_ar||detail.description_en),brand:txt(detail.brand),barcode:txt(detail.barcode),productNumber:txt(detail.product_number),
    image:unique[0],image2:unique[1]||"",images:unique.slice(1),importSourceImageUrls:unique,
    stockQuantity:stock,sizes,finished:stock===0,stiloAttributes:attributes,stiloSourceCategory:sourceCategory,stiloSyncedAt:new Date().toISOString()};
}
function mergePage(existing,details){
  const products=existing.slice(),byId=new Map(),seen=new Set(),otherTitles=new Set(),otherCodes=new Set(),otherBarcode=new Set(),otherNumbers=new Set();
  for(let i=0;i<products.length;i++){const p=products[i],k=keyOf(p);if(k){if(byId.has(k))throw new Error("معرف ستيلو مكرر مسبقاً؛ توقف الحفظ لحماية البيانات.");byId.set(k,i)}
    else{for(const [set,value] of [[otherTitles,p.title],[otherCodes,p.sku],[otherBarcode,p.barcode],[otherNumbers,p.productNumber]]){if(normalize(value))set.add(normalize(value));}}}
  const counts={added:0,updated:0,skipped:0,conflicts:0}; const changes=[];
  for(const detail of details){
    const id=txt(detail?.id);if(!/^\d+$/.test(id)||seen.has(id)){counts.skipped++;continue}seen.add(id);
    const attrs=detail.product_attributes;
    if(!Array.isArray(attrs)||attrs.some(a=>money(a?.quantity)===null)){counts.skipped++;continue}
    const attributes=attrs.map(a=>({name:txt(a.name),value:txt(a.value),quantity:Math.floor(Number(a.quantity)),barcode:txt(a.barcode)}));
    const stock=attributes.reduce((sum,a)=>sum+a.quantity,0);
    const sizes=[...new Set(attributes.filter(a=>a.quantity>0&&a.value).map(a=>a.value))];
    const retail=money(detail.retail_price),wholesale=money(detail.wholesale_price);
    const idx=byId.get(id);
    if(idx!==undefined){
      const p=products[idx];
      // Do not overwrite the owner's price, title, categories, images, theme, discounts or SKU.
      products[idx]={...p,importSource:"stilo",importSourceId:id,stockQuantity:stock,sizes,finished:stock===0,
        stiloRetailPrice:retail??p.stiloRetailPrice,stiloWholesalePrice:wholesale??p.stiloWholesalePrice,
        wholesalePrice:wholesale??p.wholesalePrice,stiloAttributes:attributes,stiloSourceCategory:txt(detail.category),stiloSyncedAt:new Date().toISOString()};
      changes.push(products[idx]); counts.updated++;continue;
    }
    const next=newProduct(detail,stock,sizes,attributes,retail,wholesale);
    if(!next){counts.skipped++;continue}
    if(products.some(p=>p.id===next.id)||otherTitles.has(normalize(next.title))||otherCodes.has(normalize(next.sku))||(next.barcode&&otherBarcode.has(normalize(next.barcode)))||(next.productNumber&&otherNumbers.has(normalize(next.productNumber)))){counts.conflicts++;continue}
    products.push(next);changes.push(next);byId.set(id,products.length-1);counts.added++;
  }
  return {products,changes,...counts};
}
const allowedPath=/^\/api\/v1\/(?:products_in_page|products\/products_in_page)$/;
async function apiJson(path,params={},body){
  const u=new URL(path,"https://stilo.ps");
  if(u.protocol!=="https:"||!["stilo.ps","www.stilo.ps"].includes(u.hostname))throw new Error("عنوان API غير صالح");
  for(const [k,v] of Object.entries(params))u.searchParams.set(k,String(v));
  const response=await fetch(u,{method:body?"POST":"GET",headers:{Accept:"application/json",...(body?{"Content-Type":"application/json"}:{})},...(body?{body:JSON.stringify(body)}:{}),redirect:"error",signal:AbortSignal.timeout(12000)});
  if(!response.ok)throw new Error("تعذر الاتصال بستيلو (HTTP "+response.status+")");
  return await response.json();
}
Deno.serve(async req=>{
  if(req.method==="OPTIONS")return new Response("ok",{headers:cors});
  if(req.method!=="POST")return reply({error:"طريقة غير مسموحة"},405);
  const jwt=(req.headers.get("Authorization")||"").match(/^Bearer\s+(.+)$/i)?.[1];
  if(!jwt)return reply({error:"سجّل دخول مالك المتجر أولاً."},401);
  try{
    const url=Deno.env.get("SUPABASE_URL"),publishable=JSON.parse(Deno.env.get("SUPABASE_PUBLISHABLE_KEYS")||"{}").default||Deno.env.get("SUPABASE_ANON_KEY"),secret=JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS")||"{}").default||Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if(!url||!publishable||!secret)return reply({error:"إعدادات الخادم غير مكتملة."},500);
    const userClient=createClient(url,publishable,{global:{headers:{Authorization:"Bearer "+jwt}},auth:{persistSession:false,autoRefreshToken:false}});
    const user=await userClient.auth.getUser(jwt);
    const allowed=(Deno.env.get("STILO_SYNC_ADMIN_EMAIL")||"motasem.ppu@gmail.com").toLowerCase();
    if(user.error||!user.data.user||txt(user.data.user.email).toLowerCase()!==allowed)return reply({error:"هذا الإجراء متاح لمالك المتجر فقط."},403);
    const loginKey=Deno.env.get("STILO_LOGIN_KEY");
    if(!loginKey)return reply({error:"مفتاح STILO_LOGIN_KEY غير مضاف إلى أسرار Supabase."},503);
    const body=await req.json().catch(()=>({})),page=Number(body.page??1);
    if(!Number.isInteger(page)||page<1||page>1000)return reply({error:"رقم صفحة غير صالح."},400);
    const login=await apiJson("/api/v1/login",{}, {login_key:loginKey});
    if(!txt(login.auth_token))return reply({error:"لم يقبل ستيلو مفتاح المصادقة."},502);
    const token=txt(login.auth_token);
    const listing=await apiJson("/api/v1/products",{auth_token:token,per_page:30});
    if(!Array.isArray(listing.pages)||listing.pages.length>1000)return reply({error:"استجابة صفحات ستيلو غير صالحة."},502);
    if(body.mode==="check")return reply({ok:true,connected:true,total_pages:listing.pages.length,per_page:30});
    if(page>listing.pages.length)return reply({ok:true,page,total_pages:listing.pages.length,done:true,added:0,updated:0,skipped:0,conflicts:0});
    const link=new URL(String(listing.pages[page-1]),"https://stilo.ps");
    if(!["stilo.ps","www.stilo.ps"].includes(link.hostname)||!allowedPath.test(link.pathname))return reply({error:"عنوان صفحة منتجات غير متوقع."},502);
    const pageItems=await apiJson(link.pathname,{page,per_page:30,auth_token:token});
    if(!Array.isArray(pageItems)||pageItems.length>150)return reply({error:"بيانات المنتجات غير صالحة."},502);
    const admin=createClient(url,secret,{auth:{persistSession:false,autoRefreshToken:false}});
    let ids=[...new Set(pageItems.map(p=>txt(p.id)).filter(id=>/^\d+$/.test(id)))];
    let alreadySynced=0;
    if(body.mode==="resume"){
      const cutoff=Number(body.resume_since);
      if(!Number.isFinite(cutoff)||cutoff>Date.now()||cutoff<Date.now()-24*60*60*1000)return reply({error:"وقت الاستكمال غير صالح."},400);
      const context=await admin.rpc("hl_stilo_sync_context");
      if(context.error||!Array.isArray(context.data?.products))return reply({error:"تعذر قراءة سجل المزامنة."},500);
      const fresh=new Set(context.data.products.filter(p=>keyOf(p)&&Date.parse(p.stiloSyncedAt)>=cutoff).map(keyOf));
      const before=ids.length;ids=ids.filter(id=>!fresh.has(id));alreadySynced=before-ids.length;
      if(!ids.length)return reply({ok:true,page,total_pages:listing.pages.length,added:0,updated:0,skipped:0,conflicts:0,already_synced:alreadySynced,done:page===listing.pages.length});
    }
    const details=[];
    let failed=0;
    for(let i=0;i<ids.length;i+=5){
      const group=await Promise.allSettled(ids.slice(i,i+5).map(id=>apiJson("/api/v1/products/"+id,{auth_token:token})));
      group.forEach((r,j)=>{if(r.status==="fulfilled"&&txt(r.value?.id)===ids[i+j])details.push(r.value);else failed++;});
    }
    if(failed)return reply({error:"تعذر قراءة بعض المنتجات؛ لم تحفظ هذه الصفحة. أعد المزامنة.",failed},502);
    // Read immediately before merge; optimistic locking prevents overwrites of concurrent owner changes.
    for(let retry=0;retry<3;retry++){
      const {data,error}=await admin.rpc("hl_stilo_sync_context");
      if(error||!Array.isArray(data?.products)){console.error("stilo context",error?.code||"invalid");return reply({error:"تعذر قراءة مخزون هويدا."},500);}
      const merged=mergePage(data.products,details);
      const {products,changes,...counts}=merged;
      if(body.mode==="preview")return reply({ok:true,page,total_pages:listing.pages.length,...counts,already_synced:alreadySynced,done:page===listing.pages.length});
      const saved=await admin.rpc("hl_stilo_apply_page",{p_expected_revision:data.revision,p_changes:changes});
      if(saved.error){console.error("stilo page write",saved.error.code||"unknown");return reply({error:"تعذر حفظ دفعة المخزون.",code:saved.error.code||"WRITE_FAILED"},500);}
      if(saved.data===true)return reply({ok:true,page,total_pages:listing.pages.length,...counts,already_synced:alreadySynced,done:page===listing.pages.length});
    }
    return reply({error:"تغيرت بيانات المتجر أثناء المزامنة. أعد المحاولة."},409);
  }catch(error){const msg=String(error?.message||"");return reply({error:msg.startsWith("تعذر الاتصال بستيلو")||msg.startsWith("معرف ستيلو")?msg:"تعذرت المزامنة؛ لم تحفظ الصفحة الحالية."},502)}
});