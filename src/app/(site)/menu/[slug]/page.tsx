import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronRight, Star, UtensilsCrossed } from "lucide-react";
import { ProductOptions } from "@/components/product/product-options";
import { ProductCard } from "@/components/home/product-card";
import { getProductBySlug, getProducts } from "@/lib/data/catalog";
import { formatFcfa } from "@/lib/format";
import { siteUrl } from "@/lib/env";
import { serializeJsonLd } from "@/lib/json-ld";

type Params = Promise<{ slug: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product) return { title: "Produit introuvable" };
  return {
    title: product.name,
    description: product.description ?? `Commandez ${product.name} chez Speed Repas à Ouagadougou.`,
    alternates: { canonical: `/menu/${product.slug}` },
    openGraph: {
      title: `${product.name} · Speed Repas`,
      description: product.description ?? undefined,
      images: product.image_url ? [{ url: product.image_url }] : undefined,
    },
  };
}

export default async function ProductPage({ params }: { params: Params }) {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product) notFound();

  const related = (
    await getProducts({
      categorySlug: product.category?.slug,
      limit: 5,
    })
  ).filter((item) => item.id !== product.id).slice(0, 4);

  const hasRating =
    product.rating !== null &&
    product.rating !== undefined &&
    (product.reviews_count ?? 0) > 0;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    description: product.description ?? undefined,
    image: product.image_url
      ? product.image_url.startsWith("http")
        ? product.image_url
        : `${siteUrl}${product.image_url}`
      : undefined,
    category: product.category?.name,
    offers: {
      "@type": "Offer",
      priceCurrency: "XOF",
      price: product.price_fcfa,
      availability: "https://schema.org/InStock",
      url: `${siteUrl}/menu/${product.slug}`,
    },
    ...(hasRating
      ? {
          aggregateRating: {
            "@type": "AggregateRating",
            ratingValue: product.rating,
            reviewCount: product.reviews_count,
          },
        }
      : {}),
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
      />
      <div className="mx-auto w-full max-w-7xl px-4 pb-8 pt-5 sm:px-6 sm:pt-7 lg:px-8">
        <nav
          aria-label="Fil d'Ariane"
          className="flex flex-wrap items-center gap-1 text-[11px] font-semibold text-muted"
        >
          <Link href="/" className="transition hover:text-orange">Accueil</Link>
          <ChevronRight className="size-3" />
          <Link href="/menu" className="transition hover:text-orange">Menu</Link>
          {product.category ? (
            <>
              <ChevronRight className="size-3" />
              <Link
                href={`/menu?category=${product.category.slug}`}
                className="transition hover:text-orange"
              >
                {product.category.name}
              </Link>
            </>
          ) : null}
          <ChevronRight className="size-3" />
          <span className="max-w-[12rem] truncate text-ink">{product.name}</span>
        </nav>

        <div className="mt-4 grid gap-6 lg:grid-cols-[1.08fr_0.92fr] lg:gap-10">
          <div className="lg:sticky lg:top-28 lg:self-start">
            <div className="relative aspect-[4/3] overflow-hidden rounded-[1.75rem] border border-line bg-cream-deep shadow-card sm:aspect-square sm:rounded-[2rem]">
              {product.image_url ? (
                <Image
                  src={product.image_url}
                  alt={product.name}
                  fill
                  priority
                  sizes="(max-width: 1024px) 100vw, 58vw"
                  className="object-cover"
                />
              ) : (
                <span className="grid size-full place-items-center text-5xl font-extrabold text-orange/30">
                  {product.name.slice(0, 1)}
                </span>
              )}
              <span className="absolute left-4 top-4 rounded-full bg-white/90 px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-[0.14em] text-ink backdrop-blur">
                {product.category?.name ?? "Speed Repas"}
              </span>
            </div>
          </div>

          <div className="pb-2">
            <div className="flex items-center gap-2">
              <span className="grid size-6 place-items-center rounded-full bg-orange/10 text-orange">
                <UtensilsCrossed className="size-3.5" />
              </span>
              <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-orange">
                {product.is_popular ? "Incontournable" : "À la carte"}
              </p>
            </div>
            <h1 className="text-balance mt-2.5 font-display text-[2.1rem] font-extrabold leading-[1.02] tracking-[-0.05em] sm:text-[2.7rem]">
              {product.name}
            </h1>
            {hasRating ? (
              <div className="mt-2.5 flex items-center gap-1.5 text-sm">
                <Star className="size-4 fill-amber text-amber" />
                <span className="font-bold">{Number(product.rating).toFixed(1).replace(".", ",")}</span>
                <span className="text-muted">· {product.reviews_count} avis</span>
              </div>
            ) : null}
            {product.description ? (
              <p className="text-pretty mt-3 text-sm leading-relaxed text-muted sm:text-[15px]">
                {product.description}
              </p>
            ) : null}

            <div className="mt-4 flex items-center gap-3">
              <p className="font-display text-[1.8rem] font-extrabold tracking-tight">
                {formatFcfa(product.price_fcfa)}
              </p>
              <span className="rounded-full bg-cream-deep px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-muted">
                Prix de base
              </span>
            </div>

            <ProductOptions product={product} />

            <div className="mt-5 grid gap-2 rounded-2xl border border-line/80 bg-white/50 p-3 text-[11.5px] text-muted sm:grid-cols-2">
              <p className="flex items-center gap-2">
                <span className="size-1.5 rounded-full bg-leaf" />
                Préparé après votre commande
              </p>
              <p className="flex items-center gap-2">
                <span className="size-1.5 rounded-full bg-orange" />
                Livraison à Ouagadougou
              </p>
            </div>
          </div>
        </div>

        {related.length ? (
          <section className="mt-12" aria-labelledby="related-title">
            <div className="mb-4 flex items-end justify-between">
              <div>
                <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-orange">
                  À découvrir aussi
                </p>
                <h2
                  id="related-title"
                  className="mt-1.5 font-display text-xl font-extrabold tracking-tight sm:text-2xl"
                >
                  Vous aimerez aussi
                </h2>
              </div>
              <Link
                href={`/menu${product.category ? `?category=${product.category.slug}` : ""}`}
                className="text-xs font-bold text-orange transition hover:text-orange-deep"
              >
                Voir la catégorie →
              </Link>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
              {related.map((item) => (
                <ProductCard key={item.id} product={item} />
              ))}
            </div>
          </section>
        ) : null}
      </div>
    </>
  );
}
