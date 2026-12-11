-- Weekly outfit calendar: which saved outfit someone plans to wear on which day.
-- ChatGPT fills it in (plan_outfits); the app shows it week by week.

create table public.calendar_entries (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  day date not null,
  -- Who wears it. null = both of you (a couple set).
  wearer_id uuid references auth.users (id) on delete cascade,
  outfit_id uuid not null references public.outfits (id) on delete cascade,
  -- e.g. 'Γραφείο, μετά δείπνο' or the forecast ChatGPT planned around
  note text,
  created_by text not null default 'user' check (created_by in ('user', 'chatgpt')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- One plan per person per day (and one for "both"); planning again replaces it.
create unique index calendar_entries_slot_idx
  on public.calendar_entries (household_id, day, wearer_id) nulls not distinct;
create index calendar_entries_outfit_idx on public.calendar_entries (outfit_id);

create trigger calendar_entries_updated_at before update on public.calendar_entries
  for each row execute function public.set_updated_at();

alter table public.calendar_entries enable row level security;

-- The outfit and the wearer must both belong to the entry's household.
create policy "members manage calendar" on public.calendar_entries
  for all to authenticated
  using (public.is_household_member(household_id))
  with check (
    public.is_household_member(household_id)
    and exists (select 1 from public.outfits o where o.id = outfit_id and o.household_id = calendar_entries.household_id)
    and (
      wearer_id is null
      or exists (
        select 1 from public.household_members m
        where m.household_id = calendar_entries.household_id and m.user_id = wearer_id
      )
    )
  );

alter publication supabase_realtime add table public.calendar_entries;
