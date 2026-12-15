"use client";

import { useActionState, useState } from "react";
import { AlertCircle, Check, Loader2, Plus, Save, Trash2 } from "lucide-react";
import {
  saveSettingsAction,
  type FormState,
} from "@/app/admin/(protected)/actions";
import type { DeliveryZone, StoreSettings } from "@/lib/types";

const inputClass =
  "h-10 w-full rounded-xl border border-line bg-white px-3 text-xs outline-none transition focus:border-orange/50 focus:ring-4 focus:ring-orange/10";

type ZoneDraft = {
  key: string;
  name: string;
  feeFcfa: number;
  isActive: boolean;
};

function makeKey() {
  return Math.random().toString(36).slice(2, 10);
}

export function SettingsForm({
  settings,
  zones: initialZones,
}: {
  settings: StoreSettings;
  zones: DeliveryZone[];
}) {
  const [state, formAction, pending] = useActionState<FormState, FormData>(
    saveSettingsAction,
    {},
  );
  const [zones, setZones] = useState<ZoneDraft[]>(
    initialZones.map((zone, index) => ({
      key: zone.id || `zone-${index}`,
      name: zone.name,
      feeFcfa: zone.fee_fcfa,
      isActive: zone.is_active,
    })),
  );

  const serializedZones = JSON.stringify(
    zones
      .filter((zone) => zone.name.trim())
      .map((zone) => ({
        name: zone.name.trim(),
        feeFcfa: zone.feeFcfa,
        isActive: zone.isActive,
      })),
  );

  return (
    <form action={formAction} className="mt-5 grid items-start gap-4 lg:grid-cols-[1.05fr_0.95fr]">
      <input type="hidden" name="zones" value={serializedZones} />

      {state.error ? (
        <p className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-700 lg:col-span-2">
          <AlertCircle className="mt-0.5 size-4 shrink-0" /> {state.error}
        </p>
      ) : null}
      {state.success ? (
        <p className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-700 lg:col-span-2">
          <Check className="mt-0.5 size-4 shrink-0" /> {state.success}
        </p>
      ) : null}

      <div className="space-y-4">
        <section className="rounded-2xl border border-line bg-white/80 p-4 sm:p-5">
          <h2 className="font-display text-base font-extrabold tracking-tight">Restaurant</h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1.5 block text-xs font-bold">Téléphone</span>
              <input
                name="restaurantPhone"
                type="tel"
                defaultValue={settings.restaurant_phone}
                placeholder="+226 70 00 00 00"
                className={inputClass}
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-xs font-bold">Horaires</span>
              <input
                name="restaurantHours"
                defaultValue={settings.restaurant_hours}
                placeholder="Tous les jours, 10h – 23h"
                className={inputClass}
              />
            </label>
            <label className="block sm:col-span-2">
              <span className="mb-1.5 block text-xs font-bold">Adresse</span>
              <input
                name="restaurantAddress"
                defaultValue={settings.restaurant_address}
                placeholder="Ouagadougou, Burkina Faso"
                className={inputClass}
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-xs font-bold">Instagram (URL)</span>
              <input
                name="instagramUrl"
                type="url"
                defaultValue={settings.instagram_url}
                placeholder="https://instagram.com/…"
                className={inputClass}
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-xs font-bold">WhatsApp (URL)</span>
              <input
                name="whatsappUrl"
                type="url"
                defaultValue={settings.whatsapp_url}
                placeholder="https://wa.me/226…"
                className={inputClass}
              />
            </label>
          </div>
        </section>

        <section className="rounded-2xl border border-line bg-white/80 p-4 sm:p-5">
          <h2 className="font-display text-base font-extrabold tracking-tight">Livraison</h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1.5 block text-xs font-bold">Frais par défaut (FCFA)</span>
              <input
                name="deliveryFeeFcfa"
                type="number"
                min={0}
                step={50}
                defaultValue={settings.delivery_fee_fcfa}
                className={inputClass}
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-xs font-bold">Livraison offerte dès (FCFA)</span>
              <input
                name="freeDeliveryThresholdFcfa"
                type="number"
                min={0}
                step={500}
                defaultValue={settings.free_delivery_threshold_fcfa}
                className={inputClass}
              />
              <span className="mt-1 block text-[10px] text-muted">0 pour désactiver.</span>
            </label>
          </div>
        </section>
      </div>

      <section className="rounded-2xl border border-line bg-white/80 p-4 sm:p-5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-base font-extrabold tracking-tight">
              Zones de livraison
            </h2>
            <p className="text-[11px] text-muted">
              Quartiers proposés au moment de la commande.
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              setZones((current) => [
                ...current,
                { key: makeKey(), name: "", feeFcfa: 1000, isActive: true },
              ])
            }
            className="inline-flex h-9 shrink-0 items-center gap-1 rounded-lg bg-ink px-3 text-[11px] font-bold text-cream transition hover:bg-orange"
          >
            <Plus className="size-3.5" /> Zone
          </button>
        </div>

        {zones.length === 0 ? (
          <p className="mt-3 rounded-xl border border-dashed border-line bg-cream/50 px-3 py-4 text-center text-[11px] text-muted">
            Ajoutez au moins une zone pour proposer la livraison.
          </p>
        ) : null}

        <div className="mt-3 space-y-2">
          {zones.map((zone) => (
            <div key={zone.key} className="flex items-center gap-1.5">
              <input
                value={zone.name}
                onChange={(event) =>
                  setZones((current) =>
                    current.map((item) =>
                      item.key === zone.key ? { ...item, name: event.target.value } : item,
                    ),
                  )
                }
                placeholder="Quartier"
                className="h-9 min-w-0 flex-1 rounded-lg border border-line bg-white px-2.5 text-xs outline-none focus:border-orange/50"
              />
              <input
                type="number"
                min={0}
                step={50}
                value={zone.feeFcfa}
                onChange={(event) =>
                  setZones((current) =>
                    current.map((item) =>
                      item.key === zone.key
                        ? { ...item, feeFcfa: Number(event.target.value) || 0 }
                        : item,
                    ),
                  )
                }
                className="h-9 w-24 rounded-lg border border-line bg-white px-2 text-xs outline-none focus:border-orange/50"
              />
              <label
                title="Zone active"
                className="flex items-center gap-1 text-[10px] text-muted"
              >
                <input
                  type="checkbox"
                  checked={zone.isActive}
                  onChange={(event) =>
                    setZones((current) =>
                      current.map((item) =>
                        item.key === zone.key
                          ? { ...item, isActive: event.target.checked }
                          : item,
                      ),
                    )
                  }
                  className="size-3.5 accent-orange"
                />
                Active
              </label>
              <button
                type="button"
                onClick={() =>
                  setZones((current) => current.filter((item) => item.key !== zone.key))
                }
                aria-label="Supprimer la zone"
                className="grid size-8 place-items-center rounded-lg text-muted transition hover:bg-red-50 hover:text-red-600"
              >
                <Trash2 className="size-3.5" />
              </button>
            </div>
          ))}
        </div>

        <button
          type="submit"
          disabled={pending}
          className="mt-4 inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-orange text-sm font-bold text-white shadow-[0_14px_28px_-14px_rgba(240,90,40,0.9)] transition hover:bg-orange-deep disabled:opacity-70"
        >
          {pending ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />}
          {pending ? "Enregistrement…" : "Enregistrer les réglages"}
        </button>
      </section>
    </form>
  );
}
