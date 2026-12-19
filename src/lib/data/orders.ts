import "server-only";

import { randomInt, randomUUID } from "node:crypto";
import { isLocalMode } from "@/lib/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { mutateDb, readDb } from "@/lib/local/db";
import { orderSchema } from "@/lib/validation/order";
import type {
  Order,
  OrderItem,
  OrderPayload,
  OrderStatus,
  PublicOrder,
} from "@/lib/types";

export type PlaceOrderResult = {
  orderNumber: string;
  trackingToken: string;
  subtotalFcfa: number;
  deliveryFeeFcfa: number;
  totalFcfa: number;
};

function maskPhone(phone: string) {
  const clean = phone.replace(/\s+/g, "");
  if (clean.length < 5) return "••••";
  return `${clean.slice(0, 2)}••••${clean.slice(-2)}`;
}

function buildOrderNumber() {
  const now = new Date();
  const date = `${String(now.getUTCFullYear()).slice(-2)}${String(
    now.getUTCMonth() + 1,
  ).padStart(2, "0")}${String(now.getUTCDate()).padStart(2, "0")}`;
  return `SR-${date}-${String(randomInt(1000, 9999))}`;
}

function publicOrderFromLocal(order: Order): PublicOrder {
  return {
    order_number: order.order_number,
    customer_name: order.customer_name,
    neighborhood: order.neighborhood,
    address: order.address,
    notes: order.notes,
    fulfillment: order.fulfillment,
    subtotal_fcfa: order.subtotal_fcfa,
    delivery_fee_fcfa: order.delivery_fee_fcfa,
    total_fcfa: order.total_fcfa,
    status: order.status,
    created_at: order.created_at,
    updated_at: order.updated_at,
    items: order.items,
    events: order.events,
    phone_masked: maskPhone(order.phone),
  };
}

