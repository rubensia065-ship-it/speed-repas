"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  BellRing,
  Bike,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock3,
  MapPin,
  MessageCircle,
  Navigation,
  Phone,
  RefreshCw,
  Search,
  Send,
  Store,
  X,
  XCircle,
} from "lucide-react";
import {
  ORDER_STATUS_LABELS,
  ORDER_STATUS_STYLES,
} from "@/lib/order-status";
import { formatDateFr, formatFcfa } from "@/lib/format";
import type { DriverOption, Order, OrderStatus } from "@/lib/types";
import {
  assignOrderDriverAction,
  dispatchOrderToDriverAction,
  updateOrderStatusAction,
} from "@/app/admin/(protected)/actions";

type OrderFilter = "active" | "all" | OrderStatus | "to_send" | "sent";

const FILTERS: { value: OrderFilter; label: string }[] = [
  { value: "active", label: "En cours" },
  { value: "to_send", label: "À transmettre" },
  { value: "sent", label: "Transmises" },
  { value: "pending", label: "En attente" },
  { value: "accepted", label: "Acceptées" },
  { value: "preparing", label: "En préparation" },
  { value: "ready", label: "Prêtes" },
  { value: "delivering", label: "En livraison" },
  { value: "delivered", label: "Livrées" },
  { value: "cancelled", label: "Annulées" },
  { value: "all", label: "Toutes" },
];

const NEXT_STATUS: Partial<Record<OrderStatus, { status: OrderStatus; label: string }>> = {
  pending: { status: "accepted", label: "Accepter" },
  accepted: { status: "preparing", label: "Lancer la préparation" },
  preparing: { status: "ready", label: "Marquer prête" },
  ready: { status: "delivering", label: "Envoyer en livraison" },
  delivering: { status: "delivered", label: "Marquer livrée" },
};

const ACTIVE_STATUSES: OrderStatus[] = [
  "pending",
  "accepted",
  "preparing",
  "ready",
  "delivering",
];

function needsDispatch(order: Order) {
  return (
    order.status === "delivering" &&
    order.fulfillment === "delivery" &&
    !order.dispatched_at
  );
}

