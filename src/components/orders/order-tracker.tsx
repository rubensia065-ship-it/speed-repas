"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Check,
  CheckCircle2,
  ChefHat,
  Clipboard,
  Clock3,
  CookingPot,
  MapPin,
  PackageCheck,
  ReceiptText,
  RefreshCw,
  Store,
  Truck,
  XCircle,
} from "lucide-react";
import { formatDateFr, formatFcfa } from "@/lib/format";
import {
  ORDER_STATUS_DESCRIPTIONS,
  ORDER_STATUS_LABELS,
  STATUS_FLOW,
} from "@/lib/order-status";
import type { PublicOrder } from "@/lib/types";

const STEP_ICONS = [Clock3, CheckCircle2, ChefHat, PackageCheck, Truck, Check];

export function OrderTracker({
  initialOrder,
  token,
}: {
  initialOrder: PublicOrder;
  token: string;
}) {
  const [order, setOrder] = useState(initialOrder);
  const [copied, setCopied] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  async function refresh() {
    setRefreshing(true);
    try {
      const response = await fetch(`/api/orders/${encodeURIComponent(token)}`, {
        cache: "no-store",
      });
      if (response.ok) {
        const data = (await response.json()) as PublicOrder;
        setOrder(data);
      }
    } catch {
      // Le prochain rafraîchissement réessaiera.
    } finally {
      setRefreshing(false);
    }
  }

  useEffect(() => {
    const interval = window.setInterval(async () => {
      try {
        const response = await fetch(`/api/orders/${token}`, { cache: "no-store" });
        if (!response.ok) return;
        const data = (await response.json()) as PublicOrder;
        setOrder(data);
      } catch {
        // silencieux
      }
    }, 20_000);
    return () => window.clearInterval(interval);
  }, [token]);

  const currentIndex = STATUS_FLOW.indexOf(order.status);
  const cancelled = order.status === "cancelled";

  async function copyNumber() {
    try {
      await navigator.clipboard.writeText(order.order_number);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Presse-papiers indisponible.
    }
  }

  return (
    <div className="mx-auto w-full max-w-4xl px-4 pb-10 pt-6 sm:px-6 sm:pt-8">
      <div className="relative overflow-hidden rounded-[1.75rem] border border-line bg-white/75 p-5 text-center shadow-soft sm:rounded-[2rem] sm:p-8">
        <div className="absolute inset-x-0 top-0 h-28 bg-[radial-gradient(ellipse_at_50%_-20%,rgba(240,90,40,0.18),transparent_70%)]" />
        <div className="relative">
          <span className="mx-auto grid size-16 place-items-center rounded-full bg-leaf text-cream shadow-[0_12px_28px_-14px_rgba(77,96,65,0.9)]">
            {cancelled ? <XCircle className="size-7" /> : <Check className="size-8" strokeWidth={2.5} />}
          </span>
          <p className="mt-4 text-[10px] font-extrabold uppercase tracking-[0.2em] text-orange">
            {cancelled ? "Commande annulée" : "Commande confirmée"}
          </p>
          <h1 className="mt-2 font-display text-[2rem] font-extrabold leading-none tracking-[-0.05em] sm:text-[2.6rem]">
            Merci, {order.customer_name.split(" ")[0]} !
          </h1>
          <p className="mx-auto mt-2.5 max-w-md text-sm leading-relaxed text-muted">
            {cancelled
              ? "Cette commande a été annulée. Contactez le restaurant si vous avez besoin d'aide."
              : "Votre commande a bien été enregistrée. Suivez son avancement en direct ci-dessous."}
          </p>

          <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={copyNumber}
              className="inline-flex h-11 items-center gap-2 rounded-full border border-line bg-white px-4 text-sm font-bold transition hover:border-orange/30 hover:text-orange"
            >
              <ReceiptText className="size-4" />
              {order.order_number}
              {copied ? <Check className="size-3.5 text-leaf" /> : <Clipboard className="size-3.5 text-muted" />}
            </button>
            <span className="rounded-full bg-cream-deep px-3.5 py-2 text-[11px] font-semibold text-muted">
              {formatDateFr(order.created_at)}
            </span>
          </div>
        </div>
      </div>

      <section className="mt-5 rounded-[1.5rem] border border-line bg-white/70 p-4 sm:p-6" aria-labelledby="status-title">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 id="status-title" className="font-display text-lg font-extrabold tracking-tight">
              Suivi de la commande
            </h2>
            <p className="mt-0.5 text-xs text-muted">
              Statut actuel :{" "}
              <span className="font-bold text-ink">{ORDER_STATUS_LABELS[order.status]}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={refresh}
            className="grid size-9 place-items-center rounded-full border border-line text-muted transition hover:text-orange"
            aria-label="Actualiser le statut"
          >
            <RefreshCw className={`size-4 ${refreshing ? "animate-spin" : ""}`} />
          </button>
        </div>

        <p className="mt-3 rounded-xl bg-cream px-3.5 py-2.5 text-[12px] leading-relaxed text-muted">
          {ORDER_STATUS_DESCRIPTIONS[order.status]}
        </p>

        {!cancelled ? (
          <ol className="mt-5 grid grid-cols-6 gap-1 sm:gap-2.5">
            {STATUS_FLOW.map((status, index) => {
              const Icon = STEP_ICONS[index] ?? Check;
              const done = index <= currentIndex;
              const active = index === currentIndex;
              return (
                <li key={status} className="flex flex-col items-center gap-2 text-center">
                  <span
                    className={`grid size-9 place-items-center rounded-full border-2 transition sm:size-10 ${
                      done
                        ? "border-orange bg-orange text-white"
                        : "border-line bg-white text-muted"
                    } ${active ? "ring-4 ring-orange/15" : ""}`}
                  >
                    <Icon className="size-4" />
                  </span>
                  <span
                    className={`text-[9.5px] font-bold leading-tight sm:text-[11px] ${
                      done ? "text-ink" : "text-muted"
                    }`}
                  >
                    {ORDER_STATUS_LABELS[status]}
                  </span>
                </li>
              );
            })}
          </ol>
        ) : null}
      </section>

      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <section className="rounded-[1.5rem] border border-line bg-white/70 p-4 sm:p-5">
          <h2 className="font-display text-base font-extrabold tracking-tight">Votre commande</h2>
          <ul className="mt-3 space-y-3">
            {order.items.map((item, index) => (
              <li key={`${item.product_name}-${index}`} className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-semibold">
                    {item.quantity} × {item.product_name}
                  </p>
                  {item.options.length ? (
                    <p className="mt-0.5 text-[11px] leading-snug text-muted">
                      {item.options.map((option) => option.value_name).join(" · ")}
                    </p>
                  ) : null}
                </div>
                <p className="shrink-0 text-sm font-bold">{formatFcfa(item.line_total_fcfa)}</p>
              </li>
            ))}
          </ul>
          <dl className="mt-4 space-y-1.5 border-t border-line pt-3 text-sm">
            <div className="flex justify-between">
              <dt className="text-muted">Sous-total</dt>
              <dd>{formatFcfa(order.subtotal_fcfa)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-muted">Livraison</dt>
              <dd>{order.delivery_fee_fcfa ? formatFcfa(order.delivery_fee_fcfa) : "Offerte"}</dd>
            </div>
            <div className="flex justify-between border-t border-line pt-2 text-base font-extrabold">
              <dt>Total</dt>
              <dd className="font-display text-lg">{formatFcfa(order.total_fcfa)}</dd>
            </div>
          </dl>
        </section>

        <section className="rounded-[1.5rem] border border-line bg-white/70 p-4 sm:p-5">
          <h2 className="font-display text-base font-extrabold tracking-tight">
            {order.fulfillment === "pickup" ? "Retrait sur place" : "Livraison"}
          </h2>
          <div className="mt-3 space-y-2.5 text-sm">
            <p className="flex items-start gap-2">
              {order.fulfillment === "pickup" ? (
                <Store className="mt-0.5 size-4 shrink-0 text-orange" />
              ) : (
                <MapPin className="mt-0.5 size-4 shrink-0 text-orange" />
              )}
              <span>
                {order.fulfillment === "pickup"
                  ? "Au restaurant Speed Repas"
                  : order.address || order.neighborhood}
                {order.fulfillment === "delivery" && order.neighborhood ? (
                  <span className="mt-0.5 block text-[11px] text-muted">{order.neighborhood}</span>
                ) : null}
              </span>
            </p>
            <p className="flex items-center gap-2 text-muted">
              <CookingPot className="size-4 shrink-0" />
              {order.items.reduce((sum, item) => sum + item.quantity, 0)} article
              {order.items.reduce((sum, item) => sum + item.quantity, 0) > 1 ? "s" : ""}
            </p>
            {order.notes ? (
              <p className="rounded-xl bg-cream px-3 py-2 text-[11.5px] leading-relaxed text-muted">
                <span className="font-bold text-ink">Indications :</span> {order.notes}
              </p>
            ) : null}
          </div>
        </section>
      </div>

      <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
        <Link
          href="/menu"
          className="flex h-12 items-center justify-center rounded-full bg-ink px-6 text-sm font-bold text-cream transition hover:bg-orange"
        >
          Commander à nouveau
        </Link>
        <Link
          href="/commandes"
          className="flex h-12 items-center justify-center rounded-full border border-line bg-white/70 px-6 text-sm font-bold transition hover:border-orange/30 hover:text-orange"
        >
          Toutes mes commandes
        </Link>
      </div>
    </div>
  );
}
