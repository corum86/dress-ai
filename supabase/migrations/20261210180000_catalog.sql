-- Catalogue fields for the imported wardrobes (Άννα, Σέρτζιο) and more categories.

-- Category list: jewellery, belts, skirts and sets get their own.
alter table public.items drop constraint if exists items_category_check;
alter table public.items add constraint items_category_check
  check (category in ('tops', 'bottoms', 'skirts', 'dresses', 'sets', 'outerwear', 'shoes', 'bags',
                      'jewellery', 'belts', 'accessories', 'other'));

alter table public.items
  -- The number from the printed catalogue, e.g. 'Νο 25' (Άννα) or 'Π1' (Σέρτζιο). Stays stable.
  add column catalog_code text,
  -- keep: Κρατάμε / Μένει · trial: Υπό δοκιμή · repair: Επισκευή / καθαρισμός
  -- out: Εκτός rotation (προσωρινά) · memento: Ενθύμιο · confirm: Επιβεβαίωση
  -- leaving: Προτείνεται να φύγει · casual: Μόνο casual / σπίτι
  add column status text not null default 'keep'
    check (status in ('keep', 'trial', 'repair', 'out', 'memento', 'confirm', 'leaving', 'casual')),
  -- Free notes from the catalogue, e.g. 'Όχι για τη δουλειά.'
  add column notes text,
  -- The catalogue section the piece came from, e.g. 'Κοσμήματα και ρολόγια'
  add column section text,
  -- Pieces ChatGPT may use in outfits. Mementos, pieces to confirm, pieces out
  -- for repair or cleaning, temporarily put away, or proposed to go are left out.
  add column in_rotation boolean generated always as (status in ('keep', 'trial', 'casual')) stored;

-- One catalogue number per person; pieces added in the app have none.
alter table public.items add constraint items_catalog_code_unique unique (household_id, owner_id, catalog_code);

create index items_status_idx on public.items (status);
