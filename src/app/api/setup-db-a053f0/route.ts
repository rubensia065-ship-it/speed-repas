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

  const action = request.headers.get("x-setup-action");
  const envNames = Object.keys(process.env)
    .filter((key) => /POSTGRES|DATABASE|SUPABASE/i.test(key))
    .sort();

  if (action === "create-admin") {
    const body = (await request.json().catch(() => ({}))) as {
      email?: string;
      password?: string;
    };
    const email = String(body.email ?? "").trim();
    const password = String(body.password ?? "");
    const supabaseBase =
      process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || "";
    const serviceKey =
      process.env.SUPABASE_SERVICE_ROLE_KEY ||
      process.env.SUPABASE_SECRET_KEY ||
      process.env.SUPABASE_SERVICE_KEY ||
      "";

    if (!email || !password) {
      return NextResponse.json({ error: "email ou mot de passe manquant" }, { status: 400 });
    }
    if (!supabaseBase || !serviceKey) {
      return NextResponse.json(
        { error: "clé service absente", available: envNames },
        { status: 500 },
      );
    }

    const created = await fetch(`${supabaseBase}/auth/v1/admin/users`, {
      method: "POST",
      headers: {
        apikey: serviceKey,
        authorization: `Bearer ${serviceKey}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({ email, password, email_confirm: true }),
    });
    const createdBody = (await created.json().catch(() => ({}))) as { id?: string; msg?: string };
    if (!created.ok || !createdBody.id) {
      return NextResponse.json(
        { error: "création du compte impossible", status: created.status, details: createdBody },
        { status: 500 },
      );
    }

    const connectionString =
      process.env.POSTGRES_URL_NON_POOLING ||
      process.env.POSTGRES_URL ||
      process.env.DATABASE_URL ||
      "";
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
      await client.query(
        "insert into public.profiles (id, role, full_name) values ($1, 'admin', 'Administrateur') on conflict (id) do update set role = 'admin', full_name = 'Administrateur'",
        [createdBody.id],
      );
    } finally {
      await client.end().catch(() => undefined);
    }

    return NextResponse.json({ ok: true, id: createdBody.id, email });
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
