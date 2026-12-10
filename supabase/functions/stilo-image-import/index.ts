import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};
const json = (body: Record<string, unknown>, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: corsHeaders });

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  const authorization = req.headers.get("Authorization") || "";
  const token = authorization.replace(/^Bearer\s+/i, "");
  if (!token || token === authorization) return json({ error: "تسجيل الدخول مطلوب." }, 401);

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const publishableKeys = JSON.parse(Deno.env.get("SUPABASE_PUBLISHABLE_KEYS") || "{}");
    const secretKeys = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}");
    const publishableKey = publishableKeys.default || Deno.env.get("SUPABASE_ANON_KEY");
    const secretKey = secretKeys.default || Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!supabaseUrl || !publishableKey || !secretKey) return json({ error: "إعدادات التخزين على الخادم غير مكتملة." }, 500);

    const userClient = createClient(supabaseUrl, publishableKey, {
      global: { headers: { Authorization: "Bearer " + token } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const userResult = await userClient.auth.getUser(token);
    if (userResult.error || !userResult.data || !userResult.data.user) return json({ error: "جلسة الإدارة غير صالحة أو منتهية." }, 401);

    const body = await req.json().catch(() => ({}));
    const stiloId = String(body.stiloId || "");
    const sourceUrl = String(body.sourceUrl || "");
    if (!/^\d{1,12}$/.test(stiloId)) return json({ error: "معرّف Stilo غير صالح." }, 400);

    let source: URL;
    try { source = new URL(sourceUrl); } catch { return json({ error: "رابط الصورة غير صالح." }, 400); }
    if (source.protocol !== "https:" || source.hostname !== "stilo.ps" ||
        !source.pathname.startsWith("/rails/active_storage/representations/redirect/")) {
      return json({ error: "مسموح فقط بروابط صور Stilo الأصلية." }, 400);
    }

    const imageResponse = await fetch(source.toString(), {
      headers: { Accept: "image/jpeg,image/png,image/webp" },
      redirect: "follow",
    });
    if (!imageResponse.ok) return json({ error: "تعذر تنزيل صورة Stilo (" + imageResponse.status + ")." }, 502);
    const finalUrl = new URL(imageResponse.url);
    const allowedFinalHost = finalUrl.hostname === "stilo.ps" ||
      finalUrl.hostname.endsWith(".stilo.ps") || finalUrl.hostname.endsWith(".amazonaws.com");
    if (finalUrl.protocol !== "https:" || !allowedFinalHost) return json({ error: "مصدر الصورة بعد التحويل غير مسموح." }, 400);

    const contentType = (imageResponse.headers.get("content-type") || "").split(";")[0].toLowerCase();
    const extensionByType: Record<string, string> = { "image/jpeg":"jpg", "image/png":"png", "image/webp":"webp" };
    const extension = extensionByType[contentType];
    if (!extension) return json({ error: "رابط Stilo لم يُرجع صورة مدعومة." }, 415);
    const declaredLength = Number(imageResponse.headers.get("content-length") || 0);
    if (declaredLength > 8 * 1024 * 1024) return json({ error: "حجم الصورة أكبر من 8MB." }, 413);
    const bytes = new Uint8Array(await imageResponse.arrayBuffer());
    if (!bytes.length || bytes.length > 8 * 1024 * 1024) return json({ error: "حجم الصورة غير صالح أو أكبر من 8MB." }, 413);

    const adminClient = createClient(supabaseUrl, secretKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const objectPath = "products/stilo/" + stiloId + "." + extension;
    const upload = await adminClient.storage.from("huwayda-media").upload(objectPath, bytes, {
      contentType: contentType, cacheControl: "31536000", upsert: true,
    });
    if (upload.error) return json({ error: "فشل حفظ الصورة: " + upload.error.message }, 500);
    const publicData = adminClient.storage.from("huwayda-media").getPublicUrl(objectPath);
    return json({ ok: true, stiloId: stiloId, publicUrl: publicData.data.publicUrl, path: objectPath });
  } catch (error) {
    console.error("stilo-image-import error", error);
    return json({ error: error instanceof Error ? error.message : "حدث خطأ غير متوقع." }, 500);
  }
});