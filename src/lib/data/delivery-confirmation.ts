import "server-only";

import { randomUUID } from "node:crypto";
import { isLocalMode } from "@/lib/env";
import { mutateDb, readDb } from "@/lib/local/db";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { Order, OrderStatus } from "@/lib/types";

/** Informations strictement nécessaires au livreur sur sa page de confirmation. */
export type DeliverySummary = {
  order_number: string;
  customer_name: string;
  phone: string;
  neighborhood: string;
  address: string | null;
  notes: string | null;
  total_fcfa: number;
  item_count: number;
  status: OrderStatus;
  dispatched_at: string | null;
  expires_at: string | null;
  confirmed_at: string | null;
};

export type DeliveryPageState =
  | { state: "ready"; summary: DeliverySummary }
  | { state: "confirmed"; summary: DeliverySummary }
  | { state: "expired"; summary: DeliverySummary }
  | { state: "closed"; summary: DeliverySummary };

export type ConfirmDeliveryResult =
  | { ok: true; confirmedAt: string; orderNumber: string }
  | { ok: false; error: string; state: "confirmed" | "expired" | "closed" | "invalid" };

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isExpired(value: string | null | undefined) {
  if (!value) return false;
  return new Date(value).getTime() < Date.now();
}

function summaryFromOrder(order: Order): DeliverySummary {
  return {
    order_number: order.order_number,
    customer_name: order.customer_name,
    phone: order.phone,
    neighborhood: order.neighborhood,
    address: order.address,
    notes: order.notes,
    total_fcfa: order.total_fcfa,
    item_count: order.items.reduce((sum, item) => sum + item.quantity, 0),
    status: order.status,
    dispatched_at: order.dispatched_at ?? null,
    expires_at: order.delivery_confirmation_expires_at ?? null,
    confirmed_at: order.delivery_confirmed_at ?? null,
  };
}

/** Détermine l'état affiché à partir des données de la commande. */
export function deliveryPageState(summary: DeliverySummary): DeliveryPageState {
  if (summary.status === "delivered") {
    return summary.confirmed_at
      ? { state: "confirmed", summary }
      : { state: "closed", summary };
  }
  if (summary.status !== "delivering" || !summary.dispatched_at) {
    return { state: "closed", summary };
  }
  if (isExpired(summary.expires_at)) {
    return { state: "expired", summary };
  }
  return { state: "ready", summary };
}

/**
 * Lecture par le jeton secret du lien WhatsApp. Aucune énumération possible :
 * seul le détenteur du jeton peut lire cette commande, jamais les autres.
 */
export async function getDeliveryConfirmation(
  token: string,
): Promise<DeliveryPageState | null> {
  if (!UUID_PATTERN.test(token)) return null;

  if (isLocalMode) {
    const db = await readDb();
    const order = db.orders.find(
      (item) => item.delivery_confirmation_token === token,
    );
    if (!order) return null;
    return deliveryPageState(summaryFromOrder(order));
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) return null;
  const { data, error } = await supabase.rpc("get_delivery_confirmation", {
    p_token: token,
  });
  if (error) throw new Error(error.message);
  if (!data) return null;

  const row = data as {
    order_number: string;
    customer_name: string;
    phone: string;
    neighborhood: string;
    address: string | null;
    notes: string | null;
    total_fcfa: number;
    item_count: number;
    status: OrderStatus;
    dispatched_at: string | null;
    expires_at: string | null;
    confirmed_at: string | null;
  };

  return deliveryPageState({
    order_number: row.order_number,
    customer_name: row.customer_name,
    phone: row.phone,
    neighborhood: row.neighborhood,
    address: row.address,
    notes: row.notes,
    total_fcfa: row.total_fcfa,
    item_count: row.item_count,
    status: row.status,
    dispatched_at: row.dispatched_at,
    expires_at: row.expires_at,
    confirmed_at: row.confirmed_at,
  });
}

/**
 * Confirmation volontaire : uniquement sur POST, jamais au chargement du lien.
 * Le jeton doit correspondre à une commande en livraison, non confirmée et non
 * expirée. La mise à jour est atomique et re-vérifie le statut.
 */
export async function confirmDelivery(token: string): Promise<ConfirmDeliveryResult> {
  if (!UUID_PATTERN.test(token)) {
    return { ok: false, error: "Ce lien de confirmation est invalide.", state: "invalid" };
  }

  if (isLocalMode) {
    return mutateDb(async (db) => {
      const order = db.orders.find(
        (item) => item.delivery_confirmation_token === token,
      );
      if (!order) {
        return {
          ok: false as const,
          error: "Ce lien de confirmation est invalide.",
          state: "invalid" as const,
        };
      }
      if (order.status === "delivered") {
        return {
          ok: false as const,
          error: order.delivery_confirmed_at
            ? "Cette livraison a déjà été confirmée."
            : "Cette commande est déjà clôturée.",
          state: order.delivery_confirmed_at ? ("confirmed" as const) : ("closed" as const),
        };
      }
      if (order.status !== "delivering" || !order.dispatched_at) {
        return {
          ok: false as const,
          error: "Cette livraison n'est plus en cours. Contactez le restaurant.",
          state: "closed" as const,
        };
      }
      if (isExpired(order.delivery_confirmation_expires_at)) {
        return {
          ok: false as const,
          error: "Ce lien de confirmation a expiré. Contactez le restaurant.",
          state: "expired" as const,
        };
      }

      const now = new Date().toISOString();
      order.status = "delivered";
      order.delivery_confirmed_at = now;
      order.updated_at = now;
      order.events = [...(order.events ?? []), { status: "delivered", created_at: now }];
      db.orderEvents.push({
        id: randomUUID(),
        order_id: order.id,
        status: "delivered",
        created_at: now,
      });
      // Notification persistée pour l'administrateur (historique consultable).
      db.notifications.unshift({
        id: randomUUID(),
        order_id: order.id,
        type: "delivery_confirmed",
        title: "Livraison effectuée avec succès !",
        order_number: order.order_number,
        customer_name: order.customer_name,
        driver_name: order.driver_name ?? null,
        amount_fcfa: order.total_fcfa,
        delivered_at: now,
        is_read: false,
        created_at: now,
      });

      return { ok: true as const, confirmedAt: now, orderNumber: order.order_number };
    });
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return {
      ok: false,
      error: "La confirmation est momentanément indisponible.",
      state: "closed",
    };
  }

  const { data, error } = await supabase.rpc("confirm_delivery", { p_token: token });
  if (error) throw new Error(error.message);

  const result = data as {
    ok: boolean;
    error?: string;
    confirmed_at?: string;
    order_number?: string;
  };

  if (result?.ok) {
    return {
      ok: true,
      confirmedAt: result.confirmed_at ?? new Date().toISOString(),
      orderNumber: result.order_number ?? "",
    };
  }

  const code = result?.error;
  if (code === "already_confirmed") {
    return {
      ok: false,
      error: "Cette livraison a déjà été confirmée.",
      state: "confirmed",
    };
  }
  if (code === "expired") {
    return {
      ok: false,
      error: "Ce lien de confirmation a expiré. Contactez le restaurant.",
      state: "expired",
    };
  }
  if (code === "not_in_progress") {
    return {
      ok: false,
      error: "Cette livraison n'est plus en cours. Contactez le restaurant.",
      state: "closed",
    };
  }
  return {
    ok: false,
    error: "Ce lien de confirmation est invalide.",
    state: "invalid",
  };
}
