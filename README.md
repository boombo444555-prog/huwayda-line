# Huwayda Line

واجهة متجر Huwayda Line قابلة للنشر على Cloudflare Pages أو GitHub Pages، مع إدارة المنتجات وإعدادات المتجر والقصص عبر Supabase بعد إكمال الإعداد.

## النشر
- اربط المستودع بمشروع Cloudflare Pages.
- Framework preset: None
- Build command: اتركه فارغاً
- Build output directory: /
- كل commit جديد على main سيؤدي إلى نشر تلقائي.

## تنبيه
بعد تشغيل `supabase/inventory-orders.sql` تُسجّل الطلبات في Supabase بحالة انتظار، ثم يُفتح واتساب برسالة جاهزة للمتجر. لا يُخصم المخزون إلا عند تأكيد استلام الطلب من لوحة الإدارة. لا تضع مفاتيح سرية داخل ملفات الواجهة.


## Product admin setup (one administrator)

1. Create a free Supabase project.
2. In Supabase SQL Editor, run `supabase/schema.sql`.
3. In Authentication settings, disable public sign-ups.
4. Create the single administrator account manually in Supabase Authentication > Users.
5. Copy the Project URL and anon/public key into `config.js` (never use the service_role key).
6. After Cloudflare Pages deploys, open `/admin.html` and sign in with that account.

The admin page supports adding, editing, deleting, publishing/unpublishing products, and uploading product photos. Products are stored in Supabase and appear on the storefront without another GitHub edit.


## Storefront editor and Instagram-style stories

After the original product setup above, run `supabase/editor.sql` once in the Supabase SQL Editor. This creates the storefront settings and stories tables plus the public story-media bucket and authenticated-admin policies. Keep public sign-ups disabled and create only the one administrator account.

Open `/admin.html` after the migration. The editor supports saving multilingual hero text and intro copy, theme colors, the companion-cat visibility, a click-to-edit storefront preview, and story uploads (image/video) with expiry or featured/no-expiry status. Published stories and settings are loaded by the storefront from Supabase. Story uploads are limited to 35 MB in the admin interface; the bucket allows up to 35 MiB.

The visual preview currently supports click-to-edit for selected text elements. Drag-and-drop section ordering, arbitrary image replacement for every section, and full version history are not included in this implementation yet.

## Customer product reviews

Run `supabase/reviews.sql` after `schema.sql`. Customers can submit a rating and comment without signing in; submissions stay pending until the single administrator approves or deletes them in `/admin.html`.

## WhatsApp order register

After running `supabase/inventory-orders.sql`, run `supabase/whatsapp_order_management.sql` in the Supabase SQL Editor. The storefront saves each order before opening WhatsApp and assigns a sequential reference such as `HL-000001`. In the admin dashboard, open **الطلبات** and sign in with the single Supabase administrator account to review orders, update shipping status, or edit customer and item details.
