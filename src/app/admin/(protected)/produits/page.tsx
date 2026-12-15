import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import {
  Eye,
  EyeOff,
  Pencil,
  Plus,
  Search,
  UtensilsCrossed,
} from "lucide-react";
import { ConfirmSubmitButton } from "@/components/admin/confirm-submit-button";
import { requireAdmin } from "@/lib/auth";
import { getAdminCategories, getAdminProducts } from "@/lib/data/admin";
import { formatFcfa } from "@/lib/format";
import { deleteProductAction, toggleProductAvailabilityAction } from "@/app/admin/(protected)/actions";

export const metadata: Metadata = { title: "Produits" };

type SearchParams = Promise<{ q?: string; category?: string; saved?: string; deleted?: string; error?: string }>;

export default async function AdminProductsPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  await requireAdmin();
  const params = await searchParams;
  const [products, categories] = await Promise.all([
    getAdminProducts(),
    getAdminCategories(),
  ]);

  const query = (params.q ?? "").trim().toLocaleLowerCase("fr");
  const categoryFilter = params.category ?? "";
  const filtered = products.filter((product) => {
    if (categoryFilter && product.category_id !== categoryFilter) return false;
    if (query && !product.name.toLocaleLowerCase("fr").includes(query)) return false;
    return true;
  });

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-orange">
            Carte
          </p>
          <h1 className="mt-1.5 font-display text-[1.8rem] font-extrabold leading-none tracking-[-0.05em] sm:text-[2.2rem]">
            Produits
          </h1>
          <p className="mt-1.5 text-xs text-muted">
            {products.length} produit{products.length > 1 ? "s" : ""} ·{" "}
            {products.filter((product) => product.is_available).length} en ligne
          </p>
        </div>
        <Link
          href="/admin/produits/nouveau"
          className="inline-flex h-10 items-center gap-1.5 rounded-full bg-orange px-4 text-xs font-bold text-white shadow-[0_10px_22px_-14px_rgba(240,90,40,0.9)] transition hover:bg-orange-deep"
        >
          <Plus className="size-3.5" /> Nouveau produit
        </Link>
      </div>

      {params.saved ? (
        <p className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-700">
          Produit enregistré.
        </p>
      ) : null}
      {params.deleted ? (
        <p className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-700">
          Produit supprimé.
        </p>
      ) : null}
      {params.error ? (
        <p className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-700">
          L&apos;opération a échoué. Réessayez.
        </p>
      ) : null}

      <form className="mt-4 flex flex-col gap-2 sm:flex-row" action="/admin/produits">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted" />
          <input
            name="q"
            defaultValue={params.q ?? ""}
            placeholder="Rechercher un produit…"
            className="h-10 w-full rounded-xl border border-line bg-white pl-10 pr-3 text-xs outline-none focus:border-orange/50 focus:ring-4 focus:ring-orange/10"
          />
        </div>
        <select
          name="category"
          defaultValue={categoryFilter}
          className="h-10 cursor-pointer rounded-xl border border-line bg-white px-3 text-xs font-semibold outline-none focus:border-orange/50"
        >
          <option value="">Toutes les catégories</option>
          {categories.map((category) => (
            <option key={category.id} value={category.id}>
              {category.name}
            </option>
          ))}
        </select>
        <button
          type="submit"
          className="h-10 rounded-xl bg-ink px-4 text-xs font-bold text-cream transition hover:bg-orange"
        >
          Filtrer
        </button>
      </form>

      {filtered.length ? (
        <div className="mt-4 overflow-hidden rounded-2xl border border-line bg-white/80">
          <ul className="divide-y divide-line/70">
            {filtered.map((product) => (
              <li key={product.id} className="flex items-center gap-3 p-3 sm:p-4">
                <div className="relative size-14 shrink-0 overflow-hidden rounded-xl bg-cream-deep">
                  {product.image_url ? (
                    <Image
                      src={product.image_url}
                      alt=""
                      fill
                      sizes="56px"
                      className="object-cover"
                    />
                  ) : (
                    <span className="grid size-full place-items-center text-orange/50">
                      <UtensilsCrossed className="size-5" />
                    </span>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <p className="truncate text-sm font-bold">{product.name}</p>
                    {product.is_popular ? (
                      <span className="rounded-full bg-amber/20 px-1.5 py-0.5 text-[8.5px] font-extrabold uppercase tracking-wide text-[#8a5c05]">
                        Populaire
                      </span>
                    ) : null}
                    {!product.is_available ? (
                      <span className="rounded-full bg-red-50 px-1.5 py-0.5 text-[8.5px] font-extrabold uppercase tracking-wide text-red-600">
                        Masqué
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-0.5 text-[10.5px] text-muted">
                    {product.category?.name ?? "Sans catégorie"} ·{" "}
                    {formatFcfa(product.price_fcfa)}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <form action={toggleProductAvailabilityAction}>
                    <input type="hidden" name="id" value={product.id} />
                    <input
                      type="hidden"
                      name="isAvailable"
                      value={product.is_available ? "false" : "true"}
                    />
                    <button
                      type="submit"
                      aria-label={
                        product.is_available
                          ? `Masquer ${product.name}`
                          : `Publier ${product.name}`
                      }
                      title={product.is_available ? "Masquer" : "Publier"}
                      className="grid size-8 place-items-center rounded-lg text-muted transition hover:bg-cream-deep hover:text-ink"
                    >
                      {product.is_available ? (
                        <Eye className="size-3.5" />
                      ) : (
                        <EyeOff className="size-3.5" />
                      )}
                    </button>
                  </form>
                  <Link
                    href={`/admin/produits/${product.id}`}
                    aria-label={`Modifier ${product.name}`}
                    className="grid size-8 place-items-center rounded-lg text-muted transition hover:bg-cream-deep hover:text-ink"
                  >
                    <Pencil className="size-3.5" />
                  </Link>
                  <form action={deleteProductAction}>
                    <input type="hidden" name="id" value={product.id} />
                    <ConfirmSubmitButton
                      iconOnly
                      message={`Supprimer définitivement « ${product.name} » ?`}
                    />
                  </form>
                </div>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <div className="mt-6 flex flex-col items-center justify-center rounded-2xl border border-dashed border-line bg-white/60 px-6 py-14 text-center">
          <UtensilsCrossed className="size-7 text-orange" />
          <h2 className="mt-3 font-display text-lg font-extrabold">Aucun produit trouvé</h2>
          <p className="mt-1 max-w-sm text-xs text-muted">
            {products.length
              ? "Ajustez votre recherche ou votre filtre."
              : "Créez votre premier produit pour l'afficher sur le site."}
          </p>
          <Link
            href="/admin/produits/nouveau"
            className="mt-4 inline-flex h-10 items-center gap-1.5 rounded-full bg-ink px-4 text-xs font-bold text-cream transition hover:bg-orange"
          >
            <Plus className="size-3.5" /> Nouveau produit
          </Link>
        </div>
      )}
    </div>
  );
}
