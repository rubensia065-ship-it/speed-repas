import "server-only";

import { isLocalMode } from "@/lib/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { readDb } from "@/lib/local/db";
import type {
  Category,
  DeliveryZone,
  Product,
  ProductDetail,
  ProductOptionGroup,
  Promotion,
  PromotionPlacement,
  StoreSettings,
} from "@/lib/types";

const PRODUCT_BASE_SELECT =
  "id, category_id, slug, name, description, price_fcfa, image_url, is_available, is_popular, rating, reviews_count, sort_order, category:categories(id, slug, name)";

const PRODUCT_SELECT = `${PRODUCT_BASE_SELECT}, option_groups:product_option_groups(count)`;

const PRODUCT_DETAIL_SELECT = `${PRODUCT_BASE_SELECT}, option_groups:product_option_groups(id, product_id, name, is_required, max_selections, sort_order, values:product_option_values(id, group_id, name, price_delta_fcfa, is_default, sort_order))`;

export type ProductFilters = {
  categorySlug?: string;
  search?: string;
  sort?: "recommended" | "price_asc" | "price_desc" | "rating";
  popularOnly?: boolean;
  limit?: number;
};

function sortProducts<T extends Product>(products: T[], sort: ProductFilters["sort"]) {
  const list = [...products];
  switch (sort) {
    case "price_asc":
      return list.sort((a, b) => a.price_fcfa - b.price_fcfa);
    case "price_desc":
      return list.sort((a, b) => b.price_fcfa - a.price_fcfa);
    case "rating":
      return list.sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0));
    default:
      return list.sort((a, b) => a.sort_order - b.sort_order || a.name.localeCompare(b.name));
  }
}

function sortOptionGroups(groups: ProductOptionGroup[]) {
  return [...groups]
    .sort((a, b) => a.sort_order - b.sort_order)
    .map((group) => ({
      ...group,
      values: [...group.values].sort((a, b) => a.sort_order - b.sort_order),
    }));
}

/**
 * Les lectures publiques ne doivent jamais faire tomber une page entière :
 * si la base n'est pas encore initialisée (tables absentes, cache PostgREST
 * vide, réseau), on affiche un catalogue vide et l'incident est journalisé.
 */
async function readOrFallback<T>(label: string, run: () => Promise<T>, fallback: T): Promise<T> {
  try {
    return await run();
  } catch (error) {
    console.error(`[catalog] lecture « ${label} » impossible`, error);
    return fallback;
  }
}

export async function getCategories(): Promise<Category[]> {
  if (isLocalMode) {
    const db = await readDb();
    return db.categories
      .filter((category) => category.is_active)
      .sort((a, b) => a.sort_order - b.sort_order);
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) return [];
  return readOrFallback(
    "catégories",
    async () => {
      const { data, error } = await supabase
        .from("categories")
        .select("id, slug, name, image_url, sort_order, is_active")
        .eq("is_active", true)
        .order("sort_order", { ascending: true });
      if (error) throw error;
      return (data ?? []) as Category[];
    },
    [],
  );
}

export async function getProducts(filters: ProductFilters = {}): Promise<Product[]> {
  const search = filters.search?.trim().slice(0, 80) ?? "";

  if (isLocalMode) {
    const db = await readDb();
    let products = db.products.filter((product) => product.is_available);
    if (filters.categorySlug) {
      products = products.filter(
        (product) => product.category?.slug === filters.categorySlug,
      );
    }
    if (search) {
      const needle = search.toLocaleLowerCase("fr");
      products = products.filter((product) =>
        `${product.name} ${product.description ?? ""}`
          .toLocaleLowerCase("fr")
          .includes(needle),
      );
    }
    if (filters.popularOnly) products = products.filter((p) => p.is_popular);
    const sorted = sortProducts(products, filters.sort);
    const limited = filters.limit ? sorted.slice(0, filters.limit) : sorted;
    return limited.map((product) => ({
      ...product,
      has_options: (product.option_groups?.length ?? 0) > 0,
    }));
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) return [];

  return readOrFallback(
    "produits",
    async () => {
      let categoryId: string | null = null;
      if (filters.categorySlug) {
        const { data: category } = await supabase
          .from("categories")
          .select("id")
          .eq("slug", filters.categorySlug)
          .eq("is_active", true)
          .maybeSingle();
        if (!category) return [];
        categoryId = category.id;
      }

      let query = supabase
        .from("products")
        .select(PRODUCT_SELECT)
        .eq("is_available", true);

      if (categoryId) query = query.eq("category_id", categoryId);
      if (search) query = query.ilike("name", `%${search}%`);
      if (filters.popularOnly) query = query.eq("is_popular", true);

      switch (filters.sort) {
        case "price_asc":
          query = query.order("price_fcfa", { ascending: true });
          break;
        case "price_desc":
          query = query.order("price_fcfa", { ascending: false });
          break;
        case "rating":
          query = query.order("rating", { ascending: false, nullsFirst: false });
          break;
        default:
          query = query
            .order("sort_order", { ascending: true })
            .order("name", { ascending: true });
      }

      if (filters.limit) query = query.limit(filters.limit);

      const { data, error } = await query;
      if (error) throw error;
      return ((data ?? []) as unknown as (Product & { option_groups?: { count: number }[] })[]).map(
        (row) => {
          const { option_groups: optionGroups, ...product } = row;
          return {
            ...product,
            has_options: (optionGroups?.[0]?.count ?? 0) > 0,
          } as Product;
        },
      );
    },
    [],
  );
}

