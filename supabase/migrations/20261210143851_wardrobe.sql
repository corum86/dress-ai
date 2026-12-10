-- Wardrobe schema: households, pieces (items), outfits.
-- Both of you belong to one household; row-level security gives every member
-- full access to the household's rows and nobody else any access.
--
-- Photos live in the existing storage bucket 'dress-ai-bkt' (also set in
-- web/.env.local and as the STORAGE_BUCKET function secret).

-- ---------------------------------------------------------------------------
-- Households
-- ---------------------------------------------------------------------------
create table public.households (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  invite_code text not null unique default encode(extensions.gen_random_bytes(6), 'hex'),
  created_at timestamptz not null default now()
);

create table public.household_members (
  household_id uuid not null references public.households (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  display_name text not null,
  joined_at timestamptz not null default now(),
  primary key (household_id, user_id)
);

create index household_members_user_idx on public.household_members (user_id);

-- Security definer so policies can call it without recursing into the
-- household_members policies.
create or replace function public.is_household_member(hid uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.household_members m
    where m.household_id = hid
      and m.user_id = (select auth.uid())
  );
$$;

-- Create a household and join it as its first member.
create or replace function public.create_household(household_name text, my_display_name text)
returns public.households
language plpgsql
security definer
set search_path = ''
as $$
declare
  h public.households;
begin
  if auth.uid() is null then
    raise exception 'not signed in';
  end if;
  insert into public.households (name) values (household_name) returning * into h;
  insert into public.household_members (household_id, user_id, display_name)
  values (h.id, auth.uid(), my_display_name);
  return h;
end;
$$;

-- Join an existing household with its invite code.
create or replace function public.join_household(code text, my_display_name text)
returns public.households
language plpgsql
security definer
set search_path = ''
as $$
declare
  h public.households;
begin
  if auth.uid() is null then
    raise exception 'not signed in';
  end if;
  select * into h from public.households where invite_code = lower(trim(code));
  if h.id is null then
    raise exception 'invite code not found';
  end if;
  insert into public.household_members (household_id, user_id, display_name)
  values (h.id, auth.uid(), my_display_name)
  on conflict (household_id, user_id) do update set display_name = excluded.display_name;
  return h;
end;
$$;

revoke execute on function public.create_household(text, text) from anon;
revoke execute on function public.join_household(text, text) from anon;

-- ---------------------------------------------------------------------------
-- Pieces of clothing
-- ---------------------------------------------------------------------------
create table public.items (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  -- null owner = shared piece
  owner_id uuid references auth.users (id) on delete set null,
  name text not null,
  category text not null default 'other'
    check (category in ('tops', 'bottoms', 'dresses', 'outerwear', 'shoes', 'bags', 'accessories', 'other')),
  colours text[] not null default '{}',
  material text,
  seasons text[] not null default '{}',
  formality text
    check (formality in ('casual', 'smart-casual', 'business', 'formal', 'sport')),
  fit text,
  tags text[] not null default '{}',
  -- written by ChatGPT from a photo (add_item / update_item_details); what it reasons over
  description text,
  -- path inside the storage bucket: <household_id>/<item_id>.<ext>
  photo_path text,
  last_worn_on date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index items_household_idx on public.items (household_id);
create index items_owner_idx on public.items (owner_id);

-- ---------------------------------------------------------------------------
-- Outfits and couple sets
-- ---------------------------------------------------------------------------
create table public.outfits (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  name text not null,
  kind text not null default 'personal' check (kind in ('personal', 'couple_set')),
  occasion text,
  note text,
  created_by text not null default 'user' check (created_by in ('user', 'chatgpt')),
  is_favourite boolean not null default false,
  last_worn_on date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index outfits_household_idx on public.outfits (household_id);

create table public.outfit_items (
  outfit_id uuid not null references public.outfits (id) on delete cascade,
  item_id uuid not null references public.items (id) on delete cascade,
  position int not null default 0,
  primary key (outfit_id, item_id)
);

create index outfit_items_item_idx on public.outfit_items (item_id);

-- Keep updated_at current
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger items_updated_at before update on public.items
  for each row execute function public.set_updated_at();
create trigger outfits_updated_at before update on public.outfits
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Row-level security
-- ---------------------------------------------------------------------------
alter table public.households enable row level security;
alter table public.household_members enable row level security;
alter table public.items enable row level security;
alter table public.outfits enable row level security;
alter table public.outfit_items enable row level security;

create policy "members read their household" on public.households
  for select to authenticated using (public.is_household_member(id));
create policy "members rename their household" on public.households
  for update to authenticated using (public.is_household_member(id))
  with check (public.is_household_member(id));

create policy "members see each other" on public.household_members
  for select to authenticated using (public.is_household_member(household_id));
create policy "members edit their own display name" on public.household_members
  for update to authenticated using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "members manage items" on public.items
  for all to authenticated
  using (public.is_household_member(household_id))
  with check (public.is_household_member(household_id));

create policy "members manage outfits" on public.outfits
  for all to authenticated
  using (public.is_household_member(household_id))
  with check (public.is_household_member(household_id));

-- An outfit may only contain pieces from its own household.
create policy "members manage outfit pieces" on public.outfit_items
  for all to authenticated
  using (
    exists (
      select 1 from public.outfits o
      where o.id = outfit_id and public.is_household_member(o.household_id)
    )
  )
  with check (
    exists (
      select 1
      from public.outfits o
      join public.items i on i.household_id = o.household_id
      where o.id = outfit_id
        and i.id = item_id
        and public.is_household_member(o.household_id)
    )
  );

-- ---------------------------------------------------------------------------
-- Storage: photos live at <household_id>/<file> in your existing bucket.
-- ---------------------------------------------------------------------------
create policy "members read household photos" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'dress-ai-bkt'
    and exists (
      select 1 from public.household_members m
      where m.household_id::text = (storage.foldername(name))[1]
        and m.user_id = (select auth.uid())
    )
  );

create policy "members upload household photos" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'dress-ai-bkt'
    and exists (
      select 1 from public.household_members m
      where m.household_id::text = (storage.foldername(name))[1]
        and m.user_id = (select auth.uid())
    )
  );

create policy "members replace household photos" on storage.objects
  for update to authenticated
  using (
    bucket_id = 'dress-ai-bkt'
    and exists (
      select 1 from public.household_members m
      where m.household_id::text = (storage.foldername(name))[1]
        and m.user_id = (select auth.uid())
    )
  );

create policy "members delete household photos" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'dress-ai-bkt'
    and exists (
      select 1 from public.household_members m
      where m.household_id::text = (storage.foldername(name))[1]
        and m.user_id = (select auth.uid())
    )
  );
