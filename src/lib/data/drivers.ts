import "server-only";

import { randomUUID } from "node:crypto";
import { isLocalMode, siteUrl } from "@/lib/env";
import { readDb, mutateDb } from "@/lib/local/db";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  buildDriverDispatchMessage,
  DELIVERY_CONFIRMATION_VALIDITY_HOURS,
  whatsappHref,
} from "@/lib/whatsapp";
import type { Driver, DriverOption, Order, OrderItem } from "@/lib/types";

export type DriverInput = {
  id?: string;
  firstName: string;
  lastName: string;
  whatsappNumber: string;
  identityType: string;
  identityNumber: string;
  identityNotes: string;
  isActive: boolean;
};

function toDriverOption(driver: Driver): DriverOption {
  return {
    id: driver.id,
    first_name: driver.first_name,
    last_name: driver.last_name,
    whatsapp_number: driver.whatsapp_number,
    is_active: driver.is_active,
  };
}

export function driverFullName(driver: Pick<Driver, "first_name" | "last_name">) {
  return `${driver.first_name} ${driver.last_name}`.trim();
}

export async function getAdminDrivers(): Promise<Driver[]> {
  if (isLocalMode) {
    const db = await readDb();
    return [...db.drivers].sort((a, b) => {
      if (a.is_active !== b.is_active) return a.is_active ? -1 : 1;
      return driverFullName(a).localeCompare(driverFullName(b), "fr");
    });
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) return [];
  const { data, error } = await supabase
    .from("drivers")
    .select("*")
    .order("is_active", { ascending: false })
    .order("last_name", { ascending: true });
  if (error) throw error;
  return (data ?? []) as Driver[];
}

export async function getDriverOptions(): Promise<DriverOption[]> {
  const drivers = await getAdminDrivers();
  return drivers.map(toDriverOption);
}

export async function getDriverById(id: string): Promise<Driver | null> {
  if (isLocalMode) {
    const db = await readDb();
    return db.drivers.find((driver) => driver.id === id) ?? null;
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) return null;
  const { data, error } = await supabase.from("drivers").select("*").eq("id", id).maybeSingle();
  if (error) throw error;
  return (data as Driver | null) ?? null;
}

export async function saveDriver(input: DriverInput): Promise<string> {
  const now = new Date().toISOString();
  const payload = {
    first_name: input.firstName,
    last_name: input.lastName,
    whatsapp_number: input.whatsappNumber,
    identity_type: input.identityType,
    identity_number: input.identityNumber,
    identity_notes: input.identityNotes || null,
    is_active: input.isActive,
    updated_at: now,
  };

  if (isLocalMode) {
    return mutateDb(async (db) => {
      if (input.id) {
        const existing = db.drivers.find((driver) => driver.id === input.id);
        if (!existing) throw new Error("Livreur introuvable.");
        Object.assign(existing, payload);
        return existing.id;
      }
      const driver: Driver = {
        id: randomUUID(),
        ...payload,
        created_at: now,
      };
      db.drivers.push(driver);
      return driver.id;
    });
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) throw new Error("Supabase n'est pas configuré.");

  if (input.id) {
    const { error } = await supabase.from("drivers").update(payload).eq("id", input.id);
    if (error) throw error;
    return input.id;
  }

  const { data, error } = await supabase
    .from("drivers")
    .insert(payload)
    .select("id")
    .single();
  if (error) throw error;
  return (data as { id: string }).id;
}

export async function deleteDriver(id: string): Promise<void> {
  if (isLocalMode) {
    await mutateDb(async (db) => {
      db.drivers = db.drivers.filter((driver) => driver.id !== id);
      // On conserve le nom du livreur sur les commandes passées.
      for (const order of db.orders) {
        if (order.driver_id === id) order.driver_id = null;
      }
    });
    return;
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) throw new Error("Supabase n'est pas configuré.");
  const { error } = await supabase.from("drivers").delete().eq("id", id);
  if (error) throw error;
}

export async function setDriverActive(id: string, isActive: boolean): Promise<void> {
  if (isLocalMode) {
    await mutateDb(async (db) => {
      const driver = db.drivers.find((item) => item.id === id);
      if (!driver) throw new Error("Livreur introuvable.");
      driver.is_active = isActive;
      driver.updated_at = new Date().toISOString();
    });
    return;
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) throw new Error("Supabase n'est pas configuré.");
  const { error } = await supabase
    .from("drivers")
    .update({ is_active: isActive, updated_at: new Date().toISOString() })
    .eq("id", id);
  if (error) throw error;
}

/**
 * Associe une commande à un livreur. La transmission WhatsApp est suivie
 * séparément via `dispatched_at`.
 */
