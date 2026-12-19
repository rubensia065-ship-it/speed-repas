import { NextResponse } from "next/server";
import { Client } from "pg";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const SETUP_KEY = "a053f04cf30ac1cd39c4658ec3f0c247d3a681eb6b1c820c";

const SQL = "-- Durcissement sécurité appliqué en production le 16/12/2026.\n-- 1) Limitation anti-spam des commandes par numéro de téléphone dans place_order\n-- 2) Révocation des privilèges d'écriture/lecture sensibles du rôle anon\n-- 3) Suppression des tables legacy inutilisées\n\ncreate index if not exists orders_phone_created_idx on public.orders (phone, created_at desc);\n\ncreate or replace function public.place_order(payload jsonb)\nreturns jsonb\nlanguage plpgsql\nsecurity definer\nset search_path = public, pg_temp\nas $$\ndeclare\n  v_item jsonb;\n  v_product public.products%rowtype;\n  v_settings public.store_settings%rowtype;\n  v_zone public.delivery_zones%rowtype;\n  v_name text := trim(coalesce(payload->>'customer_name', ''));\n  v_phone text := trim(coalesce(payload->>'phone', ''));\n  v_neighborhood text := trim(coalesce(payload->>'neighborhood', ''));\n  v_address text := trim(coalesce(payload->>'address', ''));\n  v_notes text := trim(coalesce(payload->>'notes', ''));\n  v_latitude double precision;\n  v_longitude double precision;\n  v_fulfillment public.fulfillment_type;\n  v_qty integer;\n  v_option_ids uuid[];\n  v_delta integer;\n  v_unit integer;\n  v_subtotal integer := 0;\n  v_fee integer := 0;\n  v_order_id uuid;\n  v_order_number text;\n  v_token uuid;\n  v_options jsonb;\n  v_line_total integer;\nbegin\n  if length(v_name) < 2 then raise exception 'Indiquez le nom du client.'; end if;\n  if v_phone !~ '^\\+?[0-9][0-9 .-]{7,19}$' then raise exception 'Numéro de téléphone invalide.'; end if;\n  if length(v_neighborhood) < 2 then raise exception 'Indiquez le quartier.'; end if;\n\n  -- Anti-spam : 5 commandes maximum par numéro sur 10 minutes.\n  if (\n    select count(*) from public.orders\n    where phone = v_phone\n      and created_at > now() - interval '10 minutes'\n  ) >= 5 then\n    raise exception 'Trop de commandes pour ce numéro. Réessayez dans quelques minutes.';\n  end if;\n\n  begin\n    v_fulfillment := (payload->>'fulfillment')::public.fulfillment_type;\n  exception when others then\n    raise exception 'Mode de réception invalide.';\n  end;\n\n  if v_fulfillment = 'delivery' and length(v_address) < 5 then\n    raise exception 'Indiquez une adresse de livraison.';\n  end if;\n\n  if v_fulfillment = 'delivery'\n     and payload ? 'latitude' and payload ? 'longitude'\n     and payload->>'latitude' is not null and payload->>'longitude' is not null then\n    begin\n      v_latitude := (payload->>'latitude')::double precision;\n      v_longitude := (payload->>'longitude')::double precision;\n    exception when others then\n      raise exception 'Position GPS invalide.';\n    end;\n    if v_latitude < -90 or v_latitude > 90 or v_longitude < -180 or v_longitude > 180 then\n      raise exception 'Position GPS invalide.';\n    end if;\n  end if;\n\n  if jsonb_typeof(payload->'items') <> 'array'\n     or jsonb_array_length(payload->'items') < 1\n     or jsonb_array_length(payload->'items') > 40 then\n    raise exception 'Le panier est vide ou trop volumineux.';\n  end if;\n\n  select * into v_settings from public.store_settings where id = 1;\n\n  v_order_number := 'SR-' || to_char(now(), 'YYMMDD') || '-' ||\n    lpad(nextval('public.order_number_seq')::text, 5, '0');\n\n  insert into public.orders (\n    order_number, customer_id, customer_name, phone, neighborhood, address, notes,\n    fulfillment, delivery_latitude, delivery_longitude,\n    subtotal_fcfa, delivery_fee_fcfa, total_fcfa, status\n  ) values (\n    v_order_number, auth.uid(), v_name, v_phone, v_neighborhood, nullif(v_address, ''), nullif(v_notes, ''),\n    v_fulfillment, v_latitude, v_longitude,\n    0, 0, 0, 'pending'\n  ) returning id, tracking_token into v_order_id, v_token;\n\n  for v_item in select * from jsonb_array_elements(payload->'items')\n  loop\n    v_qty := coalesce((v_item->>'quantity')::integer, 0);\n    if v_qty < 1 or v_qty > 20 then raise exception 'Quantité invalide.'; end if;\n\n    select * into v_product\n    from public.products\n    where id = (v_item->>'product_id')::uuid and is_available = true;\n    if not found then raise exception 'Un produit du panier n''est plus disponible.'; end if;\n\n    v_option_ids := array(\n      select value::uuid\n      from jsonb_array_elements_text(coalesce(v_item->'option_value_ids', '[]'::jsonb)) as value\n    );\n\n    if cardinality(v_option_ids) <> (select count(distinct x) from unnest(v_option_ids) x) then\n      raise exception 'Une option a été sélectionnée deux fois.';\n    end if;\n\n    if cardinality(v_option_ids) <> (\n      select count(*)\n      from public.product_option_values pv\n      join public.product_option_groups pg on pg.id = pv.group_id\n      where pv.id = any(v_option_ids) and pg.product_id = v_product.id\n    ) then\n      raise exception 'Option invalide pour ce produit.';\n    end if;\n\n    if exists (\n      select 1 from public.product_option_groups pg\n      where pg.product_id = v_product.id and pg.is_required\n        and not exists (\n          select 1 from public.product_option_values pv\n          where pv.group_id = pg.id and pv.id = any(v_option_ids)\n        )\n    ) then\n      raise exception 'Une option obligatoire est manquante.';\n    end if;\n\n    if exists (\n      select 1 from public.product_option_groups pg\n      where pg.product_id = v_product.id\n        and (\n          select count(*) from public.product_option_values pv\n          where pv.group_id = pg.id and pv.id = any(v_option_ids)\n        ) > pg.max_selections\n    ) then\n      raise exception 'Trop d''options sélectionnées.';\n    end if;\n\n    select coalesce(sum(pv.price_delta_fcfa), 0)\n    into v_delta\n    from public.product_option_values pv\n    join public.product_option_groups pg on pg.id = pv.group_id\n    where pv.id = any(v_option_ids) and pg.product_id = v_product.id;\n\n    select coalesce(jsonb_agg(jsonb_build_object(\n      'group_id', pg.id,\n      'group_name', pg.name,\n      'value_id', pv.id,\n      'value_name', pv.name,\n      'price_delta_fcfa', pv.price_delta_fcfa\n    )), '[]'::jsonb)\n    into v_options\n    from public.product_option_values pv\n    join public.product_option_groups pg on pg.id = pv.group_id\n    where pv.id = any(v_option_ids) and pg.product_id = v_product.id;\n\n    v_unit := v_product.price_fcfa + v_delta;\n    v_line_total := v_unit * v_qty;\n    v_subtotal := v_subtotal + v_line_total;\n\n    insert into public.order_items (\n      order_id, product_id, product_name, unit_price_fcfa, quantity, options, line_total_fcfa\n    ) values (\n      v_order_id, v_product.id, v_product.name, v_unit, v_qty, v_options, v_line_total\n    );\n  end loop;\n\n  if v_fulfillment = 'delivery' then\n    select * into v_zone\n    from public.delivery_zones\n    where name = v_neighborhood and is_active = true\n    limit 1;\n\n    v_fee := coalesce(v_zone.fee_fcfa, v_settings.delivery_fee_fcfa, 0);\n    if v_settings.free_delivery_threshold_fcfa > 0\n       and v_subtotal >= v_settings.free_delivery_threshold_fcfa then\n      v_fee := 0;\n    end if;\n  else\n    v_fee := 0;\n  end if;\n\n  update public.orders\n  set subtotal_fcfa = v_subtotal,\n      delivery_fee_fcfa = v_fee,\n      total_fcfa = v_subtotal + v_fee\n  where id = v_order_id;\n\n  insert into public.order_events (order_id, status, created_by)\n  values (v_order_id, 'pending', auth.uid());\n\n  return jsonb_build_object(\n    'order_number', v_order_number,\n    'tracking_token', v_token,\n    'subtotal_fcfa', v_subtotal,\n    'delivery_fee_fcfa', v_fee,\n    'total_fcfa', v_subtotal + v_fee\n  );\nend;\n$$;\n\nrevoke all on function public.place_order(jsonb) from public;\ngrant execute on function public.place_order(jsonb) to anon, authenticated;\n\n-- Moindre privilège : le rôle anon ne peut plus écrire dans aucune table.\nrevoke insert, update, delete, truncate on table\n  public.categories,\n  public.products,\n  public.product_option_groups,\n  public.product_option_values,\n  public.promotions,\n  public.delivery_zones,\n  public.store_settings,\n  public.orders,\n  public.order_items,\n  public.order_events,\n  public.profiles,\n  public.drivers,\n  public.admin_notifications\nfrom anon;\n\n-- Le rôle anon ne lit les commandes/profils que via les fonctions RPC dédiées.\nrevoke select on table\n  public.orders,\n  public.order_items,\n  public.order_events,\n  public.profiles\nfrom anon;\n\n-- Tables legacy inutilisées (vides) : suppression définitive.\ndrop table if exists public.menu_items cascade;\ndrop table if exists public.orders_legacy_20261215203910 cascade;\n\nnotify pgrst, 'reload schema';\n";