export async function getProductBySlug(slug: string): Promise<ProductDetail | null> {
  if (isLocalMode) {
    const db = await readDb();
    const product = db.products.find((item) => item.slug === slug);
    if (!product || !product.is_available) return null;
    return { ...product, option_groups: sortOptionGroups(product.option_groups) };
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) return null;
  return readOrFallback(
    "produit",
    async () => {
      const { data, error } = await supabase
        .from("products")
        .select(PRODUCT_DETAIL_SELECT)
        .eq("slug", slug)
        .eq("is_available", true)
        .maybeSingle();

      if (error) throw error;
      if (!data) return null;
      const product = data as unknown as ProductDetail;
      return { ...product, option_groups: sortOptionGroups(product.option_groups ?? []) };
    },
    null,
  );
}

export async function getPromotions(
  placement?: PromotionPlacement,
): Promise<Promotion[]> {
  if (isLocalMode) {
    const db = await readDb();
    return db.promotions
      .filter((promotion) => promotion.is_active && (!placement || promotion.placement === placement))
      .sort((a, b) => a.sort_order - b.sort_order);
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) return [];
  return readOrFallback(
    "promotions",
    async () => {
      let query = supabase
        .from("promotions")
        .select(
          "id, title, subtitle, badge, image_url, cta_label, cta_href, placement, theme, sort_order, is_active",
        )
        .eq("is_active", true)
        .order("sort_order", { ascending: true });
      if (placement) query = query.eq("placement", placement);
      const { data, error } = await query;
      if (error) throw error;
      return (data ?? []) as Promotion[];
    },
    [],
  );
}

export async function getDeliveryZones(): Promise<DeliveryZone[]> {
  if (isLocalMode) {
    const db = await readDb();
    return db.deliveryZones
      .filter((zone) => zone.is_active)
      .sort((a, b) => a.sort_order - b.sort_order);
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) return [];
  return readOrFallback(
    "zones de livraison",
    async () => {
      const { data, error } = await supabase
        .from("delivery_zones")
        .select("id, name, fee_fcfa, is_active, sort_order")
        .eq("is_active", true)
        .order("sort_order", { ascending: true });
      if (error) throw error;
      return (data ?? []) as DeliveryZone[];
    },
    [],
  );
}

const defaultSettings: StoreSettings = {
  delivery_fee_fcfa: 1000,
  free_delivery_threshold_fcfa: 20000,
  restaurant_phone: "",
  restaurant_address: "Ouagadougou, Burkina Faso",
  restaurant_hours: "",
  instagram_url: "",
  whatsapp_url: "",
};

export async function getStoreSettings(): Promise<StoreSettings> {
  if (isLocalMode) {
    const db = await readDb();
    return { ...defaultSettings, ...db.settings };
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) return defaultSettings;
  const { data } = await supabase
    .from("store_settings")
    .select("*")
    .eq("id", 1)
    .maybeSingle();
  if (!data) return defaultSettings;
  return {
    delivery_fee_fcfa: data.delivery_fee_fcfa ?? defaultSettings.delivery_fee_fcfa,
    free_delivery_threshold_fcfa:
      data.free_delivery_threshold_fcfa ?? defaultSettings.free_delivery_threshold_fcfa,
    restaurant_phone: data.restaurant_phone ?? "",
    restaurant_address: data.restaurant_address ?? defaultSettings.restaurant_address,
    restaurant_hours: data.restaurant_hours ?? "",
    instagram_url: data.instagram_url ?? "",
    whatsapp_url: data.whatsapp_url ?? "",
  };
}
