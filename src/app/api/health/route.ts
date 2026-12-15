import { NextResponse } from "next/server";
import { isLocalMode, isSupabaseConfigured, siteUrl, supabaseUrl } from "@/lib/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

type CheckResult = {
  ok: boolean;
  count?: number;
  code?: string;
  message?: string;
  details?: string;
  hint?: string;
};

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
      const list = ["categories", "products", "promotions", "delivery_zones", "store_settings"];
      const results: Record<string, CheckResult> = {};
      for (const name of list) {
        const { count, error } = await supabase
          .from(name)
          .select("id", { count: "exact", head: true });
        results[name] = error
          ? {
              ok: false,
              code: error.code,
              message: error.message,
              details: error.details,
              hint: error.hint,
            }
          : { ok: true, count: count ?? 0 };
      }
      info.tables = results;

      // Reproduit la requête produits du menu (jointure catégories + options).
      const { error: productsError } = await supabase
        .from("products")
        .select(
          "id, category:categories(id, slug, name), option_groups:product_option_groups(count)",
        )
        .eq("is_available", true)
        .limit(1);
      info.productsQuery = productsError
        ? {
            ok: false,
            code: productsError.code,
            message: productsError.message,
            details: productsError.details,
            hint: productsError.hint,
          }
        : { ok: true };
    }
  }

  return NextResponse.json(info, { headers: { "cache-control": "no-store" } });
}
