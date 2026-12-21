import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};
const reply = (body: Record<string, unknown>, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: cors });
const asText = (v: unknown) => String(v ?? "").trim();
const num = (v: unknown) => {
  const n = Number(String(v ?? "").replace(/[^0-9.-]/g, ""));
  return Number.isFinite(n) ? n : 0;
};
const cleanUrl = (v: unknown) => {
  try {
    const u = new URL(asText(v));
    return u.protocol === "https:" && (u.hostname === "stilo.ps" || u.hostname.endsWith(".stilo.ps")) ? u.toString() : "";
  } catch { return ""; }
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return reply({ error: "Method not allowed" }, 405);

  const bearer = req.headers.get("Authorization") || "";
  const jwt = bearer.replace(/^Bearer\s+/i, "");
  if (!jwt || jwt === bearer) return reply({ error: "تسجيل دخول الإدارة مطلوب." }, 401);

  try {
    const url = Deno.env.get("SUPABASE_URL");
    const publishable = JSON.parse(Deno.env.get("SUPABASE_PUBLISHABLE_KEYS") || "{}").default || Deno.env.get("SUPABASE_ANON_KEY");
    const secret = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}").default || Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const loginKey = Deno.env.get("STILO_LOGIN_KEY");
    const allowedEmail = (Deno.env.get("STILO_SYNC_ADMIN_EMAIL") || "motasem.ppu@gmail.com").toLowerCase();
    if (!url || !publishable || !secret) return reply({ error: "إعدادات Supabase الخلفية غير مكتملة." }, 500);
    if (!loginKey) return reply({ error: "الربط جاهز برمجياً؛ أضف STILO_LOGIN_KEY في أسرار Edge Functions لتفعيل الاتصال." }, 503);

    const userClient = createClient(url, publishable, { global: { headers: { Authorization: "Bearer " + jwt } }, auth: { persistSession: false, autoRefreshToken: false } });
    const user = await userClient.auth.getUser(jwt);
    if (user.error || !user.data.user || (user.data.user.email || "").toLowerCase() !== allowedEmail) {
      return reply({ error: "هذا الإجراء مخصص لحساب إدارة المتجر." }, 403);
    }

    const admin = createClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false } });
    const loginResponse = await fetch("https://stilo.ps/api/v1/login", {
      method: "POST",
      headers: { "Content-Type": "application/json", "Accept": "application/json" },
      body: JSON.stringify({ login_key: loginKey }),
    });
    const loginData = await loginResponse.json().catch(() => ({}));
    if (!loginResponse.ok || !loginData.auth_token) return reply({ error: "فشل تسجيل الدخول إلى Stilo.", stilo_status: loginResponse.status, details: loginData.message || loginData.error || null }, 502);
    const token = String(loginData.auth_token);
    const headers = { Accept: "application/json" };

    const pagesResponse = await fetch("https://stilo.ps/api/v1/products?per_page=100", { headers });
    // The documented products endpoint expects auth_token as a query parameter.
    const pageUrl = new URL("https://stilo.ps/api/v1/products");
    pageUrl.searchParams.set("auth_token", token);
    pageUrl.searchParams.set("per_page", "100");
    const listing = await fetch(pageUrl, { headers });
    const pageData = await listing.json().catch(() => ({}));
    if (!listing.ok || !Array.isArray(pageData.pages)) {
      return reply({ error: "تعذر جلب صفحات منتجات Stilo.", stilo_status: listing.status, details: pageData.message || null }, 502);
    }

    const maxPages = Math.max(1, Math.min(20, Number((await req.json().catch(() => ({}))).max_pages || 20)));
    const selectedPages = pageData.pages.slice(0, maxPages);
    const summaries: any[] = [];
    for (const link of selectedPages) {
      const parsed = new URL(String(link));
      if (parsed.hostname !== "stilo.ps") throw new Error("Stilo returned an unexpected pagination host.");
      parsed.searchParams.set("auth_token", token);
      const pageRes = await fetch(parsed, { headers });
      const items = await pageRes.json().catch(() => []);
      if (!pageRes.ok || !Array.isArray(items)) throw new Error("Failed to read a Stilo product page.");
      summaries.push(...items);
    }

    const stateResult = await admin.from("storefront_state").select("state").eq("id", "main").maybeSingle();
    if (stateResult.error) throw new Error("تعذر قراءة بيانات المتجر: " + stateResult.error.message);
    const appState = stateResult.data?.state || {};
    const existing = Array.isArray(appState.products) ? appState.products : [];
    const byId = new Map(existing.filter((p: any) => p?.importSource === "stilo").map((p: any) => [String(p.importSourceId), p]));
    let added = 0, updated = 0, skipped = 0;
    const imported: any[] = [];

    for (const summary of summaries) {
      const id = asText(summary.id);
      if (!/^\d+$/.test(id)) { skipped++; continue; }
      const detailUrl = new URL("https://stilo.ps/api/v1/products/" + encodeURIComponent(id));
      detailUrl.searchParams.set("auth_token", token);
      const detailRes = await fetch(detailUrl, { headers });
      const p = await detailRes.json().catch(() => ({}));
      if (!detailRes.ok || !p.id) { skipped++; continue; }

      const attrs = Array.isArray(p.product_attributes) ? p.product_attributes : [];
      const sizes = Array.from(new Set(attrs.map((a: any) => asText(a.value)).filter(Boolean)));
      const stock = attrs.reduce((sum: number, a: any) => sum + Math.max(0, num(a.quantity)), 0);
      const category = asText(p.category) || "Stilo";
      const audience = /رجال|رجالي|men/i.test(category) ? "ME" : /أطفال|طفل|kids|children/i.test(category) ? "CH" : /نسائي|نساء|women/i.test(category) ? "WO" : "WO";
      const imageUrls = [cleanUrl(p.cover_image), ...(Array.isArray(p.images) ? p.images.map((x: any) => cleanUrl(x.original || x.thumb)) : [])].filter(Boolean);
      const uniqueUrls = Array.from(new Set(imageUrls)).slice(0, 8);
      const previous = byId.get(id) as any;
      const oldUrls: string[] = Array.isArray(previous?.importSourceImageUrls) ? previous.importSourceImageUrls : [];
      const storedImages: string[] = Array.isArray(previous?.images) ? previous.images.slice() : [];
      let cover = previous?.image || "";
      for (let i = 0; i < uniqueUrls.length; i++) {
        if (oldUrls[i] === uniqueUrls[i] && (i > 0 ? storedImages[i - 1] : cover)) continue;
        try {
          const imageRes = await fetch(uniqueUrls[i], { headers: { Accept: "image/*" }, redirect: "follow" });
          if (!imageRes.ok) continue;
          const finalUrl = new URL(imageRes.url);
          if (finalUrl.protocol !== "https:" || !(finalUrl.hostname === "stilo.ps" || finalUrl.hostname.endsWith(".stilo.ps") || finalUrl.hostname.endsWith(".amazonaws.com"))) continue;
          const type = (imageRes.headers.get("content-type") || "").split(";")[0].toLowerCase();
          const ext = ({ "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" } as Record<string,string>)[type];
          if (!ext) continue;
          const bytes = new Uint8Array(await imageRes.arrayBuffer());
          if (!bytes.length || bytes.length > 8 * 1024 * 1024) continue;
          const path = "products/stilo/" + id + "_" + i + "." + ext;
          const upload = await admin.storage.from("huwayda-media").upload(path, bytes, { contentType: type, cacheControl: "31536000", upsert: true });
          if (upload.error) continue;
          const publicUrl = admin.storage.from("huwayda-media").getPublicUrl(path).data.publicUrl;
          if (i === 0) cover = publicUrl;
          else storedImages[i - 1] = publicUrl;
        } catch { /* Keep the product and its previous image if an image host fails. */ }
      }
      const product = {
        ...(previous || {}),
        id: "stilo_" + id,
        sku: previous?.sku || "ST-" + id,
        importSource: "stilo",
        importSourceId: id,
        importSourceImageUrls: uniqueUrls,
        title: asText(p.name_ar || p.name_en || previous?.title) || "منتج Stilo " + id,
        category,
        brand: asText(p.brand),
        price: num(p.retail_price),
        wholesalePrice: num(p.wholesale_price),
        sizes,
        stockQuantity: stock,
        finished: stock <= 0,
        image: cover || cleanUrl(p.cover_image) || previous?.image || "",
        images: storedImages.filter(Boolean),
        image2: storedImages[0] || previous?.image2 || "",
        description: asText(p.description_ar || p.description_en),
        audience,
        audiences: [audience],
        theme: previous?.theme || "both",
        barcode: asText(p.barcode),
        productNumber: asText(p.product_number),
      };
      if (previous) updated++; else added++;
      imported.push(product);
    }

    const importedIds = new Set(imported.map(p => p.importSourceId));
    const merged = existing.map((p: any) => p?.importSource === "stilo" && importedIds.has(String(p.importSourceId))
      ? imported.find(x => x.importSourceId === String(p.importSourceId)) : p);
    const existingIds = new Set(merged.filter((p: any) => p?.importSource === "stilo").map((p: any) => String(p.importSourceId)));
    for (const p of imported) if (!existingIds.has(p.importSourceId)) merged.unshift(p);
    appState.products = merged;
    const saved = await admin.from("storefront_state").upsert({ id: "main", state: appState, updated_at: new Date().toISOString() });
    if (saved.error) throw new Error("فشل حفظ المنتجات: " + saved.error.message);
    return reply({ ok: true, pages_read: selectedPages.length, products_seen: summaries.length, added, updated, skipped, message: "تمت مزامنة منتجات Stilo مع الحفاظ على المنتجات اليدوية." });
  } catch (error) {
    console.error("stilo-api-sync", error);
    return reply({ error: error instanceof Error ? error.message : "حدث خطأ غير متوقع." }, 500);
  }
});