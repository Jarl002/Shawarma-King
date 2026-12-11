-- Shawarma King – DATABASEN (Supabase / Postgres)
-- Opretter tabellerne products og restaurant_status, sikkerhedsreglerne og menuens data.
-- Køres én gang i Supabase: SQL Editor → New query → indsæt → Run.
-- Kan køres igen uden problemer: tabellen og dens data oprettes forfra.

drop table if exists public.products;

create table public.products (
  id           text primary key,                       -- "slug" brugt i adressen, fx /menu/durum-rulle
  name         text    not null,
  description  text,
  price        integer not null check (price >= 0),    -- hele danske kroner
  category     text    not null,
  image        text,                                   -- sti i /public, fx /menu/durum-rulle.webp
  banner       text,                                   -- valgfrit bredt foto til produktsiden
  featured     boolean not null default false,         -- vises under "Mest bestilt"
  popular      boolean not null default false,         -- viser mærket "Populær"
  customizable boolean not null default false,         -- har valg af protein, grønt og sauce
  sort_order   integer not null
);

comment on table public.products is 'Menu items shown in the ordering flow. Read-only for the app.';

-- SIKKERHED: tabellen er låst med Row Level Security (RLS).
-- Besøgende (anon) må kun LÆSE menuen. Ingen kan oprette, ændre eller slette via API'et –
-- der findes simpelthen ingen policy, der tillader det.
alter table public.products enable row level security;

grant select on public.products to anon, authenticated;

create policy "Menuen kan læses af alle"
  on public.products
  for select
  to anon, authenticated
  using (true);

insert into public.products (id, name, description, price, category, image, featured, popular, customizable, sort_order) values
  ('durum-rulle',    'Durum rulle',           'Valgfrit protein, iceberg, løg, rødkål, tomat og cremefraiche', 110, 'Durum',          '/menu/durum-rulle.webp',   true,  true,  true,  1),
  ('pitabroed',      'Pitabrød (hjemmebagt)', 'Valgfrit protein, iceberg, løg, rødkål, tomat og cremefraiche',  99, 'Pita',           '/menu/pitabroed.webp', true,  false, true,  2),
  ('kebabmix',       'Kebabmix',              'Valgfrit protein med salat og cremefraiche',                    155, 'Kebabmix',       '/menu/kebabmix.webp',      true,  false, true,  3),
  ('tyrkisk-broed',  'Tyrkisk brød Flutes',   null,                                                            125, 'Tyrkisk brød',   '/menu/tyrkisk-broed.webp',                  false, false, true,  4),
  ('lille-pommes',   'Lille pommes frites',   null,                                                             65, 'Snacks',         '/menu/stor-pommes.webp',                  false, false, false, 5),
  ('stor-pommes',    'Stor pommes frites',    null,                                                             85, 'Snacks',         '/menu/stor-pommes.webp',                  false, false, false, 6),
  ('falafel-snack',  'Falafel snack',         null,                                                             65, 'Snacks',         '/menu/falafel-snack.webp',                  false, false, false, 7),
  ('ketchup',        'Ketchup',               null,                                                             10, 'Dyppelse',       '/menu/ketchup.webp',                  false, false, false, 8),
  ('remoulade',      'Remoulade',             null,                                                             10, 'Dyppelse',       '/menu/remoulade.webp',                  false, false, false, 9),
  ('pommes-sauce',   'Pommes frites-sauce',   null,                                                             10, 'Dyppelse',       '/menu/pommes-sauce.webp',                  false, false, false, 10),
  ('cola',           'Coca-Cola',             null,                                                             30, 'Drikkevarer',    '/menu/cola.webp',                  false, false, false, 11),
  ('cola-zero',      'Coca-Cola Zero',        null,                                                             30, 'Drikkevarer',    '/menu/cola-zero.webp',                  false, false, false, 12),
  ('pepsi-max',      'Pepsi Max',             null,                                                             30, 'Drikkevarer',    '/menu/pepsi-max.webp',                  false, false, false, 13),
  ('faxe-kondi',     'Faxe Kondi',            null,                                                             30, 'Drikkevarer',    '/menu/faxe-kondi.webp',                  false, false, false, 14),
  ('fanta',          'Fanta Orange',          null,                                                             30, 'Drikkevarer',    '/menu/fanta.webp',                  false, false, false, 15),
  ('gazoz',          'Gazoz',                 null,                                                             30, 'Drikkevarer',    '/menu/gazoz.webp',                  false, false, false, 16),
  ('ayran',          'Ayran',                 null,                                                             25, 'Drikkevarer',    '/menu/ayran.webp',                  false, false, false, 17),
  ('servietter',     'Servietter',            null,                                                              0, 'Engangsservice', '/menu/servietter.webp',                  false, false, false, 18);

-- Bredt banner-foto på produktsiden (02 Vælg din mad). Andre retter bruger image.
update public.products set banner = '/menu/durum-rulle-banner.webp' where id = 'durum-rulle';

-- Restaurantens status (09 Travlt / Pause). Én række; sæt paused = true for at stoppe nye bestillinger.
create table if not exists public.restaurant_status (
  id     integer primary key default 1 check (id = 1),  -- kun én række
  paused boolean not null default false
);

alter table public.restaurant_status enable row level security;

grant select on public.restaurant_status to anon, authenticated;

drop policy if exists "Status kan læses af alle" on public.restaurant_status;
create policy "Status kan læses af alle"
  on public.restaurant_status
  for select
  to anon, authenticated
  using (true);

insert into public.restaurant_status (id, paused) values (1, false)
  on conflict (id) do nothing;
