import { CartProvider } from "@/components/cart/cart-provider";
import { CartSheet } from "@/components/cart/cart-sheet";
import { SiteHeader } from "@/components/header/site-header";
import { SiteFooter } from "@/components/layout/site-footer";
import { BottomNav } from "@/components/nav/bottom-nav";
import { FloatingCartBar } from "@/components/nav/floating-cart-bar";
import { getStoreSettings } from "@/lib/data/catalog";

export default async function SiteLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const settings = await getStoreSettings();
  const city = settings.restaurant_address.split(",")[0] || "Ouagadougou";

  return (
    <CartProvider
      defaultDeliveryFee={settings.delivery_fee_fcfa}
      freeDeliveryThreshold={settings.free_delivery_threshold_fcfa}
    >
      <SiteHeader city={city} />
      <main className="flex-1">{children}</main>
      <SiteFooter settings={settings} />
      <BottomNav />
      <FloatingCartBar />
      <CartSheet />
    </CartProvider>
  );
}
