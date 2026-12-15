"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import {
  deleteCategory,
  deleteProduct,
  deletePromotion,
  getAdminProductById,
  saveCategory,
  saveProduct,
  saveProductOptions,
  savePromotion,
  updateStoreSettings,
  type OptionGroupInput,
} from "@/lib/data/admin";
import { updateOrderStatus } from "@/lib/data/orders";
import {
  markAllNotificationsRead,
  markNotificationRead,
} from "@/lib/data/notifications";
import {
  assignOrderDriver,
  deleteDriver,
  dispatchOrderToDriver,
  saveDriver,
  setDriverActive,
} from "@/lib/data/drivers";
import { driverSchema } from "@/lib/validation/driver";
import type { DeliveryZone, OrderStatus, StoreSettings } from "@/lib/types";
import { ORDER_STATUS_LABELS } from "@/lib/order-status";

export type FormState = { error?: string; success?: string };

function text(formData: FormData, key: string) {
  return String(formData.get(key) ?? "").trim();
}

function integer(formData: FormData, key: string, fallback = 0) {
  const value = Number.parseInt(text(formData, key), 10);
  return Number.isFinite(value) ? value : fallback;
}

function slugify(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 70);
}

function revalidateCatalog() {
  revalidatePath("/");
  revalidatePath("/menu");
  revalidatePath("/offres");
  revalidatePath("/admin");
  revalidatePath("/admin/produits");
  revalidatePath("/admin/categories");
  revalidatePath("/admin/promotions");
}

function parseOptionGroups(raw: string): OptionGroupInput[] {
  if (!raw.trim()) return [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error("Les options du produit sont illisibles.");
  }
  if (!Array.isArray(parsed)) throw new Error("Les options du produit sont invalides.");

  return parsed
    .map((group) => {
      if (!group || typeof group !== "object") return null;
      const record = group as Record<string, unknown>;
      const name = String(record.name ?? "").trim();
      if (!name) return null;
      const values = Array.isArray(record.values) ? record.values : [];
      return {
        name,
        isRequired: Boolean(record.isRequired),
        maxSelections: Math.min(
          10,
          Math.max(1, Number(record.maxSelections) || 1),
        ),
        values: values
          .map((value) => {
            if (!value || typeof value !== "object") return null;
            const valueRecord = value as Record<string, unknown>;
            const valueName = String(valueRecord.name ?? "").trim();
            if (!valueName) return null;
            return {
              name: valueName,
              priceDeltaFcfa: Math.max(0, Number(valueRecord.priceDeltaFcfa) || 0),
              isDefault: Boolean(valueRecord.isDefault),
            };
          })
          .filter((value): value is NonNullable<typeof value> => Boolean(value)),
      };
    })
    .filter((group): group is NonNullable<typeof group> => Boolean(group))
    .slice(0, 12);
}

export async function saveProductAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  await requireAdmin();
  const id = text(formData, "id") || undefined;
  const name = text(formData, "name");
  const categoryId = text(formData, "categoryId");
  const priceFcfa = integer(formData, "priceFcfa");

  if (name.length < 2) return { error: "Indiquez le nom du produit." };
  if (!categoryId) return { error: "Choisissez une catégorie." };
  if (priceFcfa <= 0) return { error: "Indiquez un prix supérieur à zéro." };

  const slug = slugify(text(formData, "slug") || name);
  if (!slug) return { error: "Le lien du produit est invalide." };

  const ratingRaw = text(formData, "rating");
  const reviewsRaw = text(formData, "reviewsCount");
  const rating = ratingRaw ? Number(ratingRaw.replace(",", ".")) : null;
  const reviewsCount = reviewsRaw ? integer(formData, "reviewsCount") : null;

  if (rating !== null && (!Number.isFinite(rating) || rating < 0 || rating > 5)) {
    return { error: "La note doit être comprise entre 0 et 5." };
  }
  if (reviewsCount !== null && reviewsCount < 0) {
    return { error: "Le nombre d'avis ne peut pas être négatif." };
  }

  let productId = id;
  try {
    productId = await saveProduct({
      id,
      name,
      slug,
      categoryId,
      description: text(formData, "description"),
      priceFcfa,
      imageUrl: text(formData, "imageUrl"),
      isAvailable: formData.get("isAvailable") === "on",
      isPopular: formData.get("isPopular") === "on",
      rating,
      reviewsCount,
      sortOrder: integer(formData, "sortOrder"),
    });
    await saveProductOptions(productId, parseOptionGroups(text(formData, "optionGroups")));
  } catch (error) {
    return {
      error: error instanceof Error ? error.message : "Impossible d'enregistrer le produit.",
    };
  }

  revalidateCatalog();
  revalidatePath(`/menu/${slug}`);
  revalidatePath(`/admin/produits/${productId}`);
  if (!id) redirect(`/admin/produits/${productId}?created=1`);
  return { success: "Produit enregistré." };
}

