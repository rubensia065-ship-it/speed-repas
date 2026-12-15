import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { FolderTree, Pencil } from "lucide-react";
import { CategoryForm } from "@/components/admin/category-form";
import { ConfirmSubmitButton } from "@/components/admin/confirm-submit-button";
import { requireAdmin } from "@/lib/auth";
import { getAdminCategories } from "@/lib/data/admin";
import { deleteCategoryAction } from "@/app/admin/(protected)/actions";

export const metadata: Metadata = { title: "Catégories" };

type SearchParams = Promise<{
  edit?: string;
  saved?: string;
  deleted?: string;
  error?: string;
}>;

export default async function AdminCategoriesPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  await requireAdmin();
  const params = await searchParams;
  const categories = await getAdminCategories();
  const editing = categories.find((category) => category.id === params.edit);
  const nextOrder = categories.length
    ? Math.max(...categories.map((category) => category.sort_order)) + 1
    : 1;

  return (
    <div>
      <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-orange">
        Organisation
      </p>
      <h1 className="mt-1.5 font-display text-[1.8rem] font-extrabold leading-none tracking-[-0.05em] sm:text-[2.2rem]">
        Catégories
      </h1>
      <p className="mt-1.5 text-xs text-muted">
        Structurez la carte et l&apos;explorateur de catégories de la page d&apos;accueil.
      </p>

      {params.saved ? (
        <p className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-700">
          Catégorie enregistrée.
        </p>
      ) : null}
      {params.deleted ? (
        <p className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-700">
          Catégorie supprimée.
        </p>
      ) : null}
      {params.error ? (
        <p className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-700">
          Impossible de supprimer une catégorie qui contient encore des produits.
        </p>
      ) : null}

      <div className="mt-5 grid items-start gap-4 lg:grid-cols-[1.15fr_0.85fr]">
        <div className="overflow-hidden rounded-2xl border border-line bg-white/80">
          {categories.length ? (
            <ul className="divide-y divide-line/70">
              {categories.map((category) => (
                <li key={category.id} className="flex items-center gap-3 p-3">
                  <div className="relative size-11 shrink-0 overflow-hidden rounded-full bg-cream-deep">
                    {category.image_url ? (
                      <Image
                        src={category.image_url}
                        alt=""
                        fill
                        sizes="44px"
                        className="object-cover"
                      />
                    ) : (
                      <span className="grid size-full place-items-center font-display text-sm font-bold text-orange">
                        {category.name.slice(0, 1)}
                      </span>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-1.5 text-sm font-bold">
                      {category.name}
                      {!category.is_active ? (
                        <span className="rounded-full bg-red-50 px-1.5 py-0.5 text-[8.5px] font-extrabold uppercase text-red-600">
                          Masquée
                        </span>
                      ) : null}
                    </p>
                    <p className="text-[10.5px] text-muted">
                      {category.product_count} produit{category.product_count > 1 ? "s" : ""} ·
                      ordre {category.sort_order}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <Link
                      href={`/admin/categories?edit=${category.id}`}
                      aria-label={`Modifier ${category.name}`}
                      className="grid size-8 place-items-center rounded-lg text-muted transition hover:bg-cream-deep hover:text-ink"
                    >
                      <Pencil className="size-3.5" />
                    </Link>
                    <form action={deleteCategoryAction}>
                      <input type="hidden" name="id" value={category.id} />
                      <ConfirmSubmitButton
                        iconOnly
                        message={`Supprimer la catégorie « ${category.name} » ?`}
                      />
                    </form>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <div className="px-5 py-12 text-center">
              <FolderTree className="mx-auto size-7 text-orange" />
              <p className="mt-2 text-sm font-bold">Aucune catégorie</p>
              <p className="mt-1 text-[11px] text-muted">
                Commencez par créer vos catégories de plats.
              </p>
            </div>
          )}
        </div>

        <CategoryForm
          key={editing?.id ?? "new"}
          category={editing}
          suggestedOrder={nextOrder}
        />
      </div>
    </div>
  );
}
