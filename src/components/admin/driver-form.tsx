"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { AlertCircle, Check, Loader2, Save } from "lucide-react";
import {
  saveDriverAction,
  type FormState,
} from "@/app/admin/(protected)/actions";
import type { Driver } from "@/lib/types";

const inputClass =
  "h-10 w-full rounded-xl border border-line bg-white px-3 text-xs outline-none transition focus:border-orange/50 focus:ring-4 focus:ring-orange/10";

const IDENTITY_TYPES = [
  "CNIB",
  "Passeport",
  "Permis de conduire",
  "Carte consulaire",
  "Autre",
];

export function DriverForm({ driver }: { driver?: Driver }) {
  const [state, formAction, pending] = useActionState<FormState, FormData>(
    saveDriverAction,
    {},
  );
  const [identityType, setIdentityType] = useState(driver?.identity_type ?? "CNIB");

  return (
    <form
      action={formAction}
      className="rounded-2xl border border-line bg-white/80 p-4 sm:p-5 lg:sticky lg:top-20"
    >
      <input type="hidden" name="id" value={driver?.id ?? ""} />
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-display text-base font-extrabold tracking-tight">
          {driver ? "Modifier le livreur" : "Nouveau livreur"}
        </h2>
        {driver ? (
          <Link href="/admin/livreurs" className="text-[10.5px] font-bold text-orange">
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
        <div className="grid grid-cols-2 gap-2">
          <label className="block">
            <span className="mb-1 block text-[10.5px] font-bold">Prénom *</span>
            <input
              name="firstName"
              required
              defaultValue={driver?.first_name ?? ""}
              placeholder="Ex. Moussa"
              autoComplete="off"
              className={inputClass}
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-[10.5px] font-bold">Nom *</span>
            <input
              name="lastName"
              required
              defaultValue={driver?.last_name ?? ""}
              placeholder="Ex. Ouédraogo"
              autoComplete="off"
              className={inputClass}
            />
          </label>
        </div>

        <label className="block">
          <span className="mb-1 block text-[10.5px] font-bold">
            Numéro WhatsApp (avec indicatif pays) *
          </span>
          <input
            name="whatsappNumber"
            required
            type="tel"
            defaultValue={driver?.whatsapp_number ?? "+226 "}
            placeholder="+226 70 11 22 33"
            autoComplete="off"
            className={inputClass}
          />
          <span className="mt-1 block text-[10px] leading-relaxed text-muted">
            Format international obligatoire, par exemple +226 pour le Burkina Faso. C&apos;est
            sur ce numéro que la commande sera envoyée.
          </span>
        </label>

        <fieldset className="rounded-xl border border-line bg-cream/40 p-3">
          <legend className="px-1 text-[10px] font-extrabold uppercase tracking-wider text-muted">
            Pièce d&apos;identité
          </legend>
          <div className="grid gap-2 sm:grid-cols-[1fr_1.2fr]">
            <label className="block">
              <span className="mb-1 block text-[10.5px] font-bold">Type de pièce *</span>
              <select
                name="identityType"
                value={identityType}
                onChange={(event) => setIdentityType(event.target.value)}
                className={`${inputClass} cursor-pointer`}
              >
                {IDENTITY_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="mb-1 block text-[10.5px] font-bold">Numéro de pièce *</span>
              <input
                name="identityNumber"
                required
                defaultValue={driver?.identity_number ?? ""}
                placeholder="Ex. B1234567"
                autoComplete="off"
                className={inputClass}
              />
            </label>
          </div>
          <label className="mt-2 block">
            <span className="mb-1 block text-[10.5px] font-bold">
              Informations complémentaires{" "}
              <span className="font-medium text-muted">(facultatif)</span>
            </span>
            <textarea
              name="identityNotes"
              rows={2}
              maxLength={300}
              defaultValue={driver?.identity_notes ?? ""}
              placeholder="Date de délivrance, autorité émettrice, remarque…"
              className="w-full resize-none rounded-xl border border-line bg-white px-3 py-2 text-xs outline-none transition focus:border-orange/50 focus:ring-4 focus:ring-orange/10"
            />
          </label>
          <p className="mt-2 text-[10px] leading-relaxed text-muted">
            Données confidentielles, visibles uniquement par les administrateurs et jamais
            transmises aux clients.
          </p>
        </fieldset>

        <label className="flex items-center justify-between gap-2 rounded-xl border border-line bg-white px-3 py-2.5">
          <span>
            <span className="block text-[11px] font-bold">Livreur actif</span>
            <span className="block text-[10px] text-muted">
              Un livreur désactivé ne peut plus recevoir de commandes.
            </span>
          </span>
          <input
            type="checkbox"
            name="isActive"
            defaultChecked={driver?.is_active ?? true}
            className="size-4 accent-orange"
          />
        </label>

        <button
          type="submit"
          disabled={pending}
          className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-xl bg-orange text-xs font-bold text-white transition hover:bg-orange-deep disabled:opacity-70"
        >
          {pending ? <Loader2 className="size-3.5 animate-spin" /> : <Save className="size-3.5" />}
          {pending ? "Enregistrement…" : driver ? "Enregistrer les modifications" : "Ajouter le livreur"}
        </button>
      </div>
    </form>
  );
}
