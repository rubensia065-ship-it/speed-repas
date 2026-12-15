-- ============================================================================
-- SPEED REPAS — INITIALISATION COMPLÈTE DE LA BASE SUPABASE
-- ============================================================================
-- À exécuter UNE SEULE FOIS dans Supabase : SQL Editor → New query → Run.
-- Le script est ré-exécutable sans risque (create if not exists / on conflict).
-- Il crée toutes les tables, les fonctions, les politiques RLS, le bucket
-- d'images, la publication realtime, puis insère les catégories, bannières,
-- zones de livraison et réglages par défaut. Aucun produit n'est inventé :
-- ajoutez vos plats depuis /admin/produits.
-- ============================================================================

-- ============================================================================
-- 1. Schéma initial (tables, RPC, RLS, stockage, realtime)
-- (source : supabase/migrations/202612130001_initial_schema.sql)
-- ============================================================================
-- Speed Repas — schéma initial Supabase
-- Ã€ exécuter dans le SQL Editor Supabase (ou avec `supabase db push`).

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Types
-- ---------------------------------------------------------------------------
do $$ begin
  create type public.app_role as enum ('admin', 'customer');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.order_status as enum (
    'pending', 'accepted', 'preparing', 'ready', 'delivering', 'delivered', 'cancelled'
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.fulfillment_type as enum ('delivery', 'pickup');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.promotion_placement as enum ('hero', 'offer');
exception when duplicate_object then null; end $$;

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role public.app_role not null default 'customer',
  full_name text,
  created_at timestamptz not null default now()
);

create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  image_url text,
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  category_id uuid references public.categories(id) on delete restrict,
  slug text not null unique,
  name text not null,
  description text,
  price_fcfa integer not null check (price_fcfa >= 0),
  image_url text,
  is_available boolean not null default true,
  is_popular boolean not null default false,
  rating numeric(2,1) check (rating is null or (rating >= 0 and rating <= 5)),
  reviews_count integer check (reviews_count is null or reviews_count >= 0),
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.product_option_groups (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  name text not null,
  is_required boolean not null default false,
  max_selections integer not null default 1 check (max_selections between 1 and 10),
  sort_order integer not null default 0
);

create table if not exists public.product_option_values (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.product_option_groups(id) on delete cascade,
  name text not null,
  price_delta_fcfa integer not null default 0,
  is_default boolean not null default false,
  sort_order integer not null default 0
);

