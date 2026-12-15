import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { OrdersHistory } from "@/components/orders/orders-history";

export const metadata: Metadata = {
  title: "Mes commandes",
  description: "Retrouvez vos commandes Speed Repas et suivez leur statut.",
  robots: { index: false, follow: false },
};

export default function OrdersPage() {
  return (
    <div className="mx-auto w-full max-w-3xl px-4 pb-10 pt-5 sm:px-6 sm:pt-7">
      <nav
        aria-label="Fil d'Ariane"
        className="flex items-center gap-1 text-[11px] font-semibold text-muted"
      >
        <Link href="/" className="transition hover:text-orange">Accueil</Link>
        <ChevronRight className="size-3" />
        <span className="text-ink">Commandes</span>
      </nav>
      <h1 className="mt-3 font-display text-[2rem] font-extrabold leading-none tracking-[-0.05em] sm:text-[2.6rem]">
        Mes commandes
      </h1>
      <p className="mt-2 max-w-lg text-[13px] leading-relaxed text-muted sm:text-sm">
        Suivez l&apos;avancement de vos commandes passées depuis cet appareil.
      </p>
      <OrdersHistory />
    </div>
  );
}