function parseConnection(raw: string) {
  try {
    const parsed = new URL(raw);
    parsed.searchParams.delete("sslmode");
    parsed.searchParams.delete("sslrootcert");
    parsed.searchParams.delete("ssl");
    return parsed.toString();
  } catch {
    return raw;
  }
}

export async function POST(request: Request) {
  if (request.headers.get("x-setup-key") !== SETUP_KEY) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }
  const connectionString =
    process.env.POSTGRES_URL_NON_POOLING ||
    process.env.POSTGRES_URL ||
    process.env.DATABASE_URL ||
    "";
  if (!connectionString) {
    return NextResponse.json({ error: "connexion Postgres absente" }, { status: 500 });
  }
  const client = new Client({
    connectionString: parseConnection(connectionString),
    ssl: { rejectUnauthorized: false },
  });
  try {
    await client.connect();
    await client.query(SQL);
    const grants = await client.query(
      `select table_name, string_agg(privilege_type, ',' order by privilege_type) as privs
       from information_schema.role_table_grants
       where grantee = 'anon' and table_schema = 'public'
       group by table_name order by table_name`,
    );
    const tables = await client.query(
      `select table_name from information_schema.tables
       where table_schema = 'public' and table_name in ('menu_items','orders_legacy_20261215203910')`,
    );
    return NextResponse.json({ ok: true, anonGrants: grants.rows, legacyTables: tables.rows });
  } catch (error) {
    return NextResponse.json({ ok: false, error: String(error) }, { status: 500 });
  } finally {
    await client.end().catch(() => {});
  }
}
