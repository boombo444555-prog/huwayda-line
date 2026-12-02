# Huwayda Line media setup

The storefront now uses Supabase Storage for uploaded product images, hero slides, and reel videos, and a shared Supabase table for storefront settings.

## One-time setup

1. Open the Supabase project used by Huwayda Line.
2. Open **SQL Editor** and run the complete contents of `setup_media.sql`.
3. In **Authentication → Users**, create one admin user with an email and password. Do not put the password in source code.
4. Deploy the updated storefront.
5. Open `/admin.html`, enter the current storefront PIN, then open **الواجهة والريلز**.
6. Sign in to the media uploader using the Supabase admin user you created.

## What it enables

- Public visitors can read the shared storefront settings and view uploaded media.
- Only signed-in Supabase users can upload, replace, or delete files in the `huwayda-media` bucket.
- Uploaded images are limited to 12 MB; videos are limited to 50 MB.
- Hero images rotate every five seconds (up to five configured images).
- Shoppable reels accept a public Instagram Reel URL or an uploaded video.
- Feedback reels accept an uploaded video and/or a cover image.

## Important

The first successful admin save after signing in creates/updates the shared `storefront_state` record. Until the SQL setup is run and an admin signs in, changes remain only in that browser's local storage.

Instagram embeds work only when Instagram allows the Reel to be embedded (for example, a public Reel with embedding enabled).
