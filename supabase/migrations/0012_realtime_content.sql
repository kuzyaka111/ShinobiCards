-- 0012: realtime for archive content and codex
alter publication supabase_realtime add table public.techniques;
alter publication supabase_realtime add table public.traits;
alter publication supabase_realtime add table public.codex_categories;
alter publication supabase_realtime add table public.codex_entries;

alter table public.techniques replica identity full;
alter table public.traits replica identity full;
alter table public.codex_categories replica identity full;
alter table public.codex_entries replica identity full;
