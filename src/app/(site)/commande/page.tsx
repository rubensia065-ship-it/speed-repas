import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { CheckoutForm } from "@/components/checkout/checkout-form";
import { getDeliveryZones, getStoreSettings } from "@/lib/data/catalog";

export const metadata: Metadata = {
  title: "Finaliser la commande",
  robots: { index: false, follow: false },
};

export default async function CheckoutPage() {
  const [zones, settings] = await Promise.all([getDeliveryZones(), getStoreSettings()]);

  return (
    <div className="mx-auto w-full max-w-6xl px-4 pb-10 pt-5 sm:px-6 sm:pt-7 lg:px-8">
      <nav
        aria-label="Fil d'Ariane"
        className="flex items-center gap-1 text-[11px] font-semibold text-muted"
      >
        <Link href="/" className="transition hover:text-orange">Accueil</Link>
        <ChevronRight className="size-3" />
        <Link href="/menu" className="transition hover:text-orange">Menu</Link>
        <ChevronRight className="size-3" />
        <span className="text-ink">Commande</span>
      </nav>
      <div className="mt-3">
        <h1 className="font-display text-[2rem] font-extrabold leading-none tracking-[-0.05em] sm:text-[2.6rem]">
          Finaliser la commande
        </h1>
        <p className="mt-2 max-w-xl text-[13px] leading-relaxed text-muted sm:text-sm">
          Vérifiez vos informations et confirmons ensemble votre repas.
        </p>
      </div>
      <CheckoutForm
        zones={zones}
        defaultDeliveryFee={settings.delivery_fee_fcfa}
        freeDeliveryThreshold={settings.free_delivery_threshold_fcfa}
        restaurantAddress={settings.restaurant_address}
      />
    </div>
  );
}
