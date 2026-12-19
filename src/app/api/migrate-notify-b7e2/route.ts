import { NextResponse } from "next/server";
import { Client } from "pg";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const SETUP_KEY = "a053f04cf30ac1cd39c4658ec3f0c247d3a681eb6b1c820c";

const MIGRATION_SQL = `
create or replace function public.notify_new_order()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if new.total_fcfa is not null and new.total_fcfa > 0 then
    if not exists (
      select 1
      from public.admin_notifications
      where order_id = new.id and type = 'new_order'
    ) then
      insert into public.admin_notifications (
        order_id, type, title, order_number, customer_name, driver_name,
        amount_fcfa, delivered_at, is_read, created_at
      )
      values (
        new.id,
        'new_order',
        'Nouvelle commande reçue !',
        new.order_number,
        new.customer_name,
        null,
        new.total_fcfa,
        now(),
        false,
        now()
      );
    end if;
  end if;
  return new;
end;
$$;

revoke all on function public.notify_new_order() from public;

drop trigger if exists orders_new_order_notification on public.orders;
create trigger orders_new_order_notification
  after insert or update of total_fcfa on public.orders
  for each row
  execute function public.notify_new_order();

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

    let body: { action?: string; orderNumber?: string } = {};
    try {
      body = (await request.json()) as typeof body;
    } catch {
      body = {};
    }

    if (body.action === "cleanup" && body.orderNumber) {
      const notifications = await client.query(
        "delete from public.admin_notifications where order_number = $1",
        [body.orderNumber],
      );
      const orders = await client.query("delete from public.orders where order_number = $1", [
        body.orderNumber,
      ]);
      return NextResponse.json({
        ok: true,
        notificationsDeleted: notifications.rowCount,
        ordersDeleted: orders.rowCount,
      });
    }

    await client.query(MIGRATION_SQL);

    const trigger = await client.query(
      `select tgname from pg_trigger where tgrelid = 'public.orders'::regclass and tgname = 'orders_new_order_notification'`,
    );
    const counts = await client.query(
      `select type, count(*)::int as total from public.admin_notifications group by type order by type`,
    );

    return NextResponse.json({ ok: true, trigger: trigger.rows, counts: counts.rows });
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : String(error) },
      { status: 500 },
    );
  } finally {
    await client.end().catch(() => undefined);
  }
}
