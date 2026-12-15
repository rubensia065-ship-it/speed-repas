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
