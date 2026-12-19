import Link from "next/link";
import { ArrowRight, UtensilsCrossed } from "lucide-react";
import { CategoryRail } from "@/components/home/category-rail";
import { HeroCarousel } from "@/components/home/hero-carousel";
import { OfferBanner } from "@/components/home/offer-banner";
import { ProductCard } from "@/components/home/product-card";
import { TrustStrip } from "@/components/home/trust-strip";
import {
  getCategories,
  getProducts,
  getPromotions,
  getStoreSettings,
} from "@/lib/data/catalog";
import { siteUrl } from "@/lib/env";
import { serializeJsonLd } from "@/lib/json-ld";

export default async function HomePage() {
  const [categories, heroPromotions, offerPromotions, popularProducts, settings] =
    await Promise.all([
      getCategories(),
      getPromotions("hero"),
      getPromotions("offer"),
      getProducts({ popularOnly: true, limit: 8 }),
      getStoreSettings(),
    ]);

  const fallbackProducts = popularProducts.length
    ? popularProducts
    : await getProducts({ limit: 8 });
  const products = popularProducts.length ? popularProducts : fallbackProducts;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Restaurant",
    name: "Speed Repas",
    url: siteUrl,
    image: `${siteUrl}/images/food/hero-pizza.jpg`,
    servesCuisine: ["Pizza", "Burgers", "Poulet", "Restauration rapide"],
    address: {
      "@type": "PostalAddress",
      addressLocality: settings.restaurant_address || "Ouagadougou",
      addressCountry: "BF",
    },
    areaServed: "Ouagadougou",
    hasMenu: `${siteUrl}/menu`,
    ...(settings.restaurant_phone ? { telephone: settings.restaurant_phone } : {}),
    ...(settings.instagram_url ? { sameAs: [settings.instagram_url] } : {}),
    potentialAction: {
      "@type": "OrderAction",
      target: `${siteUrl}/menu`,
    },
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
      />
      <div className="mx-auto w-full max-w-7xl px-4 pb-4 pt-3 sm:px-6 sm:pt-5 lg:px-8">
        <HeroCarousel promotions={heroPromotions} />

        <CategoryRail categories={categories} />

        <section aria-labelledby="popular-title" className="mt-9 sm:mt-12">
          <div className="mb-4 flex items-end justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <span className="grid size-6 place-items-center rounded-full bg-orange/10 text-orange">
                  <UtensilsCrossed className="size-3.5" />
                </span>
                <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-orange">
                  Sélection de la maison
                </p>
              </div>
              <h2
                id="popular-title"
                className="mt-2 font-display text-[1.55rem] font-extrabold tracking-[-0.045em] sm:text-[1.9rem]"
              >
                Les incontournables
              </h2>
              <p className="mt-1 text-xs text-muted sm:text-sm">
                Les plats que nos clients aiment retrouver.
              </p>
            </div>
            <Link
              href="/menu"
              className="group mb-1 hidden items-center gap-1.5 rounded-full border border-line bg-white/70 px-4 py-2.5 text-xs font-bold transition hover:border-orange/30 hover:text-orange sm:inline-flex"
            >
              Tout le menu
              <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
            </Link>
          </div>

          {products.length ? (
            <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
              {products.map((product, index) => (
                <ProductCard key={product.id} product={product} priority={index < 2} />
              ))}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center rounded-[1.75rem] border border-dashed border-line bg-white/50 px-6 py-14 text-center">
              <span className="grid size-14 place-items-center rounded-full bg-cream-deep text-orange">
                <UtensilsCrossed className="size-6" />
              </span>
              <p className="mt-4 font-display text-lg font-bold">La carte arrive bientôt</p>
              <p className="mt-1 max-w-sm text-sm leading-relaxed text-muted">
                Les produits sont en cours de publication. Revenez très vite pour découvrir
                les plats Speed Repas.
              </p>
              <Link
                href="/menu"
                className="mt-5 rounded-full bg-ink px-5 py-3 text-sm font-bold text-cream transition hover:bg-orange"
              >
                Voir le menu
              </Link>
            </div>
          )}

          <Link
            href="/menu"
            className="mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-2xl border border-line bg-white/60 text-sm font-bold text-ink transition hover:border-orange/30 hover:text-orange sm:hidden"
          >
            Voir tout le menu <ArrowRight className="size-4" />
          </Link>
        </section>

        <OfferBanner promotion={offerPromotions[0] ?? null} />

        <TrustStrip />
      </div>
    </>
  );
}
