"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  Check,
  Loader2,
  Plus,
  Save,
  Trash2,
} from "lucide-react";
import type { Category, ProductDetail } from "@/lib/types";
import {
  saveProductAction,
  type FormState,
} from "@/app/admin/(protected)/actions";
import { ImageUploadField } from "@/components/admin/image-upload-field";

type ValueDraft = {
  key: string;
  name: string;
  priceDeltaFcfa: number;
  isDefault: boolean;
};

type GroupDraft = {
  key: string;
  name: string;
  isRequired: boolean;
  maxSelections: number;
  values: ValueDraft[];
};

const inputClass =
  "h-11 w-full rounded-xl border border-line bg-white px-3 text-sm outline-none transition focus:border-orange/50 focus:ring-4 focus:ring-orange/10";

function makeKey() {
  return Math.random().toString(36).slice(2, 10);
}

export function ProductForm({
  product,
  categories,
}: {
  product?: ProductDetail;
  categories: Category[];
}) {
  const [state, formAction, pending] = useActionState<FormState, FormData>(
    saveProductAction,
    {},
  );

  const [name, setName] = useState(product?.name ?? "");
  const [slug, setSlug] = useState(product?.slug ?? "");
  const [categoryId, setCategoryId] = useState(
    product?.category_id ?? categories[0]?.id ?? "",
  );
  const [description, setDescription] = useState(product?.description ?? "");
  const [price, setPrice] = useState(String(product?.price_fcfa ?? ""));
  const [imageUrl, setImageUrl] = useState(product?.image_url ?? "");
  const [isAvailable, setIsAvailable] = useState(product?.is_available ?? true);
  const [isPopular, setIsPopular] = useState(product?.is_popular ?? false);
  const [rating, setRating] = useState(
    product?.rating !== null && product?.rating !== undefined ? String(product.rating) : "",
  );
  const [reviewsCount, setReviewsCount] = useState(
    product?.reviews_count ? String(product.reviews_count) : "",
  );
  const [sortOrder, setSortOrder] = useState(String(product?.sort_order ?? 0));
  const [groups, setGroups] = useState<GroupDraft[]>(
    (product?.option_groups ?? []).map((group) => ({
      key: group.id,
      name: group.name,
      isRequired: group.is_required,
      maxSelections: group.max_selections,
      values: group.values.map((value) => ({
        key: value.id,
        name: value.name,
        priceDeltaFcfa: value.price_delta_fcfa,
        isDefault: value.is_default,
      })),
    })),
  );

  function changeName(value: string) {
    setName(value);
    if (!product) {
      setSlug(
        value
          .normalize("NFD")
          .replace(/[\u0300-\u036f]/g, "")
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-+|-+$/g, "")
          .slice(0, 70),
      );
    }
  }

  function updateGroup(key: string, patch: Partial<GroupDraft>) {
    setGroups((current) =>
      current.map((group) => (group.key === key ? { ...group, ...patch } : group)),
    );
  }

  function updateValue(groupKey: string, valueKey: string, patch: Partial<ValueDraft>) {
    setGroups((current) =>
      current.map((group) =>
        group.key === groupKey
          ? {
              ...group,
              values: group.values.map((value) =>
                value.key === valueKey ? { ...value, ...patch } : value,
              ),
            }
          : group,
      ),
    );
  }

  const serializedGroups = JSON.stringify(
    groups
      .filter((group) => group.name.trim())
      .map((group) => ({
        name: group.name.trim(),
        isRequired: group.isRequired,
        maxSelections: group.maxSelections,
        values: group.values
          .filter((value) => value.name.trim())
          .map((value) => ({
            name: value.name.trim(),
            priceDeltaFcfa: value.priceDeltaFcfa,
            isDefault: value.isDefault,
          })),
      })),
  );

  return (
    <form action={formAction} className="mt-5 grid items-start gap-4 lg:grid-cols-[1.2fr_0.8fr]">
      <input type="hidden" name="id" value={product?.id ?? ""} />
      <input type="hidden" name="optionGroups" value={serializedGroups} />
      <input type="hidden" name="imageUrl" value={imageUrl} />

      {state.error ? (
        <p
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-700 lg:col-span-2"
        >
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
          <h2 className="font-display text-base font-extrabold tracking-tight">Informations</h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <label className="block sm:col-span-2">
              <span className="mb-1.5 block text-xs font-bold">
                Nom du produit <span className="text-orange">*</span>
              </span>
              <input
                name="name"
                value={name}
                onChange={(event) => changeName(event.target.value)}
                required
                placeholder="Ex. Pizza Margherita"
                className={inputClass}
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-xs font-bold">Lien (slug)</span>
              <input
                name="slug"
                value={slug}
                onChange={(event) => setSlug(event.target.value)}
                placeholder="pizza-margherita"
                className={inputClass}
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-xs font-bold">
                Catégorie <span className="text-orange">*</span>
              </span>
              <select
                name="categoryId"
                value={categoryId}
                onChange={(event) => setCategoryId(event.target.value)}
                required
                className={`${inputClass} cursor-pointer`}
              >
                <option value="" disabled>
                  Choisir…
                </option>
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="block sm:col-span-2">
              <span className="mb-1.5 block text-xs font-bold">Description courte</span>
              <textarea
                name="description"
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                rows={3}
                maxLength={400}
                placeholder="Les ingrédients et ce qui rend ce plat unique."
                className="w-full resize-none rounded-xl border border-line bg-white px-3 py-2.5 text-sm outline-none focus:border-orange/50 focus:ring-4 focus:ring-orange/10"
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-xs font-bold">
                Prix (FCFA) <span className="text-orange">*</span>
              </span>
              <input
                name="priceFcfa"
                type="number"
                min={0}
                step={50}
                value={price}
                onChange={(event) => setPrice(event.target.value)}
                required
                placeholder="4500"
                className={inputClass}
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-xs font-bold">Ordre d&apos;affichage</span>
              <input
                name="sortOrder"
                type="number"
                value={sortOrder}
                onChange={(event) => setSortOrder(event.target.value)}
                className={inputClass}
              />
            </label>
          </div>
        </section>

        <section className="rounded-2xl border border-line bg-white/80 p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-extrabold tracking-tight">
                Options & suppléments
              </h2>
              <p className="text-[11px] text-muted">
                Tailles, accompagnements, sauces ou extras proposés au client.
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                setGroups((current) => [
                  ...current,
                  {
                    key: makeKey(),
                    name: "",
                    isRequired: false,
                    maxSelections: 1,
                    values: [{ key: makeKey(), name: "", priceDeltaFcfa: 0, isDefault: false }],
                  },
                ])
              }
              className="inline-flex h-9 shrink-0 items-center gap-1 rounded-lg bg-ink px-3 text-[11px] font-bold text-cream transition hover:bg-orange"
            >
              <Plus className="size-3.5" /> Groupe
            </button>
          </div>

          {groups.length === 0 ? (
            <p className="mt-3 rounded-xl border border-dashed border-line bg-cream/50 px-3 py-5 text-center text-[11px] text-muted">
              Aucune option. Le produit sera ajouté au panier directement.
            </p>
          ) : null}

          <div className="mt-3 space-y-3">
            {groups.map((group) => (
              <div key={group.key} className="rounded-xl border border-line bg-cream/40 p-3">
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    value={group.name}
                    onChange={(event) => updateGroup(group.key, { name: event.target.value })}
                    placeholder="Nom du groupe (ex. Taille)"
                    className="h-9 min-w-0 flex-1 rounded-lg border border-line bg-white px-2.5 text-xs font-semibold outline-none focus:border-orange/50"
                  />
                  <label className="flex items-center gap-1.5 text-[10.5px] font-semibold text-muted">
                    <input
                      type="checkbox"
                      checked={group.isRequired}
                      onChange={(event) =>
                        updateGroup(group.key, { isRequired: event.target.checked })
                      }
                      className="size-3.5 accent-orange"
                    />
                    Requis
                  </label>
                  <label className="flex items-center gap-1 text-[10.5px] font-semibold text-muted">
                    Max
                    <input
                      type="number"
                      min={1}
                      max={10}
                      value={group.maxSelections}
                      onChange={(event) =>
                        updateGroup(group.key, {
                          maxSelections: Number(event.target.value) || 1,
                        })
                      }
                      className="h-8 w-14 rounded-lg border border-line bg-white px-1.5 text-xs outline-none"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      setGroups((current) => current.filter((item) => item.key !== group.key))
                    }
                    aria-label="Supprimer le groupe"
                    className="grid size-8 place-items-center rounded-lg text-muted transition hover:bg-red-50 hover:text-red-600"
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                </div>

                <div className="mt-2 space-y-1.5">
                  {group.values.map((value) => (
                    <div key={value.key} className="flex items-center gap-1.5">
                      <input
                        value={value.name}
                        onChange={(event) =>
                          updateValue(group.key, value.key, { name: event.target.value })
                        }
                        placeholder="Choix (ex. Grande)"
                        className="h-8 min-w-0 flex-1 rounded-lg border border-line bg-white px-2 text-[11px] outline-none focus:border-orange/50"
                      />
                      <input
                        type="number"
                        min={0}
                        step={50}
                        value={value.priceDeltaFcfa}
                        onChange={(event) =>
                          updateValue(group.key, value.key, {
                            priceDeltaFcfa: Number(event.target.value) || 0,
                          })
                        }
                        placeholder="+ FCFA"
                        className="h-8 w-24 rounded-lg border border-line bg-white px-2 text-[11px] outline-none focus:border-orange/50"
                      />
                      <label
                        title="Option sélectionnée par défaut"
                        className="flex items-center gap-1 text-[10px] text-muted"
                      >
                        <input
                          type="checkbox"
                          checked={value.isDefault}
                          onChange={(event) =>
                            updateValue(group.key, value.key, {
                              isDefault: event.target.checked,
                            })
                          }
                          className="size-3.5 accent-orange"
                        />
                        Déf.
                      </label>
                      <button
                        type="button"
                        onClick={() =>
                          updateGroup(group.key, {
                            values: group.values.filter((item) => item.key !== value.key),
                          })
                        }
                        aria-label="Supprimer le choix"
                        className="grid size-7 place-items-center rounded-md text-muted transition hover:text-red-600"
                      >
                        <Trash2 className="size-3" />
                      </button>
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={() =>
                      updateGroup(group.key, {
                        values: [
                          ...group.values,
                          { key: makeKey(), name: "", priceDeltaFcfa: 0, isDefault: false },
                        ],
                      })
                    }
                    className="inline-flex items-center gap-1 text-[10.5px] font-bold text-orange"
                  >
                    <Plus className="size-3" /> Ajouter un choix
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      <div className="space-y-4 lg:sticky lg:top-20">
        <section className="rounded-2xl border border-line bg-white/80 p-4 sm:p-5">
          <h2 className="font-display text-base font-extrabold tracking-tight">Visuel</h2>
          <div className="mt-3">
            <ImageUploadField value={imageUrl} onChange={setImageUrl} />
          </div>
        </section>

        <section className="rounded-2xl border border-line bg-white/80 p-4 sm:p-5">
          <h2 className="font-display text-base font-extrabold tracking-tight">Publication</h2>
          <div className="mt-3 space-y-2.5">
            <label className="flex items-center justify-between gap-3 rounded-xl border border-line bg-white px-3 py-2.5">
              <span>
                <span className="block text-xs font-bold">Disponible à la commande</span>
                <span className="block text-[10px] text-muted">Visible dans le menu public.</span>
              </span>
              <input
                type="checkbox"
                name="isAvailable"
                checked={isAvailable}
                onChange={(event) => setIsAvailable(event.target.checked)}
                className="size-4 accent-orange"
              />
            </label>
            <label className="flex items-center justify-between gap-3 rounded-xl border border-line bg-white px-3 py-2.5">
              <span>
                <span className="block text-xs font-bold">Mettre en avant</span>
                <span className="block text-[10px] text-muted">Affiche le badge Populaire.</span>
              </span>
              <input
                type="checkbox"
                name="isPopular"
                checked={isPopular}
                onChange={(event) => setIsPopular(event.target.checked)}
                className="size-4 accent-orange"
              />
            </label>
            <div className="grid grid-cols-2 gap-2">
              <label className="block">
                <span className="mb-1 block text-[10.5px] font-bold text-muted">Note (0–5)</span>
                <input
                  name="rating"
                  inputMode="decimal"
                  value={rating}
                  onChange={(event) => setRating(event.target.value)}
                  placeholder="—"
                  className="h-9 w-full rounded-lg border border-line bg-white px-2.5 text-xs outline-none focus:border-orange/50"
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-[10.5px] font-bold text-muted">Nombre d&apos;avis</span>
                <input
                  name="reviewsCount"
                  type="number"
                  min={0}
                  value={reviewsCount}
                  onChange={(event) => setReviewsCount(event.target.value)}
                  placeholder="—"
                  className="h-9 w-full rounded-lg border border-line bg-white px-2.5 text-xs outline-none focus:border-orange/50"
                />
              </label>
            </div>
            <p className="text-[10px] leading-relaxed text-muted">
              N&apos;affichez une note que si elle provient de vrais avis clients.
            </p>
          </div>
        </section>

        <div className="flex flex-wrap gap-2">
          <button
            type="submit"
            disabled={pending}
            className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-orange px-4 text-sm font-bold text-white shadow-[0_14px_28px_-14px_rgba(240,90,40,0.9)] transition hover:bg-orange-deep disabled:cursor-wait disabled:opacity-70"
          >
            {pending ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />}
            {pending ? "Enregistrement…" : product ? "Enregistrer" : "Créer le produit"}
          </button>
          <Link
            href="/admin/produits"
            className="inline-flex h-11 items-center justify-center rounded-xl border border-line bg-white px-4 text-xs font-bold text-muted transition hover:text-ink"
          >
            Retour
          </Link>
        </div>
      </div>
    </form>
  );
}
