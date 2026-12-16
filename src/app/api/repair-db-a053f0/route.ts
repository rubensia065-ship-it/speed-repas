import { NextResponse } from "next/server";
import { Client } from "pg";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const SETUP_KEY = "a053f04cf30ac1cd39c4658ec3f0c247d3a681eb6b1c820c";

const REPAIR_SQL = `
drop table if exists public.order_items cascade;
drop table if exists public.order_events cascade;

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  product_name text not null,
  unit_price_fcfa integer not null check (unit_price_fcfa >= 0),
  quantity integer not null check (quantity between 1 and 20),
  options jsonb not null default '[]'::jsonb,
  line_total_fcfa integer not null check (line_total_fcfa >= 0)
);

create table public.order_events (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  status public.order_status not null,
  note text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create index order_items_order_idx on public.order_items(order_id);
create index order_events_order_idx on public.order_events(order_id);

alter table public.order_items enable row level security;
alter table public.order_events enable row level security;

create policy "order items admin read" on public.order_items
  for select using (public.is_admin());
create policy "order events admin read" on public.order_events
  for select using (public.is_admin());

grant select on table public.order_items to authenticated;
grant select on table public.order_events to authenticated;

notify pgrst, 'reload schema';
`;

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

    const before = await client.query<{ table_name: string; column_name: string }>(
      `select c.table_name, c.column_name
       from information_schema.columns c
       where c.table_schema = 'public'
         and c.table_name in ('order_items', 'order_events', 'menu_items')
       order by c.table_name, c.ordinal_position`,
    );

    await client.query(REPAIR_SQL);

    const fks = await client.query<{ table_name: string; target: string }>(
      `select conrelid::regclass::text as table_name,
              confrelid::regclass::text as target
       from pg_constraint
       where contype = 'f'
         and conrelid::regclass::text in ('public.order_items', 'public.order_events')
       order by 1`,
    );

    return NextResponse.json({
      ok: true,
      legacyColumns: before.rows,
      foreignKeys: fks.rows,
    });
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : String(error) },
      { status: 500 },
    );
  } finally {
    await client.end().catch(() => undefined);
  }
}
