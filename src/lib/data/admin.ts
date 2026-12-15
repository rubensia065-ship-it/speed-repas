import "server-only";

import { randomUUID } from "node:crypto";
import { isLocalMode } from "@/lib/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { mutateDb, readDb } from "@/lib/local/db";
import type {
  Category,
  DeliveryZone,
  Product,
  ProductDetail,
  Promotion,
  StoreSettings,
} from "@/lib/types";

export type ProductInput = {
  id?: string;
  name: string;
  slug: string;
  categoryId: string;
  description: string;
  priceFcfa: number;
  imageUrl: string;
  isAvailable: boolean;
  isPopular: boolean;
  rating: number | null;
  reviewsCount: number | null;
  sortOrder: number;
};

export type CategoryInput = {
  id?: string;
  name: string;
  slug: string;
  imageUrl: string;
  sortOrder: number;
  isActive: boolean;
};

export type PromotionInput = {
  id?: string;
  title: string;
  subtitle: string;
  badge: string;
  imageUrl: string;
  ctaLabel: string;
  ctaHref: string;
  placement: "hero" | "offer";
  theme: "dark" | "cream" | "leaf";
  sortOrder: number;
  isActive: boolean;
};

export async function getAdminCategories(): Promise<(Category & { product_count: number })[]> {
  if (isLocalMode) {
    const db = await readDb();
    return [...db.categories]
      .sort((a, b) => a.sort_order - b.sort_order)
      .map((category) => ({
        ...category,
        product_count: db.products.filter((p) => p.category_id === category.id).length,
      }));
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) return [];
  const { data, error } = await supabase
    .from("categories")
    .select("*, products(count)")
    .order("sort_order", { ascending: true });
  if (error) throw error;
  return (data ?? []).map((row: Record<string, unknown>) => {
    const counts = row.products as { count: number }[] | null;
    return {
      ...(row as unknown as Category),
      product_count: counts?.[0]?.count ?? 0,
    };
  });
}

export async function getAdminProducts(): Promise<Product[]> {
  if (isLocalMode) {
    const db = await readDb();
    return [...db.products].sort((a, b) => a.sort_order - b.sort_order);
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) return [];
  const { data, error } = await supabase
    .from("products")
    .select(
      "id, category_id, slug, name, description, price_fcfa, image_url, is_available, is_popular, rating, reviews_count, sort_order, category:categories(id, slug, name)",
    )
    .order("sort_order", { ascending: true });
  if (error) throw error;
  return (data ?? []) as unknown as Product[];
}

export async function getAdminProductById(id: string): Promise<ProductDetail | null> {
  if (isLocalMode) {
    const db = await readDb();
    return db.products.find((product) => product.id === id) ?? null;
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) return null;
  const { data, error } = await supabase
    .from("products")
    .select(
      "id, category_id, slug, name, description, price_fcfa, image_url, is_available, is_popular, rating, reviews_count, sort_order, category:categories(id, slug, name), option_groups:product_option_groups(id, product_id, name, is_required, max_selections, sort_order, values:product_option_values(id, group_id, name, price_delta_fcfa, is_default, sort_order))",
    )
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  return data as unknown as ProductDetail;
}

export async function saveProduct(input: ProductInput): Promise<string> {
  if (isLocalMode) {
    return mutateDb(async (db) => {
      const category = db.categories.find((item) => item.id === input.categoryId);
      if (!category) throw new Error("Catégorie introuvable.");
      if (db.products.some((p) => p.slug === input.slug && p.id !== input.id)) {
        throw new Error("Ce slug est déjà utilisé par un autre produit.");
      }

      const values = {
        name: input.name,
        slug: input.slug,
        category_id: input.categoryId,
        description: input.description,
        price_fcfa: input.priceFcfa,
        image_url: input.imageUrl || null,
        is_available: input.isAvailable,
        is_popular: input.isPopular,
        rating: input.rating,
        reviews_count: input.reviewsCount,
        sort_order: input.sortOrder,
        category: { id: category.id, slug: category.slug, name: category.name },
      };

      if (input.id) {
        const product = db.products.find((item) => item.id === input.id);
        if (!product) throw new Error("Produit introuvable.");
        Object.assign(product, values);
        return product.id;
      }

      const id = randomUUID();
      db.products.push({
        id,
        ...values,
        option_groups: [],
      });
      return id;
    });
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) throw new Error("Supabase n'est pas configuré.");
  const row = {
    name: input.name,
    slug: input.slug,
    category_id: input.categoryId,
    description: input.description,
    price_fcfa: input.priceFcfa,
    image_url: input.imageUrl || null,
    is_available: input.isAvailable,
    is_popular: input.isPopular,
    rating: input.rating,
    reviews_count: input.reviewsCount,
    sort_order: input.sortOrder,
  };

  if (input.id) {
    const { error } = await supabase.from("products").update(row).eq("id", input.id);
    if (error) throw new Error(error.message);
    return input.id;
  }

  const { data, error } = await supabase
    .from("products")
    .insert(row)
    .select("id")
    .single();
  if (error) throw new Error(error.message);
  return data.id;
}

