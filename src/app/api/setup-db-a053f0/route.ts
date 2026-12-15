import { NextResponse } from "next/server";
import { Client } from "pg";
import { SETUP_SQL } from "@/lib/setup-sql.generated";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const SETUP_KEY = "a053f04cf30ac1cd39c4658ec3f0c247d3a681eb6b1c820c";

// Route temporaire : initialise la base Supabase via la chaîne Postgres
// fournie par l'intégration Vercel. Supprimée juste après l'opération.
export async function POST(request: Request) {
  if (request.headers.get("x-setup-key") !== SETUP_KEY) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const connectionString =
    process.env.POSTGRES_URL_NON_POOLING ||
    process.env.POSTGRES_URL ||
    process.env.DATABASE_URL ||
    "";
  const available = Object.keys(process.env)
    .filter((key) => /POSTGRES|DATABASE|SUPABASE/i.test(key))
    .sort();

  if (!connectionString) {
    return NextResponse.json({ configured: false, available });
  }

  const client = new Client({
    connectionString: (() => {
      try {
        const parsed = new URL(connectionString);
        parsed.searchParams.delete("sslmode");
        parsed.searchParams.delete("sslrootcert");
        parsed.searchParams.delete("ssl");
        return parsed.toString();
      } catch {
        return connectionString;
      }
    })(),
    ssl: { rejectUnauthorized: false },
  });

  try {
    await client.connect();

    // Une table « orders » étrangère (créée hors de ce schéma) bloque la
    // création de la nôtre : on la conserve sous un nom d'archive.
    await client.query(`
      do $$
      declare backup text;
      begin
        if exists (
          select 1 from information_schema.tables
          where table_schema = 'public' and table_name = 'orders'
        ) and not exists (
          select 1 from information_schema.columns
          where table_schema = 'public' and table_name = 'orders' and column_name = 'order_number'
        ) then
          backup := 'orders_legacy_' || to_char(now(), 'YYYYMMDDHH24MISS');
          execute format('alter table public.orders rename to %I', backup);
        end if;
      end $$;
    `);

    await client.query(SETUP_SQL);

    const categories = await client.query<{ count: number }>(
      "select count(*)::int as count from public.categories",
    );
    const tables = await client.query<{ table_name: string }>(
      "select table_name from information_schema.tables where table_schema = 'public' order by table_name",
    );
    const legacy = await client.query<{ table_name: string }>(
      "select table_name from information_schema.tables where table_schema = 'public' and table_name like 'orders_legacy_%'",
    );
    const admins = await client.query<{ id: string; email: string | null; role: string }>(
      "select p.id, u.email, p.role from public.profiles p join auth.users u on u.id = p.id order by p.created_at limit 10",
    );

    return NextResponse.json({
      ok: true,
      categories: categories.rows[0]?.count ?? 0,
      tables: tables.rows.map((row) => row.table_name),
      legacy: legacy.rows.map((row) => row.table_name),
      users: admins.rows,
      using: connectionString.includes("pooler") ? "pooler" : "direct",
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
