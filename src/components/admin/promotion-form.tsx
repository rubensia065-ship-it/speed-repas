"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { AlertCircle, Check, Loader2, Save } from "lucide-react";
import { ImageUploadField } from "@/components/admin/image-upload-field";
import {
  savePromotionAction,
  type FormState,
} from "@/app/admin/(protected)/actions";
import type { Promotion } from "@/lib/types";

const inputClass =
  "h-10 w-full rounded-xl border border-line bg-white px-3 text-xs outline-none transition focus:border-orange/50 focus:ring-4 focus:ring-orange/10";

export function PromotionForm({
  promotion,
  suggestedOrder,
}: {
  promotion?: Promotion;
  suggestedOrder: number;
}) {
  const [state, formAction, pending] = useActionState<FormState, FormData>(
    savePromotionAction,
    {},
  );
  const [imageUrl, setImageUrl] = useState(promotion?.image_url ?? "");

  return (
    <form
      action={formAction}
      className="rounded-2xl border border-line bg-white/80 p-4 sm:p-5 lg:sticky lg:top-20"
    >
      <input type="hidden" name="id" value={promotion?.id ?? ""} />
      <input type="hidden" name="imageUrl" value={imageUrl} />
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-display text-base font-extrabold tracking-tight">
          {promotion ? "Modifier la bannière" : "Nouvelle bannière"}
        </h2>
        {promotion ? (
          <Link href="/admin/promotions" className="text-[10.5px] font-bold text-orange">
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
          <span className="mb-1 block text-[10.5px] font-bold">Titre</span>
          <input
            name="title"
            defaultValue={promotion?.title ?? ""}
            required
            placeholder="Le goût qui arrive avant la faim"
            className={inputClass}
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-[10.5px] font-bold">Sous-titre</span>
          <textarea
            name="subtitle"
            defaultValue={promotion?.subtitle ?? ""}
            rows={2}
            className="w-full resize-none rounded-xl border border-line bg-white px-3 py-2 text-xs outline-none focus:border-orange/50 focus:ring-4 focus:ring-orange/10"
          />
        </label>
        <div className="grid grid-cols-2 gap-2">
          <label className="block">
            <span className="mb-1 block text-[10.5px] font-bold">Badge</span>
            <input
              name="badge"
              defaultValue={promotion?.badge ?? ""}
              placeholder="Offre du moment"
              className={inputClass}
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-[10.5px] font-bold">Ordre</span>
            <input
              name="sortOrder"
              type="number"
              defaultValue={promotion?.sort_order ?? suggestedOrder}
              className={inputClass}
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-[10.5px] font-bold">Emplacement</span>
            <select
              name="placement"
              defaultValue={promotion?.placement ?? "hero"}
              className={`${inputClass} cursor-pointer`}
            >
              <option value="hero">Carrousel d&apos;accueil</option>
              <option value="offer">Bannière d&apos;offre</option>
            </select>
          </label>
          <label className="block">
            <span className="mb-1 block text-[10.5px] font-bold">Ambiance</span>
            <select
              name="theme"
              defaultValue={promotion?.theme ?? "dark"}
              className={`${inputClass} cursor-pointer`}
            >
              <option value="dark">Sombre</option>
              <option value="leaf">Vert</option>
              <option value="cream">Crème</option>
            </select>
          </label>
          <label className="block">
            <span className="mb-1 block text-[10.5px] font-bold">Libellé du bouton</span>
            <input
              name="ctaLabel"
              defaultValue={promotion?.cta_label ?? "Commander"}
              className={inputClass}
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-[10.5px] font-bold">Lien du bouton</span>
            <input
              name="ctaHref"
              defaultValue={promotion?.cta_href ?? "/menu"}
              className={inputClass}
            />
          </label>
        </div>
        <ImageUploadField
          value={imageUrl}
          onChange={setImageUrl}
          label="Visuel de la bannière"
          hint="Format paysage, 1400 × 900 px minimum conseillé."
        />
        <label className="flex items-center justify-between gap-2 rounded-xl border border-line bg-white px-3 py-2.5">
          <span className="text-[11px] font-bold">Bannière publiée</span>
          <input
            type="checkbox"
            name="isActive"
            defaultChecked={promotion?.is_active ?? true}
            className="size-4 accent-orange"
          />
        </label>
        <button
          type="submit"
          disabled={pending}
          className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-xl bg-orange text-xs font-bold text-white transition hover:bg-orange-deep disabled:opacity-70"
        >
          {pending ? <Loader2 className="size-3.5 animate-spin" /> : <Save className="size-3.5" />}
          {pending ? "Enregistrement…" : promotion ? "Enregistrer" : "Créer la bannière"}
        </button>
      </div>
    </form>
  );
}