export type OptionValueInput = {
  id?: string;
  name: string;
  priceDeltaFcfa: number;
  isDefault: boolean;
};

export type OptionGroupInput = {
  id?: string;
  name: string;
  isRequired: boolean;
  maxSelections: number;
  values: OptionValueInput[];
};

export async function saveProductOptions(
  productId: string,
  groups: OptionGroupInput[],
): Promise<void> {
  if (isLocalMode) {
    return mutateDb(async (db) => {
      const product = db.products.find((item) => item.id === productId);
      if (!product) throw new Error("Produit introuvable.");
      product.option_groups = groups.map((group, groupIndex) => {
        const groupId = group.id || randomUUID();
        return {
          id: groupId,
          product_id: productId,
          name: group.name,
          is_required: group.isRequired,
          max_selections: Math.min(10, Math.max(1, group.maxSelections)),
          sort_order: groupIndex + 1,
          values: group.values.map((value, valueIndex) => ({
            id: value.id || randomUUID(),
            group_id: groupId,
            name: value.name,
            price_delta_fcfa: Math.max(0, value.priceDeltaFcfa),
            is_default: value.isDefault,
            sort_order: valueIndex + 1,
          })),
        };
      });
    });
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) throw new Error("Supabase n'est pas configuré.");

  const { error: deleteError } = await supabase
    .from("product_option_groups")
    .delete()
    .eq("product_id", productId);
  if (deleteError) throw new Error(deleteError.message);

  for (const [groupIndex, group] of groups.entries()) {
    const { data: insertedGroup, error: groupError } = await supabase
      .from("product_option_groups")
      .insert({
        product_id: productId,
        name: group.name,
        is_required: group.isRequired,
        max_selections: Math.min(10, Math.max(1, group.maxSelections)),
        sort_order: groupIndex + 1,
      })
      .select("id")
      .single();
    if (groupError) throw new Error(groupError.message);

    if (group.values.length) {
      const { error: valuesError } = await supabase
        .from("product_option_values")
        .insert(
          group.values.map((value, valueIndex) => ({
            group_id: insertedGroup.id,
            name: value.name,
            price_delta_fcfa: Math.max(0, value.priceDeltaFcfa),
            is_default: value.isDefault,
            sort_order: valueIndex + 1,
          })),
        );
      if (valuesError) throw new Error(valuesError.message);
    }
  }
}

export async function deleteProduct(id: string) {
  if (isLocalMode) {
    return mutateDb(async (db) => {
      db.products = db.products.filter((product) => product.id !== id);
    });
  }
  const supabase = await createSupabaseServerClient();
  if (!supabase) throw new Error("Supabase n'est pas configuré.");
  const { error } = await supabase.from("products").delete().eq("id", id);
  if (error) throw new Error(error.message);
}

export async function saveCategory(input: CategoryInput): Promise<string> {
  if (isLocalMode) {
    return mutateDb(async (db) => {
      if (db.categories.some((c) => c.slug === input.slug && c.id !== input.id)) {
        throw new Error("Ce slug est déjà utilisé par une autre catégorie.");
      }
      if (input.id) {
        const category = db.categories.find((item) => item.id === input.id);
        if (!category) throw new Error("Catégorie introuvable.");
        Object.assign(category, {
          name: input.name,
          slug: input.slug,
          image_url: input.imageUrl || null,
          sort_order: input.sortOrder,
          is_active: input.isActive,
        });
        db.products.forEach((product) => {
          if (product.category_id === input.id) {
            product.category = {
              id: category.id,
              slug: category.slug,
              name: category.name,
            };
          }
        });
        return category.id;
      }
      const id = randomUUID();
      db.categories.push({
        id,
        name: input.name,
        slug: input.slug,
        image_url: input.imageUrl || null,
        sort_order: input.sortOrder,
        is_active: input.isActive,
      });
      return id;
    });
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) throw new Error("Supabase n'est pas configuré.");
  const row = {
    name: input.name,
    slug: input.slug,
    image_url: input.imageUrl || null,
    sort_order: input.sortOrder,
    is_active: input.isActive,
  };
  if (input.id) {
    const { error } = await supabase.from("categories").update(row).eq("id", input.id);
    if (error) throw new Error(error.message);
    return input.id;
  }
  const { data, error } = await supabase
    .from("categories")
    .insert(row)
    .select("id")
    .single();
  if (error) throw new Error(error.message);
  return data.id;
}

export async function deleteCategory(id: string) {
  if (isLocalMode) {
    return mutateDb(async (db) => {
      if (db.products.some((product) => product.category_id === id)) {
        throw new Error("Déplacez ou supprimez les produits de cette catégorie d'abord.");
      }
      db.categories = db.categories.filter((category) => category.id !== id);
    });
  }
  const supabase = await createSupabaseServerClient();
  if (!supabase) throw new Error("Supabase n'est pas configuré.");
  const { count } = await supabase
    .from("products")
    .select("id", { count: "exact", head: true })
    .eq("category_id", id);
  if ((count ?? 0) > 0) {
    throw new Error("Déplacez ou supprimez les produits de cette catégorie d'abord.");
  }
  const { error } = await supabase.from("categories").delete().eq("id", id);
  if (error) throw new Error(error.message);
}