create table if not exists public.promotions (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  subtitle text,
  badge text,
  image_url text,
  cta_label text not null default 'Commander',
  cta_href text not null default '/menu',
  placement public.promotion_placement not null default 'hero',
  theme text not null default 'dark' check (theme in ('dark', 'cream', 'leaf')),
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.delivery_zones (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  fee_fcfa integer not null default 0 check (fee_fcfa >= 0),
  is_active boolean not null default true,
  sort_order integer not null default 0
);

create table if not exists public.store_settings (
  id integer primary key default 1 check (id = 1),
  delivery_fee_fcfa integer not null default 1000 check (delivery_fee_fcfa >= 0),
  free_delivery_threshold_fcfa integer not null default 20000 check (free_delivery_threshold_fcfa >= 0),
  restaurant_phone text not null default '',
  restaurant_address text not null default 'Ouagadougou, Burkina Faso',
  restaurant_hours text not null default '',
  instagram_url text not null default '',
  whatsapp_url text not null default '',
  updated_at timestamptz not null default now()
);

create sequence if not exists public.order_number_seq;

-- Livreurs : données personnelles et d'identité, accessibles uniquement aux admins (RLS).
create table if not exists public.drivers (
  id uuid primary key default gen_random_uuid(),
  first_name text not null,
  last_name text not null,
  whatsapp_number text not null,
  identity_type text not null,
  identity_number text not null,
  identity_notes text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique,
  tracking_token uuid not null unique default gen_random_uuid(),
  customer_id uuid references auth.users(id) on delete set null,
  customer_name text not null,
  phone text not null,
  neighborhood text not null,
  address text,
  notes text,
  fulfillment public.fulfillment_type not null default 'delivery',
  delivery_latitude double precision check (delivery_latitude between -90 and 90),
  delivery_longitude double precision check (delivery_longitude between -180 and 180),
  driver_id uuid references public.drivers(id) on delete set null,
  driver_name text,
  dispatched_at timestamptz,
  delivery_confirmation_token uuid default gen_random_uuid(),
  delivery_confirmation_expires_at timestamptz,
  delivery_confirmed_at timestamptz,
  subtotal_fcfa integer not null check (subtotal_fcfa >= 0),
  delivery_fee_fcfa integer not null default 0 check (delivery_fee_fcfa >= 0),
  total_fcfa integer not null check (total_fcfa >= 0),
  status public.order_status not null default 'pending',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  product_name text not null,
  unit_price_fcfa integer not null check (unit_price_fcfa >= 0),
  quantity integer not null check (quantity between 1 and 20),
  options jsonb not null default '[]'::jsonb,
  line_total_fcfa integer not null check (line_total_fcfa >= 0)
);

create table if not exists public.order_events (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  status public.order_status not null,
  note text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

-- Historique des notifications administrateur (livraisons confirmées).
create table if not exists public.admin_notifications (
  id uuid primary key default gen_random_uuid(),
  order_id uuid references public.orders(id) on delete set null,
  type text not null default 'delivery_confirmed',
  title text not null,
  order_number text not null,
  customer_name text not null,
  driver_name text,
  amount_fcfa integer,
  delivered_at timestamptz not null default now(),
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists admin_notifications_created_idx
  on public.admin_notifications(created_at desc);
create index if not exists admin_notifications_unread_idx
  on public.admin_notifications(is_read) where is_read = false;

create index if not exists products_category_idx on public.products(category_id);
create index if not exists products_available_idx on public.products(is_available);
create index if not exists orders_status_idx on public.orders(status);
create index if not exists orders_created_idx on public.orders(created_at desc);
create index if not exists orders_driver_idx on public.orders(driver_id);
create unique index if not exists orders_delivery_confirmation_token_idx
  on public.orders(delivery_confirmation_token);
create index if not exists drivers_active_idx on public.drivers(is_active);
create index if not exists order_items_order_idx on public.order_items(order_id);
create index if not exists order_events_order_idx on public.order_events(order_id);

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  );
$$;

revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated;

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists products_touch_updated_at on public.products;
create trigger products_touch_updated_at
before update on public.products
for each row execute function public.touch_updated_at();

drop trigger if exists orders_touch_updated_at on public.orders;
create trigger orders_touch_updated_at
before update on public.orders
for each row execute function public.touch_updated_at();

drop trigger if exists drivers_touch_updated_at on public.drivers;
create trigger drivers_touch_updated_at
before update on public.drivers
for each row execute function public.touch_updated_at();

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', ''))
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Création de commande (prix recalculés côté serveur, jamais côté client)
-- ---------------------------------------------------------------------------
create or replace function public.place_order(payload jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_item jsonb;
  v_product public.products%rowtype;
  v_settings public.store_settings%rowtype;
  v_zone public.delivery_zones%rowtype;
  v_name text := trim(coalesce(payload->>'customer_name', ''));
  v_phone text := trim(coalesce(payload->>'phone', ''));
  v_neighborhood text := trim(coalesce(payload->>'neighborhood', ''));
  v_address text := trim(coalesce(payload->>'address', ''));
  v_notes text := trim(coalesce(payload->>'notes', ''));
  v_latitude double precision;
  v_longitude double precision;
  v_fulfillment public.fulfillment_type;
  v_qty integer;
  v_option_ids uuid[];
  v_delta integer;
  v_unit integer;
  v_subtotal integer := 0;
  v_fee integer := 0;
  v_order_id uuid;
  v_order_number text;
  v_token uuid;
  v_options jsonb;
  v_line_total integer;
begin
  if length(v_name) < 2 then raise exception 'Indiquez le nom du client.'; end if;
  if v_phone !~ '^\+?[0-9][0-9 .-]{7,19}$' then raise exception 'Numéro de téléphone invalide.'; end if;
  if length(v_neighborhood) < 2 then raise exception 'Indiquez le quartier.'; end if;

  begin
    v_fulfillment := (payload->>'fulfillment')::public.fulfillment_type;
  exception when others then
    raise exception 'Mode de réception invalide.';
  end;

  if v_fulfillment = 'delivery' and length(v_address) < 5 then
    raise exception 'Indiquez une adresse de livraison.';
  end if;

  if v_fulfillment = 'delivery'
     and payload ? 'latitude' and payload ? 'longitude'
     and payload->>'latitude' is not null and payload->>'longitude' is not null then
    begin
      v_latitude := (payload->>'latitude')::double precision;
      v_longitude := (payload->>'longitude')::double precision;
    exception when others then
      raise exception 'Position GPS invalide.';
    end;
    if v_latitude < -90 or v_latitude > 90 or v_longitude < -180 or v_longitude > 180 then
      raise exception 'Position GPS invalide.';
    end if;
  end if;

  if jsonb_typeof(payload->'items') <> 'array'
     or jsonb_array_length(payload->'items') < 1
     or jsonb_array_length(payload->'items') > 40 then
    raise exception 'Le panier est vide ou trop volumineux.';
  end if;

  select * into v_settings from public.store_settings where id = 1;

  v_order_number := 'SR-' || to_char(now(), 'YYMMDD') || '-' ||
    lpad(nextval('public.order_number_seq')::text, 5, '0');

  insert into public.orders (
    order_number, customer_id, customer_name, phone, neighborhood, address, notes,
    fulfillment, delivery_latitude, delivery_longitude,
    subtotal_fcfa, delivery_fee_fcfa, total_fcfa, status
  ) values (
    v_order_number, auth.uid(), v_name, v_phone, v_neighborhood, nullif(v_address, ''), nullif(v_notes, ''),
    v_fulfillment, v_latitude, v_longitude,
    0, 0, 0, 'pending'
  ) returning id, tracking_token into v_order_id, v_token;

  for v_item in select * from jsonb_array_elements(payload->'items')
  loop
    v_qty := coalesce((v_item->>'quantity')::integer, 0);
    if v_qty < 1 or v_qty > 20 then raise exception 'Quantité invalide.'; end if;

    select * into v_product
    from public.products
    where id = (v_item->>'product_id')::uuid and is_available = true;
    if not found then raise exception 'Un produit du panier n''est plus disponible.'; end if;

    v_option_ids := array(
      select value::uuid
      from jsonb_array_elements_text(coalesce(v_item->'option_value_ids', '[]'::jsonb)) as value
    );

    if cardinality(v_option_ids) <> (select count(distinct x) from unnest(v_option_ids) x) then
      raise exception 'Une option a été sélectionnée deux fois.';
    end if;

    if cardinality(v_option_ids) <> (
      select count(*)
      from public.product_option_values pv
      join public.product_option_groups pg on pg.id = pv.group_id
      where pv.id = any(v_option_ids) and pg.product_id = v_product.id
    ) then
      raise exception 'Option invalide pour ce produit.';
    end if;

    if exists (
      select 1 from public.product_option_groups pg
      where pg.product_id = v_product.id and pg.is_required
        and not exists (
          select 1 from public.product_option_values pv
          where pv.group_id = pg.id and pv.id = any(v_option_ids)
        )
    ) then
      raise exception 'Une option obligatoire est manquante.';
    end if;

    if exists (
      select 1 from public.product_option_groups pg
      where pg.product_id = v_product.id
        and (
          select count(*) from public.product_option_values pv
          where pv.group_id = pg.id and pv.id = any(v_option_ids)
        ) > pg.max_selections
    ) then
      raise exception 'Trop d''options sélectionnées.';
    end if;

    select coalesce(sum(pv.price_delta_fcfa), 0)
    into v_delta
    from public.product_option_values pv
    join public.product_option_groups pg on pg.id = pv.group_id
    where pv.id = any(v_option_ids) and pg.product_id = v_product.id;

    select coalesce(jsonb_agg(jsonb_build_object(
      'group_id', pg.id,
      'group_name', pg.name,
      'value_id', pv.id,
      'value_name', pv.name,
      'price_delta_fcfa', pv.price_delta_fcfa
    )), '[]'::jsonb)
    into v_options
    from public.product_option_values pv
    join public.product_option_groups pg on pg.id = pv.group_id
    where pv.id = any(v_option_ids) and pg.product_id = v_product.id;

    v_unit := v_product.price_fcfa + v_delta;
    v_line_total := v_unit * v_qty;
    v_subtotal := v_subtotal + v_line_total;

    insert into public.order_items (
      order_id, product_id, product_name, unit_price_fcfa, quantity, options, line_total_fcfa
    ) values (
      v_order_id, v_product.id, v_product.name, v_unit, v_qty, v_options, v_line_total
    );
  end loop;

  if v_fulfillment = 'delivery' then
    select * into v_zone
    from public.delivery_zones
    where name = v_neighborhood and is_active = true
    limit 1;

    v_fee := coalesce(v_zone.fee_fcfa, v_settings.delivery_fee_fcfa, 0);
    if v_settings.free_delivery_threshold_fcfa > 0
       and v_subtotal >= v_settings.free_delivery_threshold_fcfa then
      v_fee := 0;
    end if;
  else
    v_fee := 0;
  end if;

  update public.orders
  set subtotal_fcfa = v_subtotal,
      delivery_fee_fcfa = v_fee,
      total_fcfa = v_subtotal + v_fee
  where id = v_order_id;

  insert into public.order_events (order_id, status, created_by)
  values (v_order_id, 'pending', auth.uid());

  return jsonb_build_object(
    'order_number', v_order_number,
    'tracking_token', v_token,
    'subtotal_fcfa', v_subtotal,
    'delivery_fee_fcfa', v_fee,
    'total_fcfa', v_subtotal + v_fee
  );
end;
$$;

revoke all on function public.place_order(jsonb) from public;
grant execute on function public.place_order(jsonb) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Suivi public par token secret
-- ---------------------------------------------------------------------------
create or replace function public.get_order_by_token(p_token uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_order public.orders%rowtype;
  v_items jsonb;
  v_events jsonb;
begin
  select * into v_order from public.orders where tracking_token = p_token;
  if not found then return null; end if;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', oi.id,
    'product_id', oi.product_id,
    'product_name', oi.product_name,
    'unit_price_fcfa', oi.unit_price_fcfa,
    'quantity', oi.quantity,
    'line_total_fcfa', oi.line_total_fcfa,
    'options', oi.options
  ) order by oi.product_name), '[]'::jsonb)
  into v_items
  from public.order_items oi
  where oi.order_id = v_order.id;

  select coalesce(jsonb_agg(jsonb_build_object(
    'status', oe.status,
    'created_at', oe.created_at
  ) order by oe.created_at), '[]'::jsonb)
  into v_events
  from public.order_events oe
  where oe.order_id = v_order.id;

  return jsonb_build_object(
    'order_number', v_order.order_number,
    'customer_name', v_order.customer_name,
    'phone_masked', left(v_order.phone, 2) || 'â€¢â€¢â€¢â€¢' || right(v_order.phone, 2),
    'neighborhood', v_order.neighborhood,
    'address', v_order.address,
    'notes', v_order.notes,
    'fulfillment', v_order.fulfillment,
    'subtotal_fcfa', v_order.subtotal_fcfa,
    'delivery_fee_fcfa', v_order.delivery_fee_fcfa,
    'total_fcfa', v_order.total_fcfa,
    'status', v_order.status,
    'created_at', v_order.created_at,
    'updated_at', v_order.updated_at,
    'items', v_items,
    'events', v_events
  );
end;
$$;

revoke all on function public.get_order_by_token(uuid) from public;
grant execute on function public.get_order_by_token(uuid) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Confirmation de livraison par le livreur (lien secret à usage unique)
-- ---------------------------------------------------------------------------
create or replace function public.get_delivery_confirmation(p_token uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_order public.orders%rowtype;
  v_count integer;
begin
  select * into v_order
  from public.orders
  where delivery_confirmation_token = p_token;
  if not found then return null; end if;

  select coalesce(sum(oi.quantity), 0)::integer into v_count
  from public.order_items oi
  where oi.order_id = v_order.id;

  return jsonb_build_object(
    'order_number', v_order.order_number,
    'customer_name', v_order.customer_name,
    'phone', v_order.phone,
    'neighborhood', v_order.neighborhood,
    'address', v_order.address,
    'notes', v_order.notes,
    'total_fcfa', v_order.total_fcfa,
    'item_count', v_count,
    'status', v_order.status,
    'dispatched_at', v_order.dispatched_at,
    'expires_at', v_order.delivery_confirmation_expires_at,
    'confirmed_at', v_order.delivery_confirmed_at
  );
end;
$$;

revoke all on function public.get_delivery_confirmation(uuid) from public;
grant execute on function public.get_delivery_confirmation(uuid) to anon, authenticated;

create or replace function public.confirm_delivery(p_token uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_order public.orders%rowtype;
  v_now timestamptz := now();
begin
  select * into v_order
  from public.orders
  where delivery_confirmation_token = p_token
  for update;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'invalid');
  end if;

  if v_order.status = 'delivered' then
    return jsonb_build_object(
      'ok', false,
      'error', case when v_order.delivery_confirmed_at is not null
        then 'already_confirmed' else 'not_in_progress' end,
      'confirmed_at', v_order.delivery_confirmed_at
    );
  end if;

  if v_order.status <> 'delivering' or v_order.dispatched_at is null then
    return jsonb_build_object('ok', false, 'error', 'not_in_progress');
  end if;

  if v_order.delivery_confirmation_expires_at is not null
     and v_order.delivery_confirmation_expires_at < v_now then
    return jsonb_build_object('ok', false, 'error', 'expired');
  end if;

  update public.orders
  set status = 'delivered',
      delivery_confirmed_at = v_now,
      updated_at = v_now
  where id = v_order.id
    and status = 'delivering';

  if not found then
    return jsonb_build_object('ok', false, 'error', 'already_confirmed');
  end if;

  insert into public.order_events (order_id, status, created_by)
  values (v_order.id, 'delivered', null);

  -- Notification persistante pour l'administrateur (temps réel via Realtime).
  insert into public.admin_notifications (
    order_id, type, title, order_number, customer_name, driver_name,
    amount_fcfa, delivered_at, is_read, created_at
  )
  values (
    v_order.id, 'delivery_confirmed', 'Livraison effectuée avec succès !',
    v_order.order_number, v_order.customer_name, v_order.driver_name,
    v_order.total_fcfa, v_now, false, v_now
  );

  return jsonb_build_object(
    'ok', true,
    'confirmed_at', v_now,
    'order_number', v_order.order_number
  );
end;
$$;

revoke all on function public.confirm_delivery(uuid) from public;
grant execute on function public.confirm_delivery(uuid) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Mise à jour du statut (admin uniquement)
-- ---------------------------------------------------------------------------
create or replace function public.admin_update_order_status(
  p_order_id uuid,
  p_status public.order_status
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if not public.is_admin() then
    raise exception 'Accès administrateur requis.';
  end if;

  update public.orders set status = p_status where id = p_order_id;
  if not found then raise exception 'Commande introuvable.'; end if;

  insert into public.order_events (order_id, status, created_by)
  values (p_order_id, p_status, auth.uid());
end;
$$;

revoke all on function public.admin_update_order_status(uuid, public.order_status) from public;
grant execute on function public.admin_update_order_status(uuid, public.order_status) to authenticated;

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.product_option_groups enable row level security;
alter table public.product_option_values enable row level security;
alter table public.promotions enable row level security;
alter table public.delivery_zones enable row level security;
alter table public.store_settings enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.order_events enable row level security;
alter table public.drivers enable row level security;
alter table public.admin_notifications enable row level security;

-- Profils
drop policy if exists "profiles read self or admin" on public.profiles;
create policy "profiles read self or admin" on public.profiles
  for select using (auth.uid() = id or public.is_admin());

drop policy if exists "profiles admin update" on public.profiles;
create policy "profiles admin update" on public.profiles
  for update using (public.is_admin()) with check (public.is_admin());

-- Catalogue public
drop policy if exists "categories public read" on public.categories;
create policy "categories public read" on public.categories
  for select using (is_active = true or public.is_admin());

drop policy if exists "categories admin write" on public.categories;
create policy "categories admin write" on public.categories
  for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "products public read" on public.products;
create policy "products public read" on public.products
  for select using (is_available = true or public.is_admin());

drop policy if exists "products admin write" on public.products;
create policy "products admin write" on public.products
  for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "option groups public read" on public.product_option_groups;
create policy "option groups public read" on public.product_option_groups
  for select using (
    public.is_admin() or exists (
      select 1 from public.products p where p.id = product_id and p.is_available = true
    )
  );

drop policy if exists "option groups admin write" on public.product_option_groups;
create policy "option groups admin write" on public.product_option_groups
  for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "option values public read" on public.product_option_values;
create policy "option values public read" on public.product_option_values
  for select using (
    public.is_admin() or exists (
      select 1 from public.product_option_groups g
      join public.products p on p.id = g.product_id
      where g.id = group_id and p.is_available = true
    )
  );

drop policy if exists "option values admin write" on public.product_option_values;
create policy "option values admin write" on public.product_option_values
  for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "promotions public read" on public.promotions;
create policy "promotions public read" on public.promotions
  for select using (is_active = true or public.is_admin());

drop policy if exists "promotions admin write" on public.promotions;
create policy "promotions admin write" on public.promotions
  for all using (public.is_admin()) with check (public.is_admin());

-- Paramètres publics en lecture
drop policy if exists "zones public read" on public.delivery_zones;
create policy "zones public read" on public.delivery_zones
  for select using (is_active = true or public.is_admin());

drop policy if exists "zones admin write" on public.delivery_zones;
create policy "zones admin write" on public.delivery_zones
  for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "settings public read" on public.store_settings;
create policy "settings public read" on public.store_settings
  for select using (true);

drop policy if exists "settings admin write" on public.store_settings;
create policy "settings admin write" on public.store_settings
  for all using (public.is_admin()) with check (public.is_admin());

-- Commandes : aucune lecture publique directe (RPC token uniquement)
drop policy if exists "orders admin read" on public.orders;
create policy "orders admin read" on public.orders
  for select using (public.is_admin());

drop policy if exists "orders admin update" on public.orders;
create policy "orders admin update" on public.orders
  for update using (public.is_admin()) with check (public.is_admin());

drop policy if exists "order items admin read" on public.order_items;
create policy "order items admin read" on public.order_items
  for select using (public.is_admin());

drop policy if exists "order events admin read" on public.order_events;
create policy "order events admin read" on public.order_events
  for select using (public.is_admin());

-- Livreurs : aucune lecture publique, réservé aux administrateurs (données d'identité).
drop policy if exists "drivers admin all" on public.drivers;
create policy "drivers admin all" on public.drivers
  for all using (public.is_admin()) with check (public.is_admin());

-- Notifications : lecture et marquage lus réservés aux administrateurs.
drop policy if exists "admin notifications admin read" on public.admin_notifications;
create policy "admin notifications admin read" on public.admin_notifications
  for select using (public.is_admin());

drop policy if exists "admin notifications admin update" on public.admin_notifications;
create policy "admin notifications admin update" on public.admin_notifications
  for update using (public.is_admin()) with check (public.is_admin());

revoke all on table public.admin_notifications from anon;
grant select, update on table public.admin_notifications to authenticated;

revoke all on table public.drivers from anon;
grant select, insert, update, delete on table public.drivers to authenticated;

-- ---------------------------------------------------------------------------
-- Storage : images produits
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'product-images', 'product-images', true, 6291456,
  array['image/jpeg', 'image/png', 'image/webp', 'image/avif']
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "product images public read" on storage.objects;
create policy "product images public read" on storage.objects
  for select using (bucket_id = 'product-images');

drop policy if exists "product images admin insert" on storage.objects;
create policy "product images admin insert" on storage.objects
  for insert with check (bucket_id = 'product-images' and public.is_admin());

drop policy if exists "product images admin update" on storage.objects;
create policy "product images admin update" on storage.objects
  for update using (bucket_id = 'product-images' and public.is_admin())
  with check (bucket_id = 'product-images' and public.is_admin());

drop policy if exists "product images admin delete" on storage.objects;
create policy "product images admin delete" on storage.objects
  for delete using (bucket_id = 'product-images' and public.is_admin());

-- ---------------------------------------------------------------------------
-- Realtime pour les nouvelles commandes administrateur
-- ---------------------------------------------------------------------------
do $$ begin
  alter publication supabase_realtime add table public.orders;
exception
  when duplicate_object then null;
  when undefined_object then null;
end $$;

do $$ begin
  alter publication supabase_realtime add table public.admin_notifications;
exception
  when duplicate_object then null;
  when undefined_object then null;
end $$;


-- ============================================================================
-- 2. Localisation des commandes
-- (source : supabase/migrations/202612130002_order_location.sql)
-- ============================================================================
-- Ajoute la position GPS facultative à une commande de livraison.
-- Les coordonnées ne sont enregistrées que si le client a explicitement
-- partagé et confirmé sa position.

alter table public.orders
  add column if not exists delivery_latitude double precision
    check (delivery_latitude between -90 and 90),
  add column if not exists delivery_longitude double precision
    check (delivery_longitude between -180 and 180);

create or replace function public.place_order(payload jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_item jsonb;
  v_product public.products%rowtype;
  v_settings public.store_settings%rowtype;
  v_zone public.delivery_zones%rowtype;
  v_name text := trim(coalesce(payload->>'customer_name', ''));
  v_phone text := trim(coalesce(payload->>'phone', ''));
  v_neighborhood text := trim(coalesce(payload->>'neighborhood', ''));
  v_address text := trim(coalesce(payload->>'address', ''));
  v_notes text := trim(coalesce(payload->>'notes', ''));
  v_latitude double precision;
  v_longitude double precision;
  v_fulfillment public.fulfillment_type;
  v_qty integer;
  v_option_ids uuid[];
  v_delta integer;
  v_unit integer;
  v_subtotal integer := 0;
  v_fee integer := 0;
  v_order_id uuid;
  v_order_number text;
  v_token uuid;
  v_options jsonb;
  v_line_total integer;
begin
  if length(v_name) < 2 then raise exception 'Indiquez le nom du client.'; end if;
  if v_phone !~ '^\+?[0-9][0-9 .-]{7,19}$' then raise exception 'Numéro de téléphone invalide.'; end if;
  if length(v_neighborhood) < 2 then raise exception 'Indiquez le quartier.'; end if;

  begin
    v_fulfillment := (payload->>'fulfillment')::public.fulfillment_type;
  exception when others then
    raise exception 'Mode de réception invalide.';
  end;

  if v_fulfillment = 'delivery' and length(v_address) < 5 then
    raise exception 'Indiquez une adresse de livraison.';
  end if;

  if v_fulfillment = 'delivery'
     and payload ? 'latitude' and payload ? 'longitude'
     and payload->>'latitude' is not null and payload->>'longitude' is not null then
    begin
      v_latitude := (payload->>'latitude')::double precision;
      v_longitude := (payload->>'longitude')::double precision;
    exception when others then
      raise exception 'Position GPS invalide.';
    end;
    if v_latitude < -90 or v_latitude > 90 or v_longitude < -180 or v_longitude > 180 then
      raise exception 'Position GPS invalide.';
    end if;
  end if;

  if jsonb_typeof(payload->'items') <> 'array'
     or jsonb_array_length(payload->'items') < 1
     or jsonb_array_length(payload->'items') > 40 then
    raise exception 'Le panier est vide ou trop volumineux.';
  end if;

  select * into v_settings from public.store_settings where id = 1;

  v_order_number := 'SR-' || to_char(now(), 'YYMMDD') || '-' ||
    lpad(nextval('public.order_number_seq')::text, 5, '0');

  insert into public.orders (
    order_number, customer_id, customer_name, phone, neighborhood, address, notes,
    fulfillment, delivery_latitude, delivery_longitude,
    subtotal_fcfa, delivery_fee_fcfa, total_fcfa, status
  ) values (
    v_order_number, auth.uid(), v_name, v_phone, v_neighborhood, nullif(v_address, ''), nullif(v_notes, ''),
    v_fulfillment, v_latitude, v_longitude,
    0, 0, 0, 'pending'
  ) returning id, tracking_token into v_order_id, v_token;

  for v_item in select * from jsonb_array_elements(payload->'items')
  loop
    v_qty := coalesce((v_item->>'quantity')::integer, 0);
    if v_qty < 1 or v_qty > 20 then raise exception 'Quantité invalide.'; end if;

    select * into v_product
    from public.products
    where id = (v_item->>'product_id')::uuid and is_available = true;
    if not found then raise exception 'Un produit du panier n''est plus disponible.'; end if;

    v_option_ids := array(
      select value::uuid
      from jsonb_array_elements_text(coalesce(v_item->'option_value_ids', '[]'::jsonb)) as value
    );

    if cardinality(v_option_ids) <> (select count(distinct x) from unnest(v_option_ids) x) then
      raise exception 'Une option a été sélectionnée deux fois.';
    end if;

    if cardinality(v_option_ids) <> (
      select count(*)
      from public.product_option_values pv
      join public.product_option_groups pg on pg.id = pv.group_id
      where pv.id = any(v_option_ids) and pg.product_id = v_product.id
    ) then
      raise exception 'Option invalide pour ce produit.';
    end if;

    if exists (
      select 1 from public.product_option_groups pg
      where pg.product_id = v_product.id and pg.is_required
        and not exists (
          select 1 from public.product_option_values pv
          where pv.group_id = pg.id and pv.id = any(v_option_ids)
        )
    ) then
      raise exception 'Une option obligatoire est manquante.';
    end if;

    if exists (
      select 1 from public.product_option_groups pg
      where pg.product_id = v_product.id
        and (
          select count(*) from public.product_option_values pv
          where pv.group_id = pg.id and pv.id = any(v_option_ids)
        ) > pg.max_selections
    ) then
      raise exception 'Trop d''options sélectionnées.';
    end if;

    select coalesce(sum(pv.price_delta_fcfa), 0)
    into v_delta
    from public.product_option_values pv
    join public.product_option_groups pg on pg.id = pv.group_id
    where pv.id = any(v_option_ids) and pg.product_id = v_product.id;

    select coalesce(jsonb_agg(jsonb_build_object(
      'group_id', pg.id,
      'group_name', pg.name,
      'value_id', pv.id,
      'value_name', pv.name,
      'price_delta_fcfa', pv.price_delta_fcfa
    )), '[]'::jsonb)
    into v_options
    from public.product_option_values pv
    join public.product_option_groups pg on pg.id = pv.group_id
    where pv.id = any(v_option_ids) and pg.product_id = v_product.id;

    v_unit := v_product.price_fcfa + v_delta;
    v_line_total := v_unit * v_qty;
    v_subtotal := v_subtotal + v_line_total;

    insert into public.order_items (
      order_id, product_id, product_name, unit_price_fcfa, quantity, options, line_total_fcfa
    ) values (
      v_order_id, v_product.id, v_product.name, v_unit, v_qty, v_options, v_line_total
    );
  end loop;

  if v_fulfillment = 'delivery' then
    select * into v_zone
    from public.delivery_zones
    where name = v_neighborhood and is_active = true
    limit 1;

    v_fee := coalesce(v_zone.fee_fcfa, v_settings.delivery_fee_fcfa, 0);
    if v_settings.free_delivery_threshold_fcfa > 0
       and v_subtotal >= v_settings.free_delivery_threshold_fcfa then
      v_fee := 0;
    end if;
  else
    v_fee := 0;
  end if;

  update public.orders
  set subtotal_fcfa = v_subtotal,
      delivery_fee_fcfa = v_fee,
      total_fcfa = v_subtotal + v_fee
  where id = v_order_id;

  insert into public.order_events (order_id, status, created_by)
  values (v_order_id, 'pending', auth.uid());

  return jsonb_build_object(
    'order_number', v_order_number,
    'tracking_token', v_token,
    'subtotal_fcfa', v_subtotal,
    'delivery_fee_fcfa', v_fee,
    'total_fcfa', v_subtotal + v_fee
  );
end;
$$;


-- ============================================================================
-- 3. Livreurs et envoi WhatsApp
-- (source : supabase/migrations/202612140001_drivers_and_dispatch.sql)
-- ============================================================================
-- Gestion des livreurs + transmission WhatsApp
-- Ajoute le statut « ready » (Prête), la table des livreurs et le suivi
-- de la transmission des commandes.

-- 1. Nouveau statut de commande
alter type public.order_status add value if not exists 'ready' before 'delivering';

-- 2. Livreurs (données personnelles et d'identité)
create table if not exists public.drivers (
  id uuid primary key default gen_random_uuid(),
  first_name text not null,
  last_name text not null,
  whatsapp_number text not null,
  identity_type text not null,
  identity_number text not null,
  identity_notes text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 3. Association commande → livreur et suivi de transmission
alter table public.orders
  add column if not exists driver_id uuid references public.drivers(id) on delete set null,
  add column if not exists driver_name text,
  add column if not exists dispatched_at timestamptz;

create index if not exists orders_driver_idx on public.orders(driver_id);
create index if not exists drivers_active_idx on public.drivers(is_active);

drop trigger if exists drivers_touch_updated_at on public.drivers;
create trigger drivers_touch_updated_at
before update on public.drivers
for each row execute function public.touch_updated_at();

-- 4. Sécurité : données d'identité accessibles uniquement aux administrateurs
alter table public.drivers enable row level security;

drop policy if exists "drivers admin all" on public.drivers;
create policy "drivers admin all" on public.drivers
  for all using (public.is_admin()) with check (public.is_admin());

revoke all on table public.drivers from anon;
grant select, insert, update, delete on table public.drivers to authenticated;

-- 5. Le suivi public ne doit jamais exposer le livreur ni les coordonnées GPS.
--    `get_order_by_token` ne sélectionne que les champs publics : aucune
--    modification nécessaire, les nouvelles colonnes ne sont pas renvoyées.


-- ============================================================================
-- 4. Confirmation de livraison
-- (source : supabase/migrations/202612140002_delivery_confirmation.sql)
-- ============================================================================
-- Confirmation de livraison par le livreur (sans compte)
-- Ajoute un jeton secret par commande, une échéance et la date de confirmation.
-- Le livreur reçoit le lien dans le message WhatsApp de transmission.

-- 1. Colonnes de confirmation
alter table public.orders
  add column if not exists delivery_confirmation_token uuid default gen_random_uuid(),
  add column if not exists delivery_confirmation_expires_at timestamptz,
  add column if not exists delivery_confirmed_at timestamptz;

create unique index if not exists orders_delivery_confirmation_token_idx
  on public.orders(delivery_confirmation_token);

-- 2. Lecture limitée au détenteur du jeton (aucune autre commande accessible)
create or replace function public.get_delivery_confirmation(p_token uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_order public.orders%rowtype;
  v_count integer;
begin
  select * into v_order
  from public.orders
  where delivery_confirmation_token = p_token;
  if not found then return null; end if;

  select coalesce(sum(oi.quantity), 0)::integer into v_count
  from public.order_items oi
  where oi.order_id = v_order.id;

  return jsonb_build_object(
    'order_number', v_order.order_number,
    'customer_name', v_order.customer_name,
    'phone', v_order.phone,
    'neighborhood', v_order.neighborhood,
    'address', v_order.address,
    'notes', v_order.notes,
    'total_fcfa', v_order.total_fcfa,
    'item_count', v_count,
    'status', v_order.status,
    'dispatched_at', v_order.dispatched_at,
    'expires_at', v_order.delivery_confirmation_expires_at,
    'confirmed_at', v_order.delivery_confirmed_at
  );
end;
$$;

revoke all on function public.get_delivery_confirmation(uuid) from public;
grant execute on function public.get_delivery_confirmation(uuid) to anon, authenticated;

-- 3. Confirmation volontaire, atomique et à usage unique
create or replace function public.confirm_delivery(p_token uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_order public.orders%rowtype;
  v_now timestamptz := now();
begin
  select * into v_order
  from public.orders
  where delivery_confirmation_token = p_token
  for update;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'invalid');
  end if;

  if v_order.status = 'delivered' then
    return jsonb_build_object(
      'ok', false,
      'error', case when v_order.delivery_confirmed_at is not null
        then 'already_confirmed' else 'not_in_progress' end,
      'confirmed_at', v_order.delivery_confirmed_at
    );
  end if;

  if v_order.status <> 'delivering' or v_order.dispatched_at is null then
    return jsonb_build_object('ok', false, 'error', 'not_in_progress');
  end if;

  if v_order.delivery_confirmation_expires_at is not null
     and v_order.delivery_confirmation_expires_at < v_now then
    return jsonb_build_object('ok', false, 'error', 'expired');
  end if;

  update public.orders
  set status = 'delivered',
      delivery_confirmed_at = v_now,
      updated_at = v_now
  where id = v_order.id
    and status = 'delivering';

  if not found then
    return jsonb_build_object('ok', false, 'error', 'already_confirmed');
  end if;

  insert into public.order_events (order_id, status, created_by)
  values (v_order.id, 'delivered', null);

  -- Notification persistante pour l'administrateur (temps réel via Realtime).
  insert into public.admin_notifications (
    order_id, type, title, order_number, customer_name, driver_name,
    amount_fcfa, delivered_at, is_read, created_at
  )
  values (
    v_order.id, 'delivery_confirmed', 'Livraison effectuée avec succès !',
    v_order.order_number, v_order.customer_name, v_order.driver_name,
    v_order.total_fcfa, v_now, false, v_now
  );

  return jsonb_build_object(
    'ok', true,
    'confirmed_at', v_now,
    'order_number', v_order.order_number
  );
end;
$$;

revoke all on function public.confirm_delivery(uuid) from public;
grant execute on function public.confirm_delivery(uuid) to anon, authenticated;


-- ============================================================================
-- 5. Notifications administrateur
-- (source : supabase/migrations/202612140003_admin_notifications.sql)
-- ============================================================================
-- Notifications administrateur : livraisons confirmées par le livreur
-- Persistées dans l'historique et diffusées en temps réel (Supabase Realtime).

create table if not exists public.admin_notifications (
  id uuid primary key default gen_random_uuid(),
  order_id uuid references public.orders(id) on delete set null,
  type text not null default 'delivery_confirmed',
  title text not null,
  order_number text not null,
  customer_name text not null,
  driver_name text,
  amount_fcfa integer,
  delivered_at timestamptz not null default now(),
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists admin_notifications_created_idx
  on public.admin_notifications(created_at desc);
create index if not exists admin_notifications_unread_idx
  on public.admin_notifications(is_read) where is_read = false;

-- Sécurité : lecture et marquage « lu » réservés aux administrateurs.
alter table public.admin_notifications enable row level security;

drop policy if exists "admin notifications admin read" on public.admin_notifications;
create policy "admin notifications admin read" on public.admin_notifications
  for select using (public.is_admin());

drop policy if exists "admin notifications admin update" on public.admin_notifications;
create policy "admin notifications admin update" on public.admin_notifications
  for update using (public.is_admin()) with check (public.is_admin());

revoke all on table public.admin_notifications from anon;
revoke all on table public.admin_notifications from authenticated;
grant select, update on table public.admin_notifications to authenticated;

-- Realtime : les inserts sont poussés aux tableaux de bord administrateur connectés.
do $$ begin
  alter publication supabase_realtime add table public.admin_notifications;
exception
  when duplicate_object then null;
  when undefined_object then null;
end $$;

-- Confirmation de livraison : met à jour la commande, journalise l'événement et
-- crée la notification administrateur dans la même transaction.
create or replace function public.confirm_delivery(p_token uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_order public.orders%rowtype;
  v_now timestamptz := now();
begin
  select * into v_order
  from public.orders
  where delivery_confirmation_token = p_token
  for update;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'invalid');
  end if;

  if v_order.status = 'delivered' then
    return jsonb_build_object(
      'ok', false,
      'error', case when v_order.delivery_confirmed_at is not null
        then 'already_confirmed' else 'not_in_progress' end,
      'confirmed_at', v_order.delivery_confirmed_at
    );
  end if;

  if v_order.status <> 'delivering' or v_order.dispatched_at is null then
    return jsonb_build_object('ok', false, 'error', 'not_in_progress');
  end if;

  if v_order.delivery_confirmation_expires_at is not null
     and v_order.delivery_confirmation_expires_at < v_now then
    return jsonb_build_object('ok', false, 'error', 'expired');
  end if;

  update public.orders
  set status = 'delivered',
      delivery_confirmed_at = v_now,
      updated_at = v_now
  where id = v_order.id
    and status = 'delivering';

  if not found then
    return jsonb_build_object('ok', false, 'error', 'already_confirmed');
  end if;

  insert into public.order_events (order_id, status, created_by)
  values (v_order.id, 'delivered', null);

  insert into public.admin_notifications (
    order_id, type, title, order_number, customer_name, driver_name,
    amount_fcfa, delivered_at, is_read, created_at
  )
  values (
    v_order.id, 'delivery_confirmed', 'Livraison effectuée avec succès !',
    v_order.order_number, v_order.customer_name, v_order.driver_name,
    v_order.total_fcfa, v_now, false, v_now
  );

  return jsonb_build_object(
    'ok', true,
    'confirmed_at', v_now,
    'order_number', v_order.order_number
  );
end;
$$;

revoke all on function public.confirm_delivery(uuid) from public;
grant execute on function public.confirm_delivery(uuid) to anon, authenticated;


-- ============================================================================
-- 6. Contenu de base (catégories, bannières, zones, réglages)
-- (source : supabase/seed.sql)
-- ============================================================================
-- Speed Repas — contenu de base (sans produits inventés).
-- Les catégories, bannières et paramètres sont modifiables depuis l'admin.
-- Ajoutez ensuite vos vrais produits depuis /admin/produits.

insert into public.categories (slug, name, image_url, sort_order, is_active) values
  ('pizzas', 'Pizzas', '/images/food/pizza.jpg', 1, true),
  ('burgers', 'Burgers', '/images/food/burger.jpg', 2, true),
  ('sandwichs', 'Sandwichs', '/images/food/sandwich.jpg', 3, true),
  ('poulet', 'Poulet', '/images/food/chicken.jpg', 4, true),
  ('accompagnements', 'Accompagnements', '/images/food/sides.jpg', 5, true),
  ('boissons', 'Boissons', '/images/food/drinks.jpg', 6, true),
  ('desserts', 'Desserts', '/images/food/desserts.jpg', 7, true)
on conflict (slug) do update set
  name = excluded.name,
  image_url = excluded.image_url,
  sort_order = excluded.sort_order,
  is_active = excluded.is_active;

insert into public.promotions (title, subtitle, badge, image_url, cta_label, cta_href, placement, theme, sort_order, is_active) values
  (
    'Le goût qui arrive avant la faim',
    'Pizzas, burgers et poulets généreux, préparés à la commande et livrés chez vous.',
    'Livraison à Ouagadougou',
    '/images/food/hero-pizza.jpg',
    'Commander maintenant',
    '/menu',
    'hero',
    'dark',
    1,
    true
  ),
  (
    'Votre pause déjeuner, sans la file d''attente',
    'Choisissez vos plats, commandez en quelques secondes, on s''occupe du reste.',
    'Rapide & simple',
    '/images/food/hero-burger.jpg',
    'Voir le menu',
    '/menu',
    'hero',
    'dark',
    2,
    true
  ),
  (
    'Et si ce soir, on se faisait plaisir ?',
    'Un dîner généreux, bien chaud, livré directement à votre porte.',
    'Tous les jours',
    '/images/food/hero-chicken.jpg',
    'Découvrir la carte',
    '/menu',
    'hero',
    'dark',
    3,
    true
  ),
  (
    'Des menus pensés pour les grandes faims',
    'Retrouvez les offres du moment et les formats à partager dans notre carte.',
    'Offres du moment',
    '/images/food/promo.jpg',
    'Voir les offres',
    '/offres',
    'offer',
    'leaf',
    1,
    true
  )
on conflict do nothing;

insert into public.delivery_zones (name, fee_fcfa, is_active, sort_order) values
  ('Centre-ville', 1000, true, 1),
  ('Ouaga 2000', 1500, true, 2),
  ('Tampouy', 1500, true, 3),
  ('Dassasgho', 1000, true, 4),
  ('Kossodo', 2000, true, 5)
on conflict (name) do update set
  fee_fcfa = excluded.fee_fcfa,
  is_active = excluded.is_active,
  sort_order = excluded.sort_order;

insert into public.store_settings (
  id, delivery_fee_fcfa, free_delivery_threshold_fcfa,
  restaurant_phone, restaurant_address, restaurant_hours,
  instagram_url, whatsapp_url
) values (
  1, 1000, 20000, '', 'Ouagadougou, Burkina Faso', '', '', ''
)
on conflict (id) do update set
  restaurant_address = excluded.restaurant_address;

