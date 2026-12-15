"use client";

// L'historique local ne peut être lu qu'après le montage côté navigateur.
/* eslint-disable react-hooks/set-state-in-effect */

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, ClipboardList, Clock3, RefreshCw, ReceiptText } from "lucide-react";
import { getSavedOrders, type SavedOrder } from "@/lib/customer-orders";
import { formatDateFr, formatFcfa } from "@/lib/format";
import { ORDER_STATUS_LABELS, ORDER_STATUS_STYLES } from "@/lib/order-status";
import type { PublicOrder } from "@/lib/types";

export function OrdersHistory() {
  const [saved, setSaved] = useState<SavedOrder[]>([]);
  const [orders, setOrders] = useState<Record<string, PublicOrder>>({});
  const [mounted, setMounted] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  async function load() {
    const entries = getSavedOrders();
    setSaved(entries);
    if (!entries.length) return;
    setRefreshing(true);
    try {
      const response = await fetch(
        `/api/orders/history?tokens=${encodeURIComponent(entries.map((entry) => entry.token).join(","))}`,
        { cache: "no-store" },
      );
      if (!response.ok) return;
      const data = (await response.json()) as { orders: PublicOrder[] };
      setOrders(
        Object.fromEntries(data.orders.map((order) => [order.order_number, order])),
      );
    } catch {
      // Conserve les données déjà chargées.
    } finally {
      setRefreshing(false);
    }
  }

  useEffect(() => {
    setMounted(true);
    void load();
    const interval = window.setInterval(load, 30_000);
    const update = () => void load();
    window.addEventListener("speedrepas:orders-updated", update);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener("speedrepas:orders-updated", update);
    };
  }, []);

  if (!mounted) {
    return (
      <div className="mt-6 space-y-3">
        <div className="skeleton h-32 rounded-3xl" />
        <div className="skeleton h-32 rounded-3xl" />
      </div>
    );
  }

  return (
    <div className="mt-6">
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs text-muted">
          {saved.length} commande{saved.length > 1 ? "s" : ""} enregistrée
          {saved.length > 1 ? "s" : ""} sur cet appareil.
        </p>
        {saved.length ? (
          <button
            type="button"
            onClick={load}
            className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white/70 px-3 py-1.5 text-[11px] font-bold text-muted transition hover:text-orange"
          >
            <RefreshCw className={`size-3.5 ${refreshing ? "animate-spin" : ""}`} />
            Actualiser
          </button>
        ) : null}
      </div>

      {saved.length === 0 ? (
        <div className="mt-5 flex flex-col items-center justify-center rounded-[2rem] border border-dashed border-line bg-white/60 px-6 py-16 text-center">
          <span className="grid size-16 place-items-center rounded-full bg-cream-deep text-orange">
            <ClipboardList className="size-7" />
          </span>
          <h2 className="mt-4 font-display text-xl font-extrabold">Aucune commande</h2>
          <p className="mt-1 max-w-sm text-sm leading-relaxed text-muted">
            Vos commandes passées sur cet appareil apparaîtront ici avec leur statut en
            temps réel.
          </p>
          <Link
            href="/menu"
            className="mt-5 rounded-full bg-orange px-5 py-3 text-sm font-bold text-white transition hover:bg-orange-deep"
          >
            Découvrir le menu
          </Link>
        </div>
      ) : (
        <ul className="mt-4 space-y-3">
          {saved.map((entry) => {
            const order = orders[entry.orderNumber];
            return (
              <li key={entry.token}>
                <Link
                  href={`/commande/${entry.token}`}
                  className="group block rounded-[1.5rem] border border-line bg-white/70 p-4 transition hover:-translate-y-0.5 hover:border-orange/25 hover:bg-white hover:shadow-card sm:p-5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="grid size-9 place-items-center rounded-full bg-orange/10 text-orange">
                        <ReceiptText className="size-4" />
                      </span>
                      <div>
                        <p className="text-sm font-extrabold">{entry.orderNumber}</p>
                        <p className="flex items-center gap-1 text-[10.5px] text-muted">
                          <Clock3 className="size-3" />
                          {formatDateFr(order?.created_at ?? entry.createdAt)}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`rounded-full border px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide ${
                        order
                          ? ORDER_STATUS_STYLES[order.status]
                          : "border-line bg-cream text-muted"
                      }`}
                    >
                      {order ? ORDER_STATUS_LABELS[order.status] : "Mise à jour…"}
                    </span>
                  </div>
                  <div className="mt-3 flex items-end justify-between gap-3 border-t border-line/70 pt-3">
                    <div className="min-w-0 text-xs text-muted">
                      {order ? (
                        <p className="truncate">
                          {order.items.map((item) => item.product_name).join(", ")}
                        </p>
                      ) : (
                        <p>Détails en cours de chargement…</p>
                      )}
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <p className="text-sm font-extrabold">
                        {formatFcfa(order?.total_fcfa ?? entry.totalFcfa ?? 0)}
                      </p>
                      <ArrowRight className="size-4 text-orange transition group-hover:translate-x-0.5" />
                    </div>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
