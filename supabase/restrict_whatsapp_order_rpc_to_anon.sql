-- The public storefront uses the anonymous role to create orders.
-- Authenticated users manage the order register through table RLS policies.
revoke all on function public.create_whatsapp_order(text,text,text,text,text,jsonb) from public;
revoke all on function public.create_whatsapp_order(text,text,text,text,text,jsonb) from authenticated;
grant execute on function public.create_whatsapp_order(text,text,text,text,text,jsonb) to anon;