export async function getAdminPromotions(): Promise<Promotion[]> {
  if (isLocalMode) {
    const db = await readDb();
    return [...db.promotions].sort((a, b) => a.sort_order - b.sort_order);
  }
  const supabase = await createSupabaseServerClient();
  if (!supabase) return [];
  const { data, error } = await supabase
    .from("promotions")
    .select("*")
    .order("sort_order", { ascending: true });
  if (error) throw error;
  return (data ?? []) as Promotion[];
}

export async function savePromotion(input: PromotionInput): Promise<string> {
  if (isLocalMode) {
    return mutateDb(async (db) => {
      if (input.id) {
        const promotion = db.promotions.find((item) => item.id === input.id);
        if (!promotion) throw new Error("Promotion introuvable.");
        Object.assign(promotion, {
          title: input.title,
          subtitle: input.subtitle || null,
          badge: input.badge || null,
          image_url: input.imageUrl || null,
          cta_label: input.ctaLabel,
          cta_href: input.ctaHref,
          placement: input.placement,
          theme: input.theme,
          sort_order: input.sortOrder,
          is_active: input.isActive,
        });
        return promotion.id;
      }
      const id = randomUUID();
      db.promotions.push({
        id,
        title: input.title,
        subtitle: input.subtitle || null,
        badge: input.badge || null,
        image_url: input.imageUrl || null,
        cta_label: input.ctaLabel,
        cta_href: input.ctaHref,
        placement: input.placement,
        theme: input.theme,
        sort_order: input.sortOrder,
        is_active: input.isActive,
      });
      return id;
    });
  }
  const supabase = await createSupabaseServerClient();
  if (!supabase) throw new Error("Supabase n'est pas configuré.");
  const row = {
    title: input.title,
    subtitle: input.subtitle || null,
    badge: input.badge || null,
    image_url: input.imageUrl || null,
    cta_label: input.ctaLabel,
    cta_href: input.ctaHref,
    placement: input.placement,
    theme: input.theme,
    sort_order: input.sortOrder,
    is_active: input.isActive,
  };
  if (input.id) {
    const { error } = await supabase.from("promotions").update(row).eq("id", input.id);
    if (error) throw new Error(error.message);
    return input.id;
  }
  const { data, error } = await supabase.from("promotions").insert(row).select("id").single();
  if (error) throw new Error(error.message);
  return data.id;
}

export async function deletePromotion(id: string) {
  if (isLocalMode) {
    return mutateDb(async (db) => {
      db.promotions = db.promotions.filter((promotion) => promotion.id !== id);
    });
  }
  const supabase = await createSupabaseServerClient();
  if (!supabase) throw new Error("Supabase n'est pas configuré.");
  const { error } = await supabase.from("promotions").delete().eq("id", id);
  if (error) throw new Error(error.message);
}

export async function getAdminDeliveryZones(): Promise<DeliveryZone[]> {
  if (isLocalMode) {
    const db = await readDb();
    return [...db.deliveryZones].sort((a, b) => a.sort_order - b.sort_order);
  }
  const supabase = await createSupabaseServerClient();
  if (!supabase) return [];
  const { data, error } = await supabase
    .from("delivery_zones")
    .select("*")
    .order("sort_order", { ascending: true });
  if (error) throw error;
  return (data ?? []) as DeliveryZone[];
}

export async function updateStoreSettings(
  settings: StoreSettings,
  zones: DeliveryZone[],
) {
  if (isLocalMode) {
    return mutateDb(async (db) => {
      db.settings = settings;
      db.deliveryZones = zones;
    });
  }
  const supabase = await createSupabaseServerClient();
  if (!supabase) throw new Error("Supabase n'est pas configuré.");
  const { error } = await supabase.from("store_settings").upsert({
    id: 1,
    delivery_fee_fcfa: settings.delivery_fee_fcfa,
    free_delivery_threshold_fcfa: settings.free_delivery_threshold_fcfa,
    restaurant_phone: settings.restaurant_phone,
    restaurant_address: settings.restaurant_address,
    restaurant_hours: settings.restaurant_hours,
    instagram_url: settings.instagram_url,
    whatsapp_url: settings.whatsapp_url,
    updated_at: new Date().toISOString(),
  });
  if (error) throw new Error(error.message);
  const { error: deleteError } = await supabase.from("delivery_zones").delete().neq("id", "00000000-0000-0000-0000-000000000000");
  if (deleteError) throw new Error(deleteError.message);
  if (zones.length) {
    const { error: insertError } = await supabase.from("delivery_zones").insert(
      zones.map((zone, index) => ({
        name: zone.name,
        fee_fcfa: zone.fee_fcfa,
        is_active: zone.is_active,
        sort_order: index + 1,
      })),
    );
    if (insertError) throw new Error(insertError.message);
  }
}
