-- Durcissement sécurité appliqué en production le 16/12/2026.
-- 1) Limitation anti-spam des commandes par numéro de téléphone dans place_order
-- 2) Révocation des privilèges d'écriture/lecture sensibles du rôle anon
-- 3) Suppression des tables legacy inutilisées

create index if not exists orders_phone_created_idx on public.orders (phone, created_at desc);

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

  -- Anti-spam : 5 commandes maximum par numéro sur 10 minutes.
  if (
    select count(*) from public.orders
    where phone = v_phone
      and created_at > now() - interval '10 minutes'
  ) >= 5 then
    raise exception 'Trop de commandes pour ce numéro. Réessayez dans quelques minutes.';
  end if;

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

-- Moindre privilège : le rôle anon ne peut plus écrire dans aucune table.
revoke insert, update, delete, truncate on table
  public.categories,
  public.products,
  public.product_option_groups,
  public.product_option_values,
  public.promotions,
  public.delivery_zones,
  public.store_settings,
  public.orders,
  public.order_items,
  public.order_events,
  public.profiles,
  public.drivers,
  public.admin_notifications
from anon;

-- Le rôle anon ne lit les commandes/profils que via les fonctions RPC dédiées.
revoke select on table
  public.orders,
  public.order_items,
  public.order_events,
  public.profiles
from anon;

-- Tables legacy inutilisées (vides) : suppression définitive.
drop table if exists public.menu_items cascade;
drop table if exists public.orders_legacy_20261215203910 cascade;

notify pgrst, 'reload schema';
