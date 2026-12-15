"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { AlertCircle, Check, Loader2, Save } from "lucide-react";
import { ImageUploadField } from "@/components/admin/image-upload-field";
import {
  saveCategoryAction,
  type FormState,
} from "@/app/admin/(protected)/actions";
import type { Category } from "@/lib/types";

const inputClass =
  "h-10 w-full rounded-xl border border-line bg-white px-3 text-xs outline-none transition focus:border-orange/50 focus:ring-4 focus:ring-orange/10";

export function CategoryForm({
  category,
  suggestedOrder,
}: {
  category?: Category;
  suggestedOrder: number;
}) {
  const [state, formAction, pending] = useActionState<FormState, FormData>(
    saveCategoryAction,
    {},
  );
  const [name, setName] = useState(category?.name ?? "");
  const [slug, setSlug] = useState(category?.slug ?? "");
  const [imageUrl, setImageUrl] = useState(category?.image_url ?? "");

  return (
    <form
      action={formAction}
      className="rounded-2xl border border-line bg-white/80 p-4 sm:p-5 lg:sticky lg:top-20"
    >
      <input type="hidden" name="id" value={category?.id ?? ""} />
      <input type="hidden" name="imageUrl" value={imageUrl} />
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-display text-base font-extrabold tracking-tight">
          {category ? "Modifier la catégorie" : "Nouvelle catégorie"}
        </h2>
        {category ? (
          <Link href="/admin/categories" className="text-[10.5px] font-bold text-orange">
            Annuler
          </Link>
        ) : null}
      </div>

      {state.error ? (
        <p className="mt-3 flex items-start gap-1.5 rounded-lg border border-red-200 bg-red-50 px-2.5 py-2 text-[11px] font-semibold text-red-700">
          <AlertCircle className="mt-0.5 size-3.5 shrink-0" /> {state.error}
        </p>
      ) : null}
      {state.success ? (
        <p className="mt-3 flex items-start gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-2 text-[11px] font-semibold text-emerald-700">
          <Check className="mt-0.5 size-3.5 shrink-0" /> {state.success}
        </p>
      ) : null}

      <div className="mt-3 space-y-3">
        <label className="block">
          <span className="mb-1 block text-[10.5px] font-bold">Nom</span>
          <input
            name="name"
            value={name}
            required
            onChange={(event) => {
              setName(event.target.value);
              if (!category) {
                setSlug(
                  event.target.value
                    .normalize("NFD")
                    .replace(/[\u0300-\u036f]/g, "")
                    .toLowerCase()
                    .replace(/[^a-z0-9]+/g, "-")
                    .replace(/^-+|-+$/g, ""),
                );
              }
            }}
            placeholder="Ex. Pizzas"
            className={inputClass}
          />
        </label>
        <div className="grid grid-cols-2 gap-2">
          <label className="block">
            <span className="mb-1 block text-[10.5px] font-bold">Lien</span>
            <input
              name="slug"
              value={slug}
              onChange={(event) => setSlug(event.target.value)}
              placeholder="pizzas"
              className={inputClass}
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-[10.5px] font-bold">Ordre</span>
            <input
              name="sortOrder"
              type="number"
              defaultValue={category?.sort_order ?? suggestedOrder}
              className={inputClass}
            />
          </label>
        </div>
        <ImageUploadField
          value={imageUrl}
          onChange={setImageUrl}
          label="Visuel de la catégorie"
          hint="Image ronde idéalement. Sans image, l'initiale sera affichée."
        />
        <label className="flex items-center justify-between gap-2 rounded-xl border border-line bg-white px-3 py-2.5">
          <span className="text-[11px] font-bold">Catégorie visible</span>
          <input
            type="checkbox"
            name="isActive"
            defaultChecked={category?.is_active ?? true}
            className="size-4 accent-orange"
          />
        </label>
        <button
          type="submit"
          disabled={pending}
          className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-xl bg-orange text-xs font-bold text-white transition hover:bg-orange-deep disabled:opacity-70"
        >
          {pending ? <Loader2 className="size-3.5 animate-spin" /> : <Save className="size-3.5" />}
          {pending ? "Enregistrement…" : category ? "Enregistrer" : "Créer la catégorie"}
        </button>
      </div>
    </form>
  );
}