export async function placeOrder(rawPayload: OrderPayload): Promise<PlaceOrderResult> {
  const payload = orderSchema.parse(rawPayload);

  if (isLocalMode) {
    return mutateDb(async (db) => {
      const settings = db.settings;
      const items: OrderItem[] = [];
      let subtotal = 0;

      for (const input of payload.items) {
        const product = db.products.find((item) => item.id === input.productId);
        if (!product || !product.is_available) {
          throw new Error("Un produit de votre panier n'est plus disponible.");
        }

        const allValues = product.option_groups.flatMap((group) =>
          group.values.map((value) => ({ ...value, group })),
        );
        const selected = input.optionValueIds.map((id) => {
          const value = allValues.find((item) => item.id === id);
          if (!value) throw new Error("Une option sélectionnée n'est plus disponible.");
          return value;
        });

        for (const group of product.option_groups) {
          const selectedForGroup = selected.filter(
            (value) => value.group.id === group.id,
          );
          if (group.is_required && selectedForGroup.length === 0) {
            throw new Error(`Choisissez une option pour « ${group.name} ».`);
          }
          if (selectedForGroup.length > group.max_selections) {
            throw new Error(`Trop d'options choisies pour « ${group.name} ».`);
          }
        }

        if (selected.length !== new Set(selected.map((value) => value.id)).size) {
          throw new Error("Une option a été sélectionnée deux fois.");
        }

        const optionsDelta = selected.reduce(
          (sum, value) => sum + value.price_delta_fcfa,
          0,
        );
        const unitPrice = product.price_fcfa + optionsDelta;
        const lineTotal = unitPrice * input.quantity;
        subtotal += lineTotal;

        items.push({
          id: randomUUID(),
          product_id: product.id,
          product_name: product.name,
          unit_price_fcfa: unitPrice,
          quantity: input.quantity,
          line_total_fcfa: lineTotal,
          options: selected.map((value) => ({
            group_id: value.group.id,
            group_name: value.group.name,
            value_id: value.id,
            value_name: value.name,
            price_delta_fcfa: value.price_delta_fcfa,
          })),
        });
      }

      let deliveryFee = 0;
      if (payload.fulfillment === "delivery") {
        const zone = db.deliveryZones.find(
          (item) => item.is_active && item.name === payload.neighborhood,
        );
        deliveryFee = zone?.fee_fcfa ?? settings.delivery_fee_fcfa;
        if (
          settings.free_delivery_threshold_fcfa > 0 &&
          subtotal >= settings.free_delivery_threshold_fcfa
        ) {
          deliveryFee = 0;
        }
      }

      const now = new Date().toISOString();
      let orderNumber = buildOrderNumber();
      while (db.orders.some((order) => order.order_number === orderNumber)) {
        orderNumber = buildOrderNumber();
      }

      const order: Order = {
        id: randomUUID(),
        order_number: orderNumber,
        tracking_token: randomUUID(),
        customer_name: payload.customerName,
        phone: payload.phone,
        neighborhood: payload.neighborhood,
        address: payload.address || null,
        notes: payload.notes || null,
        fulfillment: payload.fulfillment,
        delivery_latitude:
          payload.fulfillment === "delivery" && typeof payload.latitude === "number"
            ? payload.latitude
            : null,
        delivery_longitude:
          payload.fulfillment === "delivery" && typeof payload.longitude === "number"
            ? payload.longitude
            : null,
        driver_id: null,
        driver_name: null,
        dispatched_at: null,
        delivery_confirmation_token: null,
        delivery_confirmation_expires_at: null,
        delivery_confirmed_at: null,
        subtotal_fcfa: subtotal,
        delivery_fee_fcfa: deliveryFee,
        total_fcfa: subtotal + deliveryFee,
        status: "pending",
        created_at: now,
        updated_at: now,
        items,
        events: [{ status: "pending", created_at: now }],
      };

      db.orders.unshift(order);
      db.orderEvents.push({
        id: randomUUID(),
        order_id: order.id,
        status: "pending",
        created_at: now,
      });
      db.notifications ??= [];
      db.notifications.unshift({
        id: randomUUID(),
        order_id: order.id,
        type: "new_order",
        title: "Nouvelle commande reçue !",
        order_number: order.order_number,
        customer_name: order.customer_name,
        driver_name: null,
        amount_fcfa: order.total_fcfa,
        delivered_at: now,
        is_read: false,
        created_at: now,
      });

      return {
        orderNumber: order.order_number,
        trackingToken: order.tracking_token,
        subtotalFcfa: order.subtotal_fcfa,
        deliveryFeeFcfa: order.delivery_fee_fcfa,
        totalFcfa: order.total_fcfa,
      };
    });
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) throw new Error("Supabase n'est pas configuré.");

  const { data, error } = await supabase.rpc("place_order", {
    payload: {
      customer_name: payload.customerName,
      phone: payload.phone,
      neighborhood: payload.neighborhood,
      address: payload.address,
      notes: payload.notes,
      fulfillment: payload.fulfillment,
      latitude: payload.latitude ?? null,
      longitude: payload.longitude ?? null,
      items: payload.items.map((item) => ({
        product_id: item.productId,
        quantity: item.quantity,
        option_value_ids: item.optionValueIds,
      })),
    },
  });

  if (error) throw new Error(error.message);

  const result = data as {
    order_number: string;
    tracking_token: string;
    subtotal_fcfa: number;
    delivery_fee_fcfa: number;
    total_fcfa: number;
  };

  return {
    orderNumber: result.order_number,
    trackingToken: result.tracking_token,
    subtotalFcfa: result.subtotal_fcfa,
    deliveryFeeFcfa: result.delivery_fee_fcfa,
    totalFcfa: result.total_fcfa,
  };
}

