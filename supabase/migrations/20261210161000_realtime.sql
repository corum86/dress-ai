-- Live updates in the app: when ChatGPT (or the other person) adds or changes
-- pieces and outfits, open screens refresh by themselves. Row-level security
-- still decides who receives which change.
alter publication supabase_realtime add table public.items, public.outfits, public.outfit_items;
