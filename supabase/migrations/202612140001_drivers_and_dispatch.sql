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
