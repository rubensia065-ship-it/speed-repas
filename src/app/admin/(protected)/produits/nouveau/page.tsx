import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, FolderPlus } from "lucide-react";
import { ProductForm } from "@/components/admin/product-form";
import { requireAdmin } from "@/lib/auth";
import { getAdminCategories } from "@/lib/data/admin";

export const metadata: Metadata = { title: "Nouveau produit" };

export default async function NewProductPage() {
  await requireAdmin();
  const categories = await getAdminCategories();

  return (
    <div>
      <Link
        href="/admin/produits"
        className="inline-flex items-center gap-1.5 text-xs font-bold text-muted transition hover:text-orange"
      >
        <ArrowLeft className="size-3.5" /> Produits
      </Link>
      <h1 className="mt-3 font-display text-[1.8rem] font-extrabold leading-none tracking-[-0.05em] sm:text-[2.2rem]">
        Nouveau produit
      </h1>
      <p className="mt-1.5 text-xs text-muted">
        Ajoutez un plat, son prix et ses options. Il apparaîtra immédiatement dans la carte.
      </p>

      {categories.length ? (
        <ProductForm categories={categories} />
      ) : (
        <div className="mt-6 rounded-2xl border border-dashed border-line bg-white/60 px-6 py-14 text-center">
          <FolderPlus className="mx-auto size-7 text-orange" />
          <h2 className="mt-3 font-display text-lg font-extrabold">
            Créez d&apos;abord une catégorie
          </h2>
          <p className="mx-auto mt-1 max-w-sm text-xs text-muted">
            Chaque produit doit être rattaché à une catégorie (Pizzas, Burgers, Boissons…).
          </p>
          <Link
            href="/admin/categories"
            className="mt-4 inline-flex h-10 items-center rounded-full bg-ink px-4 text-xs font-bold text-cream transition hover:bg-orange"
          >
            Gérer les catégories
          </Link>
        </div>
      )}
    </div>
  );
}
