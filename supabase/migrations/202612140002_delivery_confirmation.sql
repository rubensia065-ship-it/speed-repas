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
