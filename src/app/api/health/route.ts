import { NextResponse } from "next/server";
import { isLocalMode, isSupabaseConfigured, siteUrl, supabaseUrl } from "@/lib/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

type QueryError = { code?: string; message?: string; details?: string; hint?: string };

function describe(result: { error: QueryError | null; data?: unknown }) {
  if (result.error) {
    return {
      ok: false,
      code: result.error.code,
      message: result.error.message,
      details: result.error.details,
      hint: result.error.hint,
    };
  }
  const data = result.data;
  return { ok: true, count: Array.isArray(data) ? data.length : data ? 1 : 0 };
}

export async function GET() {
  const info: Record<string, unknown> = {
    vercel: Boolean(process.env.VERCEL),
    nodeEnv: process.env.NODE_ENV,
    isSupabaseConfigured,
    isLocalMode,
    supabaseHost: supabaseUrl ? supabaseUrl.replace(/^https?:\/\//, "") : null,
    siteUrl,
  };

  if (isSupabaseConfigured) {
    const supabase = await createSupabaseServerClient();
    if (supabase) {
      info.categories = describe(
        await supabase
          .from("categories")
          .select("id, slug, name, image_url, sort_order, is_active")
          .eq("is_active", true)
          .order("sort_order", { ascending: true }),
      );
      info.products = describe(
        await supabase
          .from("products")
          .select(
            "id, category_id, slug, name, description, price_fcfa, image_url, is_available, is_popular, rating, reviews_count, sort_order, category:categories(id, slug, name), option_groups(count)",
          )
          .eq("is_available", true)
          .limit(2),
      );
      info.productsNoOptionCount = describe(
        await supabase
          .from("products")
          .select(
            "id, category_id, slug, name, description, price_fcfa, image_url, is_available, is_popular, rating, reviews_count, sort_order, category:categories(id, slug, name)",
          )
          .eq("is_available", true)
          .limit(2),
      );
      info.promotions = describe(
        await supabase
          .from("promotions")
          .select(
            "id, title, subtitle, badge, image_url, cta_label, cta_href, placement, theme, sort_order, is_active",
          )
          .eq("is_active", true)
          .order("sort_order", { ascending: true }),
      );
      info.deliveryZones = describe(
        await supabase
          .from("delivery_zones")
          .select("id, name, fee_fcfa, is_active, sort_order")
          .eq("is_active", true)
          .order("sort_order", { ascending: true }),
      );
      info.storeSettings = describe(
        await supabase.from("store_settings").select("*").eq("id", 1).maybeSingle(),
      );
      info.optionGroups = describe(
        await supabase.from("product_option_groups").select("id").limit(1),
      );
      info.optionValues = describe(
        await supabase.from("product_option_values").select("id").limit(1),
      );
    }
  }

  return NextResponse.json(info, { headers: { "cache-control": "no-store" } });
}
