-- 0013: make pgcrypto reachable from security-definer functions
-- On hosted Supabase pgcrypto lives in the extensions schema, while these
-- functions were defined with `set search_path = public`, so crypt()/gen_salt()
-- were not resolvable and the Codex admin login always failed.
alter function public.unlock_codex_admin(text) set search_path = public, extensions;
alter function public.change_codex_admin_password(text, text) set search_path = public, extensions;
