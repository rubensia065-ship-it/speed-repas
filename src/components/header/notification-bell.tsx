"use client";

// Les notifications proviennent du stockage local et de l'API : elles sont
// chargées puis rafraîchies après le montage.
/* eslint-disable react-hooks/set-state-in-effect */

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Bell, Check, Clock3, X } from "lucide-react";
import type { PublicOrder } from "@/lib/types";
import { getSavedOrders } from "@/lib/customer-orders";
import { ORDER_STATUS_LABELS } from "@/lib/order-status";
import { formatDateFr } from "@/lib/format";

const SEEN_KEY = "speedrepas.notifications.seen.v1";

export function NotificationBell() {
  const [open, setOpen] = useState(false);
  const [orders, setOrders] = useState<PublicOrder[]>([]);
  const [unread, setUnread] = useState(0);
  const [loading, setLoading] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);

  async function refresh() {
    const saved = getSavedOrders();
    if (!saved.length) {
      setOrders([]);
      setUnread(0);
      return;
    }
    setLoading(true);
    try {
      const response = await fetch(
        `/api/orders/history?tokens=${encodeURIComponent(saved.map((o) => o.token).join(","))}`,
        { cache: "no-store" },
      );
      if (!response.ok) return;
      const data = (await response.json()) as { orders: PublicOrder[] };
      setOrders(data.orders);
      const seen = Number(window.localStorage.getItem(SEEN_KEY) ?? 0);
      const unseen = data.orders.filter(
        (order) => new Date(order.updated_at).getTime() > seen,
      ).length;
      setUnread(unseen);
    } catch {
      // Réseau indisponible : on garde les données déjà affichées.
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void refresh();
    const interval = window.setInterval(refresh, 45_000);
    const onUpdate = () => void refresh();
    window.addEventListener("speedrepas:orders-updated", onUpdate);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener("speedrepas:orders-updated", onUpdate);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    window.localStorage.setItem(SEEN_KEY, String(Date.now()));
    setUnread(0);
    function onClick(event: MouseEvent) {
      if (!panelRef.current?.contains(event.target as Node)) setOpen(false);
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const recent = orders.slice(0, 4);
  const tokensByNumber = new Map(
    getSavedOrders().map((saved) => [saved.orderNumber, saved.token]),
  );

  return (
    <div className="relative" ref={panelRef}>
      <button
        type="button"
        onClick={() => {
          setOpen((value) => !value);
          if (!open) void refresh();
        }}
        aria-label="Notifications"
        aria-expanded={open}
        className="relative grid size-11 place-items-center rounded-2xl border border-line bg-white/70 text-ink transition duration-200 hover:-translate-y-0.5 hover:bg-white hover:shadow-card"
      >
        <Bell className="size-[19px]" strokeWidth={2.1} />
        {unread > 0 ? (
          <span className="absolute right-2 top-2 size-2 rounded-full bg-orange ring-2 ring-white" />
        ) : null}
      </button>

      {open ? (
        <div className="animate-scale-in absolute right-0 top-13 z-50 w-[min(22rem,calc(100vw-2rem))] overflow-hidden rounded-3xl border border-line bg-[#fffdf9] shadow-lift">
          <div className="flex items-center justify-between border-b border-line px-4 py-3.5">
            <div>
              <p className="font-display text-sm font-bold">Notifications</p>
              <p className="text-xs text-muted">Suivi de vos commandes</p>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="grid size-8 place-items-center rounded-full text-muted hover:bg-cream-deep"
              aria-label="Fermer"
            >
              <X className="size-4" />
            </button>
          </div>
          <div className="max-h-[22rem] overflow-y-auto">
            {loading && !recent.length ? (
              <div className="space-y-3 p-4">
                <div className="skeleton h-14 rounded-2xl" />
                <div className="skeleton h-14 rounded-2xl" />
              </div>
            ) : recent.length ? (
              <ul className="divide-y divide-line/70">
                {recent.map((order) => (
                  <li key={order.order_number}>
                    <Link
                      href={
                        tokensByNumber.get(order.order_number)
                          ? `/commande/${tokensByNumber.get(order.order_number)}`
                          : "/commandes"
                      }
                      onClick={() => setOpen(false)}
                      className="flex items-start gap-3 px-4 py-3.5 transition hover:bg-cream"
                    >
                      <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-full bg-orange/10 text-orange">
                        {order.status === "delivered" ? (
                          <Check className="size-4" />
                        ) : (
                          <Clock3 className="size-4" />
                        )}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center justify-between gap-2">
                          <span className="text-sm font-semibold">{order.order_number}</span>
                          <span className="text-[10px] font-bold uppercase tracking-wide text-orange">
                            {ORDER_STATUS_LABELS[order.status]}
                          </span>
                        </span>
                        <span className="mt-0.5 block truncate text-xs text-muted">
                          {order.items.map((item) => item.product_name).join(", ")}
                        </span>
                        <span className="mt-1 block text-[11px] text-muted/80">
                          {formatDateFr(order.updated_at)}
                        </span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="px-5 py-8 text-center">
                <span className="mx-auto grid size-12 place-items-center rounded-full bg-cream-deep text-muted">
                  <Bell className="size-5" />
                </span>
                <p className="mt-3 text-sm font-semibold">Aucune notification</p>
                <p className="mt-1 text-xs leading-relaxed text-muted">
                  Vos prochaines commandes et leurs mises à jour apparaîtront ici.
                </p>
              </div>
            )}
          </div>
          <Link
            href="/commandes"
            onClick={() => setOpen(false)}
            className="block border-t border-line bg-cream/60 px-4 py-3 text-center text-xs font-bold uppercase tracking-wider text-ink transition hover:text-orange"
          >
            Voir toutes mes commandes
          </Link>
        </div>
      ) : null}
    </div>
  );
}
