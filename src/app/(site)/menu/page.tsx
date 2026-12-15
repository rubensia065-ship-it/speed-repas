import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight, SearchX, UtensilsCrossed } from "lucide-react";
import { CategoryRail } from "@/components/home/category-rail";
import { ProductCard } from "@/components/home/product-card";
import { MenuToolbar } from "@/components/menu/menu-toolbar";
import { getCategories, getProducts } from "@/lib/data/catalog";

export const metadata: Metadata = {
  title: "Notre carte",
  description:
    "Découvrez la carte Speed Repas : pizzas, burgers, sandwichs, poulet, accompagnements, boissons et desserts. Filtrez, recherchez et commandez en ligne.",
  alternates: { canonical: "/menu" },
};

type SearchParams = Promise<{
  category?: string | string[];
  q?: string | string[];
  sort?: string | string[];
}>;

function single(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export default async function MenuPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const categories = await getCategories();
  const requestedCategory = single(params.category);
  const selectedCategory = categories.find((item) => item.slug === requestedCategory);
  const query = (single(params.q) ?? "").slice(0, 80);
  const sortParam = single(params.sort) ?? "recommended";
  const sort = ["price_asc", "price_desc", "rating"].includes(sortParam)
    ? (sortParam as "price_asc" | "price_desc" | "rating")
    : "recommended";

  const products = await getProducts({
    categorySlug: selectedCategory?.slug,
    search: query,
    sort,
  });

  const hasFilters = Boolean(selectedCategory || query || sort !== "recommended");

  return (
    <div className="mx-auto w-full max-w-7xl px-4 pb-8 pt-5 sm:px-6 sm:pt-7 lg:px-8">
      <nav aria-label="Fil d'Ariane" className="flex items-center gap-1 text-[11px] font-semibold text-muted">
        <Link href="/" className="transition hover:text-orange">Accueil</Link>
        <ChevronRight className="size-3" />
        <span className="text-ink">Menu</span>
      </nav>

      <div className="mt-3 flex items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="grid size-6 place-items-center rounded-full bg-orange/10 text-orange">
              <UtensilsCrossed className="size-3.5" />
            </span>
            <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-orange">
              Préparé à la commande
            </p>
          </div>
          <h1 className="mt-2 font-display text-[2rem] font-extrabold leading-none tracking-[-0.05em] sm:text-[2.6rem]">
            Notre carte
          </h1>
          <p className="mt-2 max-w-xl text-[13px] leading-relaxed text-muted sm:text-sm">
            Tous les plats disponibles, classés par envie. Filtrez, cherchez et composez
            votre commande.
          </p>
        </div>
        <p className="mb-1 hidden shrink-0 rounded-full border border-line bg-white/70 px-3.5 py-2 text-xs font-bold text-muted sm:block">
          {products.length} plat{products.length > 1 ? "s" : ""}
        </p>
      </div>

      <CategoryRail categories={categories} selected={selectedCategory?.slug} />
      <MenuToolbar initialQuery={query} sort={sort} />

      <div className="mt-4 flex items-center justify-between gap-3 text-xs text-muted">
        <p>
          {query ? (
            <>
              Résultats pour <span className="font-bold text-ink">« {query} »</span>
              {selectedCategory ? ` dans ${selectedCategory.name}` : ""}
            </>
          ) : selectedCategory ? (
            <>
              Catégorie <span className="font-bold text-ink">{selectedCategory.name}</span>
            </>
          ) : (
            <>Toute la carte, du plus gourmand au plus léger.</>
          )}
        </p>
        {hasFilters ? (
          <Link
            href="/menu"
            className="shrink-0 rounded-full border border-line bg-white/70 px-3 py-1.5 font-bold text-ink transition hover:border-orange/30 hover:text-orange"
          >
            Réinitialiser
          </Link>
        ) : null}
      </div>

      {products.length ? (
        <div className="mt-4 grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4">
          {products.map((product, index) => (
            <ProductCard key={product.id} product={product} priority={index < 4} />
          ))}
        </div>
      ) : (
        <div className="mt-5 flex flex-col items-center justify-center rounded-[1.75rem] border border-dashed border-line bg-white/50 px-6 py-16 text-center">
          <span className="grid size-14 place-items-center rounded-full bg-cream-deep text-orange">
            <SearchX className="size-6" />
          </span>
          <p className="mt-4 font-display text-lg font-bold">Aucun plat trouvé</p>
          <p className="mt-1 max-w-sm text-sm leading-relaxed text-muted">
            Essayez un autre mot-clé ou explorez une autre catégorie.
          </p>
          <Link
            href="/menu"
            className="mt-5 rounded-full bg-ink px-5 py-3 text-sm font-bold text-cream transition hover:bg-orange"
          >
            Voir toute la carte
          </Link>
        </div>
      )}
    </div>
  );
}
