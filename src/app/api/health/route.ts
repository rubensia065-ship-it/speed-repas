import { NextResponse } from "next/server";
import { isLocalMode, isSupabaseConfigured, siteUrl, supabaseUrl } from "@/lib/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function GET() {
  const info: Record<string, unknown> = {
    vercel: Boolean(process.env.VERCEL),
    nodeEnv: process.env.NODE_ENV,
    isSupabaseConfigured,
    isLocalMode,
    allowLocalMode: process.env.ALLOW_LOCAL_MODE ?? null,
    supabaseHost: supabaseUrl ? supabaseUrl.replace(/^https?:\/\//, "") : null,
    siteUrl,
  };

  if (isSupabaseConfigured) {
    const supabase = await createSupabaseServerClient();
    if (supabase) {
      const { count, error } = await supabase
        .from("categories")
        .select("id", { count: "exact", head: true });
      info.categoriesQuery = error
        ? { ok: false, code: error.code, message: error.message, details: error.details, hint: error.hint }
        : { ok: true, count: count ?? 0 };
    }
  }

  return NextResponse.json(info, { headers: { "cache-control": "no-store" } });
}