export async function deleteProductAction(formData: FormData) {
  await requireAdmin();
  const id = text(formData, "id");
  if (id) {
    try {
      await deleteProduct(id);
      revalidateCatalog();
    } catch {
      redirect("/admin/produits?error=delete");
    }
  }
  redirect("/admin/produits?deleted=1");
}

export async function toggleProductAvailabilityAction(formData: FormData) {
  await requireAdmin();
  const id = text(formData, "id");
  const available = text(formData, "isAvailable") === "true";
  if (!id) redirect("/admin/produits");
  try {
    const product = await getAdminProductById(id);
    if (!product) throw new Error("Produit introuvable.");
    await saveProduct({
      id: product.id,
      name: product.name,
      slug: product.slug,
      categoryId: product.category_id ?? "",
      description: product.description ?? "",
      priceFcfa: product.price_fcfa,
      imageUrl: product.image_url ?? "",
      isAvailable: available,
      isPopular: product.is_popular,
      rating: product.rating,
      reviewsCount: product.reviews_count,
      sortOrder: product.sort_order,
    });
  } catch {
    redirect("/admin/produits?error=toggle");
  }
  revalidateCatalog();
  redirect("/admin/produits");
}

export async function saveCategoryAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  await requireAdmin();
  const id = text(formData, "id") || undefined;
  const name = text(formData, "name");
  if (name.length < 2) return { error: "Indiquez le nom de la catégorie." };
  const slug = slugify(text(formData, "slug") || name);
  if (!slug) return { error: "Le lien de la catégorie est invalide." };

  try {
    await saveCategory({
      id,
      name,
      slug,
      imageUrl: text(formData, "imageUrl"),
      sortOrder: integer(formData, "sortOrder"),
      isActive: formData.get("isActive") === "on",
    });
  } catch (error) {
    return {
      error: error instanceof Error ? error.message : "Impossible d'enregistrer la catégorie.",
    };
  }

  revalidateCatalog();
  redirect("/admin/categories?saved=1");
}

export async function deleteCategoryAction(formData: FormData) {
  await requireAdmin();
  const id = text(formData, "id");
  if (id) {
    try {
      await deleteCategory(id);
      revalidateCatalog();
    } catch {
      redirect("/admin/categories?error=delete");
    }
  }
  redirect("/admin/categories?deleted=1");
}

export async function savePromotionAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  await requireAdmin();
  const id = text(formData, "id") || undefined;
  const title = text(formData, "title");
  if (title.length < 2) return { error: "Indiquez le titre de la bannière." };

  const placement = text(formData, "placement") === "offer" ? "offer" : "hero";
  const themeValue = text(formData, "theme");
  const theme = ["dark", "cream", "leaf"].includes(themeValue)
    ? (themeValue as "dark" | "cream" | "leaf")
    : "dark";

  try {
    await savePromotion({
      id,
      title,
      subtitle: text(formData, "subtitle"),
      badge: text(formData, "badge"),
      imageUrl: text(formData, "imageUrl"),
      ctaLabel: text(formData, "ctaLabel") || "Commander",
      ctaHref: text(formData, "ctaHref") || "/menu",
      placement,
      theme,
      sortOrder: integer(formData, "sortOrder"),
      isActive: formData.get("isActive") === "on",
    });
  } catch (error) {
    return {
      error: error instanceof Error ? error.message : "Impossible d'enregistrer la bannière.",
    };
  }

  revalidateCatalog();
  redirect("/admin/promotions?saved=1");
}

export async function deletePromotionAction(formData: FormData) {
  await requireAdmin();
  const id = text(formData, "id");
  if (id) {
    try {
      await deletePromotion(id);
      revalidateCatalog();
    } catch {
      redirect("/admin/promotions?error=delete");
    }
  }
  redirect("/admin/promotions?deleted=1");
}

export async function saveSettingsAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  await requireAdmin();

  const settings: StoreSettings = {
    delivery_fee_fcfa: Math.max(0, integer(formData, "deliveryFeeFcfa")),
    free_delivery_threshold_fcfa: Math.max(
      0,
      integer(formData, "freeDeliveryThresholdFcfa"),
    ),
    restaurant_phone: text(formData, "restaurantPhone"),
    restaurant_address: text(formData, "restaurantAddress"),
    restaurant_hours: text(formData, "restaurantHours"),
    instagram_url: text(formData, "instagramUrl"),
    whatsapp_url: text(formData, "whatsappUrl"),
  };

  let zones: DeliveryZone[] = [];
  try {
    const parsed = JSON.parse(text(formData, "zones") || "[]") as unknown;
    if (!Array.isArray(parsed)) throw new Error("invalid");
    zones = parsed
      .map((zone, index) => {
        if (!zone || typeof zone !== "object") return null;
        const record = zone as Record<string, unknown>;
        const name = String(record.name ?? "").trim();
        if (!name) return null;
        return {
          id: String(record.id ?? `zone-${index + 1}`),
          name,
          fee_fcfa: Math.max(0, Number(record.feeFcfa) || 0),
          is_active: Boolean(record.isActive),
          sort_order: index + 1,
        };
      })
      .filter((zone): zone is DeliveryZone => Boolean(zone));
  } catch {
    return { error: "Les zones de livraison sont invalides." };
  }

  try {
    await updateStoreSettings(settings, zones);
  } catch (error) {
    return {
      error: error instanceof Error ? error.message : "Impossible d'enregistrer les réglages.",
    };
  }

  revalidateCatalog();
  revalidatePath("/commande");
  revalidatePath("/admin/reglages");
  return { success: "Réglages enregistrés." };
}

