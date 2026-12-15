import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Trash2 } from "lucide-react";
import { ConfirmSubmitButton } from "@/components/admin/confirm-submit-button";
import { ProductForm } from "@/components/admin/product-form";
import { requireAdmin } from "@/lib/auth";
import { getAdminCategories, getAdminProductById } from "@/lib/data/admin";
import { deleteProductAction } from "@/app/admin/(protected)/actions";

export const metadata: Metadata = { title: "Modifier un produit" };

type Params = Promise<{ id: string }>;

export default async function EditProductPage({ params }: { params: Params }) {
  await requireAdmin();
  const { id } = await params;
  const [product, categories] = await Promise.all([
    getAdminProductById(id),
    getAdminCategories(),
  ]);
  if (!product) notFound();

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          href="/admin/produits"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-muted transition hover:text-orange"
        >
          <ArrowLeft className="size-3.5" /> Produits
        </Link>
        <form action={deleteProductAction}>
          <input type="hidden" name="id" value={product.id} />
          <ConfirmSubmitButton
            label="Supprimer ce produit"
            message={`Supprimer définitivement « ${product.name} » ? Cette action est irréversible.`}
          />
        </form>
      </div>
      <h1 className="mt-3 flex items-center gap-2 font-display text-[1.8rem] font-extrabold leading-none tracking-[-0.05em] sm:text-[2.2rem]">
        {product.name}
      </h1>
      <p className="mt-1.5 flex items-center gap-1.5 text-xs text-muted">
        <Trash2 className="hidden" />
        Modifiez les informations, le prix, le visuel et les options du produit.
      </p>
      <ProductForm product={product} categories={categories} />
    </div>
  );
}
