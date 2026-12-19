"use client";

import { usePathname } from "next/navigation";
import { ArrowUpRight } from "lucide-react";
import { useCart } from "@/components/cart/cart-provider";
import { formatFcfa } from "@/lib/format";

export function FloatingCartBar() {
  const { count, subtotal, openCart, mounted } = useCart();
  const pathname = usePathname();

  if (!mounted || count === 0) return null;
  if (pathname.startsWith("/commande") || pathname === "/panier") return null;

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[calc(5.1rem+env(safe-area-inset-bottom))] z-[75] px-4 md:hidden">
      <button
        type="button"
        onClick={openCart}
        className="pointer-events-auto flex h-13 w-full items-center justify-between gap-3 rounded-2xl bg-ink px-4 text-cream shadow-lift transition active:scale-[0.99]"
      >
        <span className="flex items-center gap-2 text-sm font-semibold">
          <span className="grid size-7 place-items-center rounded-full bg-orange text-xs font-bold text-white">
            {count}
          </span>
          Voir le panier
        </span>
        <span className="flex items-center gap-1.5 text-sm font-bold">
          {formatFcfa(subtotal)}
          <ArrowUpRight className="size-4 text-amber" />
        </span>
      </button>
    </div>
  );
}