export async function updateOrderStatusAction(
  orderId: string,
  status: OrderStatus,
): Promise<{ ok: boolean; error?: string }> {
  await requireAdmin();
  if (!ORDER_STATUS_LABELS[status]) return { ok: false, error: "Statut invalide." };
  try {
    await updateOrderStatus(orderId, status);
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : "Impossible de mettre à jour le statut.",
    };
  }
  revalidatePath("/admin/commandes");
  revalidatePath("/admin");
  return { ok: true };
}

// ── Gestion des livreurs ─────────────────────────────────────────────────────

function revalidateDrivers() {
  revalidatePath("/admin/livreurs");
  revalidatePath("/admin/commandes");
  revalidatePath("/admin");
}

export async function saveDriverAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  await requireAdmin();

  const parsed = driverSchema.safeParse({
    firstName: text(formData, "firstName"),
    lastName: text(formData, "lastName"),
    whatsappNumber: text(formData, "whatsappNumber"),
    identityType: text(formData, "identityType"),
    identityNumber: text(formData, "identityNumber"),
    identityNotes: text(formData, "identityNotes"),
    isActive: formData.get("isActive") === "on",
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Informations du livreur invalides." };
  }

  try {
    await saveDriver({
      id: text(formData, "id") || undefined,
      ...parsed.data,
    });
  } catch (error) {
    return {
      error: error instanceof Error ? error.message : "Impossible d'enregistrer le livreur.",
    };
  }

  revalidateDrivers();
  redirect("/admin/livreurs?saved=1");
}

export async function deleteDriverAction(formData: FormData) {
  await requireAdmin();
  const id = text(formData, "id");
  if (id) {
    try {
      await deleteDriver(id);
      revalidateDrivers();
    } catch {
      redirect("/admin/livreurs?error=delete");
    }
  }
  redirect("/admin/livreurs?deleted=1");
}

export async function toggleDriverAction(formData: FormData) {
  await requireAdmin();
  const id = text(formData, "id");
  const next = text(formData, "isActive") === "true";
  if (id) {
    try {
      await setDriverActive(id, next);
      revalidateDrivers();
    } catch {
      redirect("/admin/livreurs?error=toggle");
    }
  }
  redirect("/admin/livreurs?toggled=1");
}

export async function assignOrderDriverAction(
  orderId: string,
  driverId: string | null,
): Promise<{ ok: boolean; error?: string; driverName?: string | null; dispatchedAt?: string | null }> {
  await requireAdmin();
  try {
    const result = await assignOrderDriver(orderId, driverId);
    revalidatePath("/admin/commandes");
    return {
      ok: true,
      driverName: result.driver ? `${result.driver.first_name} ${result.driver.last_name}` : null,
      dispatchedAt: result.dispatchedAt,
    };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : "Impossible d'assigner le livreur.",
    };
  }
}

export async function dispatchOrderToDriverAction(
  orderId: string,
  driverId: string,
): Promise<{
  ok: boolean;
  error?: string;
  url?: string;
  dispatchedAt?: string;
  confirmationExpiresAt?: string;
  driverName?: string;
}> {
  await requireAdmin();
  try {
    const result = await dispatchOrderToDriver(orderId, driverId);
    revalidatePath("/admin/commandes");
    revalidatePath("/admin");
    return {
      ok: true,
      url: result.url,
      dispatchedAt: result.dispatchedAt,
      confirmationExpiresAt: result.confirmationExpiresAt,
      driverName: `${result.driver.first_name} ${result.driver.last_name}`,
    };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : "Impossible de transmettre la commande.",
    };
  }
}

export async function markNotificationReadAction(id: string): Promise<{ ok: boolean }> {
  await requireAdmin();
  try {
    await markNotificationRead(id);
    revalidatePath("/admin");
    return { ok: true };
  } catch {
    return { ok: false };
  }
}

export async function markAllNotificationsReadAction(): Promise<{ ok: boolean }> {
  await requireAdmin();
  try {
    await markAllNotificationsRead();
    revalidatePath("/admin");
    return { ok: true };
  } catch {
    return { ok: false };
  }
}