export async function getOrderByToken(
  token: string,
  options: { includeEvents?: boolean } = {},
): Promise<PublicOrder | null> {
  if (!/^[0-9a-f-]{36}$/i.test(token)) return null;

  if (isLocalMode) {
    const db = await readDb();
    const order = db.orders.find((item) => item.tracking_token === token);
    if (!order) return null;
    const events = options.includeEvents
      ? db.orderEvents
          .filter((event) => event.order_id === order.id)
          .map((event) => ({ status: event.status, created_at: event.created_at }))
      : order.events;
    return publicOrderFromLocal({ ...order, events });
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) return null;
  const { data, error } = await supabase.rpc("get_order_by_token", {
    p_token: token,
  });
  if (error) return null;
  if (!data) return null;

  return data as PublicOrder;
}

export async function getOrdersByTokens(tokens: string[]): Promise<PublicOrder[]> {
  const unique = [...new Set(tokens.filter((token) => /^[0-9a-f-]{36}$/i.test(token)))].slice(
    0,
    20,
  );
  const orders = await Promise.all(unique.map((token) => getOrderByToken(token)));
  return orders.filter((order): order is PublicOrder => Boolean(order));
}

export async function getAdminOrders(): Promise<Order[]> {
  if (isLocalMode) {
    const db = await readDb();
    return db.orders.map((order) => ({
      ...order,
      events: db.orderEvents
        .filter((event) => event.order_id === order.id)
        .map((event) => ({ status: event.status, created_at: event.created_at })),
    }));
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) return [];
  const { data, error } = await supabase
    .from("orders")
    .select(
      "*, items:order_items(id, product_id, product_name, unit_price_fcfa, quantity, line_total_fcfa, options), events:order_events(status, created_at)",
    )
    .order("created_at", { ascending: false })
    .limit(300);
  if (error) throw error;

  return (data ?? []).map((row: Record<string, unknown>) => {
    const events = (row.events as { status: OrderStatus; created_at: string }[] | null) ?? [];
    return {
      ...(row as unknown as Order),
      items: ((row.items as OrderItem[] | null) ?? []).map((item) => ({
        ...item,
        options: Array.isArray(item.options) ? item.options : [],
      })),
      events: events.sort(
        (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime(),
      ),
    };
  });
}

export async function updateOrderStatus(orderId: string, status: OrderStatus) {
  if (isLocalMode) {
    return mutateDb(async (db) => {
      const order = db.orders.find((item) => item.id === orderId);
      if (!order) throw new Error("Commande introuvable.");
      const now = new Date().toISOString();
      order.status = status;
      order.updated_at = now;
      order.events = [...(order.events ?? []), { status, created_at: now }];
      db.orderEvents.push({
        id: randomUUID(),
        order_id: order.id,
        status,
        created_at: now,
      });
      return order;
    });
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) throw new Error("Supabase n'est pas configuré.");
  const { error } = await supabase.rpc("admin_update_order_status", {
    p_order_id: orderId,
    p_status: status,
  });
  if (error) throw new Error(error.message);
}

export async function notifyNewOrder(result: PlaceOrderResult) {
  const notifyEmail = process.env.ORDER_NOTIFICATION_EMAIL;
  const resendKey = process.env.RESEND_API_KEY;
  const webhook = process.env.ORDER_NOTIFICATION_WEBHOOK_URL;

  const jobs: Promise<unknown>[] = [];

  if (webhook) {
    jobs.push(
      fetch(webhook, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          event: "order.created",
          orderNumber: result.orderNumber,
          totalFcfa: result.totalFcfa,
        }),
      }),
    );
  }

  if (resendKey && notifyEmail) {
    jobs.push(
      fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          authorization: `Bearer ${resendKey}`,
          "content-type": "application/json",
        },
        body: JSON.stringify({
          from: process.env.ORDER_NOTIFICATION_FROM ?? "Speed Repas <commandes@speedrepas.bf>",
          to: [notifyEmail],
          subject: `Nouvelle commande ${result.orderNumber}`,
          text: `Nouvelle commande ${result.orderNumber}\nTotal : ${result.totalFcfa} FCFA\nLivraison : ${result.deliveryFeeFcfa} FCFA`,
        }),
      }),
    );
  }

  await Promise.allSettled(jobs);
}
