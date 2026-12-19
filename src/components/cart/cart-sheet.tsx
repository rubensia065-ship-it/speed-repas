"use client";

import Image from "next/image";
import Link from "next/link";
import { Minus, Plus, ShoppingBag, Trash2, X } from "lucide-react";
import { useCart } from "@/components/cart/cart-provider";
import { formatFcfa } from "@/lib/format";

export function CartSheet() {
  const {
    isOpen,
    closeCart,
    lines,
    count,
    subtotal,
    deliveryFee,
    total,
    setQuantity,
    removeLine,
  } = useCart();

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[100]" role="dialog" aria-modal="true" aria-label="Panier">
      <button
        type="button"
        aria-label="Fermer le panier"
        onClick={closeCart}
        className="absolute inset-0 bg-ink/40 backdrop-blur-[2px]"
      />
      <aside className="animate-scale-in absolute inset-x-0 bottom-0 flex max-h-[90dvh] flex-col overflow-hidden rounded-t-[2rem] border border-line bg-[#fffdf9] shadow-lift md:inset-y-0 md:left-auto md:right-0 md:max-h-none md:w-[27rem] md:rounded-none md:rounded-l-[2rem]">
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <div>
            <p className="font-display text-xl font-extrabold tracking-tight">Votre panier</p>
            <p className="text-xs text-muted">
              {count} article{count > 1 ? "s" : ""} · prêt à commander
            </p>
          </div>
          <button
            type="button"
            onClick={closeCart}
            aria-label="Fermer"
            className="grid size-10 place-items-center rounded-full bg-cream-deep text-ink transition hover:bg-sand active:scale-95 md:size-9"
          >
            <X className="size-4.5" />
          </button>
        </div>

        {lines.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center px-8 py-16 text-center">
            <span className="grid size-16 place-items-center rounded-full bg-cream-deep text-orange">
              <ShoppingBag className="size-7" />
            </span>
            <p className="mt-4 font-display text-lg font-bold">Votre panier est vide</p>
            <p className="mt-1 max-w-[16rem] text-sm leading-relaxed text-muted">
              Ajoutez un plat depuis le menu pour commencer votre commande.
            </p>
            <Link
              href="/menu"
              onClick={closeCart}
              className="mt-5 rounded-full bg-ink px-5 py-3 text-sm font-bold text-cream transition hover:bg-orange"
            >
              Découvrir le menu
            </Link>
          </div>
        ) : (
          <>
            <div className="flex-1 overflow-y-auto px-4 py-4">
              <ul className="space-y-3">
                {lines.map((line) => (
                  <li
                    key={line.key}
                    className="flex gap-3 rounded-2xl border border-line/80 bg-white/70 p-2.5"
                  >
                    <div className="relative size-[4.5rem] shrink-0 overflow-hidden rounded-xl bg-cream-deep">
                      {line.imageUrl ? (
                        <Image
                          src={line.imageUrl}
                          alt={line.name}
                          fill
                          sizes="72px"
                          className="object-cover"
                        />
                      ) : (
                        <span className="grid size-full place-items-center text-orange">
                          <ShoppingBag className="size-5" />
                        </span>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-bold">{line.name}</p>
                          {line.options.length ? (
                            <p className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-muted">
                              {line.options.map((option) => option.valueName).join(" · ")}
                            </p>
                          ) : null}
                        </div>
                        <button
                          type="button"
                          onClick={() => removeLine(line.key)}
                          aria-label={`Retirer ${line.name}`}
                          className="grid size-9 shrink-0 place-items-center rounded-full text-muted transition hover:bg-red-50 hover:text-red-600 active:scale-95 md:size-7"
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      </div>
                      <div className="mt-2 flex items-center justify-between gap-2">
                        <div className="flex items-center rounded-full border border-line bg-white p-0.5">
                          <button
                            type="button"
                            onClick={() => setQuantity(line.key, line.quantity - 1)}
                            aria-label={`Diminuer la quantité de ${line.name}`}
                            className="grid size-10 place-items-center rounded-full text-ink transition hover:bg-cream-deep active:scale-95 md:size-7"
                          >
                            <Minus className="size-3.5" />
                          </button>
                          <span className="w-7 text-center text-sm font-bold md:w-6 md:text-xs">{line.quantity}</span>
                          <button
                            type="button"
                            onClick={() => setQuantity(line.key, line.quantity + 1)}
                            aria-label={`Augmenter la quantité de ${line.name}`}
                            className="grid size-10 place-items-center rounded-full text-ink transition hover:bg-cream-deep active:scale-95 md:size-7"
                          >
                            <Plus className="size-3.5" />
                          </button>
                        </div>
                        <p className="text-sm font-extrabold">
                          {formatFcfa(line.unitPriceFcfa * line.quantity)}
                        </p>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            </div>

            <div className="border-t border-line bg-cream/70 px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-4">
              <dl className="space-y-2 text-sm">
                <div className="flex items-center justify-between">
                  <dt className="text-muted">Sous-total</dt>
                  <dd className="font-semibold">{formatFcfa(subtotal)}</dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-muted">Livraison estimée</dt>
                  <dd className="font-semibold">
                    {deliveryFee === 0 ? (
                      <span className="text-leaf">Offerte</span>
                    ) : (
                      formatFcfa(deliveryFee)
                    )}
                  </dd>
                </div>
                <div className="flex items-center justify-between border-t border-line pt-2.5 text-base">
                  <dt className="font-bold">Total</dt>
                  <dd className="font-display text-xl font-extrabold">{formatFcfa(total)}</dd>
                </div>
              </dl>
              <p className="mt-2 text-[11px] leading-relaxed text-muted">
                Les frais de livraison définitifs dépendent de votre quartier et sont confirmés
                avant l&apos;envoi de la commande.
              </p>
              <Link
                href="/commande"
                onClick={closeCart}
                className="mt-4 flex h-12 w-full items-center justify-center rounded-2xl bg-orange text-sm font-bold text-white shadow-[0_14px_30px_-14px_rgba(240,90,40,0.9)] transition hover:bg-orange-deep"
              >
                Passer commande
              </Link>
            </div>
          </>
        )}
      </aside>
    </div>
  );
}