export async function assignOrderDriver(
  orderId: string,
  driverId: string | null,
): Promise<{ driver: DriverOption | null; dispatchedAt: string | null }> {
  const driver = driverId ? await getDriverById(driverId) : null;
  if (driverId && !driver) throw new Error("Livreur introuvable.");
  if (driver && !driver.is_active) throw new Error("Ce livreur est désactivé.");

  if (isLocalMode) {
    return mutateDb(async (db) => {
      const order = db.orders.find((item) => item.id === orderId);
      if (!order) throw new Error("Commande introuvable.");
      const changed = order.driver_id !== (driver?.id ?? null);
      order.driver_id = driver?.id ?? null;
      order.driver_name = driver ? driverFullName(driver) : null;
      if (changed) {
        order.dispatched_at = null;
        // Changer de livreur invalide l'ancien lien de confirmation.
        order.delivery_confirmation_token = null;
        order.delivery_confirmation_expires_at = null;
      }
      order.updated_at = new Date().toISOString();
      return {
        driver: driver ? toDriverOption(driver) : null,
        dispatchedAt: order.dispatched_at,
      };
    });
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) throw new Error("Supabase n'est pas configuré.");
  const { data: current, error: readError } = await supabase
    .from("orders")
    .select("driver_id, dispatched_at")
    .eq("id", orderId)
    .maybeSingle();
  if (readError) throw readError;
  if (!current) throw new Error("Commande introuvable.");

  const changed = (current.driver_id as string | null) !== (driver?.id ?? null);
  const { error } = await supabase
    .from("orders")
    .update({
      driver_id: driver?.id ?? null,
      driver_name: driver ? driverFullName(driver) : null,
      dispatched_at: changed ? null : current.dispatched_at,
      delivery_confirmation_token: changed ? null : undefined,
      delivery_confirmation_expires_at: changed ? null : undefined,
      delivery_confirmed_at: changed ? null : undefined,
      updated_at: new Date().toISOString(),
    })
    .eq("id", orderId);
  if (error) throw error;

  return {
    driver: driver ? toDriverOption(driver) : null,
    dispatchedAt: changed ? null : ((current.dispatched_at as string | null) ?? null),
  };
}

async function getOrderForDispatch(orderId: string): Promise<Order | null> {
  if (isLocalMode) {
    const db = await readDb();
    return db.orders.find((order) => order.id === orderId) ?? null;
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) return null;
  const { data, error } = await supabase
    .from("orders")
    .select("*, items:order_items(*), events:order_events(status, created_at)")
    .eq("id", orderId)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const row = data as Record<string, unknown>;
  return {
    ...(row as unknown as Order),
    items: ((row.items as OrderItem[] | null) ?? []).map((item) => ({
      ...item,
      options: Array.isArray(item.options) ? item.options : [],
    })),
  };
}

/**
 * Marque la commande comme transmise et renvoie le lien WhatsApp prérempli.
 * La validation (statut, livreur actif, livraison) est faite côté serveur.
 */
export async function dispatchOrderToDriver(
  orderId: string,
  driverId: string,
): Promise<{ url: string; dispatchedAt: string; confirmationExpiresAt: string; driver: DriverOption }> {
  const [order, driver] = await Promise.all([
    getOrderForDispatch(orderId),
    getDriverById(driverId),
  ]);
  if (!order) throw new Error("Commande introuvable.");
  if (order.status !== "delivering") {
    throw new Error("La commande doit être au statut « En livraison ».");
  }
  if (order.fulfillment !== "delivery") {
    throw new Error("Cette commande est un retrait sur place, sans livreur.");
  }
  if (!driver) throw new Error("Livreur introuvable.");
  if (!driver.is_active) throw new Error("Ce livreur est désactivé.");

  const dispatchedAt = new Date().toISOString();
  const confirmationToken = randomUUID();
  const confirmationExpiresAt = new Date(
    Date.now() + DELIVERY_CONFIRMATION_VALIDITY_HOURS * 60 * 60 * 1000,
  ).toISOString();

  if (isLocalMode) {
    await mutateDb(async (db) => {
      const target = db.orders.find((item) => item.id === orderId);
      if (!target) throw new Error("Commande introuvable.");
      target.driver_id = driver.id;
      target.driver_name = driverFullName(driver);
      target.dispatched_at = dispatchedAt;
      target.delivery_confirmation_token = confirmationToken;
      target.delivery_confirmation_expires_at = confirmationExpiresAt;
      target.delivery_confirmed_at = null;
      target.updated_at = dispatchedAt;
    });
  } else {
    const supabase = await createSupabaseServerClient();
    if (!supabase) throw new Error("Supabase n'est pas configuré.");
    const { error } = await supabase
      .from("orders")
      .update({
        driver_id: driver.id,
        driver_name: driverFullName(driver),
        dispatched_at: dispatchedAt,
        delivery_confirmation_token: confirmationToken,
        delivery_confirmation_expires_at: confirmationExpiresAt,
        delivery_confirmed_at: null,
        updated_at: dispatchedAt,
      })
      .eq("id", orderId);
    if (error) throw error;
  }

  const option = toDriverOption(driver);
  return {
    url: whatsappHref(
      driver.whatsapp_number,
      buildDriverDispatchMessage(
        order,
        option,
        `${siteUrl}/livraison/${confirmationToken}`,
      ),
    ),
    dispatchedAt,
    confirmationExpiresAt,
    driver: option,
  };
}
