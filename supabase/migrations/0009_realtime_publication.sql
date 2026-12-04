-- 0009: realtime publication
alter publication supabase_realtime add table public.characters;
alter publication supabase_realtime add table public.character_stats;
alter publication supabase_realtime add table public.character_skills;
alter publication supabase_realtime add table public.character_techniques;
alter publication supabase_realtime add table public.character_traits;
alter publication supabase_realtime add table public.character_containers;
alter publication supabase_realtime add table public.character_items;
alter publication supabase_realtime add table public.character_statuses;
alter publication supabase_realtime add table public.chronicles;
alter publication supabase_realtime add table public.chronicle_members;

alter table public.characters replica identity full;
alter table public.character_stats replica identity full;
alter table public.character_skills replica identity full;
alter table public.character_techniques replica identity full;
alter table public.character_traits replica identity full;
alter table public.character_containers replica identity full;
alter table public.character_items replica identity full;
alter table public.character_statuses replica identity full;
alter table public.chronicles replica identity full;
alter table public.chronicle_members replica identity full;
