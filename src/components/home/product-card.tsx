"use client";

import Image from "next/image";
import Link from "next/link";
import { Plus, Star } from "lucide-react";
import { useCart } from "@/components/cart/cart-provider";
import { formatFcfa } from "@/lib/format";
import type { Product } from "@/lib/types";

export function ProductCard({ product, priority = false }: { product: Product; priority?: boolean }) {
  const { addLine } = useCart();
  const hasRating =
    product.rating !== null &&
    product.rating !== undefined &&
    (product.reviews_count ?? 0) > 0;

  function quickAdd() {
    addLine({
      productId: product.id,
      slug: product.slug,
      name: product.name,
      imageUrl: product.image_url,
      basePriceFcfa: product.price_fcfa,
      quantity: 1,
      options: [],
    });
  }

  return (
    <article className="group relative flex flex-col overflow-hidden rounded-[1.35rem] border border-line/80 bg-white/80 p-2 shadow-card transition duration-300 hover:-translate-y-1 hover:border-orange/20 hover:bg-white hover:shadow-lift sm:rounded-[1.6rem] sm:p-2.5">
      <Link
        href={`/menu/${product.slug}`}
        className="relative block aspect-[4/3] overflow-hidden rounded-[1rem] bg-cream-deep sm:rounded-[1.15rem]"
        aria-label={`Voir ${product.name}`}
      >
        {product.image_url ? (
          <Image
            src={product.image_url}
            alt={product.name}
            fill
            priority={priority}
            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
            className="object-cover transition duration-700 ease-out group-hover:scale-[1.06]"
          />
        ) : (
          <span className="grid size-full place-items-center font-display text-2xl font-bold text-orange/50">
            {product.name.slice(0, 1)}
          </span>
        )}
        <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-ink/35 to-transparent opacity-0 transition duration-300 group-hover:opacity-100" />
        {product.is_popular ? (
          <span className="absolute left-2 top-2 rounded-full bg-white/92 px-2 py-1 text-[9px] font-extrabold uppercase tracking-[0.12em] text-orange shadow-sm backdrop-blur sm:left-2.5 sm:top-2.5">
            Populaire
          </span>
        ) : null}
      </Link>

      <div className="flex flex-1 flex-col px-1 pb-0.5 pt-2.5 sm:px-1.5 sm:pt-3">
        <Link href={`/menu/${product.slug}`} className="min-w-0">
          <h3 className="truncate font-display text-[15px] font-extrabold tracking-[-0.02em] sm:text-base">
            {product.name}
          </h3>
        </Link>
        {product.description ? (
          <p className="mt-1 line-clamp-2 min-h-[2.2em] text-[11px] leading-[1.45] text-muted sm:text-xs">
            {product.description}
          </p>
        ) : (
          <p className="mt-1 min-h-[2.2em] text-[11px] text-muted/60">—</p>
        )}

        <div className="mt-auto flex items-end justify-between gap-2 pt-2.5">
          <div className="min-w-0">
            <p className="font-display text-[15px] font-extrabold tracking-tight sm:text-[17px]">
              {formatFcfa(product.price_fcfa)}
            </p>
            {hasRating ? (
              <p className="mt-0.5 flex items-center gap-1 text-[10px] font-semibold text-muted sm:text-[11px]">
                <Star className="size-3 fill-amber text-amber" />
                {Number(product.rating).toFixed(1).replace(".", ",")}
                <span className="font-normal text-muted/75">
                  ({product.reviews_count} avis)
                </span>
              </p>
            ) : null}
          </div>

          {product.has_options ? (
            <Link
              href={`/menu/${product.slug}`}
              aria-label={`Choisir les options de ${product.name}`}
              className="grid size-11 shrink-0 place-items-center rounded-full bg-orange text-white shadow-[0_8px_18px_-10px_rgba(240,90,40,0.95)] transition duration-200 hover:scale-105 hover:bg-orange-deep active:scale-95 sm:size-10"
            >
              <Plus className="size-[18px]" strokeWidth={2.5} />
            </Link>
          ) : (
            <button
              type="button"
              onClick={quickAdd}
              aria-label={`Ajouter ${product.name} au panier`}
              className="grid size-11 shrink-0 place-items-center rounded-full bg-orange text-white shadow-[0_8px_18px_-10px_rgba(240,90,40,0.95)] transition duration-200 hover:scale-105 hover:bg-orange-deep active:scale-95 sm:size-10"
            >
              <Plus className="size-[18px]" strokeWidth={2.5} />
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