export function AdminOrders({
  initialOrders,
  drivers,
}: {
  initialOrders: Order[];
  drivers: DriverOption[];
}) {
  const [orders, setOrders] = useState(initialOrders);
  const [filter, setFilter] = useState<OrderFilter>("active");
  const [query, setQuery] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [assigningId, setAssigningId] = useState<string | null>(null);
  const [dispatchingId, setDispatchingId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [newOrders, setNewOrders] = useState(0);
  const [expanded, setExpanded] = useState<string | null>(
    () => initialOrders.find(needsDispatch)?.id ?? null,
  );
  const knownCount = useRef(initialOrders.length);

  const refresh = useCallback(async (announce = false) => {
    setRefreshing(true);
    try {
      const response = await fetch("/api/admin/orders", { cache: "no-store" });
      if (!response.ok) return;
      const data = (await response.json()) as { orders: Order[] };
      if (announce && data.orders.length > knownCount.current) {
        setNewOrders(data.orders.length - knownCount.current);
      }
      knownCount.current = data.orders.length;
      setOrders(data.orders);
    } catch {
      // Le prochain rafraîchissement réessaiera.
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    const interval = window.setInterval(() => void refresh(true), 15_000);
    return () => window.clearInterval(interval);
  }, [refresh]);

  async function setStatus(orderId: string, status: OrderStatus) {
    setBusyId(orderId);
    setError("");
    const result = await updateOrderStatusAction(orderId, status);
    if (!result.ok) {
      setError(result.error ?? "Impossible de mettre à jour la commande.");
      setBusyId(null);
      return;
    }
    setOrders((current) =>
      current.map((order) =>
        order.id === orderId
          ? {
              ...order,
              status,
              updated_at: new Date().toISOString(),
              events: [
                ...(order.events ?? []),
                { status, created_at: new Date().toISOString() },
              ],
            }
          : order,
      ),
    );
    // À l'entrée en livraison, on ouvre le panneau de transmission WhatsApp.
    if (status === "delivering") setExpanded(orderId);
    setBusyId(null);
  }

  async function assignDriver(orderId: string, driverId: string) {
    setAssigningId(orderId);
    setError("");
    const result = await assignOrderDriverAction(orderId, driverId || null);
    if (!result.ok) {
      setError(result.error ?? "Impossible d'assigner le livreur.");
      setAssigningId(null);
      return;
    }
    setOrders((current) =>
      current.map((order) =>
        order.id === orderId
          ? {
              ...order,
              driver_id: driverId || null,
              driver_name: result.driverName ?? null,
              dispatched_at: result.dispatchedAt ?? null,
              delivery_confirmation_token: null,
              delivery_confirmation_expires_at: null,
              delivery_confirmed_at: null,
            }
          : order,
      ),
    );
    setAssigningId(null);
  }

  async function sendToDriver(order: Order) {
    if (!order.driver_id) {
      setError("Sélectionnez d'abord un livreur pour cette commande.");
      return;
    }
    setError("");
    setDispatchingId(order.id);
    // Fenêtre ouverte immédiatement dans le clic pour éviter le blocage des popups.
    const popup = window.open("about:blank", "_blank");
    const result = await dispatchOrderToDriverAction(order.id, order.driver_id);
    if (!result.ok || !result.url) {
      popup?.close();
      setError(result.error ?? "Impossible de transmettre la commande au livreur.");
      setDispatchingId(null);
      return;
    }
    if (popup) {
      popup.opener = null;
      popup.location.href = result.url;
    } else {
      window.open(result.url, "_blank", "noopener,noreferrer");
    }
    setOrders((current) =>
      current.map((item) =>
        item.id === order.id
          ? {
              ...item,
              driver_id: order.driver_id,
              driver_name: result.driverName ?? item.driver_name,
              dispatched_at: result.dispatchedAt ?? new Date().toISOString(),
              delivery_confirmation_expires_at:
                result.confirmationExpiresAt ?? item.delivery_confirmation_expires_at,
              delivery_confirmed_at: null,
            }
          : item,
      ),
    );
    setDispatchingId(null);
  }

  const filtered = useMemo(() => {
    return orders.filter((order) => {
      if (filter === "active" && !ACTIVE_STATUSES.includes(order.status)) return false;
      if (filter === "to_send" && !needsDispatch(order)) return false;
      if (filter === "sent" && !order.dispatched_at) return false;
      if (
        filter !== "active" &&
        filter !== "all" &&
        filter !== "to_send" &&
        filter !== "sent" &&
        order.status !== filter
      ) {
        return false;
      }
      if (query) {
        const needle = query.toLocaleLowerCase("fr");
        return (
          order.order_number.toLocaleLowerCase("fr").includes(needle) ||
          order.customer_name.toLocaleLowerCase("fr").includes(needle) ||
          order.phone.includes(needle) ||
          (order.driver_name ?? "").toLocaleLowerCase("fr").includes(needle)
        );
      }
      return true;
    });
  }, [filter, orders, query]);

  function filterCount(value: OrderFilter) {
    if (value === "all") return orders.length;
    if (value === "active") return orders.filter((order) => ACTIVE_STATUSES.includes(order.status)).length;
    if (value === "to_send") return orders.filter(needsDispatch).length;
    if (value === "sent") return orders.filter((order) => Boolean(order.dispatched_at)).length;
    return orders.filter((order) => order.status === value).length;
  }

  const activeCount = orders.filter((order) => ACTIVE_STATUSES.includes(order.status)).length;
  const pendingCount = orders.filter((order) => order.status === "pending").length;
  const toSendCount = orders.filter(needsDispatch).length;
  const activeDrivers = drivers.filter((driver) => driver.is_active);

  return (
    <div>
      {newOrders > 0 ? (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-orange/30 bg-orange/[0.08] px-3.5 py-2.5">
          <p className="flex items-center gap-2 text-xs font-bold text-ink">
            <BellRing className="size-4 text-orange" />
            {newOrders} nouvelle{newOrders > 1 ? "s" : ""} commande
            {newOrders > 1 ? "s" : ""} reçue{newOrders > 1 ? "s" : ""}.
          </p>
          <button
            type="button"
            onClick={() => setNewOrders(0)}
            className="text-[10.5px] font-bold text-orange"
          >
            Masquer
          </button>
        </div>
      ) : null}

      {pendingCount > 0 ? (
        <div className="mb-4 flex items-start gap-2 rounded-xl border border-amber/40 bg-amber/10 px-3.5 py-2.5 text-[11.5px] text-ink-soft">
          <Clock3 className="mt-0.5 size-4 shrink-0 text-[#9a6a0d]" />
          <span>
            <strong>{pendingCount}</strong> commande{pendingCount > 1 ? "s" : ""} en attente
            de confirmation. Acceptez-la{pendingCount > 1 ? "s" : ""} pour lancer la
            préparation.
          </span>
        </div>
      ) : null}

      {toSendCount > 0 ? (
        <div className="mb-4 flex items-start gap-2 rounded-xl border border-violet-200 bg-violet-50 px-3.5 py-2.5 text-[11.5px] text-ink-soft">
          <MessageCircle className="mt-0.5 size-4 shrink-0 text-violet-600" />
          <span>
            <strong>{toSendCount}</strong> commande{toSendCount > 1 ? "s" : ""} en livraison
            {toSendCount > 1 ? " sont" : " est"} encore en attente de transmission au livreur.
            Ouvrez le détail pour choisir le livreur et envoyer le message WhatsApp.
          </span>
        </div>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-muted">
          {activeCount} en cours · {orders.length} au total
        </p>
        <button
          type="button"
          onClick={() => void refresh(false)}
          className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white px-3 py-1.5 text-[11px] font-bold text-muted transition hover:text-orange"
        >
          <RefreshCw className={`size-3.5 ${refreshing ? "animate-spin" : ""}`} />
          Actualiser
        </button>
      </div>

      <div className="no-scrollbar mt-3 flex gap-1.5 overflow-x-auto pb-1">
        {FILTERS.map((option) => {
          const count = filterCount(option.value);
          return (
            <button
              key={option.value}
              type="button"
              onClick={() => setFilter(option.value)}
              className={`shrink-0 rounded-full px-3 py-1.5 text-[11px] font-bold transition ${
                filter === option.value
                  ? "bg-ink text-cream"
                  : "border border-line bg-white/70 text-muted hover:text-ink"
              }`}
            >
              {option.label} ({count})
            </button>
          );
        })}
      </div>

      <div className="relative mt-3">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted" />
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Rechercher par numéro, nom ou téléphone…"
          className="h-10 w-full rounded-xl border border-line bg-white pl-10 pr-3 text-xs outline-none focus:border-orange/50 focus:ring-4 focus:ring-orange/10"
        />
      </div>

      {error ? (
        <p className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-700">
          {error}
        </p>
      ) : null}

      {filtered.length ? (
        <ul className="mt-3 space-y-2.5">
          {filtered.map((order) => {
            const next = NEXT_STATUS[order.status];
            const isOpen = expanded === order.id;
            const itemCount = order.items.reduce((sum, item) => sum + item.quantity, 0);
            return (
              <li
                key={order.id}
                className="overflow-hidden rounded-2xl border border-line bg-white/85"
              >
                <div className="flex flex-wrap items-center gap-3 p-3 sm:p-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p className="text-sm font-extrabold">{order.order_number}</p>
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[9px] font-bold uppercase tracking-wide ${
                          ORDER_STATUS_STYLES[order.status]
                        }`}
                      >
                        {ORDER_STATUS_LABELS[order.status]}
                      </span>
                      {order.status === "delivering" && order.fulfillment === "delivery" ? (
                        order.dispatched_at ? (
                          <button
                            type="button"
                            onClick={() => setExpanded(order.id)}
                            className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[9px] font-bold text-emerald-700"
                            title="Voir le détail de la transmission"
                          >
                            <Send className="size-2.5" />
                            Transmise{order.driver_name ? ` à ${order.driver_name}` : ""}
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setExpanded(order.id)}
                            className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-[9px] font-bold text-amber-800"
                            title="Choisir un livreur et envoyer sur WhatsApp"
                          >
                            <MessageCircle className="size-2.5" />
                            À transmettre
                          </button>
                        )
                      ) : null}
                      {order.status === "delivered" && order.fulfillment === "delivery" ? (
                        <button
                          type="button"
                          onClick={() => setExpanded(isOpen ? null : order.id)}
                          className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[9px] font-bold text-emerald-700"
                          title="Voir le détail de la livraison"
                        >
                          <CheckCircle2 className="size-2.5" />
                          {order.delivery_confirmed_at
                            ? `Confirmée${order.driver_name ? ` par ${order.driver_name}` : ""}`
                            : order.driver_name
                              ? `Livrée par ${order.driver_name}`
                              : "Livrée"}
                        </button>
                      ) : null}
                    </div>
                    <p className="mt-0.5 truncate text-[11px] text-muted">
                      {order.customer_name} · {order.phone} · {formatDateFr(order.created_at)}
                    </p>
                    <p className="mt-0.5 flex items-center gap-1 text-[10.5px] text-muted">
                      {order.fulfillment === "pickup" ? (
                        <Store className="size-3" />
                      ) : (
                        <Bike className="size-3" />
                      )}
                      {order.fulfillment === "pickup"
                        ? "Retrait sur place"
                        : `${order.neighborhood} · ${order.address ?? ""}`}
                      <span className="ml-1 font-semibold text-ink-soft">
                        {itemCount} article{itemCount > 1 ? "s" : ""}
                      </span>
                    </p>
                    {order.delivery_latitude != null && order.delivery_longitude != null ? (
                      <a
                        href={`https://www.google.com/maps/search/?api=1&query=${order.delivery_latitude},${order.delivery_longitude}`}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-1 inline-flex items-center gap-1 rounded-md bg-cream px-1.5 py-0.5 text-[10px] font-bold text-ink transition hover:text-orange"
                      >
                        <Navigation className="size-3 text-orange" />
                        Position GPS
                      </a>
                    ) : null}
                  </div>

                  <div className="flex items-center gap-2">
                    <p className="text-right">
                      <span className="block font-display text-base font-extrabold">
                        {formatFcfa(order.total_fcfa)}
                      </span>
                      <span className="block text-[9.5px] text-muted">
                        {order.fulfillment === "pickup" ? "Retrait" : "Livraison"}
                      </span>
                    </p>
                    {next ? (
                      <button
                        type="button"
                        disabled={busyId === order.id}
                        onClick={() => void setStatus(order.id, next.status)}
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-orange px-3 text-[11px] font-bold text-white transition hover:bg-orange-deep disabled:opacity-60"
                      >
                        {busyId === order.id ? (
                          <RefreshCw className="size-3.5 animate-spin" />
                        ) : (
                          <Check className="size-3.5" />
                        )}
                        {next.label}
                      </button>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => setExpanded(isOpen ? null : order.id)}
                      aria-label={isOpen ? "Réduire le détail" : "Voir le détail"}
                      className="grid size-9 place-items-center rounded-lg border border-line text-muted transition hover:text-ink"
                    >
                      <ChevronDown
                        className={`size-4 transition ${isOpen ? "rotate-180" : ""}`}
                      />
                    </button>
                  </div>
                </div>

                {isOpen ? (
                  <div className="border-t border-line/70 bg-cream/40 p-3 sm:p-4">
                    {order.status === "delivered" && order.fulfillment === "delivery" ? (
                      <div
                        className={`mb-4 rounded-xl border p-3 sm:p-3.5 ${
                          order.delivery_confirmed_at
                            ? "border-emerald-200 bg-emerald-50/70"
                            : "border-line bg-white"
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="flex items-center gap-1.5 text-xs font-extrabold">
                            <CheckCircle2
                              className={`size-4 ${
                                order.delivery_confirmed_at
                                  ? "text-emerald-600"
                                  : "text-muted"
                              }`}
                            />
                            {order.delivery_confirmed_at
                              ? "Livraison confirmée par le livreur"
                              : "Commande livrée"}
                          </p>
                          {order.delivery_confirmed_at ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-1 text-[10px] font-bold text-emerald-800">
                              <Check className="size-3" />
                              Confirmée le {formatDateFr(order.delivery_confirmed_at)}
                            </span>
                          ) : (
                            <span className="rounded-full bg-cream-deep px-2.5 py-1 text-[10px] font-bold text-muted">
                              Statut mis à jour par l&apos;administrateur
                            </span>
                          )}
                        </div>
                        <p className="mt-2 text-[11px] leading-relaxed text-ink-soft">
                          {order.driver_name ? (
                            <>
                              <span className="font-bold">Livreur : </span>
                              {order.driver_name}
                              {order.dispatched_at
                                ? ` · Transmission le ${formatDateFr(order.dispatched_at)}`
                                : ""}
                            </>
                          ) : (
                            "Aucun livreur n'était associé à cette commande."
                          )}
                        </p>
                        {order.delivery_confirmed_at ? (
                          <p className="mt-1 text-[10px] leading-relaxed text-muted">
                            Date et heure enregistrées automatiquement via le lien de
                            confirmation envoyé sur WhatsApp. Le lien est désormais
                            inactif.
                          </p>
                        ) : null}
                      </div>
                    ) : null}

                    {order.status === "delivering" && order.fulfillment === "delivery" ? (
                      <div className="mb-4 rounded-xl border border-line bg-white p-3 sm:p-3.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="flex items-center gap-1.5 text-xs font-extrabold">
                            <MessageCircle className="size-4 text-[#1a8f4c]" />
                            Transmission au livreur
                          </p>
                          {order.dispatched_at ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-bold text-emerald-700">
                              <Check className="size-3" />
                              Transmise le {formatDateFr(order.dispatched_at)}
                              {order.driver_name ? ` à ${order.driver_name}` : ""}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-[10px] font-bold text-amber-800">
                              <Clock3 className="size-3" />
                              En attente de transmission
                            </span>
                          )}
                        </div>

                        {activeDrivers.length || order.driver_id ? (
                          <div className="mt-3 grid gap-2 sm:grid-cols-[1fr_auto]">
                            <label className="block">
                              <span className="mb-1 block text-[10px] font-bold text-muted">
                                Livreur sélectionné
                              </span>
                              <select
                                value={order.driver_id ?? ""}
                                onChange={(event) =>
                                  void assignDriver(order.id, event.target.value)
                                }
                                disabled={assigningId === order.id || dispatchingId === order.id}
                                className="h-10 w-full cursor-pointer rounded-xl border border-line bg-white px-3 text-xs outline-none focus:border-orange/50 focus:ring-4 focus:ring-orange/10 disabled:opacity-60"
                              >
                                <option value="">— Choisir un livreur —</option>
                                {activeDrivers.map((driver) => (
                                  <option key={driver.id} value={driver.id}>
                                    {driver.first_name} {driver.last_name} · {driver.whatsapp_number}
                                  </option>
                                ))}
                                {order.driver_id &&
                                !activeDrivers.some((driver) => driver.id === order.driver_id)
                                  ? drivers
                                      .filter((driver) => driver.id === order.driver_id)
                                      .map((driver) => (
                                        <option key={driver.id} value={driver.id}>
                                          {driver.first_name} {driver.last_name} (désactivé)
                                        </option>
                                      ))
                                  : null}
                              </select>
                            </label>
                            <button
                              type="button"
                              onClick={() => void sendToDriver(order)}
                              disabled={
                                !order.driver_id ||
                                assigningId === order.id ||
                                dispatchingId === order.id
                              }
                              className="inline-flex h-10 items-center justify-center gap-1.5 self-end rounded-xl bg-[#1a8f4c] px-4 text-[11.5px] font-bold text-white transition hover:bg-[#14753e] disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              {dispatchingId === order.id ? (
                                <RefreshCw className="size-3.5 animate-spin" />
                              ) : (
                                <MessageCircle className="size-3.5" />
                              )}
                              {dispatchingId === order.id
                                ? "Ouverture de WhatsApp…"
                                : order.dispatched_at
                                  ? "Renvoyer sur WhatsApp"
                                  : "Envoyer au livreur sur WhatsApp"}
                            </button>
                          </div>
                        ) : null}

                        {!activeDrivers.length && !order.driver_id ? (
                          <p className="mt-2 text-[10.5px] leading-relaxed text-muted">
                            Aucun livreur actif.{" "}
                            <Link href="/admin/livreurs" className="font-bold text-orange">
                              Ajoutez un livreur
                            </Link>{" "}
                            pour transmettre cette commande.
                          </p>
                        ) : (
                          <p className="mt-2 text-[10px] leading-relaxed text-muted">
                            {assigningId === order.id
                              ? "Association du livreur…"
                              : order.driver_id
                                ? `Le message WhatsApp prérempli contient le numéro de commande, le client, son téléphone, les produits, le total, les instructions, l'adresse, le lien Google Maps et le lien personnel de confirmation de livraison.`
                                : "Sélectionnez un livreur : la commande lui sera associée immédiatement."}
                          </p>
                        )}
                      </div>
                    ) : null}

                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <p className="text-[10px] font-extrabold uppercase tracking-wider text-muted">
                          Articles
                        </p>
                        <ul className="mt-2 space-y-2">
                          {order.items.map((item, index) => (
                            <li
                              key={`${item.id}-${index}`}
                              className="flex items-start justify-between gap-2 text-xs"
                            >
                              <div>
                                <p className="font-semibold">
                                  {item.quantity} × {item.product_name}
                                </p>
                                {item.options.length ? (
                                  <p className="text-[10.5px] text-muted">
                                    {item.options.map((option) => option.value_name).join(" · ")}
                                  </p>
                                ) : null}
                              </div>
                              <span className="shrink-0 font-bold">
                                {formatFcfa(item.line_total_fcfa)}
                              </span>
                            </li>
                          ))}
                        </ul>
                        <p className="mt-2 border-t border-line/70 pt-2 text-xs font-extrabold">
                          Total : {formatFcfa(order.total_fcfa)}
                        </p>
                      </div>
                      <div className="space-y-2 text-[11px] text-muted">
                        <p className="flex items-start gap-1.5">
                          <Phone className="mt-0.5 size-3.5 shrink-0 text-orange" />
                          <a href={`tel:${order.phone}`} className="font-semibold text-ink">
                            {order.phone}
                          </a>
                        </p>
                        <p className="flex items-start gap-1.5">
                          <MapPin className="mt-0.5 size-3.5 shrink-0 text-orange" />
                          {order.fulfillment === "pickup"
                            ? "Retrait au restaurant"
                            : `${order.neighborhood} — ${order.address ?? ""}`}
                        </p>
                        {order.delivery_latitude != null && order.delivery_longitude != null ? (
                          <a
                            href={`https://www.google.com/maps/search/?api=1&query=${order.delivery_latitude},${order.delivery_longitude}`}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1.5 rounded-lg bg-cream px-2.5 py-1.5 text-[10.5px] font-bold text-ink transition hover:text-orange"
                          >
                            <Navigation className="size-3.5 text-orange" />
                            Ouvrir la position GPS du client
                          </a>
                        ) : null}
                        {order.notes ? (
                          <p className="rounded-lg bg-white px-2.5 py-2 leading-relaxed">
                            <span className="font-bold text-ink">Note : </span>
                            {order.notes}
                          </p>
                        ) : null}
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          <button
                            type="button"
                            onClick={() =>
                              void setStatus(
                                order.id,
                                order.status === "cancelled" ? "pending" : "cancelled",
                              )
                            }
                            disabled={busyId === order.id}
                            className="inline-flex h-8 items-center gap-1 rounded-lg border border-line bg-white px-2.5 text-[10px] font-bold text-muted transition hover:border-red-200 hover:text-red-600"
                          >
                            <XCircle className="size-3" />
                            {order.status === "cancelled" ? "Réactiver" : "Annuler"}
                          </button>
                          {order.status !== "delivered" && order.status !== "cancelled" ? (
                            <button
                              type="button"
                              onClick={() => void setStatus(order.id, "delivered")}
                              disabled={busyId === order.id}
                              className="inline-flex h-8 items-center gap-1 rounded-lg border border-line bg-white px-2.5 text-[10px] font-bold text-muted transition hover:text-emerald-600"
                            >
                              <Check className="size-3" /> Livrée
                            </button>
                          ) : null}
                        </div>
                      </div>
                    </div>
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      ) : (
        <div className="mt-5 rounded-2xl border border-dashed border-line bg-white/60 px-6 py-14 text-center">
          <X className="mx-auto size-7 text-muted" />
          <p className="mt-2 font-display text-base font-extrabold">Aucune commande</p>
          <p className="mt-1 text-[11px] text-muted">
            {orders.length
              ? "Aucune commande ne correspond à ce filtre."
              : "Les nouvelles commandes apparaîtront ici automatiquement."}
          </p>
        </div>
      )}
    </div>
  );
}
